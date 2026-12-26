-- Paid verification/repacking: a quote is never proof of payment. All monetary operations use the existing Wantiss USD Wallet.
create table private.konsoliss_warehouse_service_orders(
 id uuid primary key default gen_random_uuid(),
 piece_id uuid not null references public.konsoliss_consignment_pieces(id),
 customer_id uuid not null references auth.users(id),
 kind text not null check(kind in ('verify','repack')),
 status text not null default 'requested' check(status in('requested','quoted','paid','completed','cancelled','refunded')),
 quote_version integer not null default 0 check(quote_version>=0),
 quoted_cents integer check(quoted_cents between 1 and 1000000),
 quote_scope text,
 wallet_transaction_id uuid unique references public.wallet_transactions(id),
 refund_transaction_id uuid unique references public.wallet_transactions(id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 paid_at timestamptz,completed_at timestamptz,
 check(status not in('quoted','paid','completed','refunded') or (quote_version>0 and quoted_cents is not null and length(trim(quote_scope))>=10)),
 check(status not in('paid','completed','refunded') or (wallet_transaction_id is not null and paid_at is not null)),
 check(status<>'completed' or completed_at is not null),
 check(status<>'refunded' or refund_transaction_id is not null)
);
create unique index konsoliss_warehouse_service_one_active on private.konsoliss_warehouse_service_orders(piece_id,kind) where status not in('cancelled','refunded');
create index konsoliss_warehouse_service_lookup on private.konsoliss_warehouse_service_orders(piece_id,kind,created_at desc);
alter table private.konsoliss_warehouse_service_orders enable row level security;
revoke all on private.konsoliss_warehouse_service_orders from public,anon,authenticated;

-- Preserve any legacy open requests without representing them as paid.
insert into private.konsoliss_warehouse_service_orders(piece_id,customer_id,kind)
select p.id,p.customer_id,v.kind from private.konsoliss_warehouse_piece_ops o join public.konsoliss_consignment_pieces p on p.id=o.piece_id
cross join lateral (values('verify',o.verification_status),('repack',o.repack_status)) v(kind,state)
where v.state='requested';

create function private.konsoliss_warehouse_service_lock(p_id uuid,p_staff boolean)
returns private.konsoliss_warehouse_service_orders language plpgsql set search_path='' as $$
declare r private.konsoliss_warehouse_service_orders%rowtype;
begin
 if auth.uid() is null or (p_staff and not private.konsoliss_warehouse_staff()) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 select * into r from private.konsoliss_warehouse_service_orders where id=p_id and (p_staff or customer_id=auth.uid());
 if not found then raise exception 'SERVICE_NOT_FOUND' using errcode='P0002';end if;
 perform 1 from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 select * into r from private.konsoliss_warehouse_service_orders where id=p_id for update;
 return r;
end $$;

create function public.konsoliss_warehouse_quote_service(p_service uuid,p_cents integer,p_scope text,p_expected_version integer) returns void language plpgsql security definer set search_path='' as $$
declare r private.konsoliss_warehouse_service_orders%rowtype;
begin
 r:=private.konsoliss_warehouse_service_lock(p_service,true);
 if r.status not in('requested','quoted') or p_expected_version is distinct from r.quote_version then raise exception 'SERVICE_QUOTE_CHANGED' using errcode='40001';end if;
 if p_cents is null or p_cents not between 1 and 1000000 or length(trim(coalesce(p_scope,''))) not between 10 and 1000 then raise exception 'SERVICE_PRICE_AND_SCOPE_REQUIRED' using errcode='22023';end if;
 if r.status='quoted' and (r.quoted_cents,r.quote_scope) is not distinct from (p_cents,trim(p_scope)) then return;end if;
 update private.konsoliss_warehouse_service_orders set status='quoted',quoted_cents=p_cents,quote_scope=trim(p_scope),quote_version=quote_version+1,updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_quoted','consignment_piece',r.piece_id::text,jsonb_build_object('service_id',r.id,'kind',r.kind,'quote_version',r.quote_version+1,'cents',p_cents,'scope',trim(p_scope)));
end $$;

create function public.konsoliss_warehouse_pay_service(p_service uuid,p_expected_cents integer,p_expected_version integer) returns uuid language plpgsql security definer set search_path='' as $$
declare r private.konsoliss_warehouse_service_orders%rowtype; p public.konsoliss_consignment_pieces%rowtype; tx uuid;
begin
 r:=private.konsoliss_warehouse_service_lock(p_service,false);
 if p_expected_cents is distinct from r.quoted_cents or p_expected_version is distinct from r.quote_version or r.quoted_cents is null then raise exception 'SERVICE_QUOTE_CHANGED' using errcode='40001';end if;
 if r.status in('paid','completed') then return r.wallet_transaction_id;end if;
 if r.status<>'quoted' then raise exception 'SERVICE_NOT_QUOTED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id;
 if p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_unallocated(p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 perform private.lock_wallet_account_access(auth.uid());
 if private.wallet_account_access(auth.uid())<>'active' then raise exception 'WALLET_NOT_ACTIVE' using errcode='42501';end if;
 update public.wallets set balance=balance-r.quoted_cents::numeric/100,updated_at=now() where user_id=auth.uid() and balance::text not in('NaN','Infinity','-Infinity') and balance>=r.quoted_cents::numeric/100;
 if not found then raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode='55000';end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(auth.uid(),r.quoted_cents::numeric/100,r.quoted_cents::numeric/100,'USD','completed','Konsoliss warehouse service','Konsoliss','konsoliss_warehouse_service','debit',r.id::text,jsonb_build_object('piece_id',r.piece_id,'kind',r.kind,'quote_version',r.quote_version)) returning id into tx;
 update private.konsoliss_warehouse_service_orders set status='paid',wallet_transaction_id=tx,paid_at=now(),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_paid','consignment_piece',r.piece_id::text,jsonb_build_object('service_id',r.id,'wallet_tx',tx,'amount_cents',r.quoted_cents));
 return tx;
end $$;

create function public.konsoliss_warehouse_cancel_service(p_service uuid,p_reason text default null) returns void language plpgsql security definer set search_path='' as $$
declare r private.konsoliss_warehouse_service_orders%rowtype; staff boolean:=private.konsoliss_warehouse_staff(); tx uuid;
begin
 r:=private.konsoliss_warehouse_service_lock(p_service,staff);
 if r.status in('cancelled','refunded') then return;end if;
 if r.status not in('requested','quoted','paid') or (r.status='paid' and not staff) then raise exception 'SERVICE_NOT_CANCELLABLE' using errcode='55000';end if;
 if staff and length(trim(coalesce(p_reason,'')))<10 then raise exception 'AUDIT_REASON_REQUIRED' using errcode='22023';end if;
 if r.status='paid' then
  if not exists(select 1 from public.wallet_transactions t where t.id=r.wallet_transaction_id and t.user_id=r.customer_id and t.direction='debit' and t.status='completed' and t.wallet_currency='USD' and t.wallet_amount=r.quoted_cents::numeric/100 and t.reference_id=r.id::text and t.activity_type='konsoliss_warehouse_service') then raise exception 'SERVICE_PAYMENT_NOT_VERIFIED' using errcode='55000';end if;
  perform private.lock_wallet_account_access(r.customer_id);
  update public.wallets set balance=balance+r.quoted_cents::numeric/100,updated_at=now() where user_id=r.customer_id and balance::text not in('NaN','Infinity','-Infinity');
  if not found then raise exception 'REFUND_WALLET_UNAVAILABLE' using errcode='55000';end if;
  insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
  values(r.customer_id,r.quoted_cents::numeric/100,r.quoted_cents::numeric/100,'USD','completed','Konsoliss warehouse service refund','Konsoliss','konsoliss_warehouse_service_refund','credit',r.id::text,jsonb_build_object('original_wallet_tx',r.wallet_transaction_id,'piece_id',r.piece_id)) returning id into tx;
  update private.konsoliss_warehouse_service_orders set status='refunded',refund_transaction_id=tx,updated_at=now() where id=r.id;
 else update private.konsoliss_warehouse_service_orders set status='cancelled',updated_at=now() where id=r.id;end if;
 if r.kind='verify' then update private.konsoliss_warehouse_piece_ops set verification_status='not_requested',updated_at=now() where piece_id=r.piece_id and verification_status='requested';
 else update private.konsoliss_warehouse_piece_ops set repack_status='not_requested',updated_at=now() where piece_id=r.piece_id and repack_status='requested';end if;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_cancelled','consignment_piece',r.piece_id::text,jsonb_build_object('service_id',r.id,'reason',case when staff then p_reason else 'Customer cancelled before payment' end,'refund_wallet_tx',tx));
end $$;

revoke all on function private.konsoliss_warehouse_service_lock(uuid,boolean) from public,anon,authenticated;
revoke all on function public.konsoliss_warehouse_quote_service(uuid,integer,text,integer),public.konsoliss_warehouse_pay_service(uuid,integer,integer),public.konsoliss_warehouse_cancel_service(uuid,text) from public,anon,authenticated;
grant execute on function public.konsoliss_warehouse_quote_service(uuid,integer,text,integer),public.konsoliss_warehouse_pay_service(uuid,integer,integer),public.konsoliss_warehouse_cancel_service(uuid,text) to authenticated;

create or replace function public.konsoliss_warehouse_request_service(p_piece uuid,p_kind text) returns void language plpgsql security definer set search_path='' as $$
declare p public.konsoliss_consignment_pieces%rowtype;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=auth.uid() for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_unallocated(p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 insert into private.konsoliss_warehouse_piece_ops(piece_id) values(p.id) on conflict do nothing;
 if p_kind='verify' then
  update private.konsoliss_warehouse_piece_ops set verification_status='requested',updated_at=now() where piece_id=p.id and verification_status='not_requested';
 elsif p_kind='repack' then
  update private.konsoliss_warehouse_piece_ops set repack_status='requested',updated_at=now() where piece_id=p.id and repack_status='not_requested';
 else raise exception 'INVALID_SERVICE' using errcode='22023';end if;
 if found then insert into private.konsoliss_warehouse_service_orders(piece_id,customer_id,kind) values(p.id,p.customer_id,p_kind); insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_requested','consignment_piece',p.id::text,jsonb_build_object('service',p_kind));end if;
end $$;

create or replace function public.konsoliss_warehouse_complete_service(p_piece uuid,p_kind text,p_evidence text,p_length numeric default null,p_width numeric default null,p_height numeric default null,p_kg numeric default null) returns void language plpgsql security definer set search_path='' as $$
declare p public.konsoliss_consignment_pieces%rowtype; o private.konsoliss_warehouse_piece_ops%rowtype; v numeric; r private.konsoliss_warehouse_service_orders%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_evidence,'')))<10 then raise exception 'EVIDENCE_REQUIRED' using errcode='22023';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_unallocated(p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 select * into o from private.konsoliss_warehouse_piece_ops where piece_id=p.id for update;
 select * into r from private.konsoliss_warehouse_service_orders where piece_id=p.id and kind=p_kind and status='paid' for update;
 if not found or not exists(select 1 from public.wallet_transactions t where t.id=r.wallet_transaction_id and t.user_id=p.customer_id and t.reference_id=r.id::text and t.activity_type='konsoliss_warehouse_service' and t.status='completed' and t.direction='debit' and t.wallet_currency='USD' and t.wallet_amount=r.quoted_cents::numeric/100) then raise exception 'SERVICE_PAYMENT_REQUIRED' using errcode='55000';end if;
 if p_kind='verify' and o.verification_status='requested' then
  update private.konsoliss_warehouse_piece_ops set verification_status='completed',verified_at=now(),updated_at=now() where piece_id=p.id;
 elsif p_kind='repack' and o.repack_status='requested' then
  if p_length is null or p_width is null or p_height is null or least(p_length,p_width,p_height)<=0 or greatest(p_length,p_width,p_height)>=10000 or p_kg is null or p_kg<=0 or p_kg>=100000 then raise exception 'VALID_MEASUREMENTS_REQUIRED' using errcode='22023';end if;
  v:=round(p_length*p_width*p_height/1000000,6);
  update public.konsoliss_consignment_pieces set measured_cbm=v,measured_kg=p_kg where id=p.id;
  update public.konsoliss_booking_orders set received_cbm=(select coalesce(sum(measured_cbm),0) from public.konsoliss_consignment_pieces where order_id=p.order_id and received_at is not null and warehouse_returned_at is null) where id=p.order_id;
  update private.konsoliss_warehouse_piece_ops set repack_status='completed',repacked_at=now(),length_cm=p_length,width_cm=p_width,height_cm=p_height,updated_at=now() where piece_id=p.id;
 else raise exception 'SERVICE_NOT_PENDING' using errcode='55000';end if;
 update private.konsoliss_warehouse_service_orders set status='completed',completed_at=now(),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_completed','consignment_piece',p.id::text,jsonb_build_object('service',p_kind,'evidence',p_evidence,'before_cbm',p.measured_cbm,'before_kg',p.measured_kg,'before_dimensions',jsonb_build_array(o.length_cm,o.width_cm,o.height_cm),'after_cbm',v,'after_kg',p_kg));
end $$;
-- Storage after 45 days: USD 1/CBM/full 24-hour period, minimum USD 0.05 per package/day.
-- No automatic debits. Customer-caused holds are explicitly classified by staff; unclassified/Wantiss-caused time is free.
create table private.konsoliss_warehouse_storage_policies(
 id uuid primary key default gen_random_uuid(), enabled boolean not null,
 rate_cents_cbm_day numeric not null check(rate_cents_cbm_day between 0.01 and 100000),
 minimum_cents_day integer not null check(minimum_cents_day between 1 and 10000),
 effective_at timestamptz not null default now(), active boolean not null default true,
 actor_id uuid references auth.users(id), reason text not null
);
create unique index konsoliss_storage_one_policy on private.konsoliss_warehouse_storage_policies(active) where active;
alter table private.konsoliss_warehouse_storage_policies enable row level security;
revoke all on private.konsoliss_warehouse_storage_policies from public,anon,authenticated;
insert into private.konsoliss_warehouse_storage_policies(enabled,rate_cents_cbm_day,minimum_cents_day,reason) values(true,100,5,'Owner-approved initial rate; only customer-caused holds are chargeable');

create table private.konsoliss_warehouse_storage_periods(
 id uuid primary key default gen_random_uuid(),piece_id uuid not null references public.konsoliss_consignment_pieces(id),
 policy_id uuid not null references private.konsoliss_warehouse_storage_policies(id), measured_cbm numeric not null check(measured_cbm>0 and measured_cbm<=68),
 daily_cents integer not null check(daily_cents>0), started_at timestamptz not null,ended_at timestamptz,
 actor_id uuid not null references auth.users(id),reason text not null,closing_reason text,
 check(ended_at is null or ended_at>=started_at)
);
create unique index konsoliss_storage_one_open_period on private.konsoliss_warehouse_storage_periods(piece_id) where ended_at is null;
create index konsoliss_storage_period_piece on private.konsoliss_warehouse_storage_periods(piece_id);
alter table private.konsoliss_warehouse_storage_periods enable row level security;
revoke all on private.konsoliss_warehouse_storage_periods from public,anon,authenticated;

create table private.konsoliss_warehouse_storage_adjustments(
 id uuid primary key default gen_random_uuid(),piece_id uuid not null references public.konsoliss_consignment_pieces(id),
 customer_id uuid not null references auth.users(id),kind text not null check(kind in('payment','waiver')),
 amount_cents bigint not null check(amount_cents>0),paid_before_cents bigint not null check(paid_before_cents>=0),
 wallet_transaction_id uuid unique references public.wallet_transactions(id),
 actor_id uuid not null references auth.users(id),reason text not null,created_at timestamptz not null default now(),
 check((kind='payment')=(wallet_transaction_id is not null))
);
create unique index konsoliss_storage_payment_identity on private.konsoliss_warehouse_storage_adjustments(piece_id,paid_before_cents) where kind='payment';
create index konsoliss_storage_adjustments_piece on private.konsoliss_warehouse_storage_adjustments(piece_id);
alter table private.konsoliss_warehouse_storage_adjustments enable row level security;
revoke all on private.konsoliss_warehouse_storage_adjustments from public,anon,authenticated;

create function private.konsoliss_warehouse_storage_totals(p_piece uuid)
returns jsonb language sql stable set search_path='' as $$
 with raw as (select coalesce(sum(greatest(0,floor(extract(epoch from (coalesce(ended_at,now())-started_at))/86400))::bigint*daily_cents),0)::bigint accrued,
    coalesce(bool_or(ended_at is null),false) chargeable,
    max(daily_cents) filter(where ended_at is null) daily_cents
    from private.konsoliss_warehouse_storage_periods where piece_id=p_piece),
 adjustments as (select coalesce(sum(amount_cents) filter(where kind='payment'),0)::bigint paid,
   coalesce(sum(amount_cents) filter(where kind='waiver'),0)::bigint waived from private.konsoliss_warehouse_storage_adjustments where piece_id=p_piece)
 select jsonb_build_object('accrued_cents',accrued,'paid_cents',paid,'waived_cents',waived,'due_cents',greatest(0,accrued-paid-waived),'chargeable',chargeable,'daily_cents',daily_cents) from raw,adjustments
$$;
create function private.konsoliss_warehouse_storage_close(p_piece uuid,p_reason text) returns void language sql set search_path='' as $$
 update private.konsoliss_warehouse_storage_periods set ended_at=greatest(started_at,now()),closing_reason=p_reason where piece_id=p_piece and ended_at is null
$$;
create function private.konsoliss_warehouse_storage_open(p_piece uuid,p_volume numeric,p_received timestamptz,p_policy uuid,p_reason text,p_actor uuid) returns void language plpgsql set search_path='' as $$
declare cfg private.konsoliss_warehouse_storage_policies%rowtype;
begin
 select * into cfg from private.konsoliss_warehouse_storage_policies where id=p_policy and enabled;
 if not found then raise exception 'STORAGE_POLICY_DISABLED' using errcode='55000';end if;
 insert into private.konsoliss_warehouse_storage_periods(piece_id,policy_id,measured_cbm,daily_cents,started_at,actor_id,reason)
 values(p_piece,cfg.id,p_volume,ceil(greatest(p_volume*cfg.rate_cents_cbm_day,cfg.minimum_cents_day))::integer,greatest(now(),p_received+interval '1080 hours'),p_actor,p_reason);
end $$;

create function public.konsoliss_warehouse_configure_storage(p_enabled boolean,p_rate_cents numeric,p_minimum_cents integer,p_reason text) returns uuid language plpgsql security definer set search_path='' as $$
declare cfg uuid; r record; p public.konsoliss_consignment_pieces%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if p_enabled is null or p_rate_cents is null or p_rate_cents not between .01 and 100000 or p_minimum_cents is null or p_minimum_cents not between 1 and 10000 or length(trim(coalesce(p_reason,'')))<10 then raise exception 'VALID_STORAGE_RATE_AND_AUDIT_REASON_REQUIRED' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-storage-policy',0));
 update private.konsoliss_warehouse_storage_policies set active=false where active;
 insert into private.konsoliss_warehouse_storage_policies(enabled,rate_cents_cbm_day,minimum_cents_day,reason,actor_id) values(p_enabled,p_rate_cents,p_minimum_cents,trim(p_reason),auth.uid()) returning id into cfg;
 -- Preserve previously earned full-day charges. New policy applies prospectively to new full-day intervals.
 for r in select piece_id from private.konsoliss_warehouse_storage_periods where ended_at is null order by piece_id loop
  select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
  if exists(select 1 from private.konsoliss_warehouse_storage_periods where piece_id=p.id and ended_at is null) then
   perform private.konsoliss_warehouse_storage_close(p.id,'Policy revision');
   if p_enabled and p.warehouse_returned_at is null and not exists(select 1 from private.konsoliss_warehouse_allocations where piece_id=p.id) then perform private.konsoliss_warehouse_storage_open(p.id,p.measured_cbm,p.received_at,cfg,'Existing customer-caused hold; revised rate applies prospectively',auth.uid());end if;
  end if;
 end loop;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.storage_policy','warehouse_storage_policy',cfg::text,jsonb_build_object('enabled',p_enabled,'rate_cents',p_rate_cents,'minimum_cents',p_minimum_cents,'reason',p_reason));
 return cfg;
end $$;

create function public.konsoliss_warehouse_set_storage_hold(p_piece uuid,p_chargeable boolean,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare p public.konsoliss_consignment_pieces%rowtype; cfg uuid;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if p_chargeable is null or length(trim(coalesce(p_reason,'')))<15 then raise exception 'STORAGE_CLASSIFICATION_REASON_REQUIRED' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-storage-policy',0));
 select * into p from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or exists(select 1 from private.konsoliss_warehouse_allocations where piece_id=p.id) then raise exception 'PACKAGE_NOT_IN_STORAGE' using errcode='55000';end if;
 if p_chargeable then
  if exists(select 1 from private.konsoliss_warehouse_storage_periods where piece_id=p.id and ended_at is null) then return;end if;
  select id into cfg from private.konsoliss_warehouse_storage_policies where active and enabled;
  if cfg is null then raise exception 'STORAGE_POLICY_DISABLED' using errcode='55000';end if;
  perform private.konsoliss_warehouse_storage_open(p.id,p.measured_cbm,p.received_at,cfg,trim(p_reason),auth.uid());
 else perform private.konsoliss_warehouse_storage_close(p.id,trim(p_reason));end if;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.storage_classification','consignment_piece',p.id::text,jsonb_build_object('chargeable',p_chargeable,'reason',p_reason));
end $$;

create function public.konsoliss_warehouse_waive_storage(p_piece uuid,p_expected_cents bigint,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare p public.konsoliss_consignment_pieces%rowtype; t jsonb; due bigint;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_reason,'')))<15 then raise exception 'AUDIT_REASON_REQUIRED' using errcode='22023';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found then raise exception 'PACKAGE_NOT_FOUND' using errcode='P0002';end if;
 t:=private.konsoliss_warehouse_storage_totals(p.id);due:=(t->>'due_cents')::bigint;
 if due<=0 or due is distinct from p_expected_cents then raise exception 'STORAGE_AMOUNT_CHANGED' using errcode='40001';end if;
 perform private.konsoliss_warehouse_storage_close(p.id,trim(p_reason));
 insert into private.konsoliss_warehouse_storage_adjustments(piece_id,customer_id,kind,amount_cents,paid_before_cents,actor_id,reason) values(p.id,p.customer_id,'waiver',due,(t->>'paid_cents')::bigint,auth.uid(),trim(p_reason));
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.storage_waived','consignment_piece',p.id::text,jsonb_build_object('cents',due,'reason',p_reason));
end $$;

