-- A merchant authorized for direct publication may also be authorized for public browsing.
alter table wantiss_import_private.general_catalogue_pilot_grants
  drop constraint catalogue_public_requires_moderation,
  add constraint catalogue_public_requires_publish
    check (not public_catalogue or capability='publish');

create function wantiss_import_private.catalogue_public_grant(p_business uuid,p_market uuid,p_reviewed boolean)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market
      and g.public_catalogue and g.revoked_at is null and g.expires_at>now()
      and (p_reviewed or g.merchant_direct_publication)
      and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
  )
$$;
revoke all on function wantiss_import_private.catalogue_public_grant(uuid,uuid,boolean)
  from public,anon,authenticated,service_role;

create or replace function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=c.market_id
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.market_id=p_market and c.status='published'
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only then
        wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        or (
          p_actor is not null and wantiss_import_private.account_allowed(p_actor)
          and b.verification='verified'
          and wantiss_import_private.catalogue_public_grant(b.id,p_market,exists (
            select 1 from wantiss_import_private.general_reviews r
            where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
          ))
        )
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;

create or replace function public.wantiss_general_catalogue_state(p_market_id uuid)
returns jsonb language plpgsql security definer stable set search_path='' as $$
declare
  actor uuid:=auth.uid();
  market_listed boolean;
begin
  if not wantiss_import_private.account_allowed(actor) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
    into market_listed;
  return (
    select jsonb_build_object(
      'catalogue_enabled', market_listed and (s.catalogue_enabled or exists (
        select 1 from wantiss_import_private.general_catalogue_pilot_grants g
        where g.market_id=p_market_id and g.user_id=actor
          and wantiss_import_private.catalogue_pilot_can_browse(g.business_id,p_market_id,actor)
      ) or exists (
        select 1 from wantiss_import_private.general_catalogue c
        where c.market_id=p_market_id and c.status='published' and c.pilot_only
          and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
      )),
      'checkout_enabled', s.catalogue_enabled and s.checkout_enabled and exists (
        select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready
      ),
      'wallet_enabled', s.general_wallet_enabled, 'card_enabled', s.general_card_enabled
    ) from wantiss_import_private.settings s where s.singleton
  );
end $$;

drop function wantiss_import_private.catalogue_public_grant(uuid,uuid);

-- Use the same publication policy for the connector and Business Space.
create or replace function public.wantiss_merchant_manager_tool(
  p_access text,p_resource text,p_operation text,p_business uuid,p_key uuid,p jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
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
end $$;
