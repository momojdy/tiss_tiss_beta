-- Rollback-only production-schema fixture. No provider calls, binary uploads, real charges or real merchant grants.
begin;
do $test$
declare b uuid:=gen_random_uuid(); b2 uuid:=gen_random_uuid(); u uuid; u2 uuid; a uuid; buyer uuid; market uuid; addr uuid:=gen_random_uuid(); d uuid; d2 uuid; rev bigint; r uuid; p uuid; p2 uuid; k uuid; k2 uuid; v jsonb; q jsonb; s jsonb; op uuid:=gen_random_uuid(); source jsonb;
begin
 if exists(select 1 from wantiss_import_private.general_drafts) or exists(select 1 from wantiss_import_private.general_catalogue) or exists(select 1 from wantiss_import_private.general_checkout_parents) then raise exception 'Pre-rollout only'; end if;
 select user_id into a from public.wantiss_admin_staff s join auth.users au on au.id=s.user_id where s.role='super_admin' and s.status='active' and au.email_confirmed_at is not null and (s.invitation_expires_at is null or s.invitation_expires_at>now()) and (s.invited_at is null or s.invitation_expires_at is null) limit 1;
 select id into u from auth.users where id<>a and wantiss_import_private.account_allowed(id) and exists(select 1 from public.profiles where id=auth.users.id) limit 1;
 select id into u2 from auth.users where id not in(a,u) and wantiss_import_private.account_allowed(id) and exists(select 1 from public.profiles where id=auth.users.id) limit 1;
 select id into buyer from auth.users where id not in(a,u,u2) and wantiss_import_private.account_allowed(id) and exists(select 1 from public.profiles where id=auth.users.id) limit 1;
 select market_id into market from public.wantiss_shopping_markets where country_code='PH' and is_listed limit 1;
 if a is null or u is null or u2 is null or buyer is null or market is null then raise exception 'Fixture identities or market missing'; end if;
 source:=wantiss_import_private.normalize_source('{"platform":"taobao","adapter":"taobao_v1","data":{"title":"原文","titleEn":"Original title","currency":"CNY","price":12.5,"originalPrice":20,"stockTotal":200,"stockCapped":true,"images":["https://img.alicdn.com/a.jpg","https://img.alicdn.com/a.jpg"],"variants":[{"skuId":"99","name":"Red","price":12.5,"stock":200},{"skuId":"99","name":"Duplicate"},{"skuId":"100","name":"Blue","price":14,"stock":0}]}}'::jsonb);
 if source->>'price_cny'<>'12.5' or source->>'original_price_cny'<>'20' or jsonb_array_length(source->'gallery')<>1 or jsonb_array_length(source->'skus')<>2 or not (source->'warnings' ? 'description_missing') or not (source->'warnings' ? 'sku_identity_incomplete') then raise exception 'Taobao normalization incorrect'; end if;
 source:=wantiss_import_private.normalize_source('{"platform":"1688","adapter":"1688_primary_v1","data":{"title":"原文","priceMin":3,"priceMax":7,"quantityPrices":[{"min":2,"price":7},{"min":100,"price":3}],"minOrderQuantity":2,"unitWeightKg":0.25,"descriptionText":"Supplier text","skus":[{"skuId":"A","specId":"S","price":7,"promotionPrice":6,"stock":5}]}}');
 if source->>'minimum_order'<>'2' or source->>'weight_kg'<>'0.25' or source->>'description_original'<>'Supplier text' or source#>>'{skus,0,promotional_price_cny}'<>'6' or jsonb_array_length(source->'tiers')<>2 then raise exception '1688 primary normalization incorrect'; end if;
 source:=wantiss_import_private.normalize_source('{"platform":"1688","adapter":"1688_fallback_v1","data":{"title":"原文","priceCny":9,"minOrder":3,"weightKgMin":0.1,"weightKgMax":0.4,"skus":[{"skuId":"B","variant":"Blue","priceCny":9,"discountPriceCny":8,"stock":7}]}}');
 if source#>>'{skus,0,price_cny}'<>'9' or source#>>'{skus,0,promotional_price_cny}'<>'8' or source->>'minimum_order'<>'3' or source->>'weight_max_kg'<>'0.4' then raise exception '1688 fallback normalization incorrect'; end if;
 insert into public.businesses(id,name,verification,vendor_id,address,city,country) values(b,'General rollback seller one','verified','G48-ROLLBACK-'||b::text,'Fixture only','Manila','Philippines'),(b2,'General rollback seller two','verified','G48-ROLLBACK-'||b2::text,'Fixture only','Manila','Philippines');
 insert into public.business_members(business_id,user_id,role) values(b,u,'owner'),(b2,u2,'owner');
 perform set_config('request.jwt.claim.sub',u::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform public.activate_feature(b,'general');
 v:=public.wantiss_general_create_manual(b,op);d:=(v->>'id')::uuid;
 if (public.wantiss_general_create_manual(b,op)->>'id')::uuid<>d then raise exception 'Manual replay incorrect'; end if;
 if exists(select 1 from wantiss_import_private.access where business_id=b) then raise exception 'Manual draft requires importer'; end if;
 begin perform public.wantiss_general_get_draft(b2,d);raise exception 'Cross tenant accessed';exception when insufficient_privilege then null;end;
 begin perform public.wantiss_general_submit_product(b,d,1);raise exception 'Incomplete listing submitted';exception when invalid_parameter_value then null;end;
 v:=public.wantiss_general_save_draft(b,d,1,'Shirt','Fixture product description','USD',2000,2500,5,'[]','Clothes',market,250,true);rev:=(v->>'revision')::bigint;
 begin perform public.wantiss_general_save_draft(b,d,1,'Stale','Stale','USD',1,null,1,'[]','Test',market,null,true);raise exception 'Stale revision accepted';exception when serialization_failure then null;end;
 -- A trusted media fixture represents a completed server-side upload; no actual storage content is written.
 insert into wantiss_import_private.general_media(draft_id,operation_key,actor_id,object_path,bytes,sha256,width,height,state) values(d,gen_random_uuid(),u,'rollback/'||d||'.jpg',100,repeat('a',64),100,100,'ready');
 v:=public.wantiss_general_submit_product(b,d,rev);
 if v->>'status'<>'submitted' then raise exception 'Submission wrong';end if;
 r:=(select id from wantiss_import_private.general_reviews where draft_id=d);
 begin perform public.wantiss_general_admin_decide(r,'approved','Fixture');raise exception 'Merchant moderated self';exception when insufficient_privilege then null;end;
 perform public.wantiss_general_set_delivery_area(b,market,'USD','Metro Manila','Manila',300,true);
 perform set_config('request.jwt.claim.sub',u2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u2,'role','authenticated')::text,true);
 perform public.activate_feature(b2,'general');v:=public.wantiss_general_create_manual(b2,gen_random_uuid());d2:=(v->>'id')::uuid;
 v:=public.wantiss_general_save_draft(b2,d2,1,'Bag','Fixture product description','USD',3000,null,6,'[]','Bags',market,null,true);
 insert into wantiss_import_private.general_media(draft_id,operation_key,actor_id,object_path,bytes,sha256,width,height,state) values(d2,gen_random_uuid(),u2,'rollback/'||d2||'.jpg',100,repeat('b',64),100,100,'ready');
 perform public.wantiss_general_submit_product(b2,d2,(v->>'revision')::bigint);
 perform public.wantiss_general_set_store_pickup(b2,market,true);
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 if jsonb_array_length(public.wantiss_general_admin_review_queue())<>2 then raise exception 'Moderation queue incorrect'; end if;
 perform public.wantiss_general_admin_decide(r,'approved','Rollback product review');
 perform public.wantiss_general_admin_decide((select id from wantiss_import_private.general_reviews where draft_id=d2),'approved','Rollback product review');
 perform set_config('request.jwt.claim.sub',u::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 rev:=(select revision from wantiss_import_private.general_drafts where id=d);
 begin perform public.wantiss_general_publish(b,d,rev);raise exception 'Publication while disabled';exception when object_not_in_prerequisite_state then null;end;
 update wantiss_import_private.settings set catalogue_enabled=true where singleton;
 p:=public.wantiss_general_publish(b,d,rev);
 perform set_config('request.jwt.claim.sub',u2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u2,'role','authenticated')::text,true);
 p2:=public.wantiss_general_publish(b2,d2,(select revision from wantiss_import_private.general_drafts where id=d2));
 select id into k from wantiss_import_private.general_catalogue_skus where product_id=p;
 select id into k2 from wantiss_import_private.general_catalogue_skus where product_id=p2;
 perform set_config('request.jwt.claim.sub',buyer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);
 v:=public.wantiss_general_browse(market);if jsonb_array_length(v)<>2 or v::text like '%source_facts%' or v::text like '%source_sku_id%' or v::text like '%rollback/%' then raise exception 'Buyer projection leaked private data or missing listings';end if;
 begin perform public.wantiss_general_cart_quote(market,jsonb_build_array(jsonb_build_object('business_id',b2,'items',jsonb_build_array(jsonb_build_object('sku_id',k2,'quantity',1)),'fulfillment_method','store_pickup')));raise exception 'Checkout not gated';exception when object_not_in_prerequisite_state then null;end;
 insert into public.user_addresses(id,user_id,recipient_name,phone_number,country,department,city,street_address) values(addr,buyer,'Fixture only','0000000000','Philippines','Metro Manila','Manila','Fixture only');
 insert into wantiss_import_private.general_market_order_policy(market_id,tax_bps,tax_base,return_window_days,acceptance_window_minutes,shipping_mode,checkout_ready) values(market,0,'products',7,60,'merchant',true);
 update wantiss_import_private.settings set checkout_enabled=true where singleton;
 q:=public.wantiss_general_cart_quote(market,jsonb_build_array(
 jsonb_build_object('business_id',b,'items',jsonb_build_array(jsonb_build_object('sku_id',k,'quantity',1)),'fulfillment_method','delivery','address_id',addr),
 jsonb_build_object('business_id',b2,'items',jsonb_build_array(jsonb_build_object('sku_id',k2,'quantity',1)),'fulfillment_method','store_pickup')));
 if (q->>'subtotal_minor')::bigint<>5000 or (q->>'shipping_minor')::bigint<>300 or (q->>'total_minor')::bigint<>5300 or jsonb_array_length(q->'merchants')<>2 then raise exception 'Multi merchant quote incorrect: %',q;end if;
 s:=wantiss_import_private.general_order_totals(5000,300,0,1000);
 if s->>'commission_minor'<>'500' or s->>'merchant_net_minor'<>'4800' then raise exception 'Commission on product subtotal incorrect';end if;
 begin perform public.wantiss_general_cart_quote(market,jsonb_build_array(jsonb_build_object('business_id',b2,'items',jsonb_build_array(jsonb_build_object('sku_id',k2,'quantity',1)),'fulfillment_method','wantiss_collection')));raise exception 'Unopened collection center quoted';exception when object_not_in_prerequisite_state then null;end;
 begin perform public.wantiss_general_cart_quote(market,jsonb_build_array(jsonb_build_object('business_id',b,'items',jsonb_build_array(jsonb_build_object('sku_id',k,'quantity',999)),'fulfillment_method','delivery','address_id',addr)));raise exception 'Overstock quoted';exception when invalid_parameter_value then null;end;
 if has_function_privilege('authenticated','public.wantiss_general_media_admit(uuid,uuid,uuid,uuid,text,integer,text,integer,integer)','execute') or has_table_privilege('authenticated','wantiss_import_private.general_drafts','SELECT') or has_function_privilege('anon','public.wantiss_general_browse(uuid,integer,integer)','execute') then raise exception 'Unsafe grants';end if;
end $test$;
rollback;
select (select not applications_enabled and not imports_enabled and not billing_enabled and not catalogue_enabled and not checkout_enabled and not pilot_enabled from wantiss_import_private.settings where singleton)
 and not exists(select 1 from wantiss_import_private.general_drafts) and not exists(select 1 from wantiss_import_private.general_catalogue)
 and not exists(select 1 from wantiss_import_private.general_checkout_parents) and not exists(select 1 from wantiss_import_private.general_media)
 and not exists(select 1 from public.businesses where vendor_id like 'G48-ROLLBACK-%') as phase4_to8_assertions_passed_and_rolled_back;
