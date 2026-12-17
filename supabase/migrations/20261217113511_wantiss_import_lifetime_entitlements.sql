-- Complimentary lifetime access, never a paid subscription or unlimited provider spend.
create table wantiss_import_private.lifetime_grants(
 business_id uuid primary key references wantiss_import_private.access(business_id),
 id uuid not null unique,
 mode text not null check(mode in ('monthly','finite')),
 status text not null default 'active' check(status in ('active','suspended','revoked')),
 import_limit bigint not null check(import_limit between 0 and 1000000),
 refresh_limit bigint not null check(refresh_limit between 0 and 1000000),
 upload_limit bigint not null check(upload_limit between 0 and 1000000),
 bytes_limit bigint not null check(bytes_limit between 0 and 1000000000000),
 attempt_limit bigint not null check(attempt_limit between 0 and 1000000 and attempt_limit>=import_limit),
 concurrency_limit integer not null check(concurrency_limit between 1 and 100),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 reason text not null check(length(btrim(reason)) between 3 and 500),
 unique(business_id,id)
);
alter table wantiss_import_private.lifetime_grants enable row level security;
revoke all on wantiss_import_private.lifetime_grants from public,anon,authenticated,service_role;
alter table wantiss_import_private.quota_periods
 add column lifetime_grant_id uuid,
 drop constraint quota_periods_source_check,
 drop constraint quota_periods_check1,
 add constraint quota_periods_source_check check(source in ('trial','subscription','lifetime')),
 add constraint quota_periods_source_relation check(
 (source='trial' and subscription_id is null and lifetime_grant_id is null) or
 (source='subscription' and subscription_id is not null and lifetime_grant_id is null) or
 (source='lifetime' and subscription_id is null and lifetime_grant_id is not null)),
 add constraint quota_lifetime_business_fk foreign key(business_id,lifetime_grant_id) references wantiss_import_private.lifetime_grants(business_id,id);
create unique index import_lifetime_period_unique on wantiss_import_private.quota_periods(lifetime_grant_id,starts_at) where lifetime_grant_id is not null;
create index import_lifetime_business_fk on wantiss_import_private.quota_periods(business_id,lifetime_grant_id) where lifetime_grant_id is not null;
create function wantiss_import_private.quota_effective(q wantiss_import_private.quota_periods) returns boolean
language sql stable set search_path='' as $$
 select coalesce(q.id is not null and q.revoked_at is null and q.starts_at<=now() and q.ends_at>now() and (
 q.source='trial' or (q.source='lifetime' and exists(select 1 from wantiss_import_private.lifetime_grants g where g.id=q.lifetime_grant_id and g.business_id=q.business_id and g.status='active'))
 or (q.source='subscription' and exists(select 1 from wantiss_import_private.settings s where s.singleton and s.billing_enabled)
 and exists(select 1 from wantiss_import_private.subscriptions sub where sub.id=q.subscription_id and sub.business_id=q.business_id and sub.state='active' and sub.verified_at is not null and sub.period_start<=now() and sub.period_end>now() and q.starts_at>=sub.period_start and q.ends_at<=sub.period_end))),false)
