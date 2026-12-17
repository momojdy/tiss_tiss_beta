create table wantiss_import_private.merchant_manager_configuration (
  singleton boolean primary key default true check(singleton),
  consent_url text not null check(consent_url ~ '^https://[^[:space:]]+$')
);
create table wantiss_import_private.merchant_manager_assertions (
  assertion_hash text primary key,
  expires_at timestamptz not null
);
create index merchant_manager_assertions_expiry on wantiss_import_private.merchant_manager_assertions(expires_at);
alter table wantiss_import_private.merchant_manager_configuration enable row level security;
alter table wantiss_import_private.merchant_manager_assertions enable row level security;
revoke all on wantiss_import_private.merchant_manager_configuration,
  wantiss_import_private.merchant_manager_assertions from public,anon,authenticated,service_role;

alter table wantiss_import_private.merchant_manager_sources
  add column apify_snapshot jsonb,
  add column apify_recorded_at timestamptz;

create function public.wantiss_merchant_manager_configuration()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('consent_url',consent_url) from wantiss_import_private.merchant_manager_configuration where singleton
$$;

create function public.wantiss_merchant_manager_use_assertion(p_hash text,p_expires timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if coalesce(p_hash,'') !~ '^[A-Za-z0-9_-]{43}$' or p_expires is null
    or p_expires<=now() or p_expires>now()+interval '5 minutes' then
    return false;
  end if;
  delete from wantiss_import_private.merchant_manager_assertions where expires_at<=now();
  insert into wantiss_import_private.merchant_manager_assertions(assertion_hash,expires_at)
  values(p_hash,p_expires) on conflict do nothing;
  return found;
end $$;

create function public.wantiss_merchant_manager_stage_apify(
  p_access text,p_resource text,p_business uuid,p_key uuid,p_fields jsonb,p_snapshot jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  source_platform text:=p_snapshot->>'platform';
  source_id text:=p_snapshot->>'source_product_id';
  facts jsonb;
  created jsonb;
begin
  if not exists (
    select 1 from wantiss_import_private.merchant_manager_sessions s where access_hash=p_access and resource=p_resource
      and access_expires_at>now() and expires_at>now() and revoked_at is null
      and wantiss_import_private.merchant_manager_allowed(s.user_id,p_business)
  ) then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  if p_snapshot is null or source_platform not in ('taobao','1688') or coalesce(source_id,'') !~ '^[0-9]{1,32}$'
    or jsonb_typeof(p_snapshot->'data')<>'object' or octet_length(p_snapshot::text)>1900000 then
    raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
  end if;
  facts:=wantiss_import_private.normalize_source(p_snapshot)
    || jsonb_build_object('provider_extracted_at',left(p_snapshot#>>'{data,scrapedAt}',64));
  created:=public.wantiss_merchant_manager_tool(p_access,p_resource,'create_product_draft',p_business,p_key,
    jsonb_build_object('title',coalesce(nullif(facts->>'title_en',''),facts->>'title_original'),
      'description',coalesce(facts->>'description_original',''))
    || p_fields || jsonb_build_object('source',jsonb_build_object('platform',source_platform,'product_id',source_id),
      'apify_record_hash',encode(sha256(convert_to(p_snapshot::text,'UTF8')),'hex')));
  update wantiss_import_private.merchant_manager_sources
    set apify_snapshot=facts,apify_recorded_at=now()
    where draft_id=(created->>'draft_id')::uuid and business_id=p_business and apify_snapshot is null;
  return created||jsonb_build_object('supplier_warnings',facts->'warnings',
    'supplier_currency',facts->'currency','supplier_price',facts->'price_cny',
    'supplier_minimum_price',facts->'price_min_cny','supplier_maximum_price',facts->'price_max_cny');
end $$;

create function public.wantiss_merchant_manager_storefront(p_access text,p_resource text,p_business uuid,p_market uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  select s.user_id into actor from wantiss_import_private.merchant_manager_sessions s
  where access_hash=p_access and resource=p_resource and access_expires_at>now() and expires_at>now() and revoked_at is null;
  if actor is null or p_business is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business) then
    raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
  end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
  return public.wantiss_general_storefront(p_market,p_business,p_offset,30);
end $$;

create function public.wantiss_merchant_manager_source_facts(p_access text,p_resource text,p_business uuid,p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not exists (
    select 1 from wantiss_import_private.merchant_manager_sessions s where access_hash=p_access and resource=p_resource
      and access_expires_at>now() and expires_at>now() and revoked_at is null
      and wantiss_import_private.merchant_manager_allowed(s.user_id,p_business)
  ) then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  return (select jsonb_build_object('platform',platform,'product_id',product_id,'recorded_at',apify_recorded_at,'facts',apify_snapshot)
    from wantiss_import_private.merchant_manager_sources where business_id=p_business and draft_id=p_draft);
end $$;

revoke all on function public.wantiss_merchant_manager_configuration(),
  public.wantiss_merchant_manager_use_assertion(text,timestamptz),
  public.wantiss_merchant_manager_stage_apify(text,text,uuid,uuid,jsonb,jsonb),
  public.wantiss_merchant_manager_storefront(text,text,uuid,uuid,integer),
  public.wantiss_merchant_manager_source_facts(text,text,uuid,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_merchant_manager_configuration(),
  public.wantiss_merchant_manager_use_assertion(text,timestamptz),
  public.wantiss_merchant_manager_stage_apify(text,text,uuid,uuid,jsonb,jsonb),
  public.wantiss_merchant_manager_storefront(text,text,uuid,uuid,integer),
  public.wantiss_merchant_manager_source_facts(text,text,uuid,uuid)
  to service_role;
