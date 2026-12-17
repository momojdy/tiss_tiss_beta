-- Rollback-only fixtures use synthetic identities and storage metadata. No binary uploads,
-- provider calls, payment switches, charges, or catalogue records are retained.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';
do $test$
declare
 merchant uuid := gen_random_uuid();
 buyer uuid := gen_random_uuid();
 outsider uuid := gen_random_uuid();
 reviewer uuid := gen_random_uuid();
 business uuid := gen_random_uuid();
 foreign_business uuid := gen_random_uuid();
 market uuid;
 other_market uuid;
 draft_id uuid;
 product uuid;
 selected_sku uuid;
 review_id uuid;
 first_photo uuid;
 upload jsonb;
 second_photo uuid := gen_random_uuid();
 removable_photo uuid := gen_random_uuid();
 variant uuid := gen_random_uuid();
 revision bigint;
 draft jsonb;
 cart jsonb;
 quote_groups jsonb;
begin
 if (select catalogue_enabled or checkout_enabled or general_wallet_enabled or general_card_enabled
       from wantiss_import_private.settings where singleton) then
  raise exception 'Run the pilot fixture before global catalogue or payment activation';
 end if;
 select market_id into strict market from public.wantiss_shopping_markets where country_code='PH' and is_listed;
 select market_id into strict other_market from public.wantiss_shopping_markets where country_code='CA' and is_listed;
 insert into auth.users(id,email,email_confirmed_at,aud,role,created_at,updated_at,raw_user_meta_data,raw_app_meta_data)
  select u,'general-pilot-rollback-'||u||'@example.invalid',now(),'authenticated','authenticated',now(),now(),'{}','{}'
  from unnest(array[merchant,buyer,outsider,reviewer]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status)
  values(reviewer,'Pilot rollback moderator','staff','active');
 insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
  values(reviewer,'importer.moderation.review','manage',reviewer,'Synthetic catalogue rollback');
 insert into public.businesses(id,name,verification,vendor_id,address,city,country)
  values(business,'Catalogue rollback shop','verified','PILOT-ROLLBACK-'||business,'Fixture','Manila','Philippines'),
        (foreign_business,'Catalogue rollback foreign shop','verified','PILOT-ROLLBACK-'||foreign_business,'Fixture','Manila','Philippines');
 insert into public.business_members(business_id,user_id,role)
  values(business,merchant,'owner'),(foreign_business,outsider,'owner');

 perform set_config('request.jwt.claim.sub',merchant::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
 perform public.activate_feature(business,'general');
 perform public.wantiss_general_set_store_pickup(business,market,true);
 draft:=public.wantiss_general_create_manual(business,gen_random_uuid());
 draft_id:=(draft->>'id')::uuid;
 begin
  perform public.wantiss_general_get_draft(foreign_business,draft_id);
  raise exception 'Cross-business draft access admitted';
 exception when insufficient_privilege then null;
 end;
 insert into wantiss_import_private.general_catalogue_pilot_grants(business_id,market_id,user_id,capability,expires_at,reason)
  values(business,market,buyer,'browse',now()+interval '1 hour','Synthetic catalogue rollback');
 draft:=public.wantiss_general_save_draft(business,draft_id,1,'Fixture travel bag','Synthetic verification listing',
  'USD',2000,null,null,jsonb_build_array(jsonb_build_object('id',variant,'name','Red','price_minor',2200,'stock',5)),
  'Bags',market,250,true);
 begin
  perform public.wantiss_general_media_admit(merchant,business,draft_id,gen_random_uuid(),null,100,repeat('b',64),100,100);
  raise exception 'Image upload admitted without merchant pilot grant';
 exception when object_not_in_prerequisite_state then null;
 end;
 insert into wantiss_import_private.general_catalogue_pilot_grants(business_id,market_id,user_id,capability,expires_at,reason)
  values(business,market,merchant,'publish',now()+interval '1 hour','Synthetic catalogue rollback');
 upload:=public.wantiss_general_media_admit(merchant,business,draft_id,gen_random_uuid(),null,100,repeat('b',64),100,100);
 first_photo:=(upload->>'id')::uuid;
 insert into storage.objects(bucket_id,name,metadata) values(
  'wantiss-general-draft-media',upload->>'object_path','{"mimetype":"image/jpeg","size":100}'::jsonb
 );
 perform public.wantiss_general_media_finish(merchant,business,draft_id,first_photo,true);
 draft:=public.wantiss_general_get_draft(business,draft_id);
 revision:=(draft->>'revision')::bigint;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,object_path,bytes,sha256,width,height,state)
  select photo,draft_id,gen_random_uuid(),merchant,'rollback/'||photo||'.jpg',100,repeat('a',64),100,100,'ready'
  from unnest(array[second_photo,removable_photo]) photo;
 revision:=public.wantiss_general_remove_media(business,draft_id,removable_photo,revision);
 begin
  perform public.wantiss_general_order_media(business,draft_id,revision,array[second_photo,removable_photo]);
  raise exception 'Removed photo admitted to order';
 exception when invalid_parameter_value then null;
 end;
 revision:=public.wantiss_general_order_media(business,draft_id,revision,array[second_photo,first_photo]);
 if public.wantiss_general_media_context(merchant,business,draft_id)#>>'{assets,0,id}' <> second_photo::text then
  raise exception 'Draft photo order missing';
 end if;
 draft:=public.wantiss_general_submit_product(business,draft_id,revision);
 select id into strict review_id from wantiss_import_private.general_reviews where general_reviews.draft_id=(draft->>'id')::uuid;
 begin
  perform public.wantiss_general_admin_decide(review_id,'approved','Synthetic review');
  raise exception 'Merchant moderated own product';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',reviewer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 if public.wantiss_general_review_media(reviewer,review_id)#>>'{0,id}' <> second_photo::text then
  raise exception 'Photo order missing during review';
 end if;
 perform public.wantiss_general_admin_decide(review_id,'rejected','Synthetic rejection');
 perform set_config('request.jwt.claim.sub',merchant::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
 draft:=public.wantiss_general_get_draft(business,draft_id);
 draft:=public.wantiss_general_submit_product(business,draft_id,(draft->>'revision')::bigint);
 select id into strict review_id from wantiss_import_private.general_reviews
  where general_reviews.draft_id=(draft->>'id')::uuid and status='submitted';
 perform set_config('request.jwt.claim.sub',reviewer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 perform public.wantiss_general_admin_decide(review_id,'approved','Synthetic approval');
 perform set_config('request.jwt.claim.sub',merchant::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
 draft:=public.wantiss_general_get_draft(business,draft_id);
 revision:=(draft->>'revision')::bigint;
 update wantiss_import_private.general_catalogue_pilot_grants set revoked_at=now()
   where business_id=business and user_id=merchant;
 begin
  perform public.wantiss_general_publish(business,draft_id,revision);
  raise exception 'Publication admitted without merchant pilot grant';
 exception when object_not_in_prerequisite_state then null;
 end;
 update wantiss_import_private.general_catalogue_pilot_grants set revoked_at=null
   where business_id=business and user_id=merchant;
 product:=public.wantiss_general_publish(business,draft_id,revision);
 if not (select pilot_only from wantiss_import_private.general_catalogue where id=product)
   or public.wantiss_general_publish(business,draft_id,revision)<>product then
  raise exception 'Pilot classification or publish replay failed';
 end if;
 select id into strict selected_sku from wantiss_import_private.general_catalogue_skus where product_id=product and active;

 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);
 if public.wantiss_general_catalogue_state(market)->>'catalogue_enabled'<>'true'
   or public.wantiss_general_catalogue_state(market)->>'checkout_enabled'<>'false'
   or public.wantiss_general_catalogue_state(other_market)->>'catalogue_enabled'<>'false'
   or public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or public.wantiss_general_browse(market)#>>'{0,id}' is distinct from product::text
   or public.wantiss_general_browse(market)#>>'{0,skus,0,price_minor}' is distinct from '2200'
   or not (public.wantiss_general_storefront(market,foreign_business)='[]')
   or public.wantiss_general_buyer_media(buyer,market,product)#>>'{0,id}' is distinct from second_photo::text then
  raise exception 'Authorized discovery, storefront, variants or media scope failed';
 end if;
 cart:=public.wantiss_general_cart_set(market,selected_sku,1,true);
 if cart#>>'{0,checkout_eligible}' is distinct from 'false'
   or public.wantiss_general_cart(market) is distinct from cart then
  raise exception 'Pilot cart persistence or checkout eligibility failed';
 end if;
 quote_groups:=jsonb_build_array(jsonb_build_object('business_id',business,'fulfillment_method','store_pickup',
   'items',jsonb_build_array(jsonb_build_object('sku_id',selected_sku,'quantity',1))));
 begin
  perform public.wantiss_general_begin_checkout(market,quote_groups,'wallet',gen_random_uuid(),2200,'USD');
  raise exception 'Wallet checkout admitted';
 exception when object_not_in_prerequisite_state then null;
 end;
 begin
  perform public.wantiss_general_begin_checkout(market,quote_groups,'card',gen_random_uuid(),2200,'USD');
  raise exception 'Card checkout admitted';
 exception when object_not_in_prerequisite_state then null;
 end;

 -- The checkout quote predicate excludes pilot-only products even if public commerce opens later.
 if wantiss_import_private.catalogue_visible(product,market) then
  raise exception 'Pilot product appears in the public checkout predicate';
 end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if public.wantiss_general_catalogue_state(market)->>'catalogue_enabled'<>'false'
   or public.wantiss_general_browse(market)<>'[]'
   or public.wantiss_general_storefront(market,business)<>'[]' then
  raise exception 'Unauthorized user discovered a pilot listing';
 end if;
 begin
  perform public.wantiss_general_buyer_media(outsider,market,product);
  raise exception 'Unauthorized image access';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.wantiss_general_cart_set(market,selected_sku,1,true);
  raise exception 'Unauthorized cart write';
 exception when invalid_parameter_value then null;
 end;
 -- A global catalogue opening may not expose listings stamped as pilot.
 update wantiss_import_private.settings set catalogue_enabled=true where singleton;
 if public.wantiss_general_storefront(market,business)<>'[]' then
  raise exception 'Global catalogue exposed a pilot product';
 end if;
 update wantiss_import_private.settings set catalogue_enabled=false where singleton;

 -- Public catalogue access for the opted-in merchant is still checkout-ineligible.
 update wantiss_import_private.general_catalogue_pilot_grants set public_catalogue=true
   where business_id=business and user_id=merchant and market_id=market;
 if public.wantiss_general_catalogue_state(market)->>'catalogue_enabled' is distinct from 'true'
   or public.wantiss_general_catalogue_state(market)->>'checkout_enabled' is distinct from 'false'
   or public.wantiss_general_catalogue_state(other_market)->>'catalogue_enabled' is distinct from 'false'
   or public.wantiss_general_browse(market)#>>'{0,id}' is distinct from product::text
   or public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or public.wantiss_general_buyer_media(outsider,market,product)#>>'{0,id}' is distinct from second_photo::text
   or wantiss_import_private.catalogue_visible(product,market) then
  raise exception 'Public storefront, market, media or checkout scope failed';
 end if;
 cart:=public.wantiss_general_cart_set(market,selected_sku,1,true);
 if cart#>>'{0,checkout_eligible}' is distinct from 'false' then
  raise exception 'Public browsing grant made a cart item payable';
 end if;
 update wantiss_import_private.general_catalogue set approved_review_id=null where id=product;
 if public.wantiss_general_storefront(market,business)<>'[]' then
  raise exception 'A review-only public grant admitted an unreviewed listing';
 end if;
 update wantiss_import_private.general_catalogue_pilot_grants set merchant_direct_publication=true
   where business_id=business and user_id=merchant and market_id=market;
 if public.wantiss_general_catalogue_state(market)->>'catalogue_enabled' is distinct from 'true'
   or public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or wantiss_import_private.catalogue_visible(product,market) then
  raise exception 'Direct-publication grant failed to expose the listing for browsing only';
 end if;
 update wantiss_import_private.general_catalogue set approved_review_id=review_id where id=product;
 update public.businesses set verification='pending' where id=business;
 if public.wantiss_general_storefront(market,business)#>>'{0,id}' is distinct from product::text
   or wantiss_import_private.catalogue_visible(product,market) then
  raise exception 'Business review blocked a scoped listing or admitted it to checkout';
 end if;
 update public.businesses set verification='restricted' where id=business;
 if public.wantiss_general_storefront(market,business)<>'[]' then
  raise exception 'Restricted business appeared in the public catalogue';
 end if;
 update public.businesses set verification='verified' where id=business;
 update wantiss_import_private.general_catalogue_pilot_grants set revoked_at=now()
   where business_id=business and user_id=merchant and market_id=market;
 if public.wantiss_general_storefront(market,business)<>'[]' or public.wantiss_general_cart(market)<>'[]' then
  raise exception 'Revoked public grant left a listing or cart item visible';
 end if;
 update wantiss_import_private.general_catalogue_pilot_grants
   set revoked_at=null,public_catalogue=false,merchant_direct_publication=false
   where business_id=business and user_id=merchant and market_id=market;

 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);
 update wantiss_import_private.general_catalogue_pilot_grants set revoked_at=now()
   where business_id=business and user_id=buyer;
 if public.wantiss_general_browse(market)<>'[]' or public.wantiss_general_cart(market)<>'[]' then
  raise exception 'Revoked buyer can see a listing or persisted cart';
 end if;
 update wantiss_import_private.general_catalogue_pilot_grants
   set revoked_at=null,created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour'
   where business_id=business and user_id=buyer;
 if public.wantiss_general_browse(market)<>'[]' then raise exception 'Expired buyer grant allowed'; end if;
 update wantiss_import_private.general_catalogue_pilot_grants set expires_at=now()+interval '1 hour'
   where business_id=business and user_id=buyer;

 perform set_config('request.jwt.claim.sub',merchant::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
 if not public.wantiss_general_withdraw(business,product) then raise exception 'Withdrawal failed'; end if;
 draft:=public.wantiss_general_get_draft(business,draft_id);
 revision:=public.wantiss_general_reopen_published(business,draft_id,(draft->>'revision')::bigint);
 draft:=public.wantiss_general_save_draft(business,draft_id,revision,'Updated fixture travel bag','Updated fixture',
  'USD',2300,null,4,'[]','Bags',market,250,true);
 perform public.wantiss_general_submit_product(business,draft_id,(draft->>'revision')::bigint);
 perform set_config('request.jwt.claim.sub',reviewer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 select id into strict review_id from wantiss_import_private.general_reviews
  where general_reviews.draft_id=(draft->>'id')::uuid and status='submitted';
 perform public.wantiss_general_admin_decide(review_id,'approved','Synthetic republication approval');
 perform set_config('request.jwt.claim.sub',merchant::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',merchant,'role','authenticated')::text,true);
 draft:=public.wantiss_general_get_draft(business,draft_id);
 if public.wantiss_general_publish(business,draft_id,(draft->>'revision')::bigint)<>product
   or not (select pilot_only from wantiss_import_private.general_catalogue where id=product) then
  raise exception 'Republished product lost its identity or pilot restriction';
 end if;
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);
 if public.wantiss_general_storefront(market,business)#>>'{0,title}' is distinct from 'Updated fixture travel bag' then
  raise exception 'Storefront did not read the republished listing';
 end if;
 update wantiss_import_private.general_catalogue_pilot_grants set revoked_at=now()
   where business_id=business and user_id=merchant;
 if public.wantiss_general_storefront(market,business)<>'[]' then raise exception 'Revoked merchant remains visible'; end if;
 if has_table_privilege('authenticated','wantiss_import_private.general_catalogue_pilot_grants','SELECT')
   or has_function_privilege('authenticated','public.wantiss_general_buyer_media(uuid,uuid,uuid)','EXECUTE')
   or has_function_privilege('anon','public.wantiss_general_storefront(uuid,uuid,integer,integer)','EXECUTE') then
  raise exception 'Pilot function or table grants are too broad';
 end if;
end
$test$;
select 'Restricted catalogue pilot rollback checks passed' as result;
rollback;
