-- Wallet-backed importer subscription and paid monthly top-up contracts. All purchase gates OFF.
alter table wantiss_import_private.settings add column import_wallet_billing_enabled boolean not null default false,
 add column import_card_billing_enabled boolean not null default false;
alter table wantiss_import_private.subscriptions drop constraint subscriptions_provider_check,
 add constraint subscriptions_provider_check check(provider in ('wallet','stripe','apple','google'));
alter table wantiss_import_private.billing_event_receipts drop constraint billing_event_receipts_provider_check,
 add constraint billing_event_receipts_provider_check check(provider in ('wallet','stripe','apple','google'));
create table wantiss_import_private.wallet_subscription_terms(
 subscription_id uuid primary key references wantiss_import_private.subscriptions(id),
 regular_minor bigint not null check(regular_minor>0), offer_minor bigint not null check(offer_minor>=0 and offer_minor<=regular_minor),
 offer_cycles integer not null check(offer_cycles between 0 and 12), cycles_paid integer not null check(cycles_paid>=0),
 auto_renew boolean not null default false, updated_at timestamptz not null default now()
);
create table wantiss_import_private.topup_packs(
 id uuid primary key default gen_random_uuid(), pack_code text not null check(pack_code~'^[a-z][a-z0-9_]{1,49}$'),
 version integer not null check(version>0), display_name text not null check(length(display_name) between 1 and 100),
 price_minor bigint not null check(price_minor between 1 and 10000000000),
 import_units bigint not null check(import_units between 0 and 1000000), refresh_units bigint not null check(refresh_units between 0 and 1000000),
 upload_units bigint not null check(upload_units between 0 and 1000000), bytes_units bigint not null check(bytes_units between 0 and 1000000000000),
 attempt_units bigint not null check(attempt_units between 1 and 1000000 and attempt_units>=import_units+refresh_units),
 available boolean not null default false, created_at timestamptz not null default now(),
 unique(pack_code,version),check(import_units+refresh_units+upload_units>0)
);
create unique index import_one_topup_pack_version on wantiss_import_private.topup_packs(pack_code) where available;
create table wantiss_import_private.wallet_import_purchases(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id),
 payer_user_id uuid not null references auth.users(id), operation_key uuid not null,
 kind text not null check(kind in ('subscription','topup')), plan_id uuid references wantiss_import_private.plan_versions(id), pack_id uuid references wantiss_import_private.topup_packs(id),
 subscription_id uuid references wantiss_import_private.subscriptions(id), quota_id uuid not null references wantiss_import_private.quota_periods(id),
 price_minor bigint not null check(price_minor>=0), wallet_tx uuid unique references public.wallet_transactions(id),
 request_hash text not null, created_at timestamptz not null default now(),
 check((kind='subscription' and plan_id is not null and pack_id is null and subscription_id is not null) or (kind='topup' and pack_id is not null and plan_id is null)),
 check((price_minor=0)=(wallet_tx is null)),unique(business_id,operation_key)
);
create index import_wallet_purchase_payer on wantiss_import_private.wallet_import_purchases(payer_user_id);
create index import_wallet_purchase_plan on wantiss_import_private.wallet_import_purchases(plan_id);
create index import_wallet_purchase_pack on wantiss_import_private.wallet_import_purchases(pack_id);
create index import_wallet_purchase_subscription on wantiss_import_private.wallet_import_purchases(subscription_id);
create index import_wallet_purchase_quota on wantiss_import_private.wallet_import_purchases(quota_id);
create unique index import_wallet_purchase_paid_cycle on wantiss_import_private.wallet_import_purchases(quota_id) where kind='subscription';
alter table wantiss_import_private.wallet_subscription_terms enable row level security;
alter table wantiss_import_private.topup_packs enable row level security;
alter table wantiss_import_private.wallet_import_purchases enable row level security;
revoke all on wantiss_import_private.wallet_subscription_terms,wantiss_import_private.topup_packs,wantiss_import_private.wallet_import_purchases from public,anon,authenticated,service_role;
create function public.wantiss_import_admin_save_topup_pack(p_code text,p_name text,p_price bigint,p_imports bigint,p_refreshes bigint,p_uploads bigint,p_bytes bigint,p_attempts bigint,p_publish boolean,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v integer;result uuid;
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 select coalesce(max(version),0)+1 into v from wantiss_import_private.topup_packs where pack_code=p_code;
 if p_publish then update wantiss_import_private.topup_packs set available=false where pack_code=p_code and available;end if;
 insert into wantiss_import_private.topup_packs(pack_code,version,display_name,price_minor,import_units,refresh_units,upload_units,bytes_units,attempt_units,available)
 values(p_code,v,btrim(p_name),p_price,p_imports,p_refreshes,p_uploads,p_bytes,p_attempts,p_publish) returning id into result;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'import_topup_pack_created','import_topup_pack',result::text,btrim(p_reason),jsonb_build_object('version',v,'price_minor',p_price,'published',p_publish));
 return result;