$$;
-- The singleton/access locks serialize renewal, grants, quota adjustments and reserve.
create function wantiss_import_private.ensure_lifetime_period(b uuid) returns uuid
language plpgsql set search_path='' as $$
declare g wantiss_import_private.lifetime_grants%rowtype; start_at timestamptz; end_at timestamptz; result uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 perform 1 from wantiss_import_private.access where business_id=b and status='approved' for update;
 if not found then return null; end if;
 select * into g from wantiss_import_private.lifetime_grants where business_id=b and status='active' for update;
 if not found then return null; end if;
 if not exists(select 1 from public.business_features f where f.business_id=b and f.feature='general' and f.status='active') then return null; end if;
 if g.mode='monthly' then
  start_at:=greatest(g.created_at,date_trunc('month',now() at time zone 'UTC') at time zone 'UTC');
  end_at:=(date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC';
 else start_at:=g.created_at; end_at:='infinity'::timestamptz; end if;
 select id into result from wantiss_import_private.quota_periods where lifetime_grant_id=g.id and starts_at=start_at;
 if found then return result; end if;
 insert into wantiss_import_private.quota_periods(business_id,source,lifetime_grant_id,grant_key,grant_reason,starts_at,ends_at,import_limit,refresh_limit,upload_limit,bytes_limit,attempt_limit,concurrency_limit)
 values(b,'lifetime',g.id,gen_random_uuid(),g.reason,start_at,end_at,g.import_limit,g.refresh_limit,g.upload_limit,g.bytes_limit,g.attempt_limit,g.concurrency_limit)
 returning id into result;
 return result;
end $$;
create function wantiss_import_private.prevent_lifetime_overlap() returns trigger language plpgsql set search_path='' as $$
begin
 if new.source<>'lifetime' and new.revoked_at is null and new.ends_at>now()
 and exists(select 1 from wantiss_import_private.lifetime_grants g where g.business_id=new.business_id and g.status in ('active','suspended'))
 then raise exception 'IMPORT_LIFETIME_EXISTS' using errcode='23514'; end if;
 return new;
end $$;
create trigger zz_import_no_lifetime_overlap before insert or update of source,starts_at,ends_at,revoked_at on wantiss_import_private.quota_periods
for each row execute function wantiss_import_private.prevent_lifetime_overlap();

create function public.wantiss_import_admin_grant_lifetime(p_business_id uuid,p_grant_id uuid,p_mode text,p_import_limit bigint,p_refresh_limit bigint,p_upload_limit bigint,p_bytes_limit bigint,p_attempt_limit bigint,p_concurrency_limit integer,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare g wantiss_import_private.lifetime_grants%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.usage.adjust','manage');
 perform wantiss_import_private.require_other_business(p_business_id);
 perform wantiss_import_private.require_reason(p_reason);
 if p_grant_id is null or p_mode is null or p_mode not in ('monthly','finite') or p_import_limit is null or p_import_limit<1 then raise exception 'IMPORT_INVALID_ALLOWANCE' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 perform 1 from wantiss_import_private.access where business_id=p_business_id and status='approved' for update;
 if not found or not exists(select 1 from public.business_members bm where bm.business_id=p_business_id and bm.role='owner' and wantiss_import_private.member_allowed(p_business_id,bm.user_id,true))
 or not exists(select 1 from public.business_features f where f.business_id=p_business_id and f.feature='general' and f.status='active') then raise exception 'IMPORT_APPROVAL_REQUIRED' using errcode='42501'; end if;
 select * into g from wantiss_import_private.lifetime_grants where business_id=p_business_id for update;
 if found then
  if (g.id,g.mode,g.import_limit,g.refresh_limit,g.upload_limit,g.bytes_limit,g.attempt_limit,g.concurrency_limit,g.reason) is distinct from (p_grant_id,p_mode,p_import_limit,p_refresh_limit,p_upload_limit,p_bytes_limit,p_attempt_limit,p_concurrency_limit,btrim(p_reason)) then raise exception 'IMPORT_LIFETIME_EXISTS' using errcode='23514'; end if;
  return g.id;
 end if;
 if exists(select 1 from wantiss_import_private.quota_periods q where q.business_id=p_business_id and q.revoked_at is null and q.ends_at>now())
 or exists(select 1 from wantiss_import_private.subscriptions s where s.business_id=p_business_id and s.state='active' and s.period_end>now()) then raise exception 'IMPORT_OVERLAPPING_PERIOD' using errcode='23514'; end if;
 insert into wantiss_import_private.lifetime_grants(business_id,id,mode,import_limit,refresh_limit,upload_limit,bytes_limit,attempt_limit,concurrency_limit,reason)
 values(p_business_id,p_grant_id,p_mode,p_import_limit,p_refresh_limit,p_upload_limit,p_bytes_limit,p_attempt_limit,p_concurrency_limit,btrim(p_reason)) returning * into g;
 perform wantiss_import_private.ensure_lifetime_period(p_business_id);
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'import_lifetime_granted','product_import_lifetime',g.id::text,btrim(p_reason),to_jsonb(g));
 perform wantiss_import_private.notify_general_business(p_business_id,'general_import_allowance','General lifetime import access','Wantiss granted complimentary lifetime import access. Open General to review limits.');
 return g.id;
end $$;
create function public.wantiss_import_admin_adjust_lifetime(p_business_id uuid,p_import_limit bigint,p_refresh_limit bigint,p_upload_limit bigint,p_bytes_limit bigint,p_attempt_limit bigint,p_concurrency_limit integer,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare g wantiss_import_private.lifetime_grants%rowtype; q wantiss_import_private.quota_periods%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.usage.adjust','manage');
 perform wantiss_import_private.require_other_business(p_business_id);
 perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 perform 1 from wantiss_import_private.access where business_id=p_business_id for update;
 select * into g from wantiss_import_private.lifetime_grants where business_id=p_business_id and status<>'revoked' for update;
 if not found then raise exception 'IMPORT_LIFETIME_REQUIRED' using errcode='55000'; end if;
 select * into q from wantiss_import_private.quota_periods where lifetime_grant_id=g.id and starts_at<=now() and ends_at>now() and revoked_at is null for update;
 if found then
  if p_import_limit<q.import_used+q.import_reserved or p_refresh_limit<q.refresh_used+q.refresh_reserved or p_upload_limit<q.upload_used+q.upload_reserved or p_bytes_limit<q.bytes_used+q.bytes_reserved or p_attempt_limit<q.attempt_used then raise exception 'IMPORT_LIMIT_BELOW_USAGE' using errcode='23514'; end if;
  update wantiss_import_private.quota_periods set import_limit=p_import_limit,refresh_limit=p_refresh_limit,upload_limit=p_upload_limit,bytes_limit=p_bytes_limit,attempt_limit=p_attempt_limit,concurrency_limit=p_concurrency_limit where id=q.id;
 end if;
 update wantiss_import_private.lifetime_grants set import_limit=p_import_limit,refresh_limit=p_refresh_limit,upload_limit=p_upload_limit,bytes_limit=p_bytes_limit,attempt_limit=p_attempt_limit,concurrency_limit=p_concurrency_limit,updated_at=now() where id=g.id;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(auth.uid(),'import_lifetime_adjusted','product_import_lifetime',g.id::text,btrim(p_reason),to_jsonb(g),(select to_jsonb(x) from wantiss_import_private.lifetime_grants x where x.id=g.id));
end $$;
create function public.wantiss_import_admin_set_lifetime_status(p_business_id uuid,p_status text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare g wantiss_import_private.lifetime_grants%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.usage.adjust','manage');
 perform wantiss_import_private.require_other_business(p_business_id);
 perform wantiss_import_private.require_reason(p_reason);
 if p_status is null or p_status not in ('active','suspended','revoked') then raise exception 'IMPORT_INVALID_STATUS' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 perform 1 from wantiss_import_private.access where business_id=p_business_id for update;
 select * into g from wantiss_import_private.lifetime_grants where business_id=p_business_id for update;
 if not found then raise exception 'IMPORT_LIFETIME_REQUIRED' using errcode='55000'; end if;
 if g.status=p_status then return; end if;
 if g.status='revoked' then raise exception 'IMPORT_REVOCATION_FINAL' using errcode='55000'; end if;
 if p_status='active' and not exists(select 1 from wantiss_import_private.access where business_id=p_business_id and status='approved') then raise exception 'IMPORT_APPROVAL_REQUIRED' using errcode='42501'; end if;
 update wantiss_import_private.lifetime_grants set status=p_status,updated_at=now() where id=g.id;
 if p_status='revoked' then update wantiss_import_private.quota_periods set revoked_at=now() where lifetime_grant_id=g.id and revoked_at is null and ends_at>now(); end if;
 if p_status='active' then perform wantiss_import_private.ensure_lifetime_period(p_business_id); end if;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(auth.uid(),'import_lifetime_status_changed','product_import_lifetime',g.id::text,btrim(p_reason),jsonb_build_object('status',g.status),jsonb_build_object('status',p_status));
end $$;
revoke all on function wantiss_import_private.quota_effective(wantiss_import_private.quota_periods),wantiss_import_private.ensure_lifetime_period(uuid),wantiss_import_private.prevent_lifetime_overlap() from public,anon,authenticated,service_role;
revoke all on function public.wantiss_import_admin_grant_lifetime(uuid,uuid,text,bigint,bigint,bigint,bigint,bigint,integer,text),public.wantiss_import_admin_adjust_lifetime(uuid,bigint,bigint,bigint,bigint,bigint,integer,text),public.wantiss_import_admin_set_lifetime_status(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_import_admin_grant_lifetime(uuid,uuid,text,bigint,bigint,bigint,bigint,bigint,integer,text),public.wantiss_import_admin_adjust_lifetime(uuid,bigint,bigint,bigint,bigint,bigint,integer,text),public.wantiss_import_admin_set_lifetime_status(uuid,text,text) to authenticated;
CREATE OR REPLACE FUNCTION wantiss_import_private.reserve(p_business uuid, p_actor uuid, p_operation uuid, p_platform text, p_product_id text, p_metric text, p_units bigint, p_bytes bigint, p_cost_cap bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s wantiss_import_private.settings%rowtype; a wantiss_import_private.access%rowtype;
  q wantiss_import_private.quota_periods%rowtype; r wantiss_import_private.reservations%rowtype;
  d date:=(now() at time zone 'UTC')::date; m date:=date_trunc('month',now() at time zone 'UTC')::date;
  result_id uuid; budget_count integer;
begin
  if p_operation is null or p_platform is null or p_platform not in ('taobao','1688')
    or p_product_id is null or p_product_id !~ '^[0-9]{1,32}$' or p_metric is null or p_metric not in ('import','refresh','upload')
    or p_units is null or p_units not between 1 and 10000 or p_bytes is null or p_bytes not between 0 and 1000000000000
    or p_cost_cap is null or p_cost_cap not between 0 and 1000000000
    or (p_metric='upload' and (p_bytes=0 or p_cost_cap<>0))
    or (p_metric<>'upload' and (p_units<>1 or p_bytes<>0))
    then raise exception 'IMPORT_INVALID_RESERVATION' using errcode='22023'; end if;
  select * into s from wantiss_import_private.settings where singleton for update;
  select * into a from wantiss_import_private.access where business_id=p_business for update;
  if not wantiss_import_private.member_allowed(p_business,p_actor,false) or a.status is distinct from 'approved'
    or not coalesce(p_platform=any(a.platforms),false) then raise exception 'IMPORT_APPROVAL_REQUIRED' using errcode='42501'; end if;
  if not exists(select 1 from public.business_features where business_id=p_business and feature='general' and status='active') then raise exception 'IMPORT_GENERAL_NOT_ACTIVE' using errcode='55000'; end if;
  if not s.imports_enabled or (p_platform='taobao' and not s.taobao_enabled) or (p_platform='1688' and not s."1688_enabled")
    then raise exception 'IMPORT_DISABLED' using errcode='55000'; end if;
  select * into r from wantiss_import_private.reservations where business_id=p_business and operation_key=p_operation;
  if found then
    if r.requested_by is distinct from p_actor or r.platform<>p_platform or r.source_product_id<>p_product_id
      or r.metric<>p_metric or r.units<>p_units or r.upload_bytes<>p_bytes or r.cost_cap_microusd<>p_cost_cap
      then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
    return r.id;
  end if;
  perform wantiss_import_private.ensure_lifetime_period(p_business);
  select * into q from wantiss_import_private.quota_periods x where x.business_id=p_business and wantiss_import_private.quota_effective(x) for update;
  if not found then raise exception 'IMPORT_ENTITLEMENT_REQUIRED' using errcode='55000'; end if;
  if (select count(*) from wantiss_import_private.reservations where business_id=p_business and state='reserved')>=q.concurrency_limit
    then raise exception 'IMPORT_CONCURRENCY_LIMIT' using errcode='55000'; end if;
  if (p_metric='import' and q.import_used+q.import_reserved+p_units>q.import_limit)
    or (p_metric='refresh' and q.refresh_used+q.refresh_reserved+p_units>q.refresh_limit)
    or (p_metric='upload' and (q.upload_used+q.upload_reserved+p_units>q.upload_limit or q.bytes_used+q.bytes_reserved+p_bytes>q.bytes_limit))
    or q.attempt_used>=q.attempt_limit then raise exception 'IMPORT_QUOTA_EXHAUSTED' using errcode='55000'; end if;
  if p_cost_cap>s.max_operation_cost_microusd then raise exception 'IMPORT_COST_CAP' using errcode='55000'; end if;
  -- Even cache hits require a configured global budget; no missing-row/unlimited fallback.
  perform 1 from wantiss_import_private.provider_budgets where (kind='day' and period_start=d) or (kind='month' and period_start=m) order by kind,period_start for update;
  select count(*) into budget_count from wantiss_import_private.provider_budgets
    where ((kind='day' and period_start=d) or (kind='month' and period_start=m))
      and spent_microusd+reserved_microusd+p_cost_cap<=cap_microusd-founder_reserve_microusd;
  if budget_count<>2 then raise exception 'IMPORT_BUDGET_EXHAUSTED' using errcode='55000'; end if;
  update wantiss_import_private.provider_budgets set reserved_microusd=reserved_microusd+p_cost_cap
    where (kind='day' and period_start=d) or (kind='month' and period_start=m);
  update wantiss_import_private.quota_periods set
    import_reserved=import_reserved+case when p_metric='import' then p_units else 0 end,
    refresh_reserved=refresh_reserved+case when p_metric='refresh' then p_units else 0 end,
    upload_reserved=upload_reserved+case when p_metric='upload' then p_units else 0 end,
    bytes_reserved=bytes_reserved+p_bytes, attempt_used=attempt_used+1 where id=q.id;
  insert into wantiss_import_private.reservations(business_id,quota_period_id,operation_key,requested_by,platform,source_product_id,
    metric,units,upload_bytes,cost_cap_microusd,budget_day,budget_month)
    values(p_business,q.id,p_operation,p_actor,p_platform,p_product_id,p_metric,p_units,p_bytes,p_cost_cap,d,m) returning id into result_id;
  insert into wantiss_import_private.quota_events(reservation_id,event,units,upload_bytes,provider_cost_microusd)
    values(result_id,'reserve',p_units,p_bytes,p_cost_cap);
  return result_id;
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_import_get_access(p_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a wantiss_import_private.access%rowtype; r wantiss_import_private.access_requests%rowtype;
  s wantiss_import_private.settings%rowtype; q wantiss_import_private.quota_periods%rowtype; eligible boolean;
begin
  if not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then
    raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into s from wantiss_import_private.settings where singleton;
  select * into a from wantiss_import_private.access where business_id=p_business_id;
  select * into r from wantiss_import_private.access_requests where business_id=p_business_id order by created_at desc,id desc limit 1;
  if a.status='approved' and exists(select 1 from wantiss_import_private.lifetime_grants g where g.business_id=p_business_id and g.status='active') then perform wantiss_import_private.ensure_lifetime_period(p_business_id); end if;
  select * into q from wantiss_import_private.quota_periods x where x.business_id=p_business_id and wantiss_import_private.quota_effective(x);
  eligible:=coalesce(wantiss_import_private.pilot_permitted(p_business_id) and exists(select 1 from public.business_features where business_id=p_business_id and feature='general' and status='active') and a.status='approved' and q.id is not null and s.imports_enabled and (('taobao'=any(a.platforms) and s.taobao_enabled) or ('1688'=any(a.platforms) and s."1688_enabled")),false);
  return jsonb_build_object('applications_enabled',s.applications_enabled,'imports_enabled',s.imports_enabled,
    'access_status',coalesce(a.status,'not_approved'),'platforms',coalesce(a.platforms,array[]::text[]),
    'request_id',r.id,'request_status',coalesce(r.status,'not_requested'),'decision_reason',r.decision_reason,
    'entitlement_active',coalesce(a.status='approved' and q.id is not null,false),
    'capability_enabled',eligible,'quota',case when q.id is null then null else jsonb_build_object(
      'period_end',q.ends_at,'source',q.source,'lifetime_mode',(select g.mode from wantiss_import_private.lifetime_grants g where g.id=q.lifetime_grant_id),'imports_remaining',q.import_limit-q.import_used-q.import_reserved,
      'refreshes_remaining',q.refresh_limit-q.refresh_used-q.refresh_reserved,
      'uploads_remaining',q.upload_limit-q.upload_used-q.upload_reserved,
      'bytes_remaining',q.bytes_limit-q.bytes_used-q.bytes_reserved,
      'attempts_remaining',q.attempt_limit-q.attempt_used) end);
end $function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.settle(p_reservation uuid, p_success_units bigint, p_success_bytes bigint, p_actual_cost bigint)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r wantiss_import_private.reservations%rowtype; q wantiss_import_private.quota_periods%rowtype; final_state text; updated_count integer;
begin
  if p_success_units is null or p_success_bytes is null or p_actual_cost is null or p_success_units<0 or p_success_bytes<0
    or p_actual_cost not between 0 and 1000000000000 or (p_success_units=0 and p_success_bytes<>0)
    then raise exception 'IMPORT_INVALID_SETTLEMENT' using errcode='22023'; end if;
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into r from wantiss_import_private.reservations where id=p_reservation;
  if not found then raise exception 'IMPORT_RESERVATION_NOT_FOUND' using errcode='P0002'; end if;
  perform 1 from wantiss_import_private.access where business_id=r.business_id for update;
  select * into q from wantiss_import_private.quota_periods where id=r.quota_period_id for update;
  select * into r from wantiss_import_private.reservations where id=p_reservation for update;
  if r.state<>'reserved' then
    if r.committed_units=p_success_units and r.committed_bytes=p_success_bytes and r.actual_cost_microusd=p_actual_cost then return r.state; end if;
    raise exception 'IMPORT_SETTLEMENT_CONFLICT' using errcode='22023';
  end if;
  if p_success_units>r.units or p_success_bytes>r.upload_bytes or (r.metric='upload' and p_success_units>0 and p_success_bytes=0)
    then raise exception 'IMPORT_SETTLEMENT_EXCEEDS_RESERVATION' using errcode='22023'; end if;
  if p_success_units>0 and (not wantiss_import_private.member_allowed(r.business_id,r.requested_by,false)
    or not exists(select 1 from wantiss_import_private.access a where a.business_id=r.business_id and a.status='approved' and r.platform=any(a.platforms))
    or not exists(select 1 from public.business_features where business_id=r.business_id and feature='general' and status='active')
    or q.revoked_at is not null or q.ends_at<=now() or not exists(select 1 from wantiss_import_private.settings s where s.singleton and s.imports_enabled and ((r.platform='taobao' and s.taobao_enabled) or (r.platform='1688' and s."1688_enabled"))) or not wantiss_import_private.quota_effective(q))
    then raise exception 'IMPORT_COMPLETION_NOT_AUTHORIZED' using errcode='42501'; end if;
  final_state:=case when p_success_units>0 then 'committed' else 'released' end;
  update wantiss_import_private.provider_budgets set reserved_microusd=reserved_microusd-r.cost_cap_microusd,spent_microusd=spent_microusd+p_actual_cost
    where (kind='day' and period_start=r.budget_day) or (kind='month' and period_start=r.budget_month);
  get diagnostics updated_count=row_count;
  if updated_count<>2 then raise exception 'IMPORT_BUDGET_RECONCILIATION_REQUIRED' using errcode='55000'; end if;
  update wantiss_import_private.quota_periods set
    import_reserved=import_reserved-case when r.metric='import' then r.units else 0 end,
    import_used=import_used+case when r.metric='import' then p_success_units else 0 end,
    refresh_reserved=refresh_reserved-case when r.metric='refresh' then r.units else 0 end,
    refresh_used=refresh_used+case when r.metric='refresh' then p_success_units else 0 end,
    upload_reserved=upload_reserved-case when r.metric='upload' then r.units else 0 end,
    upload_used=upload_used+case when r.metric='upload' then p_success_units else 0 end,
    bytes_reserved=bytes_reserved-r.upload_bytes,bytes_used=bytes_used+p_success_bytes where id=q.id;
  update wantiss_import_private.reservations set state=final_state,committed_units=p_success_units,committed_bytes=p_success_bytes,
    actual_cost_microusd=p_actual_cost,settled_at=now() where id=r.id;
  insert into wantiss_import_private.quota_events(reservation_id,event,units,upload_bytes,provider_cost_microusd)
    values(r.id,case when final_state='committed' then 'commit' else 'release' end,p_success_units,p_success_bytes,p_actual_cost);
  if p_actual_cost>r.cost_cap_microusd then update wantiss_import_private.settings set imports_enabled=false,updated_at=now() where singleton; end if;
  return final_state;
end $function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.job_authorized(p_job uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
 and wantiss_import_private.quota_effective(q))
$function$;

CREATE OR REPLACE FUNCTION public.wantiss_import_admin_list(p_section text, p_filter text DEFAULT 'all'::text, p_search text DEFAULT ''::text, p_offset integer DEFAULT 0, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; v_search text:=btrim(coalesce(p_search,''));
begin
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 or length(v_search)>160
    then raise exception 'IMPORT_INVALID_PAGE' using errcode='22023'; end if;
 if p_section='requests' then
   perform wantiss_import_private.require_admin('importer.access.review','view');
   if p_filter is null or p_filter not in ('all','submitted','approved','needs_info','rejected') then raise exception 'IMPORT_INVALID_FILTER' using errcode='22023'; end if;
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
      select r.id,r.business_id,b.name as business_name,b.vendor_id,b.verification,r.platforms,r.purpose,r.estimated_monthly_imports,
        r.rights_acknowledged,r.status,r.decision_reason,r.created_at,r.decision_at,a.status as access_status,a.reason as access_reason,
        r.destination_feature,exists(select 1 from public.business_members bm where bm.business_id=b.id and bm.user_id=auth.uid()) as self_business
      from wantiss_import_private.access_requests r join public.businesses b on b.id=r.business_id
      left join wantiss_import_private.access a on a.business_id=r.business_id
      where (p_filter='all' or r.status=p_filter) and (v_search='' or b.name ilike '%'||v_search||'%' or b.vendor_id ilike '%'||v_search||'%')
      order by r.created_at desc,r.id desc offset p_offset limit p_limit
    ) x;
 elsif p_section='merchants' then
   perform wantiss_import_private.require_admin('importer.usage.adjust','view');
   if p_filter is null or p_filter not in ('all','approved','suspended','revoked') then raise exception 'IMPORT_INVALID_FILTER' using errcode='22023'; end if;
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
      select a.business_id,b.name as business_name,b.vendor_id,b.verification,a.status as access_status,a.platforms,a.updated_at,
        exists(select 1 from public.business_members bm where bm.business_id=b.id and bm.user_id=auth.uid()) as self_business,
        case when q.id is null then null else to_jsonb(q)-'grant_key'-'subscription_id' end as quota,
        wantiss_import_private.quota_effective(q) as active_period,
        (select to_jsonb(g)-'reason' from wantiss_import_private.lifetime_grants g where g.business_id=a.business_id) as lifetime
      from wantiss_import_private.access a join public.businesses b on b.id=a.business_id
      left join lateral (select z.* from wantiss_import_private.quota_periods z where z.business_id=a.business_id
         order by (z.revoked_at is null and z.starts_at<=now() and z.ends_at>now()) desc,z.starts_at desc,z.id desc limit 1) q on true
      where (p_filter='all' or a.status=p_filter) and (v_search='' or b.name ilike '%'||v_search||'%' or b.vendor_id ilike '%'||v_search||'%')
      order by a.updated_at desc,a.business_id offset p_offset limit p_limit
    ) x;
 elsif p_section='plans' then
   perform wantiss_import_private.require_admin('importer.plans.manage','view');
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
      select p.* from wantiss_import_private.plan_versions p where v_search='' or p.plan_code ilike '%'||v_search||'%' or p.display_name ilike '%'||v_search||'%'
      order by p.created_at desc,p.id desc offset p_offset limit p_limit) x;
 elsif p_section='budgets' then
   perform wantiss_import_private.require_admin('importer.provider.manage','view');
   select jsonb_build_object('settings',to_jsonb(s),'budgets',coalesce((select jsonb_agg(to_jsonb(x)) from
      (select * from wantiss_import_private.provider_budgets order by period_start desc,kind offset p_offset limit p_limit) x),'[]'::jsonb))
   into result from wantiss_import_private.settings s where singleton;
 else raise exception 'IMPORT_INVALID_SECTION' using errcode='22023';
 end if;
 return result;
end $function$;
