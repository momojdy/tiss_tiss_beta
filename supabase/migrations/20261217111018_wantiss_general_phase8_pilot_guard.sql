-- Phase 8 pilot gate; no actual allowlisted merchants, no global enablement.
alter table wantiss_import_private.settings add column pilot_enabled boolean not null default false;
create table wantiss_import_private.pilot_allowlist(
 business_id uuid primary key references public.businesses(id),
 enabled boolean not null default false,
 reviewed_by uuid references auth.users(id) on delete set null,
 reason text not null check(length(btrim(reason)) between 3 and 500),
 updated_at timestamptz not null default now()
);
create index import_pilot_actor on wantiss_import_private.pilot_allowlist(reviewed_by);
alter table wantiss_import_private.pilot_allowlist enable row level security;
revoke all on wantiss_import_private.pilot_allowlist from public,anon,authenticated,service_role;
create function wantiss_import_private.pilot_permitted(p_business_id uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from wantiss_import_private.pilot_allowlist a join wantiss_import_private.settings s on s.singleton where a.business_id=p_business_id and a.enabled and s.pilot_enabled)
$$;
create function public.wantiss_general_admin_readiness() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.provider.manage','view');
 return (select jsonb_build_object('applications_enabled',applications_enabled,'imports_enabled',imports_enabled,'taobao_enabled',taobao_enabled,'1688_enabled',"1688_enabled",
 'billing_enabled',billing_enabled,'catalogue_enabled',catalogue_enabled,'checkout_enabled',checkout_enabled,'pilot_enabled',pilot_enabled,'max_operation_cost_microusd',max_operation_cost_microusd,
 'allowlisted',(select count(*) from wantiss_import_private.pilot_allowlist where enabled),
 'drafts',(select count(*) from wantiss_import_private.general_drafts),
 'pending_reviews',(select count(*) from wantiss_import_private.general_reviews where status='submitted'),
 'pending_media',(select count(*) from wantiss_import_private.general_media where state='reserved'),
 'unresolved_jobs',(select count(*) from wantiss_import_private.jobs where state='reconcile'),
 'active_reservations',(select count(*) from wantiss_import_private.reservations where state='reserved'),
 'active_subscriptions',(select count(*) from wantiss_import_private.subscriptions where state='active'),
 'draft_plans',(select count(*) from wantiss_import_private.plan_versions where not available),
 'current_day_budget',(select coalesce(sum(cap_microusd-founder_reserve_microusd-spent_microusd-reserved_microusd),0) from wantiss_import_private.provider_budgets where kind='day' and period_start=(now() at time zone 'UTC')::date),
 'current_month_budget',(select coalesce(sum(cap_microusd-founder_reserve_microusd-spent_microusd-reserved_microusd),0) from wantiss_import_private.provider_budgets where kind='month' and period_start=date_trunc('month',now() at time zone 'UTC')::date))
 from wantiss_import_private.settings where singleton);
end $$;
create function public.wantiss_import_admin_pilot_merchant(p_business_id uuid,p_enabled boolean,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.provider.manage','manage');
 perform wantiss_import_private.require_other_business(p_business_id);
 perform wantiss_import_private.require_reason(p_reason);
 if p_enabled is null then raise exception 'IMPORT_INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 if p_enabled and not exists(select 1 from wantiss_import_private.access a join public.businesses b on b.id=a.business_id join public.business_features f on f.business_id=b.id and f.feature='general' and f.status='active' where a.business_id=p_business_id and a.status='approved' and b.verification='verified') then raise exception 'IMPORT_APPROVAL_REQUIRED' using errcode='42501'; end if;
 insert into wantiss_import_private.pilot_allowlist(business_id,enabled,reviewed_by,reason)
 values(p_business_id,p_enabled,auth.uid(),btrim(p_reason)) on conflict(business_id) do update set enabled=excluded.enabled,reviewed_by=excluded.reviewed_by,reason=excluded.reason,updated_at=now();
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'general_pilot_merchant_changed','general_pilot_merchant',p_business_id::text,btrim(p_reason),jsonb_build_object('enabled',p_enabled));
 return p_enabled;
