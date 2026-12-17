-- Founder-approved plan catalogue. Published price terms are live, payment purchase remains independently gated.
-- A new version is required for a price change; already contracted versions are immutable.
create unique index import_one_available_plan_version on wantiss_import_private.plan_versions(plan_code) where available;
create table wantiss_import_private.plan_discounts(
 id uuid primary key,
 plan_version_id uuid not null references wantiss_import_private.plan_versions(id),
 discount_type text not null check(discount_type in ('percent','fixed')),
 discount_value bigint not null check(discount_value>0 and discount_value<=1000000000000),
 discount_cycles integer not null check(discount_cycles between 1 and 12),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at and ends_at<=starts_at+interval '366 days'),
 enabled boolean not null default true,
 created_by uuid references auth.users(id) on delete set null,
 reason text not null check(length(btrim(reason)) between 3 and 500),
 created_at timestamptz not null default now(),
 check(discount_type<>'percent' or discount_value<=10000)
);
create index import_discount_plan_period on wantiss_import_private.plan_discounts(plan_version_id,starts_at,ends_at);
create index import_discount_actor on wantiss_import_private.plan_discounts(created_by);
alter table wantiss_import_private.plan_discounts enable row level security;
revoke all on wantiss_import_private.plan_discounts from public,anon,authenticated,service_role;

create function public.wantiss_import_admin_publish_plan(p_plan_id uuid,p_publish boolean,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.plan_versions%rowtype; previous uuid;
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 if p_publish is null then raise exception 'IMPORT_INVALID_PLAN' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.plan_versions where id=p_plan_id for update;
 if not found then raise exception 'IMPORT_PLAN_NOT_FOUND' using errcode='P0002'; end if;
 if p.available=p_publish then return p_publish; end if;
 if p_publish then
  if p.price_minor<=0 or p.currency not in ('USD','HTG','DOP','PHP','CAD') or p.import_limit<=0 or p.attempt_limit<p.import_limit then raise exception 'IMPORT_INVALID_PLAN' using errcode='22023'; end if;
  select id into previous from wantiss_import_private.plan_versions where plan_code=p.plan_code and available;
  if exists(select 1 from wantiss_import_private.plan_versions where plan_code=p.plan_code and version>p.version and available) then raise exception 'IMPORT_STALE_PLAN_VERSION' using errcode='22023'; end if;
  update wantiss_import_private.plan_versions set available=false where plan_code=p.plan_code and available;
 end if;
 update wantiss_import_private.plan_versions set available=p_publish where id=p.id;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(auth.uid(),'import_plan_catalogue_changed','product_import_plan',p.id::text,btrim(p_reason),jsonb_build_object('published',p.available,'previous_plan',previous),jsonb_build_object('published',p_publish,'price_minor',p.price_minor,'currency',p.currency));
 return p_publish;
end $$;

create function public.wantiss_import_admin_create_discount(p_discount_id uuid,p_plan_id uuid,p_type text,p_value bigint,p_cycles integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.plan_versions%rowtype; d wantiss_import_private.plan_discounts%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.plan_versions where id=p_plan_id for update;
 if not found or not p.available or p.price_minor<=0 then raise exception 'IMPORT_PUBLISHED_PLAN_REQUIRED' using errcode='22023'; end if;
 if p_discount_id is null or p_type is null or p_type not in ('percent','fixed') or p_value is null or p_value<=0 or (p_type='percent' and p_value>10000) or (p_type='fixed' and p_value>p.price_minor)
 or p_cycles is null or p_cycles not between 1 and 12 or p_starts_at is null or p_ends_at is null or p_ends_at<=greatest(now(),p_starts_at)
 or p_ends_at>p_starts_at+interval '366 days' then raise exception 'IMPORT_INVALID_DISCOUNT' using errcode='22023'; end if;
 select * into d from wantiss_import_private.plan_discounts where id=p_discount_id;
 if found then
  if (d.plan_version_id,d.discount_type,d.discount_value,d.discount_cycles,d.starts_at,d.ends_at,d.reason) is distinct from (p_plan_id,p_type,p_value,p_cycles,p_starts_at,p_ends_at,btrim(p_reason)) then raise exception 'IMPORT_DISCOUNT_REPLAY_CONFLICT' using errcode='22023'; end if;
  return d.id;
 end if;
 if exists(select 1 from wantiss_import_private.plan_discounts where plan_version_id=p_plan_id and enabled and tstzrange(starts_at,ends_at,'[)')&&tstzrange(p_starts_at,p_ends_at,'[)')) then raise exception 'IMPORT_DISCOUNT_OVERLAP' using errcode='22023'; end if;
 insert into wantiss_import_private.plan_discounts(id,plan_version_id,discount_type,discount_value,discount_cycles,starts_at,ends_at,created_by,reason)
 values(p_discount_id,p_plan_id,p_type,p_value,p_cycles,p_starts_at,p_ends_at,auth.uid(),btrim(p_reason));
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'import_subscription_discount_created','product_import_discount',p_discount_id::text,btrim(p_reason),jsonb_build_object('plan_id',p_plan_id,'type',p_type,'value',p_value,'cycles',p_cycles,'starts_at',p_starts_at,'ends_at',p_ends_at));
 return p_discount_id;
end $$;
create function public.wantiss_import_admin_disable_discount(p_discount_id uuid,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 update wantiss_import_private.plan_discounts set enabled=false where id=p_discount_id and enabled;
 if not found then return false; end if;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'import_subscription_discount_disabled','product_import_discount',p_discount_id::text,btrim(p_reason),jsonb_build_object('enabled',false));
 return true;
end $$;
create function public.wantiss_import_admin_discounts(p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'IMPORT_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (
  select d.id,d.plan_version_id,p.display_name,p.version,p.currency,p.price_minor,d.discount_type,d.discount_value,d.discount_cycles,d.starts_at,d.ends_at,d.enabled,d.created_at
  from wantiss_import_private.plan_discounts d join wantiss_import_private.plan_versions p on p.id=d.plan_version_id
  order by d.created_at desc,d.id offset p_offset limit p_limit) q),'[]');
