CREATE OR REPLACE FUNCTION public.wantiss_general_get_draft(p_business_id uuid, p_draft_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'listing_markets',public.wantiss_general_listing_markets(p_business_id,p_draft_id),
 'requires_specific_category',d.platform is null and d.job_id is null and not exists(
  select 1 from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id and s.business_id=d.business_id),
 'pending_photos',(select count(*) from wantiss_import_private.general_media where draft_id=d.id and state='reserved'),
 'stored_sources',coalesce((select jsonb_object_agg(m.source_url,m.id) from wantiss_import_private.general_media m
  where m.draft_id=d.id and m.state='ready' and m.source_url is not null),'{}'::jsonb),
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()),
 'merchant_direct_publication',wantiss_import_private.catalogue_pilot_can_publish_directly(p_business_id,d.market_id,auth.uid()),
 'photo_upload_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid())
   or (d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(auth.uid(),p_business_id)),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',coalesce(pool.inventory,k.inventory),'active',k.active,'inventory_pool_id',k.inventory_pool_id)) from wantiss_import_private.general_catalogue_skus k left join wantiss_import_private.general_catalogue_skus pool on pool.product_id=k.product_id and pool.id=k.inventory_pool_id join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_merchant_manager_tool(p_access text, p_resource text, p_operation text, p_business uuid, p_key uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid;
  digest bytea;
  previous wantiss_import_private.merchant_manager_operations%rowtype;
  draft uuid;
  draft_row wantiss_import_private.general_drafts%rowtype;
  source_platform text;
  source_product text;
  product uuid;
  result jsonb;
