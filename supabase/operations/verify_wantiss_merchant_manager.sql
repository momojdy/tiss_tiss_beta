-- Synthetic identities and connector tokens. No data is retained.
begin;
set local statement_timeout='45s';

do $test$
declare
 owner uuid:=gen_random_uuid();
 outsider uuid:=gen_random_uuid();
 business uuid:=gen_random_uuid();
 foreign_business uuid:=gen_random_uuid();
 key uuid:=gen_random_uuid();
 draft uuid;
 market uuid;
 alternate_market uuid;
 published_revision bigint;
 admitted jsonb;
 product uuid;
 publication_key uuid:=gen_random_uuid();
 publication_args jsonb;
 withdrawal uuid:=gen_random_uuid();
 apify_draft uuid;
 apify_key uuid:=gen_random_uuid();
 apify_record jsonb;
 shop_record jsonb;
 shop_draft uuid;
 shop_key uuid:=gen_random_uuid();
 shop_item text:='0000'||repeat('a',43);
 args jsonb;
 response jsonb;
 gallery_update jsonb;
 resource text:='https://manager.example.invalid/mcp';
 client text:='chatgpt-test';
 callback text:='https://chatgpt.com/connector/oauth/test';
 auth_args jsonb;
begin
 insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at,raw_user_meta_data,raw_app_meta_data)
 select u,'manager-rollback-'||u||'@example.invalid','authenticated','authenticated',now(),now(),now(),'{}','{}'
 from unnest(array[owner,outsider]) u;
 insert into public.businesses(id,name,verification) values
   (business,'Synthetic merchant manager','setup'),(foreign_business,'Synthetic outside business','verified');
 insert into public.business_members(business_id,user_id,role)
 values(business,owner,'owner'),(foreign_business,outsider,'owner');
 insert into public.business_features(business_id,feature,status)
 values(business,'general','active'),(foreign_business,'general','active');
 insert into wantiss_import_private.merchant_manager_grants(user_id,business_id,expires_at,reason)
 values(owner,business,now()+interval '15 minutes','Synthetic proof');

 auth_args:=jsonb_build_object('client',client,'redirect',callback,'resource',resource,'state','state','pkce','correct');
 perform public.wantiss_merchant_manager_oauth('begin',auth_args||'{"ticket":"ticket"}');
 if public.wantiss_merchant_manager_oauth('consent',jsonb_build_object('ticket','ticket','actor',outsider,'code','code')) is not null then
  raise exception 'Unapproved actor consented';
 end if;
 if public.wantiss_merchant_manager_oauth('consent',jsonb_build_object('ticket','ticket','actor',owner,'code','code'))#>>'{redirect}' is distinct from callback then
  raise exception 'Approved actor could not consent';
 end if;
 if public.wantiss_merchant_manager_oauth('exchange',auth_args||'{"code":"code","pkce":"wrong","access":"bad","refresh":"bad"}') is not null
    or public.wantiss_merchant_manager_oauth('exchange',auth_args||'{"code":"code","resource":"wrong","access":"bad","refresh":"bad"}') is not null then
  raise exception 'PKCE or audience mismatch was accepted';
 end if;
 if public.wantiss_merchant_manager_oauth('exchange',auth_args||'{"code":"code","access":"access","refresh":"refresh"}') is null
    or public.wantiss_merchant_manager_oauth('exchange',auth_args||'{"code":"code","access":"replay","refresh":"replay"}') is not null then
  raise exception 'Authorization code exchange or replay failed';
 end if;
 if public.wantiss_merchant_manager_oauth('check',jsonb_build_object('access','access','resource',resource)) is null then
  raise exception 'Authorized token failed';
 end if;
 if public.wantiss_merchant_manager_oauth('check','{"access":"access","resource":"foreign"}') is not null then
  raise exception 'Token accepted for foreign resource';
 end if;

 select market_id into strict market from public.wantiss_shopping_markets where country_code='HT' and is_listed;
 args:=jsonb_build_object('market_id',market,'rights_confirmed',true,'title','Fixture garment','description','Synthetic dress without supplier claims',
  'currency','USD','category','Clothing','retail_price_minor',1800,'stock',3,'variants','[]'::jsonb,
  'source',jsonb_build_object('platform','1688','product_id','123456'));
 response:=public.wantiss_merchant_manager_tool('access',resource,'create_product_draft',business,key,args);
 draft:=(response->>'draft_id')::uuid;
 if draft is null or response->>'status'<>'draft'
    or public.wantiss_merchant_manager_tool('access',resource,'create_product_draft',business,key,args) is distinct from response then
  raise exception 'Draft creation or replay failed';
 end if;
 admitted:=public.wantiss_general_media_admit(owner,business,draft,gen_random_uuid(),null,100,repeat('a',64),100,100);
 if admitted->>'state' is distinct from 'reserved'
   or public.wantiss_merchant_manager_tool('access',resource,'get_product_draft',business,null,jsonb_build_object('draft_id',draft))->>'photo_upload_enabled' is distinct from 'true' then
  raise exception 'Authorized private JPEG admission before business verification failed';
 end if;
 if public.wantiss_merchant_manager_tool('access',resource,'find_supplier_duplicate',business,null,args)->>'draft_id' is distinct from draft::text then
  raise exception 'Private supplier duplicate not located';
 end if;
 begin
  perform public.wantiss_merchant_manager_tool('access',resource,'create_product_draft',business,gen_random_uuid(),args);
  raise exception 'Duplicate source produced a second draft';
 exception when unique_violation then null;
 end;
 begin
  perform public.wantiss_merchant_manager_tool('access',resource,'get_product_draft',foreign_business,null,jsonb_build_object('draft_id',draft));
  raise exception 'Cross-business access granted';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.wantiss_merchant_manager_tool('access',resource,'publish_approved_product',business,gen_random_uuid(),
    jsonb_build_object('draft_id',draft,'revision',response->'revision'));
  raise exception 'Draft published outside the pilot';
 exception when object_not_in_prerequisite_state or insufficient_privilege then null;
 end;
 response:=public.wantiss_merchant_manager_tool('access',resource,'update_product_draft',business,gen_random_uuid(),
  jsonb_build_object('draft_id',draft,'revision',response->'revision','title','Updated fixture garment'));
 if public.wantiss_merchant_manager_tool('access',resource,'get_product_draft',business,null,jsonb_build_object('draft_id',draft))->>'description'
     is distinct from 'Synthetic dress without supplier claims' then raise exception 'Patch erased an omitted field'; end if;

 -- Merchant Manager follows the existing direct-publication grant.
 insert into wantiss_import_private.general_catalogue_pilot_grants(business_id,market_id,user_id,capability,expires_at,reason)
 values(business,market,owner,'publish',now()+interval '15 minutes','Synthetic merchant publication');
 begin
  perform public.wantiss_merchant_manager_tool('access',resource,'publish_approved_product',business,gen_random_uuid(),
    jsonb_build_object('draft_id',draft,'revision',response->'revision'));
  raise exception 'Ordinary pilot grant bypassed staff review';
 exception when insufficient_privilege then
  if sqlerrm <> 'GENERAL_REVIEW_REQUIRED' then raise; end if;
 end;
 update wantiss_import_private.general_catalogue_pilot_grants set merchant_direct_publication=true
  where business_id=business and market_id=market and user_id=owner and capability='publish';
 begin
  perform public.wantiss_merchant_manager_tool('access',resource,'publish_approved_product',business,gen_random_uuid(),
    jsonb_build_object('draft_id',draft,'revision',response->'revision'));
  raise exception 'Direct publication accepted unconfirmed storage';
 exception when invalid_parameter_value then
  if sqlerrm <> 'GENERAL_PRODUCT_INCOMPLETE' then raise; end if;
 end;
 insert into storage.objects(bucket_id,name,metadata) values(
   'wantiss-general-draft-media',admitted->>'object_path','{"mimetype":"image/jpeg","size":100}'::jsonb
 );
 perform public.wantiss_general_media_finish(owner,business,draft,(admitted->>'id')::uuid,true);
 response:=public.wantiss_merchant_manager_tool('access',resource,'get_product_draft',business,null,jsonb_build_object('draft_id',draft));
 publication_args:=jsonb_build_object('draft_id',draft,'revision',response->'revision');
 product:=(public.wantiss_merchant_manager_tool('access',resource,'publish_approved_product',business,publication_key,
   publication_args)->>'product_id')::uuid;
 if product is null
   or (select approved_review_id from wantiss_import_private.general_catalogue where id=product) is not null
   or exists(select 1 from wantiss_import_private.general_reviews where draft_id=draft)
   or public.wantiss_merchant_manager_tool('access',resource,'publish_approved_product',business,publication_key,
     publication_args)->>'product_id' is distinct from product::text
   or (select count(*) from wantiss_import_private.merchant_manager_operations where business_id=business
     and operation='publish_approved_product')<>1
   or public.wantiss_merchant_manager_storefront('access',resource,business,market,0)#>>'{0,id}' is distinct from product::text then
  raise exception 'Direct publication, replay, audit or storefront verification failed';
 end if;
 if public.wantiss_general_discover(market,'updated fixture',true)#>>'{0,id}' is distinct from product::text
    or public.wantiss_general_discover(market,'updated fixture',false)#>>'{0,is_new}' is distinct from 'true'
    or public.wantiss_general_discover(market,'unrelated product',false)<>'[]'::jsonb then
  raise exception 'Authorized General search or arrival listing failed';
 end if;
 begin
  begin
   perform public.wantiss_merchant_manager_append_pilot_photos('access',resource,business,draft,market,array[(admitted->>'id')::uuid]);
   raise exception 'A stocked listing accepted pilot-only photo changes';
  exception when insufficient_privilege then null; end;
  update wantiss_import_private.general_catalogue_skus set inventory=0 where product_id=product and active;
  response:=public.wantiss_general_media_admit(owner,business,draft,gen_random_uuid(),null,105,repeat('b',64),100,100);
  insert into storage.objects(bucket_id,name,metadata) values(
    'wantiss-general-draft-media',response->>'object_path','{"mimetype":"image/jpeg","size":105}'::jsonb
  );
  perform public.wantiss_general_media_finish(owner,business,draft,(response->>'id')::uuid,true);
  gallery_update:=public.wantiss_merchant_manager_append_pilot_photos('access',resource,business,draft,market,
     array[(response->>'id')::uuid]);
  if gallery_update->>'added_photos' is distinct from '1'
   or (select count(*) from wantiss_import_private.general_catalogue_media where product_id=product)<>2
   or (select c.status from wantiss_import_private.general_catalogue c where c.id=product)<>'published' then
   raise exception 'Live private gallery update lost media, identity or publication';
  end if;
  if public.wantiss_merchant_manager_append_pilot_photos('access',resource,business,draft,market,
    array[(response->>'id')::uuid])->>'added_photos' is distinct from '0' then raise exception 'Gallery replay duplicated a photo'; end if;
  raise exception 'Roll back independent gallery append fixture' using errcode='WT004';
 exception when sqlstate 'WT004' then null; end;
 begin
  update wantiss_import_private.general_catalogue set first_published_at=now()-interval '31 days' where id=product;
  if public.wantiss_general_discover(market,'updated fixture',true)<>'[]'::jsonb
     or public.wantiss_general_discover(market,'updated fixture',false)#>>'{0,is_new}' is distinct from 'false' then
    raise exception 'An older listing appeared as a new arrival';
  end if;
  raise exception 'Roll back arrival age fixture' using errcode='WT003';
 exception when sqlstate 'WT003' then null; end;
 select m.market_id into strict alternate_market from public.wantiss_shopping_markets m
  where m.is_listed and m.market_id<>market order by m.market_id limit 1;
 select d.revision into strict published_revision from wantiss_import_private.general_drafts d where d.id=draft;
 begin
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
  begin
   perform public.wantiss_general_set_listing_markets(business,draft,published_revision,array[alternate_market]);
   raise exception 'An unrelated merchant selected listing markets';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true);
  response:=to_jsonb(public.wantiss_general_set_listing_markets(business,draft,published_revision,array[alternate_market]));
  if response is distinct from to_jsonb(published_revision+1)
   or public.wantiss_general_set_listing_markets(business,draft,published_revision+1,array[alternate_market])<>published_revision+1
   or public.wantiss_general_storefront(alternate_market,business)<>'[]'::jsonb then
   raise exception 'Additional market selection, repeat or fulfillment gate failed';
  end if;
  insert into wantiss_import_private.general_catalogue_pilot_grants(business_id,market_id,user_id,capability,expires_at,reason,merchant_direct_publication)
   values (business,alternate_market,owner,'publish',now()+interval '15 minutes','Synthetic market selection',false);
  perform public.wantiss_general_set_delivery_area(business,alternate_market,'USD','test department','test city',0,true);
  if public.wantiss_general_storefront(alternate_market,business)<>'[]'::jsonb then
   raise exception 'An additional market bypassed its staff review requirement';
  end if;
  update wantiss_import_private.general_catalogue_pilot_grants set merchant_direct_publication=true
   where business_id=business and market_id=alternate_market and user_id=owner and capability='publish';
  perform public.wantiss_general_set_delivery_area(business,alternate_market,'USD','test department','test city',0,false);
  if public.wantiss_general_storefront(alternate_market,business)<>'[]'::jsonb then
   raise exception 'A selected market with no delivery fee exposed a listing';
  end if;
  perform public.wantiss_general_set_delivery_area(business,alternate_market,'USD','test department','test city',0,true);
  if public.wantiss_general_storefront(alternate_market,business)#>>'{0,id}' is distinct from product::text
   or public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or wantiss_import_private.catalogue_visible(product,alternate_market) then
   raise exception 'Additional market did not reuse the product or keep checkout gated';
  end if;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
  if public.wantiss_general_storefront(alternate_market,business)<>'[]'::jsonb then
   raise exception 'An unrelated buyer read the private listing in the new market';
  end if;
  if public.wantiss_general_discover(alternate_market,'updated fixture',true)<>'[]'::jsonb then
   raise exception 'A private new arrival leaked through search';
  end if;
  raise exception 'Rollback independent additional market fixture' using errcode='WT002';
 exception when sqlstate 'WT002' then null; end;
 begin
  perform public.wantiss_merchant_manager_prepare_pilot_market('access',resource,business,draft,published_revision,alternate_market);
  raise exception 'Merchant Manager accepted a destination without a grant';
 exception when insufficient_privilege then null; end;
 begin
  insert into wantiss_import_private.general_catalogue_pilot_grants(business_id,market_id,user_id,capability,expires_at,reason,merchant_direct_publication)
   values(business,alternate_market,owner,'publish',now()+interval '15 minutes','Synthetic private market move',true);
  begin
   perform public.wantiss_merchant_manager_prepare_pilot_market('access',resource,business,draft,published_revision,alternate_market);
   raise exception 'Merchant Manager reopened a listing with stocked inventory';
  exception when sqlstate '55000' then
   if sqlerrm<>'GENERAL_ACTIVE_INVENTORY' then raise; end if;
  end;
  update wantiss_import_private.general_catalogue_skus set inventory=0 where product_id=product and active;
  if public.wantiss_merchant_manager_prepare_pilot_market('access',resource,business,draft,published_revision,alternate_market)
    is distinct from published_revision+1 then raise exception 'Private publication did not reopen at the next revision'; end if;
  if (select status from wantiss_import_private.general_catalogue where id=product)<>'withdrawn' then
   raise exception 'Private publication remained visible in the previous market';
  end if;
  raise exception 'Rollback independent market move fixture' using errcode='WT001';
 exception when sqlstate 'WT001' then null; end;
 update public.businesses set verification='verified' where id=business;
 update wantiss_import_private.general_catalogue_pilot_grants set public_catalogue=true
  where business_id=business and market_id=market and user_id=owner and capability='publish';
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or wantiss_import_private.catalogue_visible(product,market) then
  raise exception 'Direct connector publication failed the public browsing or checkout boundary';
 end if;
 perform public.wantiss_merchant_manager_tool('access',resource,'request_product_withdrawal',business,withdrawal,jsonb_build_object('product_id',product));
 if public.wantiss_merchant_manager_withdrawal(outsider,business,withdrawal,true) is not null
   or public.wantiss_merchant_manager_withdrawal(owner,business,withdrawal,false)->>'product_id' is distinct from product::text
   or (select status from wantiss_import_private.general_catalogue where id=product)<>'published' then
  raise exception 'Withdrawal request or confirmation review bypassed the owner';
 end if;
 if public.wantiss_merchant_manager_withdrawal(owner,business,withdrawal,true)->>'status' is distinct from 'withdrawn'
   or public.wantiss_merchant_manager_withdrawal(owner,business,withdrawal,true) is not null then
  raise exception 'Confirmed withdrawal or replay handling failed';
 end if;

 apify_record:='{"platform":"1688","source_product_id":"987654","adapter":"1688_primary_v1","contract_version":1,"data":{"title":"Fixture supplier garment","price":8.8,"priceMin":7.5,"currency":"CNY","imageUrl":"https://img.alicdn.com/fixture.jpg"}}'::jsonb;
 response:=public.wantiss_merchant_manager_stage_apify('access',resource,business,apify_key,jsonb_build_object('market_id',market),apify_record);
 apify_draft:=(response->>'draft_id')::uuid;
 if apify_draft is null or response->>'supplier_price' is distinct from '8.8'
   or not (response->'supplier_warnings' ? 'description_missing')
   or (select price_minor from wantiss_import_private.general_drafts where id=apify_draft) is not null
   or (select stock from wantiss_import_private.general_drafts where id=apify_draft) is not null
   or public.wantiss_merchant_manager_source_facts('access',resource,business,apify_draft)#>>'{facts,price_cny}' is distinct from '8.8'
   or public.wantiss_merchant_manager_stage_apify('access',resource,business,apify_key,jsonb_build_object('market_id',market),apify_record)->>'draft_id'
     is distinct from apify_draft::text then
  raise exception 'Apify staging, field separation or replay failed';
 end if;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true);
 response:=public.wantiss_general_get_draft(business,apify_draft);
 if response->>'platform' is distinct from '1688' or response->>'source_mode' is distinct from 'staged_apify'
   or response#>>'{source_facts,gallery,0}' is distinct from 'https://img.alicdn.com/fixture.jpg'
   or response->>'job_id' is not null or response->>'stock' is not null
   or not exists (
    select 1 from jsonb_array_elements(public.wantiss_general_list_drafts(business)) d
    where d->>'id'=apify_draft::text and d->>'platform'='1688'
   ) then raise exception 'The private General editor did not receive staged supplier previews'; end if;
 begin
  perform public.wantiss_general_media_context(outsider,business,apify_draft);
  raise exception 'Unrelated merchant received staged supplier previews';
 exception when insufficient_privilege then null; end;
 begin
  perform public.wantiss_general_media_admit(owner,business,apify_draft,gen_random_uuid(),
    'https://img.alicdn.com/fixture.jpg',100,repeat('b',64),100,100);
  raise exception 'Unconfirmed rights admitted a staged supplier photo';
 exception when insufficient_privilege then null; end;
 perform public.wantiss_merchant_manager_tool('access',resource,'update_product_draft',business,gen_random_uuid(),
  jsonb_build_object('draft_id',apify_draft,'revision',response->'revision','rights_confirmed',true));
 if public.wantiss_general_media_context(owner,business,apify_draft)->>'staged_source_upload_enabled' is distinct from 'true' then
  raise exception 'Approved staged source is missing from the media route';
 end if;
 begin
  perform public.wantiss_general_media_admit(owner,business,apify_draft,gen_random_uuid(),
    'https://img.alicdn.com/another.jpg',100,repeat('b',64),100,100);
  raise exception 'An unrecorded supplier image was admitted';
 exception when invalid_parameter_value then null; end;
 admitted:=public.wantiss_general_media_admit(owner,business,apify_draft,gen_random_uuid(),
   'https://img.alicdn.com/fixture.jpg',100,repeat('b',64),100,100);
 if admitted->>'state' is distinct from 'reserved' or exists (
   select 1 from wantiss_import_private.general_media
   where id=(admitted->>'id')::uuid and reservation_id is not null
 ) then raise exception 'Staged photo admission consumed a native import allowance'; end if;

 shop_record:=jsonb_build_object('platform','taobao','source_product_id',shop_item,'adapter','taobao_v1',
   'data',jsonb_build_object('itemId',shop_item,'shopId','123456','shopName','Synthetic shop',
     'url','https://item.taobao.com/item.htm?id='||shop_item,'details',true,
     'title','Synthetic bag','currency','CNY','price',70.54,'imageUrl','https://img.alicdn.com/fixture.jpg'));
 response:=public.wantiss_merchant_manager_stage_apify('access',resource,business,shop_key,
   '{"currency":"USD","retail_price_minor":1252}',shop_record);
 shop_draft:=(response->>'draft_id')::uuid;
 if shop_draft is null or public.wantiss_merchant_manager_source_facts('access',resource,business,shop_draft)
    #>>'{facts,supplier_shop_id}' is distinct from '123456' then
  raise exception 'Opaque Taobao shop source was not stored privately';
 end if;
 if public.wantiss_merchant_manager_stage_apify('access',resource,business,shop_key,
    '{"currency":"USD","retail_price_minor":1252}',shop_record)->>'draft_id' is distinct from shop_draft::text then
  raise exception 'An opaque Taobao draft retry produced different results';
 end if;
 begin
  perform public.wantiss_merchant_manager_stage_apify('access',resource,business,gen_random_uuid(),'{}',shop_record);
  raise exception 'Opaque Taobao source duplicated';
 exception when unique_violation then null; end;
 begin
  perform public.wantiss_merchant_manager_stage_apify('access',resource,foreign_business,gen_random_uuid(),'{}',shop_record);
  raise exception 'Unrelated business staged an opaque shop source';
 exception when insufficient_privilege then null; end;

 if not public.wantiss_merchant_manager_use_assertion(repeat('a',43),now()+interval '3 minutes')
    or public.wantiss_merchant_manager_use_assertion(repeat('a',43),now()+interval '3 minutes') then
  raise exception 'Signed client assertion replay was not denied';
 end if;

 if public.wantiss_merchant_manager_oauth('refresh',auth_args||'{"old_refresh":"refresh","access":"new-access","refresh":"new-refresh"}') is null
    or public.wantiss_merchant_manager_oauth('check',auth_args||'{"access":"access"}') is not null
    or public.wantiss_merchant_manager_oauth('refresh',auth_args||'{"old_refresh":"refresh","access":"replay","refresh":"replay"}') is not null
    or public.wantiss_merchant_manager_oauth('check',auth_args||'{"access":"new-access"}') is not null then
  raise exception 'Refresh rotation or reuse revocation failed';
 end if;

 if has_function_privilege('anon','public.wantiss_merchant_manager_oauth(text,jsonb)','execute') or
    has_function_privilege('authenticated','public.wantiss_merchant_manager_tool(text,text,text,uuid,uuid,jsonb)','execute') or
    has_table_privilege('authenticated','wantiss_import_private.merchant_manager_sessions','select') then
  raise exception 'Connector internal grants are too broad';
 end if;
end
$test$;

select 'Merchant Manager rollback checks passed' result;
rollback;