create function public.konsoliss_warehouse_pay_storage(p_piece uuid,p_expected_cents bigint,p_expected_paid_cents bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.konsoliss_consignment_pieces%rowtype; t jsonb; due bigint; tx uuid; adjustment uuid:=gen_random_uuid(); old record;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=auth.uid() for update;
 if not found then raise exception 'PACKAGE_NOT_FOUND' using errcode='P0002';end if;
 select * into old from private.konsoliss_warehouse_storage_adjustments where piece_id=p.id and kind='payment' and paid_before_cents=p_expected_paid_cents;
 if found then
  if old.amount_cents is distinct from p_expected_cents then raise exception 'STORAGE_AMOUNT_CHANGED' using errcode='40001';end if;
  return old.wallet_transaction_id;
 end if;
 t:=private.konsoliss_warehouse_storage_totals(p.id);due:=(t->>'due_cents')::bigint;
 if due<=0 or due is distinct from p_expected_cents or (t->>'paid_cents')::bigint is distinct from p_expected_paid_cents then raise exception 'STORAGE_AMOUNT_CHANGED' using errcode='40001';end if;
 perform private.lock_wallet_account_access(auth.uid());
 if private.wallet_account_access(auth.uid())<>'active' then raise exception 'WALLET_NOT_ACTIVE' using errcode='42501';end if;
 update public.wallets set balance=balance-due::numeric/100,updated_at=now() where user_id=auth.uid() and balance::text not in('NaN','Infinity','-Infinity') and balance>=due::numeric/100;
 if not found then raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode='55000';end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(auth.uid(),due::numeric/100,due::numeric/100,'USD','completed','Konsoliss warehouse storage','Konsoliss','konsoliss_warehouse_storage','debit',adjustment::text,jsonb_build_object('piece_id',p.id)) returning id into tx;
 insert into private.konsoliss_warehouse_storage_adjustments(id,piece_id,customer_id,kind,amount_cents,paid_before_cents,wallet_transaction_id,actor_id,reason) values(adjustment,p.id,p.customer_id,'payment',due,p_expected_paid_cents,tx,auth.uid(),'Customer-approved Wallet payment');
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.storage_paid','consignment_piece',p.id::text,jsonb_build_object('cents',due,'wallet_tx',tx));
 return tx;
end $$;

create function private.konsoliss_warehouse_storage_piece_guard() returns trigger language plpgsql set search_path='' as $$
declare period private.konsoliss_warehouse_storage_periods%rowtype;
begin
 if new.warehouse_returned_at is distinct from old.warehouse_returned_at and new.warehouse_returned_at is not null then
  if (private.konsoliss_warehouse_storage_totals(old.id)->>'due_cents')::bigint>0 then raise exception 'STORAGE_PAYMENT_REQUIRED' using errcode='55000';end if;
  perform private.konsoliss_warehouse_storage_close(old.id,'Physical supplier return release');
 elsif new.measured_cbm is distinct from old.measured_cbm and old.received_at is not null then
  select * into period from private.konsoliss_warehouse_storage_periods where piece_id=old.id and ended_at is null;
  if found then
   perform private.konsoliss_warehouse_storage_close(old.id,'Measured volume changed; prior complete days retained');
   perform private.konsoliss_warehouse_storage_open(old.id,new.measured_cbm,old.received_at,period.policy_id,'New measured volume after repack',period.actor_id);
  end if;
 end if;
 return new;
end $$;
create trigger konsoliss_storage_piece_guard before update on public.konsoliss_consignment_pieces for each row execute function private.konsoliss_warehouse_storage_piece_guard();

create function private.konsoliss_warehouse_storage_stage_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if (private.konsoliss_warehouse_storage_totals(new.piece_id)->>'due_cents')::bigint>0 then raise exception 'STORAGE_PAYMENT_REQUIRED' using errcode='55000';end if;
 perform private.konsoliss_warehouse_storage_close(new.piece_id,'Moved out of warehouse for consolidation');
 return new;
end $$;
create trigger konsoliss_storage_stage_guard before insert on private.konsoliss_warehouse_allocations for each row execute function private.konsoliss_warehouse_storage_stage_guard();
-- Paid return changes the waiting responsibility by default. Staff can reclassify a real customer-courier delay.
create function private.konsoliss_warehouse_storage_return_paid() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='paid' and old.status is distinct from new.status then
  perform private.konsoliss_warehouse_storage_close(new.piece_id,'Return service and shipping paid; awaiting handover');
 end if;
 return new;
end $$;
create trigger konsoliss_storage_return_paid after update on private.konsoliss_supplier_returns for each row execute function private.konsoliss_warehouse_storage_return_paid();

revoke all on function private.konsoliss_warehouse_storage_totals(uuid),private.konsoliss_warehouse_storage_close(uuid,text),private.konsoliss_warehouse_storage_open(uuid,numeric,timestamptz,uuid,text,uuid),private.konsoliss_warehouse_storage_piece_guard(),private.konsoliss_warehouse_storage_stage_guard(),private.konsoliss_warehouse_storage_return_paid() from public,anon,authenticated;
revoke all on function public.konsoliss_warehouse_configure_storage(boolean,numeric,integer,text),public.konsoliss_warehouse_set_storage_hold(uuid,boolean,text),public.konsoliss_warehouse_waive_storage(uuid,bigint,text),public.konsoliss_warehouse_pay_storage(uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function public.konsoliss_warehouse_configure_storage(boolean,numeric,integer,text),public.konsoliss_warehouse_set_storage_hold(uuid,boolean,text),public.konsoliss_warehouse_waive_storage(uuid,bigint,text),public.konsoliss_warehouse_pay_storage(uuid,bigint,bigint) to authenticated;
-- Private photo evidence: only active Super Admin can prepare/upload/publish; only the package owner can read published photos.
-- Object bytes are uploaded and removed exclusively through the Storage API.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('konsoliss-warehouse-evidence','konsoliss-warehouse-evidence',false,5242880,array['image/jpeg']);

create table private.konsoliss_warehouse_photos(
 id uuid primary key default gen_random_uuid(),piece_id uuid not null references public.konsoliss_consignment_pieces(id),
 kind text not null check(kind in('receipt','verification','repack_before','repack_after','handover')),
 object_path text not null unique,created_by uuid not null references auth.users(id),
 state text not null default 'pending' check(state in('pending','ready','discarding','discarded')),
 created_at timestamptz not null default now(),published_at timestamptz,bytes integer check(bytes between 1 and 5242880),
 check(object_path=piece_id::text||'/'||kind||'/'||id::text||'.jpg'),
 check(state<>'ready' or (published_at is not null and bytes is not null))
);
create index konsoliss_warehouse_photos_piece on private.konsoliss_warehouse_photos(piece_id,state,created_at);
alter table private.konsoliss_warehouse_photos enable row level security;
revoke all on private.konsoliss_warehouse_photos from public,anon,authenticated;

create function private.konsoliss_warehouse_photo_phase(p_piece uuid,p_kind text) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.konsoliss_consignment_pieces p
 left join private.konsoliss_warehouse_piece_ops o on o.piece_id=p.id
 where p.id=p_piece and p.received_at is not null and (
  (p_kind='receipt' and p.warehouse_returned_at is null)
  or (p_kind='verification' and (o.verification_status='completed' or exists(select 1 from private.konsoliss_warehouse_service_orders so where so.piece_id=p.id and so.kind='verify' and so.status='paid')))
  or (p_kind='repack_before' and exists(select 1 from private.konsoliss_warehouse_service_orders so where so.piece_id=p.id and so.kind='repack' and so.status='paid'))
  or (p_kind='repack_after' and (o.repack_status='completed' or exists(select 1 from private.konsoliss_warehouse_service_orders so where so.piece_id=p.id and so.kind='repack' and so.status='paid')))
  or (p_kind='handover' and exists(select 1 from private.konsoliss_supplier_returns r where r.piece_id=p.id and r.status in('paid','released')))
 ))
$$;

create function private.konsoliss_warehouse_photo_access(p_path text,p_mode text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from private.konsoliss_warehouse_photos ph join public.konsoliss_consignment_pieces p on p.id=ph.piece_id
 where ph.object_path=p_path and (
  (p_mode='read' and ((ph.state='ready' and p.customer_id=auth.uid()) or (ph.state in('pending','ready','discarding') and private.konsoliss_warehouse_staff())))
  or (p_mode='upload' and ph.state='pending' and ph.created_by=auth.uid() and private.konsoliss_warehouse_staff() and private.konsoliss_warehouse_photo_phase(ph.piece_id,ph.kind))
  or (p_mode='discard' and ph.state='discarding' and private.konsoliss_warehouse_staff())
 ))
$$;
revoke all on function private.konsoliss_warehouse_photo_access(text,text),private.konsoliss_warehouse_photo_phase(uuid,text) from public,anon,authenticated;
grant execute on function private.konsoliss_warehouse_photo_access(text,text) to authenticated;
-- Explicit restrictive guards prevent another permissive bucket policy from widening access.
create policy konsoliss_evidence_read on storage.objects for select to authenticated using(bucket_id='konsoliss-warehouse-evidence' and private.konsoliss_warehouse_photo_access(name,'read'));
create policy konsoliss_evidence_upload on storage.objects for insert to authenticated with check(bucket_id='konsoliss-warehouse-evidence' and private.konsoliss_warehouse_photo_access(name,'upload'));
create policy konsoliss_evidence_discard on storage.objects for delete to authenticated using(bucket_id='konsoliss-warehouse-evidence' and private.konsoliss_warehouse_photo_access(name,'discard'));
create policy konsoliss_evidence_read_guard on storage.objects as restrictive for select to authenticated using(case when bucket_id='konsoliss-warehouse-evidence' then private.konsoliss_warehouse_photo_access(name,'read') else true end);
create policy konsoliss_evidence_upload_guard on storage.objects as restrictive for insert to authenticated with check(case when bucket_id='konsoliss-warehouse-evidence' then private.konsoliss_warehouse_photo_access(name,'upload') else true end);
create policy konsoliss_evidence_discard_guard on storage.objects as restrictive for delete to authenticated using(case when bucket_id='konsoliss-warehouse-evidence' then private.konsoliss_warehouse_photo_access(name,'discard') else true end);
create policy konsoliss_evidence_no_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id is distinct from 'konsoliss-warehouse-evidence') with check(bucket_id is distinct from 'konsoliss-warehouse-evidence');
create policy konsoliss_evidence_no_anon on storage.objects as restrictive for all to anon using(bucket_id is distinct from 'konsoliss-warehouse-evidence') with check(bucket_id is distinct from 'konsoliss-warehouse-evidence');