end $$;
-- Public API is member-scoped and returns only displayed terms. No client-selected billing amounts.
create function public.wantiss_import_plan_catalogue(p_business_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false)
 or not exists(select 1 from public.business_features where business_id=p_business_id and feature='general' and status='active') then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501'; end if;
 return jsonb_build_object('purchases_enabled',false,'plans',coalesce((select jsonb_agg(to_jsonb(z) order by z.price_minor,z.plan_code) from (
  select p.id,p.plan_code,p.display_name,p.version,p.currency,p.price_minor,p.interval_months,p.import_limit,p.refresh_limit,p.upload_limit,p.upload_bytes_limit,p.attempt_limit,p.concurrency_limit,p.max_skus,p.max_assets,
   case when d.id is null then p.price_minor when d.discount_type='percent' then greatest(0,p.price_minor-round(p.price_minor::numeric*d.discount_value/10000)::bigint) else greatest(0,p.price_minor-d.discount_value) end as offer_price_minor,
   d.discount_cycles,d.ends_at as offer_ends_at
  from wantiss_import_private.plan_versions p left join lateral (select * from wantiss_import_private.plan_discounts x where x.plan_version_id=p.id and x.enabled and x.starts_at<=now() and x.ends_at>now() limit 1) d on true
  where p.available) z),'[]'));
end $$;
revoke all on function public.wantiss_import_admin_publish_plan(uuid,boolean,text),public.wantiss_import_admin_create_discount(uuid,uuid,text,bigint,integer,timestamptz,timestamptz,text),public.wantiss_import_admin_disable_discount(uuid,text),public.wantiss_import_admin_discounts(integer,integer),public.wantiss_import_plan_catalogue(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_import_admin_publish_plan(uuid,boolean,text),public.wantiss_import_admin_create_discount(uuid,uuid,text,bigint,integer,timestamptz,timestamptz,text),public.wantiss_import_admin_disable_discount(uuid,text),public.wantiss_import_admin_discounts(integer,integer),public.wantiss_import_plan_catalogue(uuid) to authenticated;
-- Exact founder-approved terms only. No purchaser, subscription, settlement, entitlement, budget or activation.
update wantiss_import_private.plan_versions set available=true
where version=1 and currency='USD' and interval_months=1
and ((plan_code='starter' and price_minor=499 and import_limit=100) or (plan_code='growth' and price_minor=1499 and import_limit=500) or (plan_code='pro' and price_minor=2999 and import_limit=1000));
