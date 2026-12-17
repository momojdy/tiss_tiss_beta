-- Saved Apify shop results can contain opaque Taobao IDs. The General link
-- importer continues to use numeric IDs. These references stay merchant-private.
alter table wantiss_import_private.merchant_manager_sources
  drop constraint merchant_manager_sources_product_id_check,
  add constraint merchant_manager_sources_product_id_check check (
    product_id ~ '^[0-9]{1,32}$'
    or (platform='taobao' and product_id ~ '^0000[A-Za-z0-9_-]{43}$')
  );

create or replace function public.wantiss_merchant_manager_stage_apify(
  p_access text,p_resource text,p_business uuid,p_key uuid,p_fields jsonb,p_snapshot jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  source_platform text:=p_snapshot->>'platform';
  source_id text:=coalesce(p_snapshot->>'source_product_id','');
  shop_listing boolean:=coalesce(source_platform='taobao' and source_id ~ '^0000[A-Za-z0-9_-]{43}$',false);
  facts jsonb;
  created jsonb;
  reference jsonb:='{}'::jsonb;
begin
  if not exists (
    select 1 from wantiss_import_private.merchant_manager_sessions s where access_hash=p_access and resource=p_resource
      and access_expires_at>now() and expires_at>now() and revoked_at is null
      and wantiss_import_private.merchant_manager_allowed(s.user_id,p_business)
  ) then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  if p_snapshot is null or coalesce(source_platform,'') not in ('taobao','1688')
     or (not shop_listing and source_id !~ '^[0-9]{1,32}$')
     or jsonb_typeof(p_snapshot->'data') is distinct from 'object' or octet_length(p_snapshot::text)>1900000 then
    raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
  end if;

  facts:=wantiss_import_private.normalize_source(p_snapshot)
    || jsonb_build_object('provider_extracted_at',left(p_snapshot#>>'{data,scrapedAt}',64));
  if shop_listing then
    if p_snapshot->>'adapter' is distinct from 'taobao_v1'
       or p_snapshot#>>'{data,itemId}' is distinct from source_id
       or p_snapshot#>'{data,details}' is distinct from 'true'::jsonb
       or coalesce(p_snapshot#>>'{data,shopId}','') !~ '^[0-9]{1,32}$'
       or coalesce(p_snapshot#>>'{data,url}','') !~ '^https://[^[:space:]]+$' then
      raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
    end if;
    facts:=facts||jsonb_build_object(
      'supplier_shop_id',p_snapshot#>>'{data,shopId}',
      'supplier_shop_name',left(p_snapshot#>>'{data,shopName}',200),
      'supplier_product_url',left(p_snapshot#>>'{data,url}',4096));
  else
    reference:=jsonb_build_object('source',jsonb_build_object('platform',source_platform,'product_id',source_id));
  end if;

  created:=public.wantiss_merchant_manager_tool(p_access,p_resource,'create_product_draft',p_business,p_key,
    jsonb_build_object('title',coalesce(nullif(facts->>'title_en',''),facts->>'title_original'),
      'description',coalesce(facts->>'description_original',''))
    || (coalesce(p_fields,'{}'::jsonb)-'source') || reference
    || jsonb_build_object('apify_record_hash',encode(sha256(convert_to(p_snapshot::text,'UTF8')),'hex')));
  if shop_listing then
    insert into wantiss_import_private.merchant_manager_sources(
      draft_id,business_id,platform,product_id,apify_snapshot,apify_recorded_at
    ) values((created->>'draft_id')::uuid,p_business,source_platform,source_id,facts,now())
    on conflict(draft_id) do nothing;
  else
    update wantiss_import_private.merchant_manager_sources
      set apify_snapshot=facts,apify_recorded_at=now()
      where draft_id=(created->>'draft_id')::uuid and business_id=p_business and apify_snapshot is null;
  end if;
  return created||jsonb_build_object('supplier_warnings',facts->'warnings',
    'supplier_currency',facts->'currency','supplier_price',facts->'price_cny',
    'supplier_minimum_price',facts->'price_min_cny','supplier_maximum_price',facts->'price_max_cny');
end $$;