create function public.konsoliss_warehouse_prepare_photo(p_piece uuid,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare ph uuid:=gen_random_uuid(); pth text;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 perform 1 from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found or not private.konsoliss_warehouse_photo_phase(p_piece,p_kind) then raise exception 'PHOTO_PHASE_NOT_AVAILABLE' using errcode='55000';end if;
 if (select count(*) from private.konsoliss_warehouse_photos where piece_id=p_piece and state in('pending','ready','discarding'))>=24 then raise exception 'PHOTO_LIMIT_REACHED' using errcode='55000';end if;
 pth:=p_piece::text||'/'||p_kind||'/'||ph::text||'.jpg';
 insert into private.konsoliss_warehouse_photos(id,piece_id,kind,object_path,created_by) values(ph,p_piece,p_kind,pth,auth.uid());
 return jsonb_build_object('id',ph,'path',pth);
end $$;

create function public.konsoliss_warehouse_publish_photo(p_photo uuid) returns void language plpgsql security definer set search_path='' as $$
declare ph private.konsoliss_warehouse_photos%rowtype; obj record; n bigint;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select * into ph from private.konsoliss_warehouse_photos where id=p_photo for update;
 if not found or ph.state in('discarded','discarding') then raise exception 'PHOTO_NOT_FOUND' using errcode='P0002';end if;
 if ph.state='ready' then return;end if;
 if not private.konsoliss_warehouse_photo_phase(ph.piece_id,ph.kind) then raise exception 'PHOTO_PHASE_NOT_AVAILABLE' using errcode='55000';end if;
 select metadata,owner_id into obj from storage.objects where bucket_id='konsoliss-warehouse-evidence' and name=ph.object_path and archived_at is null and not is_delete_marker;
 if not found or obj.owner_id is distinct from ph.created_by::text or coalesce(obj.metadata->>'mimetype','')<>'image/jpeg' or coalesce(obj.metadata->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'PHOTO_UPLOAD_NOT_VERIFIED' using errcode='55000';end if;
 n:=(obj.metadata->>'size')::bigint;
 if n not between 1 and 5242880 then raise exception 'PHOTO_SIZE_INVALID' using errcode='22023';end if;
 update private.konsoliss_warehouse_photos set state='ready',published_at=now(),bytes=n::integer where id=ph.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.photo_published','consignment_piece',ph.piece_id::text,jsonb_build_object('photo_id',ph.id,'kind',ph.kind,'bytes',n));
end $$;

create function public.konsoliss_warehouse_begin_discard_photo(p_photo uuid) returns void language plpgsql security definer set search_path='' as $$
declare ph private.konsoliss_warehouse_photos%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select * into ph from private.konsoliss_warehouse_photos where id=p_photo for update;
 if not found or ph.state='ready' then raise exception 'PHOTO_NOT_DISCARDABLE' using errcode='55000';end if;
 if ph.state='pending' then update private.konsoliss_warehouse_photos set state='discarding' where id=ph.id;end if;
end $$;

create function public.konsoliss_warehouse_discard_photo(p_photo uuid) returns void language plpgsql security definer set search_path='' as $$
declare ph private.konsoliss_warehouse_photos%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select * into ph from private.konsoliss_warehouse_photos where id=p_photo for update;
 if not found or ph.state not in('discarding','discarded') then raise exception 'PHOTO_NOT_DISCARDABLE' using errcode='55000';end if;
 if ph.state='discarded' then return;end if;
 if exists(select 1 from storage.objects where bucket_id='konsoliss-warehouse-evidence' and name=ph.object_path and archived_at is null and not is_delete_marker) then raise exception 'REMOVE_UNPUBLISHED_OBJECT_FIRST' using errcode='55000';end if;
 update private.konsoliss_warehouse_photos set state='discarded' where id=ph.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.photo_discarded','consignment_piece',ph.piece_id::text,jsonb_build_object('photo_id',ph.id));
end $$;

create function public.konsoliss_warehouse_photos(p_piece uuid,p_admin boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare data jsonb;
begin
 if auth.uid() is null or p_admin is null or (p_admin and not private.konsoliss_warehouse_staff()) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if not exists(select 1 from public.konsoliss_consignment_pieces p where id=p_piece and (p_admin or customer_id=auth.uid())) then raise exception 'PACKAGE_NOT_FOUND' using errcode='P0002';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'path',object_path,'state',state,'published_at',published_at) order by created_at,id),'[]') into data from private.konsoliss_warehouse_photos where piece_id=p_piece and (state='ready' or (p_admin and state in('pending','discarding')));
 return data;