end $$;
create function public.wantiss_import_admin_disable_topup_pack(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 update wantiss_import_private.topup_packs set available=false where id=p_id;
 if not found then raise exception 'IMPORT_TOPUP_NOT_FOUND' using errcode='P0002';end if;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'import_topup_pack_disabled','import_topup_pack',p_id::text,btrim(p_reason),jsonb_build_object('available',false));
end $$;
create function public.wantiss_import_admin_topup_packs() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.plans.manage','view');
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (select * from wantiss_import_private.topup_packs order by created_at desc,id limit 100) x),'[]');
end $$;
create function wantiss_import_private.purchase_owner(p_business uuid,p_user uuid) returns boolean language sql stable set search_path='' as $$
 select wantiss_import_private.member_allowed(p_business,p_user,true) and exists(select 1 from public.business_features where business_id=p_business and feature='general' and status='active') and exists(select 1 from wantiss_import_private.access where business_id=p_business and status='approved')
$$;
create function public.wantiss_import_billing_catalogue(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare enabled boolean;
begin
 if not wantiss_import_private.member_allowed(p_business,auth.uid(),false) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 select billing_enabled and import_wallet_billing_enabled into enabled from wantiss_import_private.settings where singleton;
 return jsonb_build_object('wallet_purchases_enabled',enabled and wantiss_import_private.purchase_owner(p_business,auth.uid()),'card_purchases_enabled',false,
 'packs',coalesce((select jsonb_agg(to_jsonb(x)-'created_at' order by x.price_minor,x.id) from wantiss_import_private.topup_packs x where x.available),'[]'),
 'subscription',(select jsonb_build_object('id',s.id,'state',s.state,'period_end',s.period_end,'plan_id',s.plan_version_id,'auto_renew',t.auto_renew,'price_minor',case when t.cycles_paid<t.offer_cycles then t.offer_minor else t.regular_minor end) from wantiss_import_private.subscriptions s join wantiss_import_private.wallet_subscription_terms t on t.subscription_id=s.id where s.business_id=p_business order by s.period_end desc,s.id limit 1));
end $$;
-- A purchase consumes exactly its current period. No purchased credits carry over.
create function public.wantiss_import_buy_topup_wallet(p_business uuid,p_pack uuid,p_key uuid,p_expected_minor bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s wantiss_import_private.settings%rowtype;q wantiss_import_private.quota_periods%rowtype;pack wantiss_import_private.topup_packs%rowtype;old wantiss_import_private.wallet_import_purchases%rowtype;purchase_id uuid:=gen_random_uuid();tx uuid;fingerprint text;
begin
 if not wantiss_import_private.purchase_owner(p_business,auth.uid()) or p_key is null or p_pack is null or p_expected_minor is null then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 fingerprint:=md5(jsonb_build_object('pack',p_pack,'amount',p_expected_minor)::text);
 select * into s from wantiss_import_private.settings where singleton for update;
 if not wantiss_import_private.purchase_owner(p_business,auth.uid()) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into old from wantiss_import_private.wallet_import_purchases where business_id=p_business and operation_key=p_key;
 if found then
  if old.request_hash is distinct from fingerprint or old.payer_user_id<>auth.uid() or old.kind<>'topup' then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',old.id,'quota_id',old.quota_id,'price_minor',old.price_minor);
 end if;
 if not s.billing_enabled or not s.import_wallet_billing_enabled then raise exception 'IMPORT_BILLING_DISABLED' using errcode='55000';end if;
 perform wantiss_import_private.ensure_lifetime_period(p_business);
 select * into q from wantiss_import_private.quota_periods x where x.business_id=p_business and wantiss_import_private.quota_effective(x) and x.source in ('subscription','lifetime') for update;
 if not found then raise exception 'IMPORT_ACTIVE_MONTHLY_ALLOWANCE_REQUIRED' using errcode='55000';end if;
 select * into pack from wantiss_import_private.topup_packs where topup_packs.id=p_pack and available;
 if not found or pack.price_minor<>p_expected_minor then raise exception 'IMPORT_PRICE_CHANGED' using errcode='40001';end if;
 tx:=wantiss_import_private.general_wallet_effect(auth.uid(),pack.price_minor,'debit','general_import_topup',purchase_id,jsonb_build_object('business_id',p_business,'pack_id',p_pack,'quota_id',q.id));
 update wantiss_import_private.quota_periods set import_limit=import_limit+pack.import_units,refresh_limit=refresh_limit+pack.refresh_units,upload_limit=upload_limit+pack.upload_units,bytes_limit=bytes_limit+pack.bytes_units,attempt_limit=attempt_limit+pack.attempt_units where quota_periods.id=q.id;
 insert into wantiss_import_private.wallet_import_purchases(id,business_id,payer_user_id,operation_key,kind,pack_id,subscription_id,quota_id,price_minor,wallet_tx,request_hash)
 values(purchase_id,p_business,auth.uid(),p_key,'topup',p_pack,q.subscription_id,q.id,pack.price_minor,tx,fingerprint);
 return jsonb_build_object('id',purchase_id,'quota_id',q.id,'price_minor',pack.price_minor,'expires_at',q.ends_at);
end $$;
-- Monthly Wallet subscriptions retain the approved immutable plan/offer; a new price version
-- never retroactively alters contracted terms. Renewal is opt-in and disabled globally.
create function wantiss_import_private.wallet_subscription_cycle(p_subscription uuid,p_key uuid,p_expected_minor bigint,p_fingerprint text) returns jsonb
language plpgsql set search_path='' as $$
declare sub wantiss_import_private.subscriptions%rowtype;t wantiss_import_private.wallet_subscription_terms%rowtype;p wantiss_import_private.plan_versions%rowtype;q uuid;purchase uuid:=gen_random_uuid();tx uuid;cost bigint;start_at timestamptz;end_at timestamptz;old wantiss_import_private.wallet_import_purchases%rowtype;
begin
 select * into sub from wantiss_import_private.subscriptions where id=p_subscription and provider='wallet' for update;
 select * into t from wantiss_import_private.wallet_subscription_terms where subscription_id=sub.id for update;
 select * into p from wantiss_import_private.plan_versions where id=sub.plan_version_id;
 if sub.id is null or t.subscription_id is null or not wantiss_import_private.purchase_owner(sub.business_id,sub.payer_user_id) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into old from wantiss_import_private.wallet_import_purchases where business_id=sub.business_id and operation_key=p_key;
 if found then
  if old.request_hash is distinct from p_fingerprint or old.subscription_id is distinct from sub.id or old.kind<>'subscription' then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',old.id,'subscription_id',sub.id,'quota_id',old.quota_id,'price_minor',old.price_minor);
 end if;
 if not exists(select 1 from wantiss_import_private.settings where singleton and billing_enabled and import_wallet_billing_enabled) then raise exception 'IMPORT_BILLING_DISABLED' using errcode='55000';end if;
 if exists(select 1 from wantiss_import_private.quota_periods where business_id=sub.business_id and revoked_at is null and ends_at>now()) or (sub.state not in ('pending','active','past_due','expired')) then raise exception 'IMPORT_OVERLAPPING_PERIOD' using errcode='55000';end if;
 cost:=case when t.cycles_paid<t.offer_cycles then t.offer_minor else t.regular_minor end;
 if cost<>p_expected_minor then raise exception 'IMPORT_PRICE_CHANGED' using errcode='40001';end if;
 start_at:=now();end_at:=((start_at at time zone 'UTC')+make_interval(months=>p.interval_months)) at time zone 'UTC';
 if cost>0 then tx:=wantiss_import_private.general_wallet_effect(sub.payer_user_id,cost,'debit','general_import_subscription',purchase,jsonb_build_object('business_id',sub.business_id,'subscription_id',sub.id,'plan_id',p.id));end if;
 update wantiss_import_private.subscriptions set state='active',verified_at=now(),period_start=start_at,period_end=end_at where id=sub.id;
 insert into wantiss_import_private.quota_periods(business_id,subscription_id,source,grant_key,grant_reason,starts_at,ends_at,import_limit,refresh_limit,upload_limit,bytes_limit,attempt_limit,concurrency_limit)
 values(sub.business_id,sub.id,'subscription',p_key,'Verified Wallet billing cycle',start_at,end_at,p.import_limit,p.refresh_limit,p.upload_limit,p.upload_bytes_limit,p.attempt_limit,p.concurrency_limit) returning id into q;
 insert into wantiss_import_private.wallet_import_purchases(id,business_id,payer_user_id,operation_key,kind,plan_id,subscription_id,quota_id,price_minor,wallet_tx,request_hash)
 values(purchase,sub.business_id,sub.payer_user_id,p_key,'subscription',p.id,sub.id,q,cost,tx,p_fingerprint);
 insert into wantiss_import_private.billing_event_receipts(provider,event_id,subscription_id,event_kind,provider_period_ref,provider_occurred_at,verified_at,canonical_financial_ref,quota_period_id)
 values('wallet',purchase::text,sub.id,'paid',q::text,now(),now(),coalesce(tx::text,'complimentary:'||purchase::text),q);
 update wantiss_import_private.wallet_subscription_terms set cycles_paid=cycles_paid+1,updated_at=now() where subscription_id=sub.id;
 return jsonb_build_object('id',purchase,'subscription_id',sub.id,'quota_id',q,'price_minor',cost,'period_end',end_at);
end $$;
-- Initial purchase; zero cost promotional first cycles are supported but require an explicit merchant purchase.
create function public.wantiss_import_buy_plan_wallet(p_business uuid,p_plan uuid,p_key uuid,p_expected_minor bigint,p_auto_renew boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.plan_versions%rowtype;d wantiss_import_private.plan_discounts%rowtype;old wantiss_import_private.wallet_import_purchases%rowtype;sid uuid:=gen_random_uuid();cost bigint;cycles integer;fingerprint text;
begin
 if p_key is null or p_plan is null or p_expected_minor is null or p_auto_renew is null or not wantiss_import_private.purchase_owner(p_business,auth.uid()) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 fingerprint:=md5(jsonb_build_object('plan',p_plan,'amount',p_expected_minor,'auto_renew',p_auto_renew)::text);
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into old from wantiss_import_private.wallet_import_purchases where business_id=p_business and operation_key=p_key;
 if found then
  if old.request_hash is distinct from fingerprint or old.payer_user_id<>auth.uid() or old.kind<>'subscription' then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',old.id,'subscription_id',old.subscription_id,'quota_id',old.quota_id,'price_minor',old.price_minor);
 end if;
 if not exists(select 1 from wantiss_import_private.settings where singleton and billing_enabled and import_wallet_billing_enabled) then raise exception 'IMPORT_BILLING_DISABLED' using errcode='55000';end if;
 if exists(select 1 from wantiss_import_private.lifetime_grants where business_id=p_business and status<>'revoked') or exists(select 1 from wantiss_import_private.quota_periods where business_id=p_business and revoked_at is null and ends_at>now()) or exists(select 1 from wantiss_import_private.subscriptions where business_id=p_business and state in ('pending','active','past_due') and (period_end>now() or provider<>'wallet')) then raise exception 'IMPORT_OVERLAPPING_PERIOD' using errcode='55000';end if;
 select * into p from wantiss_import_private.plan_versions where id=p_plan and available and currency='USD';
 if not found then raise exception 'IMPORT_PLAN_NOT_AVAILABLE' using errcode='55000';end if;
 select * into d from wantiss_import_private.plan_discounts where plan_version_id=p.id and enabled and starts_at<=now() and ends_at>now() limit 1;
 cost:=case when d.id is null then p.price_minor when d.discount_type='percent' then greatest(0,p.price_minor-round(p.price_minor::numeric*d.discount_value/10000)::bigint) else greatest(0,p.price_minor-d.discount_value) end;
 cycles:=coalesce(d.discount_cycles,0);
 if cost<>p_expected_minor then raise exception 'IMPORT_PRICE_CHANGED' using errcode='40001';end if;
 update wantiss_import_private.wallet_subscription_terms t set auto_renew=false,updated_at=now() from wantiss_import_private.subscriptions oldsub where t.subscription_id=oldsub.id and oldsub.business_id=p_business;
 update wantiss_import_private.subscriptions set state='expired' where business_id=p_business and provider='wallet' and period_end<=now() and state in ('active','past_due');
 insert into wantiss_import_private.subscriptions(id,business_id,plan_version_id,payer_user_id,provider,provider_subscription_ref,state,period_start,period_end)
 values(sid,p_business,p.id,auth.uid(),'wallet',sid::text,'pending',now(),now()+interval '1 second');
 insert into wantiss_import_private.wallet_subscription_terms(subscription_id,regular_minor,offer_minor,offer_cycles,cycles_paid,auto_renew) values(sid,p.price_minor,cost,cycles,0,p_auto_renew);
 return wantiss_import_private.wallet_subscription_cycle(sid,p_key,p_expected_minor,fingerprint);
end $$;
create function public.wantiss_import_wallet_renewal_preference(p_business uuid,p_subscription uuid,p_auto_renew boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_auto_renew is null or not wantiss_import_private.purchase_owner(p_business,auth.uid()) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 update wantiss_import_private.wallet_subscription_terms t set auto_renew=p_auto_renew,updated_at=now() from wantiss_import_private.subscriptions s
 where t.subscription_id=s.id and s.id=p_subscription and s.business_id=p_business and s.payer_user_id=auth.uid() and s.provider='wallet';
 if not found then raise exception 'IMPORT_SUBSCRIPTION_NOT_FOUND' using errcode='P0002';end if;
end $$;
create function public.wantiss_import_wallet_renewals(p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path='' as $$
declare sub record;n integer:=0;failures integer:=0;cost bigint;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'IMPORT_INVALID_PAGE' using errcode='22023';end if;
 perform 1 from wantiss_import_private.settings where singleton and billing_enabled and import_wallet_billing_enabled for update;
 if not found then return jsonb_build_object('renewed',0,'failed',0,'disabled',true);end if;
 for sub in select s.id,s.business_id,s.period_end,t.regular_minor,t.offer_minor,t.offer_cycles,t.cycles_paid from wantiss_import_private.subscriptions s join wantiss_import_private.wallet_subscription_terms t on t.subscription_id=s.id
 where s.provider='wallet' and s.state='active' and s.period_end<=now() and t.auto_renew order by s.period_end,s.id limit p_limit loop
  begin
   cost:=case when sub.cycles_paid<sub.offer_cycles then sub.offer_minor else sub.regular_minor end;
   perform wantiss_import_private.wallet_subscription_cycle(sub.id,gen_random_uuid(),cost,md5(sub.id::text||sub.period_end::text));n:=n+1;
  exception when object_not_in_prerequisite_state or insufficient_privilege then
   update wantiss_import_private.subscriptions set state='past_due' where id=sub.id;
   failures:=failures+1;
  end;
 end loop;
 return jsonb_build_object('renewed',n,'failed',failures,'disabled',false);
end $$;
-- For failed/disabled renewal, merchant can explicitly retry after the old period ends.
create function public.wantiss_import_renew_plan_wallet(p_business uuid,p_subscription uuid,p_key uuid,p_expected_minor bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_key is null or p_expected_minor is null or not wantiss_import_private.purchase_owner(p_business,auth.uid()) or not exists(select 1 from wantiss_import_private.subscriptions where id=p_subscription and business_id=p_business and payer_user_id=auth.uid() and provider='wallet') then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 return wantiss_import_private.wallet_subscription_cycle(p_subscription,p_key,p_expected_minor,md5(jsonb_build_object('subscription',p_subscription,'amount',p_expected_minor)::text));
end $$;
-- Keep paid top-up increments protected from administrative quota edits.
create function wantiss_import_private.preserve_paid_topup_limits() returns trigger language plpgsql set search_path='' as $$
declare totals record;
begin
 if tg_op='UPDATE' and (new.import_limit,new.refresh_limit,new.upload_limit,new.bytes_limit,new.attempt_limit) is distinct from (old.import_limit,old.refresh_limit,old.upload_limit,old.bytes_limit,old.attempt_limit) then
  select coalesce(sum(p.import_units),0) imports,coalesce(sum(p.refresh_units),0) refreshes,coalesce(sum(p.upload_units),0) uploads,coalesce(sum(p.bytes_units),0) bytes,coalesce(sum(p.attempt_units),0) attempts into totals
  from wantiss_import_private.wallet_import_purchases x join wantiss_import_private.topup_packs p on p.id=x.pack_id where x.quota_id=old.id and x.kind='topup';
  if totals.imports+totals.refreshes+totals.uploads>0 and (new.import_limit<totals.imports or new.refresh_limit<totals.refreshes or new.upload_limit<totals.uploads or new.bytes_limit<totals.bytes or new.attempt_limit<totals.attempts) then raise exception 'IMPORT_PAID_TOPUP_LIMITS_PROTECTED' using errcode='23514';end if;
 end if;
 return new;
end $$;
create trigger protect_paid_topup_limits before update on wantiss_import_private.quota_periods for each row execute function wantiss_import_private.preserve_paid_topup_limits();
do $acl$ declare r record;begin
 for r in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where
 (n.nspname='wantiss_import_private' and p.proname in ('purchase_owner','wallet_subscription_cycle','preserve_paid_topup_limits')) or
 (n.nspname='public' and p.proname in ('wantiss_import_admin_save_topup_pack','wantiss_import_admin_disable_topup_pack','wantiss_import_admin_topup_packs','wantiss_import_billing_catalogue','wantiss_import_buy_topup_wallet','wantiss_import_buy_plan_wallet','wantiss_import_wallet_renewal_preference','wantiss_import_wallet_renewals','wantiss_import_renew_plan_wallet'))
 loop execute format('revoke all on function %s from public,anon,authenticated,service_role',r.sig);end loop;end $acl$;
grant execute on function public.wantiss_import_admin_save_topup_pack(text,text,bigint,bigint,bigint,bigint,bigint,bigint,boolean,text),public.wantiss_import_admin_disable_topup_pack(uuid,text),public.wantiss_import_admin_topup_packs(),public.wantiss_import_billing_catalogue(uuid),public.wantiss_import_buy_topup_wallet(uuid,uuid,uuid,bigint),public.wantiss_import_buy_plan_wallet(uuid,uuid,uuid,bigint,boolean),public.wantiss_import_wallet_renewal_preference(uuid,uuid,boolean),public.wantiss_import_renew_plan_wallet(uuid,uuid,uuid,bigint) to authenticated;
grant execute on function public.wantiss_import_wallet_renewals(integer) to service_role;

create or replace function public.wantiss_import_admin_adjust_lifetime(p_business_id uuid,p_import_limit bigint,p_refresh_limit bigint,p_upload_limit bigint,p_bytes_limit bigint,p_attempt_limit bigint,p_concurrency_limit integer,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare g wantiss_import_private.lifetime_grants%rowtype; q wantiss_import_private.quota_periods%rowtype; extra record;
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
  select coalesce(sum(p.import_units),0) imports,coalesce(sum(p.refresh_units),0) refreshes,coalesce(sum(p.upload_units),0) uploads,coalesce(sum(p.bytes_units),0) bytes,coalesce(sum(p.attempt_units),0) attempts into extra from wantiss_import_private.wallet_import_purchases x join wantiss_import_private.topup_packs p on p.id=x.pack_id where x.quota_id=q.id and x.kind='topup';
  if p_import_limit+extra.imports<q.import_used+q.import_reserved or p_refresh_limit+extra.refreshes<q.refresh_used+q.refresh_reserved or p_upload_limit+extra.uploads<q.upload_used+q.upload_reserved or p_bytes_limit+extra.bytes<q.bytes_used+q.bytes_reserved or p_attempt_limit+extra.attempts<q.attempt_used then raise exception 'IMPORT_LIMIT_BELOW_USAGE' using errcode='23514'; end if;
  update wantiss_import_private.quota_periods set import_limit=p_import_limit+extra.imports,refresh_limit=p_refresh_limit+extra.refreshes,upload_limit=p_upload_limit+extra.uploads,bytes_limit=p_bytes_limit+extra.bytes,attempt_limit=p_attempt_limit+extra.attempts,concurrency_limit=p_concurrency_limit where id=q.id;
 end if;
 update wantiss_import_private.lifetime_grants set import_limit=p_import_limit,refresh_limit=p_refresh_limit,upload_limit=p_upload_limit,bytes_limit=p_bytes_limit,attempt_limit=p_attempt_limit,concurrency_limit=p_concurrency_limit,updated_at=now() where id=g.id;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(auth.uid(),'import_lifetime_adjusted','product_import_lifetime',g.id::text,btrim(p_reason),to_jsonb(g),(select to_jsonb(x) from wantiss_import_private.lifetime_grants x where x.id=g.id));
end $$;