end $$;
-- Explicit emergency stop; retains all existing accounting and customer data.
create function public.wantiss_import_admin_stop_pilot(p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.provider.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 update wantiss_import_private.settings set pilot_enabled=false,imports_enabled=false,taobao_enabled=false,"1688_enabled"=false,applications_enabled=false,updated_at=now() where singleton;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'general_pilot_stopped','product_import_settings','singleton',btrim(p_reason),jsonb_build_object('pilot_enabled',false,'imports_enabled',false));
 return true;
end $$;
revoke all on function wantiss_import_private.pilot_permitted(uuid),public.wantiss_general_admin_readiness(),public.wantiss_import_admin_pilot_merchant(uuid,boolean,text),public.wantiss_import_admin_stop_pilot(text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_admin_readiness(),public.wantiss_import_admin_pilot_merchant(uuid,boolean,text),public.wantiss_import_admin_stop_pilot(text) to authenticated;

create or replace function public.wantiss_import_start_job(p_business_id uuid,p_operation_key uuid,p_platform text,p_source_product_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare j wantiss_import_private.jobs%rowtype; s wantiss_import_private.source_snapshots%rowtype; r uuid; cap bigint;
begin
 if not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_operation_key is null or p_platform is null or p_platform not in ('taobao','1688') or p_source_product_id is null or p_source_product_id !~ '^[0-9]{1,32}$'
 then raise exception 'IMPORT_INVALID_SOURCE' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and operation_key=p_operation_key;
 if found then
  if j.requested_by is distinct from auth.uid() or j.platform<>p_platform or j.source_product_id<>p_source_product_id then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  return wantiss_import_private.job_view(j);
 end if;
 -- A repeat paste resumes the same merchant draft rather than spending a second allowance.
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and platform=p_platform and source_product_id=p_source_product_id and state in ('queued','dispatching','running','reconcile','ready') order by created_at desc limit 1;
 if found then return wantiss_import_private.job_view(j); end if;
 if not wantiss_import_private.pilot_permitted(p_business_id) then raise exception 'IMPORT_PILOT_DISABLED' using errcode='55000'; end if;
 select * into s from wantiss_import_private.source_snapshots where platform=p_platform and source_product_id=p_source_product_id and contract_version=1 and expires_at>now() order by fetched_at desc,id desc limit 1;
 cap:=case when s.id is not null then 0 when p_platform='taobao' then 10000 else 25000 end;
 r:=wantiss_import_private.reserve(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,'import',1,0,cap);
 if s.id is null and exists(select 1 from wantiss_import_private.jobs where platform=p_platform and source_product_id=p_source_product_id and state in ('queued','dispatching','running','reconcile')) then raise exception 'IMPORT_SOURCE_BUSY' using errcode='55000'; end if;
 if s.id is not null then
  perform wantiss_import_private.settle(r,1,0,0);
  insert into wantiss_import_private.jobs(business_id,requested_by,operation_key,platform,source_product_id,reservation_id,state,snapshot_id,cache_hit)
   values(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,r,'ready',s.id,true) returning * into j;
 else
  insert into wantiss_import_private.jobs(business_id,requested_by,operation_key,platform,source_product_id,reservation_id)
   values(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,r) returning * into j;
 end if;
 return wantiss_import_private.job_view(j);
end $$;

create or replace function wantiss_import_private.job_authorized(p_job uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from wantiss_import_private.jobs j
 join wantiss_import_private.reservations r on r.id=j.reservation_id
 join wantiss_import_private.quota_periods q on q.id=r.quota_period_id
 join wantiss_import_private.access a on a.business_id=j.business_id
 join wantiss_import_private.settings s on s.singleton
 where j.id=p_job and wantiss_import_private.pilot_permitted(j.business_id) and r.state='reserved' and not j.cancellation_requested
 and wantiss_import_private.member_allowed(j.business_id,j.requested_by,false)
 and a.status='approved' and j.platform=any(a.platforms)
 and exists(select 1 from public.business_features f where f.business_id=j.business_id and f.feature='general' and f.status='active')
 and s.imports_enabled and ((j.platform='taobao' and s.taobao_enabled) or (j.platform='1688' and s."1688_enabled"))
 and r.cost_cap_microusd<=s.max_operation_cost_microusd
 and q.revoked_at is null and q.ends_at>now()
 and (q.source='trial' or exists(select 1 from wantiss_import_private.subscriptions sub
 where sub.id=q.subscription_id and sub.state='active' and sub.verified_at is not null and sub.period_start<=now() and sub.period_end>now()
 and q.starts_at>=sub.period_start and q.ends_at<=sub.period_end)))
$$;

-- Phase 2: reported capability must also honor the General activation gate.
create or replace function public.wantiss_import_get_access(p_business_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a wantiss_import_private.access%rowtype; r wantiss_import_private.access_requests%rowtype;
  s wantiss_import_private.settings%rowtype; q wantiss_import_private.quota_periods%rowtype; eligible boolean;
begin
  if not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then
    raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into s from wantiss_import_private.settings where singleton;
  select * into a from wantiss_import_private.access where business_id=p_business_id;
  select * into r from wantiss_import_private.access_requests where business_id=p_business_id order by created_at desc,id desc limit 1;
  select * into q from wantiss_import_private.quota_periods x where x.business_id=p_business_id and x.revoked_at is null
    and x.starts_at<=now() and x.ends_at>now() and (x.source='trial' or exists(
      select 1 from wantiss_import_private.subscriptions sub where sub.id=x.subscription_id and sub.state='active'
        and sub.verified_at is not null and sub.period_start<=now() and sub.period_end>now()
        and x.starts_at>=sub.period_start and x.ends_at<=sub.period_end));
  eligible:=coalesce(wantiss_import_private.pilot_permitted(p_business_id) and exists(select 1 from public.business_features where business_id=p_business_id and feature='general' and status='active') and a.status='approved' and q.id is not null and s.imports_enabled and (('taobao'=any(a.platforms) and s.taobao_enabled) or ('1688'=any(a.platforms) and s."1688_enabled")),false);
  return jsonb_build_object('applications_enabled',s.applications_enabled,'imports_enabled',s.imports_enabled,
    'access_status',coalesce(a.status,'not_approved'),'platforms',coalesce(a.platforms,array[]::text[]),
    'request_id',r.id,'request_status',coalesce(r.status,'not_requested'),'decision_reason',r.decision_reason,
    'entitlement_active',coalesce(a.status='approved' and q.id is not null,false),
    'capability_enabled',eligible,'quota',case when q.id is null then null else jsonb_build_object(
      'period_end',q.ends_at,'source',q.source,'imports_remaining',q.import_limit-q.import_used-q.import_reserved,
      'refreshes_remaining',q.refresh_limit-q.refresh_used-q.refresh_reserved,
      'uploads_remaining',q.upload_limit-q.upload_used-q.upload_reserved,
      'bytes_remaining',q.bytes_limit-q.bytes_used-q.bytes_reserved,
      'attempts_remaining',q.attempt_limit-q.attempt_used) end);
end $$;


create or replace function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.status not in ('draft','rejected') or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
 if p_source_url is not null and not(coalesce(d.source_facts->'gallery','[]') ? p_source_url or coalesce(d.source_facts->'description_images','[]') ? p_source_url) then raise exception 'GENERAL_MEDIA_NOT_SELECTED' using errcode='22023'; end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and operation_key=p_operation_key;
 if found then
  if m.actor_id is distinct from p_actor or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes or m.source_url is distinct from p_source_url then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and sha256=p_sha256 and state='ready' limit 1;
 if found then return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id'; end if;
 if d.job_id is not null then
  select least(24,coalesce(p.max_assets,24)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,24)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null and not wantiss_import_private.pilot_permitted(p_business_id) then raise exception 'IMPORT_PILOT_DISABLED' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $$;