end $$;

revoke all on function public.konsoliss_warehouse_prepare_photo(uuid,text),public.konsoliss_warehouse_publish_photo(uuid),public.konsoliss_warehouse_begin_discard_photo(uuid),public.konsoliss_warehouse_discard_photo(uuid),public.konsoliss_warehouse_photos(uuid,boolean) from public,anon,authenticated;
grant execute on function public.konsoliss_warehouse_prepare_photo(uuid,text),public.konsoliss_warehouse_publish_photo(uuid),public.konsoliss_warehouse_begin_discard_photo(uuid),public.konsoliss_warehouse_discard_photo(uuid),public.konsoliss_warehouse_photos(uuid,boolean) to authenticated;
-- Durable, owner-scoped notification events. Repeat RPCs and retrying jobs cannot duplicate a status event.
create table private.konsoliss_warehouse_notice_events(
 piece_id uuid not null references public.konsoliss_consignment_pieces(id),
 event_key text not null,recipient uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(piece_id,event_key,recipient)
);
alter table private.konsoliss_warehouse_notice_events enable row level security;
revoke all on private.konsoliss_warehouse_notice_events from public,anon,authenticated;

create function private.konsoliss_warehouse_notify(p_piece uuid,p_event text,p_event_key text,p_admin boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid; recipient uuid; title text; body text;
begin
 select customer_id into owner_id from public.konsoliss_consignment_pieces where id=p_piece;
 if owner_id is null then return;end if;
 if p_admin then
  case p_event
   when 'registered' then title:='New incoming package';body:='Review carrier, warehouse address and package ownership.';
   when 'service_requested' then title:='Warehouse service requested';body:='Review the request and publish a priced service scope.';
   when 'service_paid' then title:='Warehouse service paid';body:='Payment is confirmed. The requested work may now be performed.';
   when 'return_requested' then title:='Supplier return requested';body:='Review the return destination and quote shipping.';
   when 'return_paid' then title:='Supplier return paid';body:='Service and shipping are paid. Check storage fees and actual courier handover.';
   when 'storage_paid' then title:='Warehouse storage paid';body:='Check current outstanding charges before releasing the package.';
   else return;
  end case;
 else
  case p_event
   when 'carrier_accepted' then title:='Konsoliss package confirmed';body:='Your carrier and warehouse delivery details have been verified.';
   when 'carrier_rejected' then title:='Konsoliss package not confirmed';body:='The delivery details could not be verified. Declared space has been released.';
   when 'incoming_cancelled' then title:='Konsoliss registration cancelled';body:='Your pending declaration was cancelled; its declared space is available again.';
   when 'received' then title:='Package received at warehouse';body:='Your package has been physically received and measured.';
   when 'photo' then title:='New package photos';body:='Warehouse evidence is available in your package details.';
   when 'service_quote' then title:='Warehouse service quote ready';body:='Review the service scope and price before approving Wallet payment.';
   when 'service_paid' then title:='Warehouse service payment confirmed';body:='Your Wallet payment was recorded. The warehouse may now perform the requested work.';
   when 'verified' then title:='Package verification completed';body:='Your warehouse inspection is complete. View your package details.';
   when 'repacked' then title:='Package repacking completed';body:='Your package has been repacked. View its updated measurements and evidence.';
   when 'service_cancelled' then title:='Warehouse service cancelled';body:='The unpaid service request has been cancelled.';
   when 'service_refunded' then title:='Warehouse service refunded';body:='The cancelled service fee has been returned to your Wantiss Wallet.';
   when 'return_quote' then title:='Supplier return quote ready';body:='Review the service and shipping fees. Payment is required before handover.';
   when 'return_paid' then title:='Supplier return payment confirmed';body:='The return service and quoted shipping are paid. Outstanding storage charges must also be settled.';
   when 'return_released' then title:='Package handed to return courier';body:='The warehouse recorded the actual return handover.';
   when 'return_cancelled' then title:='Supplier return cancelled';body:='Your unpaid return request was cancelled.';
   when 'staged' then title:='Package moved for consolidation';body:='Your package has moved out of warehouse storage for consolidation.';
   when 'loaded' then title:='Package loaded into container';body:='The warehouse recorded physical loading into the assigned container.';
   when 'storage_warning' then title:='Free storage ends soon';body:='After 45 days, customer-caused storage delays may incur fees. View your package.';
   when 'storage_due' then title:='Warehouse storage fee due';body:='Review your accrued storage fees. Payment is required before dispatch or return.';
   when 'storage_paid' then title:='Warehouse storage payment confirmed';body:='Your Wallet payment was recorded. View the current storage balance.';
   when 'storage_waived' then title:='Warehouse storage fee waived';body:='An authorized staff member waived the outstanding fee.';
   else return;
  end case;
 end if;
 for recipient in
  select p.id from public.profiles p where (not p_admin and p.id=owner_id)
  or (p_admin and exists(select 1 from public.wantiss_admin_staff a where a.user_id=p.id and a.role='super_admin' and a.status='active'))
 loop
  insert into private.konsoliss_warehouse_notice_events(piece_id,event_key,recipient) values(p_piece,(case when p_admin then 'admin:' else 'customer:' end)||p_event_key,recipient) on conflict do nothing;
  if found then
   insert into public.notifications(user_id,vendor_id,title,body,read,feature_name,notification_type,destination,metadata)
   values(recipient,null,title,body,false,'Konsoliss',case when p_admin then 'konsoliss_admin_warehouse' else 'konsoliss_warehouse_status' end,case when p_admin then 'admin_konsoliss_warehouse' else 'konsoliss' end,jsonb_build_object('piece_id',p_piece,'event',p_event));
  end if;
 end loop;
end $$;

create function private.konsoliss_warehouse_carrier_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' then
  perform private.konsoliss_warehouse_notify(new.piece_id,'registered','registered',true);
 elsif new.status is distinct from old.status then
  if new.status='carrier_accepted' then perform private.konsoliss_warehouse_notify(new.piece_id,'carrier_accepted','carrier_accepted');
  elsif new.status='rejected' then
   if new.carrier_evidence='Cancelled by customer before carrier acceptance' then perform private.konsoliss_warehouse_notify(new.piece_id,'incoming_cancelled','incoming_cancelled');
   else perform private.konsoliss_warehouse_notify(new.piece_id,'carrier_rejected','carrier_rejected');end if;
  end if;
 end if;return new;
end $$;
create trigger konsoliss_warehouse_carrier_notice after insert or update on public.konsoliss_piece_carrier_records for each row execute function private.konsoliss_warehouse_carrier_notice();

create function private.konsoliss_warehouse_piece_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if new.received_at is not null and old.received_at is null then perform private.konsoliss_warehouse_notify(new.id,'received','received');end if;
 return new;
end $$;
create trigger konsoliss_warehouse_piece_notice after update on public.konsoliss_consignment_pieces for each row execute function private.konsoliss_warehouse_piece_notice();

create function private.konsoliss_warehouse_photo_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if new.state='ready' and old.state is distinct from new.state then perform private.konsoliss_warehouse_notify(new.piece_id,'photo','photos:'||new.kind);end if;
 return new;
end $$;
create trigger konsoliss_warehouse_photo_notice after update on private.konsoliss_warehouse_photos for each row execute function private.konsoliss_warehouse_photo_notice();

create function private.konsoliss_warehouse_service_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' then perform private.konsoliss_warehouse_notify(new.piece_id,'service_requested','service:'||new.id||':requested',true);
 elsif new.status='quoted' and (new.status,new.quote_version) is distinct from (old.status,old.quote_version) then perform private.konsoliss_warehouse_notify(new.piece_id,'service_quote','service:'||new.id||':quote:'||new.quote_version);
 elsif new.status is distinct from old.status then
  case new.status
   when 'paid' then perform private.konsoliss_warehouse_notify(new.piece_id,'service_paid','service:'||new.id||':paid');perform private.konsoliss_warehouse_notify(new.piece_id,'service_paid','service:'||new.id||':paid',true);
   when 'completed' then perform private.konsoliss_warehouse_notify(new.piece_id,case when new.kind='verify' then 'verified' else 'repacked' end,'service:'||new.id||':completed');
   when 'cancelled' then perform private.konsoliss_warehouse_notify(new.piece_id,'service_cancelled','service:'||new.id||':cancelled');
   when 'refunded' then perform private.konsoliss_warehouse_notify(new.piece_id,'service_refunded','service:'||new.id||':refunded');
   else null;
  end case;
 end if;return new;
end $$;
create trigger konsoliss_warehouse_service_notice after insert or update on private.konsoliss_warehouse_service_orders for each row execute function private.konsoliss_warehouse_service_notice();

create function private.konsoliss_warehouse_return_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' then perform private.konsoliss_warehouse_notify(new.piece_id,'return_requested','return:'||new.id||':requested',true);
 elsif new.status='quoted' and (new.status,new.shipping_cents) is distinct from (old.status,old.shipping_cents) then perform private.konsoliss_warehouse_notify(new.piece_id,'return_quote','return:'||new.id||':quote:'||extract(epoch from new.updated_at));
 elsif new.status is distinct from old.status then
  case new.status
   when 'paid' then perform private.konsoliss_warehouse_notify(new.piece_id,'return_paid','return:'||new.id||':paid');perform private.konsoliss_warehouse_notify(new.piece_id,'return_paid','return:'||new.id||':paid',true);
   when 'released' then perform private.konsoliss_warehouse_notify(new.piece_id,'return_released','return:'||new.id||':released');
   when 'rejected' then perform private.konsoliss_warehouse_notify(new.piece_id,'return_cancelled','return:'||new.id||':cancelled');
   else null;
  end case;
 end if;return new;
end $$;
create trigger konsoliss_warehouse_return_notice after insert or update on private.konsoliss_supplier_returns for each row execute function private.konsoliss_warehouse_return_notice();

create function private.konsoliss_warehouse_allocation_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' then perform private.konsoliss_warehouse_notify(new.piece_id,'staged','staged');
 elsif new.state='loaded' and old.state is distinct from new.state then perform private.konsoliss_warehouse_notify(new.piece_id,'loaded','loaded');end if;
 return new;
end $$;
create trigger konsoliss_warehouse_allocation_notice after insert or update on private.konsoliss_warehouse_allocations for each row execute function private.konsoliss_warehouse_allocation_notice();

create function private.konsoliss_warehouse_storage_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if new.kind='payment' then perform private.konsoliss_warehouse_notify(new.piece_id,'storage_paid','storage:'||new.id||':paid');perform private.konsoliss_warehouse_notify(new.piece_id,'storage_paid','storage:'||new.id||':paid',true);
 else perform private.konsoliss_warehouse_notify(new.piece_id,'storage_waived','storage:'||new.id||':waived');end if;
 return new;
end $$;
create trigger konsoliss_warehouse_storage_notice after insert on private.konsoliss_warehouse_storage_adjustments for each row execute function private.konsoliss_warehouse_storage_notice();

-- Daily inbox reminder; no charge or external message provider call. At most one reminder per package per week when balance is due.
create function private.konsoliss_warehouse_storage_reminders() returns void language plpgsql security definer set search_path='' as $$
declare p record; due bigint;
begin
 for p in select q.id,q.received_at from public.konsoliss_consignment_pieces q where q.received_at<=now()-interval '960 hours' and q.warehouse_returned_at is null and not exists(select 1 from private.konsoliss_warehouse_allocations a where a.piece_id=q.id)
 loop
  if p.received_at>now()-interval '1080 hours' then perform private.konsoliss_warehouse_notify(p.id,'storage_warning','storage:free_ending');
  else
   due:=(private.konsoliss_warehouse_storage_totals(p.id)->>'due_cents')::bigint;
   if due>0 then perform private.konsoliss_warehouse_notify(p.id,'storage_due','storage:due:'||floor(extract(epoch from (now()-p.received_at))/604800));end if;
  end if;
 end loop;
end $$;
revoke all on function private.konsoliss_warehouse_notify(uuid,text,text,boolean),private.konsoliss_warehouse_carrier_notice(),private.konsoliss_warehouse_piece_notice(),private.konsoliss_warehouse_photo_notice(),private.konsoliss_warehouse_service_notice(),private.konsoliss_warehouse_return_notice(),private.konsoliss_warehouse_allocation_notice(),private.konsoliss_warehouse_storage_notice(),private.konsoliss_warehouse_storage_reminders() from public,anon,authenticated;
select cron.schedule('konsoliss-warehouse-storage-notices','15 1 * * *','select private.konsoliss_warehouse_storage_reminders()');
create function private.konsoliss_warehouse_projection(p_actor uuid,p_admin boolean,p_piece uuid,p_limit integer,p_offset integer) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
 select p.id,p.order_id,case when p_admin then p.customer_id end customer_id,p.piece_reference,p.description,p.declared_category,p.declared_cbm,p.measured_cbm,p.measured_kg,p.received_at,p.warehouse_returned_at,
 t.tracking_number,t.courier_code,c.label courier,t.status carrier_status,t.first_carrier_scan_at,t.submitted_at,
 case when p_admin then w.address end verification_address,o.length_cm,o.width_cm,o.height_cm,o.verification_status,o.repack_status,o.verified_at,o.repacked_at,
 a.state allocation_status,a.container_id, r.id return_id,r.status return_status,r.mode return_mode,r.destination return_destination,r.service_cents,r.shipping_cents,r.paid_at,r.released_at,
 case when p.received_at is not null then greatest(0,floor(extract(epoch from (coalesce(p.warehouse_returned_at,now())-p.received_at))/86400))::integer end days_in_storage,
 private.konsoliss_warehouse_unallocated(p.customer_id) as unallocated,
 (select ph.object_path from private.konsoliss_warehouse_photos ph where ph.piece_id=p.id and ph.state='ready' order by case ph.kind when 'repack_after' then 0 when 'receipt' then 1 else 2 end,ph.published_at desc,ph.id limit 1) photo_path,
 (select count(*) from private.konsoliss_warehouse_photos ph where ph.piece_id=p.id and ph.state='ready') photo_count,
 (select coalesce(jsonb_agg(jsonb_build_object('id',ss.id,'kind',ss.kind,'status',ss.status,'quote_version',ss.quote_version,'quoted_cents',ss.quoted_cents,'quote_scope',ss.quote_scope) order by ss.kind),'[]'::jsonb) from (select distinct on(so.kind) so.* from private.konsoliss_warehouse_service_orders so where so.piece_id=p.id order by so.kind,(so.status not in('cancelled','refunded')) desc,so.created_at desc,so.id desc) ss) services,
 private.konsoliss_warehouse_storage_totals(p.id) storage
 from public.konsoliss_consignment_pieces p
 left join public.konsoliss_piece_carrier_records t on t.piece_id=p.id
 left join private.konsoliss_couriers c on c.code=t.courier_code left join private.konsoliss_warehouses w on w.id=t.warehouse_id
 left join private.konsoliss_warehouse_piece_ops o on o.piece_id=p.id left join lateral (select * from private.konsoliss_supplier_returns rr where rr.piece_id=p.id order by (rr.status<>'rejected') desc,rr.created_at desc,rr.id desc limit 1) r on true left join private.konsoliss_warehouse_allocations a on a.piece_id=p.id
 where (p_admin or p.customer_id=p_actor) and (p_piece is null or p.id=p_piece) order by p.created_at desc,p.id limit p_limit offset p_offset
 ) x;