begin
  select user_id into actor from wantiss_import_private.merchant_manager_sessions
  where access_hash=p_access and resource=p_resource and access_expires_at>now() and expires_at>now() and revoked_at is null;
  if actor is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business) then
    raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
  end if;
  if p_operation='get_authenticated_merchant' then return jsonb_build_object('user_id',actor); end if;
  if p_operation='list_my_businesses' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'verification',b.verification) order by b.id)
      from public.businesses b where wantiss_import_private.merchant_manager_allowed(actor,b.id)),'[]'::jsonb);
  end if;
  if p_business is null then raise exception 'BUSINESS_REQUIRED' using errcode='22023'; end if;

  -- Preserve the ownership and moderation checks inside the existing General RPCs.
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);

  if p_operation='list_product_categories' then
    return coalesce((select jsonb_agg(x.category order by x.category) from
      (select distinct category from wantiss_import_private.general_drafts
       where business_id=p_business and category is not null limit 100) x),'[]'::jsonb);
  elsif p_operation='list_markets' then
    return public.wantiss_general_markets();
  elsif p_operation='list_my_general_products' then
    return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc,x.id) from (
      select d.id,d.title,d.status,d.revision,d.updated_at,c.id as product_id,c.status as publication_status
      from wantiss_import_private.general_drafts d
      left join wantiss_import_private.general_catalogue c on c.draft_id=d.id
      where d.business_id=p_business and (nullif(p->>'query','') is null or position(lower(p->>'query') in lower(d.title))>0)
      order by d.updated_at desc,d.id
      limit 30 offset least(greatest(coalesce((p->>'offset')::integer,0),0),3000)
    ) x),'[]'::jsonb);
  end if;

  source_platform:=p#>>'{source,platform}';
  source_product:=p#>>'{source,product_id}';
  if source_platform is not null or source_product is not null then
    if coalesce(source_platform,'') not in ('taobao','1688') or coalesce(source_product,'') !~ '^[0-9]{1,32}$' then
      raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
    end if;
  end if;

  if p_operation='find_supplier_duplicate' then
    return jsonb_build_object('draft_id',(select id from wantiss_import_private.general_drafts d
      where d.business_id=p_business and (
        (d.platform=source_platform and d.source_product_id=source_product) or exists (
          select 1 from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id
            and s.platform=source_platform and s.product_id=source_product))
      order by d.id limit 1));
  end if;

  draft:=(p->>'draft_id')::uuid;
  if p_operation='media_actor' then
    if not exists (select 1 from wantiss_import_private.general_drafts where id=draft and business_id=p_business) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    return jsonb_build_object('actor',actor);
  end if;
  if p_operation='get_product_draft' then
    return public.wantiss_general_get_draft(p_business,draft)||jsonb_build_object('supplier_reference',(
      select jsonb_build_object('platform',s.platform,'product_id',s.product_id)
      from wantiss_import_private.merchant_manager_sources s where s.draft_id=draft and s.business_id=p_business
    ));
  end if;

  if p_key is null or octet_length(p::text)>262144 then raise exception 'INVALID_OPERATION' using errcode='22023'; end if;
  perform 1 from public.businesses where id=p_business for update;
  digest:=sha256(convert_to(p::text,'UTF8'));
  select * into previous from wantiss_import_private.merchant_manager_operations
    where user_id=actor and business_id=p_business and operation_key=p_key;
  if found then
    if previous.request_hash is distinct from digest or previous.operation<>p_operation then
      raise exception 'MANAGER_IDEMPOTENCY_CONFLICT' using errcode='22023';
    end if;
    return previous.result;
  end if;

  case p_operation
  when 'create_product_draft','update_product_draft' then
    if source_platform is not null and exists (
      select 1 from wantiss_import_private.general_drafts d where d.business_id=p_business and d.id is distinct from draft
        and d.platform=source_platform and d.source_product_id=source_product
    ) then raise exception 'SUPPLIER_DUPLICATE' using errcode='23505'; end if;
    if p_operation='create_product_draft' then
      draft:=(public.wantiss_general_create_manual(p_business,p_key)->>'id')::uuid;
    end if;
    select * into strict draft_row from wantiss_import_private.general_drafts
      where id=draft and business_id=p_business for update;
    result:=public.wantiss_general_save_draft(p_business,draft,
      case when p_operation='create_product_draft' then draft_row.revision else (p->>'revision')::bigint end,
      case when p?'title' then p->>'title' else draft_row.title end,
      case when p?'description' then p->>'description' else draft_row.description end,
      case when p?'currency' then p->>'currency' else draft_row.currency end,
      case when p?'retail_price_minor' then (p->>'retail_price_minor')::bigint else draft_row.price_minor end,
      case when p?'compare_at_minor' then (p->>'compare_at_minor')::bigint else draft_row.compare_at_minor end,
      case when p?'stock' then (p->>'stock')::integer else draft_row.stock end,
      case when p?'variants' then p->'variants' else draft_row.sku_rows end,
      case when p?'category' then p->>'category' else draft_row.category end,
      case when p?'market_id' then (p->>'market_id')::uuid else draft_row.market_id end,
      case when p?'weight_grams' then (p->>'weight_grams')::integer else draft_row.weight_grams end,
      case when p?'rights_confirmed' then (p->>'rights_confirmed')::boolean else draft_row.rights_confirmed end);
    if source_platform is not null then
      insert into wantiss_import_private.merchant_manager_sources(draft_id,business_id,platform,product_id)
      values(draft,p_business,source_platform,source_product)
      on conflict(draft_id) do update set platform=excluded.platform,product_id=excluded.product_id;
    end if;
    if p?'additional_market_ids' then
      if jsonb_typeof(p->'additional_market_ids') is distinct from 'array' then
        raise exception 'GENERAL_INVALID_MARKET_SELECTION' using errcode='22023';
      end if;
      result:=result||jsonb_build_object('revision',public.wantiss_general_set_listing_markets(
        p_business,draft,(result->>'revision')::bigint,array(select jsonb_array_elements_text(p->'additional_market_ids')::uuid)));
    end if;
    result:=jsonb_build_object('draft_id',draft,'revision',result->'revision','status',result->'status');
  when 'order_product_photos' then
    result:=jsonb_build_object('revision',public.wantiss_general_order_media(
      p_business,draft,(p->>'revision')::bigint,array(select jsonb_array_elements_text(p->'photo_ids')::uuid)));
  when 'submit_product_for_review' then
    result:=public.wantiss_general_submit_product(p_business,draft,(p->>'revision')::bigint);
    result:=jsonb_build_object('draft_id',draft,'status',result->'status','revision',result->'revision');
  when 'publish_approved_product' then
    result:=jsonb_build_object('product_id',public.wantiss_general_publish(p_business,draft,(p->>'revision')::bigint));
  when 'request_product_withdrawal' then
    result:=(select jsonb_build_object('product_id',c.id,'revision',d.revision,'status','pending')
      from wantiss_import_private.general_catalogue c join wantiss_import_private.general_drafts d on d.id=c.draft_id
      where c.id=(p->>'product_id')::uuid and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor));
    if result is null then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  when 'set_store_pickup' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_store_pickup(
      p_business,(p->>'market_id')::uuid,(p->>'enabled')::boolean));
  when 'set_delivery_area' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_delivery_area(
      p_business,(p->>'market_id')::uuid,p->>'currency',p->>'department',p->>'city',
      (p->>'fee_minor')::bigint,(p->>'enabled')::boolean));
  when 'update_published_inventory','set_merchant_discount' then
    product:=(p->>'product_id')::uuid;
    if not exists (select 1 from wantiss_import_private.general_catalogue c
      where c.id=product and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor)) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    if p_operation='update_published_inventory' then
      perform public.wantiss_general_update_inventory(product,(p->>'sku_id')::uuid,(p->>'stock')::integer);
      result:=jsonb_build_object('stock',(p->>'stock')::integer);
    else
      result:=jsonb_build_object('promotion_id',public.wantiss_general_set_promotion(
        product,'merchant',p->>'kind',(p->>'value')::bigint,(p->>'starts_at')::timestamptz,
        (p->>'ends_at')::timestamptz,p->>'reason'));
    end if;
  else raise exception 'UNKNOWN_MANAGER_OPERATION' using errcode='22023';
  end case;
  insert into wantiss_import_private.merchant_manager_operations(user_id,business_id,operation_key,operation,request_hash,result)
  values(actor,p_business,p_key,p_operation,digest,result);
  return result;
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_publish(p_business_id uuid, p_draft_id uuid, p_revision bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  draft wantiss_import_private.general_drafts%rowtype;
  product wantiss_import_private.general_catalogue%rowtype;
  prior_review uuid;
  product_id uuid;
  is_pilot boolean;
  direct_publication boolean;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into draft from wantiss_import_private.general_drafts
   where id=p_draft_id and business_id=p_business_id for update;
  if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  if not wantiss_import_private.catalogue_publication_allowed(p_business_id,draft.market_id,draft.id,auth.uid()) then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000';
  end if;

  direct_publication := wantiss_import_private.catalogue_pilot_can_publish_directly(
    p_business_id,draft.market_id,auth.uid()
  );
  select * into product from wantiss_import_private.general_catalogue where draft_id=draft.id for update;
  if product.status='suspended' or draft.status='rejected' then
    raise exception 'GENERAL_PUBLICATION_RESTRICTED' using errcode='42501';
  end if;
  if draft.status='published' and product.status='published' then return product.id; end if;
  if not direct_publication and draft.status<>'approved' then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  if draft.revision is distinct from p_revision or draft.status not in ('draft','submitted','approved')
    or (product.id is not null and product.status<>'withdrawn') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  -- Pending verification is allowed by general_member. The market grant, review,
  -- rights, complete inventory and active owner checks still apply.
  if draft.rights_confirmed is not true then raise exception 'GENERAL_PHOTO_RIGHTS_REQUIRED' using errcode='22023'; end if;
  if exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='reserved') then
    raise exception 'GENERAL_UPLOAD_IN_PROGRESS' using errcode='55000';
  end if;
  if not exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='ready') then
    raise exception 'GENERAL_PHOTO_REQUIRED' using errcode='22023';
  end if;
  if btrim(draft.title)='' or btrim(draft.description)='' or draft.category is null
    or draft.currency is null or draft.price_minor is null or draft.market_id is null or not draft.rights_confirmed
    or not exists(select 1 from public.wantiss_shopping_markets where market_id=draft.market_id and is_listed)
    or not exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='ready')
    or exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='reserved')
    or (jsonb_array_length(draft.sku_rows)=0 and draft.stock is null)
    or exists(select 1 from jsonb_array_elements(draft.sku_rows) sku where sku->>'price_minor' is null or sku->>'stock' is null) then
    raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023';
  end if;
  if draft.status='approved' then
    select id into prior_review from wantiss_import_private.general_reviews
    where draft_id=draft.id and review_revision=draft.revision-1 and status='approved';
  end if;
  if not direct_publication and prior_review is null then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  is_pilot := direct_publication or exists(select 1 from wantiss_import_private.general_catalogue_pilot_grants
    where business_id=p_business_id and capability='publish');

  if product.id is not null then
    product_id:=product.id;
    update wantiss_import_private.general_catalogue_skus set active=false where general_catalogue_skus.product_id=product.id;
    delete from wantiss_import_private.general_catalogue_media where general_catalogue_media.product_id=product.id;
    update wantiss_import_private.general_catalogue
    set pilot_only=pilot_only or is_pilot,approved_review_id=prior_review,market_id=draft.market_id,
      title=draft.title,description=draft.description,category=draft.category,currency=draft.currency,
      price_minor=draft.price_minor,compare_at_minor=draft.compare_at_minor,weight_grams=draft.weight_grams,
      status='published',published_at=now(),updated_at=now()
    where id=product.id;
  else
    insert into wantiss_import_private.general_catalogue(
      business_id,draft_id,approved_review_id,market_id,title,description,category,currency,
      price_minor,compare_at_minor,weight_grams,pilot_only
    ) values (
      draft.business_id,draft.id,prior_review,draft.market_id,draft.title,draft.description,draft.category,draft.currency,
      draft.price_minor,draft.compare_at_minor,draft.weight_grams,is_pilot
    ) returning id into product_id;
  end if;

  if jsonb_array_length(draft.sku_rows)=0 then
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    values(gen_random_uuid(),product_id,'Standard',draft.price_minor,draft.stock);
  else
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    select gen_random_uuid(),product_id,sku->>'name',(sku->>'price_minor')::bigint,(sku->>'stock')::integer
      from jsonb_array_elements(draft.sku_rows) sku;
  end if;
  insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position)
  select product_id,id,row_number() over(order by array_position(draft.photo_order,id),created_at,id)
  from wantiss_import_private.general_media where draft_id=draft.id and state='ready';
  update wantiss_import_private.general_reviews set status='withdrawn',decided_at=now()
    where draft_id=draft.id and status='submitted';
  update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=draft.id;
  return product_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_save_product(p_business_id uuid, p_draft_id uuid, p_revision bigint, p_title text, p_description text, p_currency text, p_price_minor bigint, p_compare_at_minor bigint, p_stock integer, p_skus jsonb, p_category text, p_market_id uuid, p_weight_grams integer, p_rights_confirmed boolean, p_additional_market_ids uuid[])
returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved jsonb; rev bigint;
begin
 saved:=public.wantiss_general_save_draft(p_business_id,p_draft_id,p_revision,p_title,p_description,p_currency,
  p_price_minor,p_compare_at_minor,p_stock,p_skus,p_category,p_market_id,p_weight_grams,p_rights_confirmed);
 if p_additional_market_ids is not null then
  rev:=public.wantiss_general_set_listing_markets(p_business_id,p_draft_id,(saved->>'revision')::bigint,p_additional_market_ids);
 end if;
 return public.wantiss_general_get_draft(p_business_id,p_draft_id);
end $$;
revoke all on function public.wantiss_general_save_product(uuid,uuid,bigint,text,text,text,bigint,bigint,integer,jsonb,text,uuid,integer,boolean,uuid[]) from public,anon;
grant execute on function public.wantiss_general_save_product(uuid,uuid,bigint,text,text,text,bigint,bigint,integer,jsonb,text,uuid,integer,boolean,uuid[]) to authenticated;