$$;
revoke all on function private.konsoliss_warehouse_projection(uuid,boolean,uuid,integer,integer) from public,anon,authenticated;

create or replace function public.konsoliss_warehouse_list(p_admin boolean default false,p_limit integer default 100,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; orders jsonb; couriers jsonb; warehouses jsonb; storage_policy jsonb;
begin
 if actor is null or (p_admin and not private.konsoliss_warehouse_staff()) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_limit is null or p_limit<1 or p_limit>100 or p_offset is null or p_offset<0 or p_admin is null then raise exception 'INVALID_PAGINATION' using errcode='22023';end if;
 rows:=private.konsoliss_warehouse_projection(actor,p_admin,null,p_limit,p_offset);
 if not p_admin then
 select coalesce(jsonb_agg(to_jsonb(y)),'[]'::jsonb) into orders from (
 select b.id,b.created_at,private.konsoliss_active_paid_cbm(b.id,actor) active_cbm,
 greatest(0,private.konsoliss_active_paid_cbm(b.id,actor)-coalesce((select sum(coalesce(p.measured_cbm,p.declared_cbm)) from public.konsoliss_consignment_pieces p where p.order_id=b.id and p.warehouse_returned_at is null and not exists(select 1 from public.konsoliss_piece_carrier_records t0 where t0.piece_id=p.id and t0.status='rejected')),0)) remaining_cbm
 from public.konsoliss_booking_orders b where b.customer_id=actor and private.konsoliss_active_paid_cbm(b.id,actor)>0 order by b.created_at desc
 ) y;
 else orders:='[]'::jsonb;end if;
 select coalesce(jsonb_agg(jsonb_build_object('code',code,'label',label) order by label),'[]'::jsonb) into couriers from private.konsoliss_couriers where enabled;
 -- Never disclose an address to a customer who has no active paid entitlement.
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label,'address',address)),'[]'::jsonb) into warehouses from private.konsoliss_warehouses where active and (p_admin or jsonb_array_length(orders)>0);
 select jsonb_build_object('enabled',enabled,'rate_cents_cbm_day',rate_cents_cbm_day,'minimum_cents_day',minimum_cents_day,'free_days',45) into storage_policy from private.konsoliss_warehouse_storage_policies where active;
 return jsonb_build_object('packages',rows,'bookings',orders,'couriers',couriers,'warehouses',warehouses,'storage_policy',storage_policy);
end $$;
create function public.konsoliss_warehouse_package(p_piece uuid,p_admin boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare row_data jsonb;
begin
 if auth.uid() is null or p_piece is null or p_admin is null or (p_admin and not private.konsoliss_warehouse_staff()) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 row_data:=private.konsoliss_warehouse_projection(auth.uid(),p_admin,p_piece,1,0)->0;
 if row_data is null then raise exception 'PACKAGE_NOT_FOUND' using errcode='P0002';end if;
 return row_data;
end $$;
revoke all on function public.konsoliss_warehouse_package(uuid,boolean) from public,anon,authenticated;
grant execute on function public.konsoliss_warehouse_package(uuid,boolean) to authenticated;
