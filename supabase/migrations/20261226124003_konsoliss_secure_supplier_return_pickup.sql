-- Supplier return pickup workflow. Keep existing Wallet and storage ledgers as source of truth.
create table private.konsoliss_return_policy (
 singleton boolean primary key default true check(singleton),
 arranged_enabled boolean not null default false,
 pickup_hours text,
 pickup_contact text,
 code_hours integer not null default 72 check(code_hours between 1 and 168),
 updated_at timestamptz not null default now(),
 check((pickup_hours is null and pickup_contact is null) or (length(trim(pickup_hours)) between 3 and 250 and length(trim(pickup_contact)) between 3 and 250))
);
insert into private.konsoliss_return_policy(singleton) values(true);
alter table private.konsoliss_return_policy enable row level security;
revoke all on private.konsoliss_return_policy from public,anon,authenticated,service_role;
create table private.konsoliss_return_pickups (
 return_id uuid primary key references private.konsoliss_supplier_returns(id),
 collection_code text unique,
 ready_at timestamptz not null,
 expires_at timestamptz not null check(expires_at>ready_at),
 ready_by uuid not null references auth.users(id),
 warehouse_id uuid not null references private.konsoliss_warehouses(id),
 pickup_address text not null,
 pickup_hours text not null,
 pickup_contact text not null,
 consumed_at timestamptz,
 courier_name text,
 waybill text,
 check((consumed_at is null and collection_code is not null and collection_code ~ '^[A-F0-9]{20}$' and courier_name is null and waybill is null) or
       (consumed_at is not null and collection_code is null and courier_name is not null and waybill is not null))
);
alter table private.konsoliss_return_pickups enable row level security;
revoke all on private.konsoliss_return_pickups from public,anon,authenticated,service_role;

create function public.konsoliss_warehouse_configure_returns(p_arranged_enabled boolean,p_pickup_hours text,p_pickup_contact text,p_code_hours integer,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501'; end if;
 if p_arranged_enabled is null or p_code_hours is null or p_code_hours not between 1 and 168
    or length(trim(coalesce(p_pickup_hours,''))) not between 3 and 250
    or length(trim(coalesce(p_pickup_contact,''))) not between 3 and 250
    or length(trim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'RETURN_POLICY_DETAILS_REQUIRED' using errcode='22023';end if;
 update private.konsoliss_return_policy set arranged_enabled=p_arranged_enabled,pickup_hours=trim(p_pickup_hours),pickup_contact=trim(p_pickup_contact),code_hours=p_code_hours,updated_at=now() where singleton;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload)
 values(auth.uid(),'warehouse.return_policy','warehouse','return-policy',jsonb_build_object('arranged_enabled',p_arranged_enabled,'code_hours',p_code_hours,'reason',trim(p_reason)));
end $$;

-- Verify the actual completed debit, not merely a status supplied by a client.
create function private.konsoliss_return_payment_valid(p_return uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from private.konsoliss_supplier_returns r join public.wallet_transactions t on t.id=r.wallet_transaction_id
 where r.id=p_return and r.status='paid' and r.paid_at is not null and t.user_id=r.customer_id
 and t.reference_id=r.id::text and t.activity_type='konsoliss_supplier_return' and t.status='completed'
 and t.direction='debit' and t.wallet_currency='USD' and t.wallet_amount=(r.service_cents+r.shipping_cents)::numeric/100)
$$;
revoke all on function private.konsoliss_return_payment_valid(uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_request_return(p_piece uuid, p_mode text, p_destination text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.konsoliss_consignment_pieces%rowtype; r private.konsoliss_supplier_returns%rowtype;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||auth.uid()::text,0));
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=auth.uid() for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) then raise exception 'RETURN_NOT_AVAILABLE' using errcode='55000';end if;
 if p_mode is null or p_mode not in('arranged','customer_courier') or (p_mode='arranged' and length(trim(coalesce(p_destination,''))) not between 10 and 1000) then raise exception 'RETURN_DESTINATION_AND_MODE_REQUIRED' using errcode='22023';end if;
 select * into r from private.konsoliss_supplier_returns where piece_id=p.id and status<>'rejected';
 if found then
  if r.mode is distinct from p_mode or (p_mode='arranged' and r.destination is distinct from trim(p_destination)) then raise exception 'RETURN_ALREADY_REGISTERED' using errcode='55000';end if;
  return r.id;
 end if;
 if p_mode='arranged' and not exists(select 1 from private.konsoliss_return_policy where singleton and arranged_enabled) then raise exception 'WANTISS_RETURN_SHIPPING_UNAVAILABLE' using errcode='55000';end if;
 if p_mode='customer_courier' and (p.receipt_identity is null or not exists(select 1 from private.konsoliss_return_policy where singleton and pickup_hours is not null and pickup_contact is not null)
  or not exists(select 1 from public.konsoliss_piece_carrier_records t join private.konsoliss_warehouses w on w.id=t.warehouse_id where t.piece_id=p.id and t.status='carrier_accepted')) then raise exception 'PICKUP_NOT_CONFIGURED' using errcode='55000';end if;
 if exists(select 1 from private.konsoliss_warehouse_piece_ops where piece_id=p.id and (verification_status='requested' or repack_status='requested')) then raise exception 'PENDING_WAREHOUSE_SERVICE' using errcode='55000';end if;
 insert into private.konsoliss_supplier_returns(piece_id,customer_id,order_id,mode,destination,measured_kg,service_cents,status,shipping_cents,shipping_evidence)
 values(p.id,auth.uid(),p.order_id,p_mode,case when p_mode='customer_courier' then 'Customer-arranged pickup' else trim(p_destination) end,p.measured_kg,private.konsoliss_return_fee(p.measured_kg),
 case when p_mode='customer_courier' then 'quoted' else 'requested' end,
 case when p_mode='customer_courier' then 0 else null end,
 case when p_mode='customer_courier' then 'Customer pays return shipping directly to their own courier' else null end) returning * into r;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_requested','consignment_piece',p.id::text,jsonb_build_object('return',r.id,'service_cents',r.service_cents));
 if p_mode='customer_courier' then perform private.konsoliss_warehouse_notify(p.id,'return_quote','return:'||r.id||':automatic-quote');end if;
 return r.id;
end $function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_pay_return(p_return uuid, p_expected_cents integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.konsoliss_supplier_returns%rowtype; p public.konsoliss_consignment_pieces%rowtype; tx uuid; total integer;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return and customer_id=auth.uid() for update;
 if not found then raise exception 'RETURN_NOT_FOUND' using errcode='P0002';end if;
 total:=r.service_cents+r.shipping_cents;
 if p_expected_cents is null or total is null or p_expected_cents<>total then raise exception 'RETURN_PRICE_CHANGED' using errcode='40001';end if;
 if r.status in('paid','released') then return r.wallet_transaction_id;end if;
 if r.status<>'quoted' then raise exception 'RETURN_NOT_QUOTED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 if p.warehouse_returned_at is not null or p.measured_kg is distinct from r.measured_kg or r.service_cents<>private.konsoliss_return_fee(p.measured_kg) or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) then raise exception 'RETURN_PACKAGE_CHANGED' using errcode='55000';end if;
 if r.mode='customer_courier' and (p.receipt_identity is null or not exists(select 1 from private.konsoliss_return_policy where singleton and pickup_hours is not null and pickup_contact is not null)
  or not exists(select 1 from public.konsoliss_piece_carrier_records t join private.konsoliss_warehouses w on w.id=t.warehouse_id where t.piece_id=p.id and t.status='carrier_accepted')) then raise exception 'PICKUP_NOT_CONFIGURED' using errcode='55000';end if;
 perform private.lock_wallet_account_access(auth.uid());
 if private.wallet_account_access(auth.uid())<>'active' then raise exception 'WALLET_NOT_ACTIVE' using errcode='42501';end if;
 update public.wallets set balance=balance-total::numeric/100,updated_at=now() where user_id=auth.uid() and balance::text not in('NaN','Infinity','-Infinity') and balance>=total::numeric/100;
 if not found then raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode='55000';end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(auth.uid(),total::numeric/100,total::numeric/100,'USD','completed','Konsoliss supplier return','Konsoliss','konsoliss_supplier_return','debit',r.id::text,jsonb_build_object('return_id',r.id,'service_cents',r.service_cents,'shipping_cents',r.shipping_cents)) returning id into tx;
 update private.konsoliss_supplier_returns set status='paid',wallet_transaction_id=tx,paid_at=now(),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_paid','consignment_piece',r.piece_id::text,jsonb_build_object('return',r.id,'wallet_tx',tx,'amount_cents',total));
 return tx;
end $function$;

CREATE OR REPLACE FUNCTION private.konsoliss_warehouse_release_return_internal(p_return uuid, p_evidence text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare r private.konsoliss_supplier_returns%rowtype; p public.konsoliss_consignment_pieces%rowtype; ts timestamptz:=now();
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_evidence,'')))<15 then raise exception 'VERIFIED_COURIER_HANDOVER_EVIDENCE_REQUIRED' using errcode='22023';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return for update;
 if not found or r.status<>'paid' or not exists(select 1 from public.wallet_transactions t where t.id=r.wallet_transaction_id and t.user_id=r.customer_id and t.reference_id=r.id::text and t.activity_type='konsoliss_supplier_return' and t.status='completed' and t.direction='debit' and t.wallet_currency='USD' and t.wallet_amount=(r.service_cents+r.shipping_cents)::numeric/100) then raise exception 'RETURN_SERVICE_AND_SHIPPING_PAYMENT_REQUIRED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or p.measured_kg is distinct from r.measured_kg or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) then raise exception 'RETURN_PACKAGE_NOT_RELEASABLE' using errcode='55000';end if;
 update private.konsoliss_supplier_returns set status='released',released_at=ts,updated_at=ts where id=r.id;
 update public.konsoliss_consignment_pieces set warehouse_returned_at=ts where id=p.id;
 update public.konsoliss_booking_orders set received_cbm=(select coalesce(sum(measured_cbm),0) from public.konsoliss_consignment_pieces where order_id=p.order_id and received_at is not null and warehouse_returned_at is null) where id=p.order_id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_released','consignment_piece',p.id::text,jsonb_build_object('return',r.id,'wallet_tx',r.wallet_transaction_id,'handover_evidence',p_evidence));
end $function$;

revoke all on function private.konsoliss_warehouse_release_return_internal(uuid,text) from public,anon,authenticated,service_role;

create or replace function public.konsoliss_warehouse_release_return(p_return uuid,p_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare m text;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select mode into m from private.konsoliss_supplier_returns where id=p_return for update;
 if not found then raise exception 'RETURN_NOT_FOUND' using errcode='P0002';end if;
 if m='customer_courier' then raise exception 'SECURE_COLLECTION_REQUIRED' using errcode='55000';end if;
 perform private.konsoliss_warehouse_release_return_internal(p_return,p_evidence);
end $$;

create function public.konsoliss_warehouse_prepare_pickup(p_return uuid)
returns void language plpgsql security definer set search_path='' as $$
declare r private.konsoliss_supplier_returns%rowtype; p public.konsoliss_consignment_pieces%rowtype; w private.konsoliss_warehouses%rowtype;
 cfg private.konsoliss_return_policy%rowtype; existing private.konsoliss_return_pickups%rowtype; issued_at timestamptz:=clock_timestamp(); new_code text;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return for update;
 if not found or r.mode<>'customer_courier' or not private.konsoliss_return_payment_valid(r.id) then raise exception 'RETURN_SERVICE_PAYMENT_REQUIRED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 if not found or p.received_at is null or p.receipt_identity is null or p.warehouse_returned_at is not null or p.measured_kg is distinct from r.measured_kg or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) then raise exception 'RETURN_PACKAGE_NOT_RELEASABLE' using errcode='55000';end if;
 if (private.konsoliss_warehouse_storage_totals(p.id)->>'due_cents')::bigint>0 then raise exception 'STORAGE_PAYMENT_REQUIRED' using errcode='55000';end if;
 select * into existing from private.konsoliss_return_pickups where return_id=r.id for update;
 if found and existing.consumed_at is null and existing.expires_at>issued_at then return;end if;
 if existing.consumed_at is not null then raise exception 'COLLECTION_ALREADY_USED' using errcode='55000';end if;
 select wh.* into w from public.konsoliss_piece_carrier_records t join private.konsoliss_warehouses wh on wh.id=t.warehouse_id where t.piece_id=p.id and t.status='carrier_accepted';
 if not found then raise exception 'PICKUP_ADDRESS_NOT_VERIFIED' using errcode='55000';end if;
 select * into cfg from private.konsoliss_return_policy where singleton;
 if cfg.pickup_hours is null or cfg.pickup_contact is null then raise exception 'PICKUP_NOT_CONFIGURED' using errcode='55000';end if;
 new_code:=upper(encode(extensions.gen_random_bytes(10),'hex'));
 insert into private.konsoliss_return_pickups(return_id,collection_code,ready_at,expires_at,ready_by,warehouse_id,pickup_address,pickup_hours,pickup_contact)
 values(r.id,new_code,issued_at,issued_at+make_interval(hours=>cfg.code_hours),auth.uid(),w.id,w.address,cfg.pickup_hours,cfg.pickup_contact)
 on conflict(return_id) do update set collection_code=excluded.collection_code,ready_at=excluded.ready_at,expires_at=excluded.expires_at,ready_by=excluded.ready_by,warehouse_id=excluded.warehouse_id,pickup_address=excluded.pickup_address,pickup_hours=excluded.pickup_hours,pickup_contact=excluded.pickup_contact;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload)
 values(auth.uid(),'warehouse.return_ready','consignment_piece',p.id::text,jsonb_build_object('return',r.id,'warehouse',w.id,'expires_at',issued_at+make_interval(hours=>cfg.code_hours)));
 perform private.konsoliss_warehouse_notify(p.id,'return_ready','return:'||r.id||':ready:'||gen_random_uuid());
end $$;

-- The secret is returned only by an explicit owner RPC, never in list/detail, audit or notification payloads.
create function public.konsoliss_warehouse_collection_code(p_return uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare result text;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select k.collection_code into result from private.konsoliss_return_pickups k join private.konsoliss_supplier_returns r on r.id=k.return_id
 where r.id=p_return and r.customer_id=auth.uid() and r.mode='customer_courier' and r.status='paid' and k.consumed_at is null and k.expires_at>now()
 and private.konsoliss_return_payment_valid(r.id) and (private.konsoliss_warehouse_storage_totals(r.piece_id)->>'due_cents')::bigint=0;
 if result is null then raise exception 'COLLECTION_CODE_UNAVAILABLE' using errcode='55000';end if;
 return result;
end $$;

-- Scan the same unique receipt barcode/identity recorded at warehouse intake. No manual status override.
create function public.konsoliss_warehouse_collect_return(p_return uuid,p_code text,p_scan text,p_courier text,p_waybill text)
returns void language plpgsql security definer set search_path='' as $$
declare r private.konsoliss_supplier_returns%rowtype; k private.konsoliss_return_pickups%rowtype; p public.konsoliss_consignment_pieces%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_courier,''))) not between 2 and 80 or length(trim(coalesce(p_waybill,''))) not between 4 and 120 or length(trim(coalesce(p_scan,''))) not between 1 and 250 or upper(trim(coalesce(p_code,''))) !~ '^[A-F0-9]{20}$' then raise exception 'COLLECTION_DETAILS_REQUIRED' using errcode='22023';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return for update;
 if not found or r.mode<>'customer_courier' or not private.konsoliss_return_payment_valid(r.id) then raise exception 'RETURN_SERVICE_PAYMENT_REQUIRED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 if not found or p.receipt_identity is null or p.receipt_identity<>trim(p_scan) then raise exception 'PACKAGE_SCAN_MISMATCH' using errcode='22023';end if;
 select * into k from private.konsoliss_return_pickups where return_id=r.id for update;
 if not found or k.consumed_at is not null or k.expires_at<=clock_timestamp() or k.collection_code is distinct from upper(trim(p_code)) then raise exception 'INVALID_OR_EXPIRED_COLLECTION_CODE' using errcode='55000';end if;
 if (private.konsoliss_warehouse_storage_totals(p.id)->>'due_cents')::bigint>0 then raise exception 'STORAGE_PAYMENT_REQUIRED' using errcode='55000';end if;
 -- The original release function also checks ownership, measured weight, Wallet debit and unallocated stock.
 update private.konsoliss_return_pickups set consumed_at=clock_timestamp(),collection_code=null,courier_name=trim(p_courier),waybill=trim(p_waybill) where return_id=r.id;
 perform private.konsoliss_warehouse_release_return_internal(r.id,'Courier: '||trim(p_courier)||'; verified waybill: '||trim(p_waybill)||'; physical receipt scan confirmed');
end $$;
revoke all on function public.konsoliss_warehouse_configure_returns(boolean,text,text,integer,text),public.konsoliss_warehouse_prepare_pickup(uuid),public.konsoliss_warehouse_collection_code(uuid),public.konsoliss_warehouse_collect_return(uuid,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.konsoliss_warehouse_configure_returns(boolean,text,text,integer,text),public.konsoliss_warehouse_prepare_pickup(uuid),public.konsoliss_warehouse_collection_code(uuid),public.konsoliss_warehouse_collect_return(uuid,text,text,text,text) to authenticated;

CREATE OR REPLACE FUNCTION private.konsoliss_warehouse_projection(p_actor uuid, p_admin boolean, p_piece uuid, p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
 select p.id,p.order_id,case when p_admin then p.customer_id end customer_id,p.piece_reference,p.description,p.declared_category,p.declared_cbm,p.measured_cbm,p.measured_kg,p.received_at,p.warehouse_returned_at,
 t.tracking_number,t.courier_code,c.label courier,t.status carrier_status,t.first_carrier_scan_at,t.submitted_at,
 case when p_admin then w.address end verification_address,o.length_cm,o.width_cm,o.height_cm,o.verification_status,o.repack_status,o.verified_at,o.repacked_at,
 a.state allocation_status,a.container_id, r.id return_id,r.status return_status,r.mode return_mode,r.destination return_destination,r.service_cents,r.shipping_cents,r.paid_at,r.released_at,
 case when k.return_id is not null then jsonb_build_object('ready_at',k.ready_at,'expires_at',k.expires_at,'consumed_at',k.consumed_at,'address',k.pickup_address,'hours',k.pickup_hours,'contact',k.pickup_contact,'courier',k.courier_name,'waybill',k.waybill) end return_pickup,
 case when p.received_at is not null then greatest(0,floor(extract(epoch from (coalesce(p.warehouse_returned_at,now())-p.received_at))/86400))::integer end days_in_storage,
 private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) as unallocated,
 (select ph.object_path from private.konsoliss_warehouse_photos ph where ph.piece_id=p.id and ph.state='ready' order by case ph.kind when 'repack_after' then 0 when 'receipt' then 1 else 2 end,ph.published_at desc,ph.id limit 1) photo_path,
 (select count(*) from private.konsoliss_warehouse_photos ph where ph.piece_id=p.id and ph.state='ready') photo_count,
 (select coalesce(jsonb_agg(jsonb_build_object('id',ss.id,'kind',ss.kind,'status',ss.status,'quote_version',ss.quote_version,'quoted_cents',ss.quoted_cents,'quote_scope',ss.quote_scope) order by ss.kind),'[]'::jsonb) from (select distinct on(so.kind) so.* from private.konsoliss_warehouse_service_orders so where so.piece_id=p.id order by so.kind,(so.status not in('cancelled','refunded')) desc,so.created_at desc,so.id desc) ss) services,
 private.konsoliss_warehouse_storage_totals(p.id) storage
 from public.konsoliss_consignment_pieces p
 left join public.konsoliss_piece_carrier_records t on t.piece_id=p.id
 left join private.konsoliss_couriers c on c.code=t.courier_code left join private.konsoliss_warehouses w on w.id=t.warehouse_id
 left join private.konsoliss_warehouse_piece_ops o on o.piece_id=p.id left join lateral (select * from private.konsoliss_supplier_returns rr where rr.piece_id=p.id order by (rr.status<>'rejected') desc,rr.created_at desc,rr.id desc limit 1) r on true left join private.konsoliss_return_pickups k on k.return_id=r.id left join private.konsoliss_warehouse_allocations a on a.piece_id=p.id
 where (p_admin or p.customer_id=p_actor) and (p_piece is null or p.id=p_piece) order by p.created_at desc,p.id limit p_limit offset p_offset
 ) x;
$function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_list(p_admin boolean DEFAULT false, p_limit integer DEFAULT 100, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); rows jsonb; orders jsonb; couriers jsonb; warehouses jsonb; storage_policy jsonb; return_policy jsonb;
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
 select jsonb_build_object('arranged_enabled',arranged_enabled,'pickup_configured',pickup_hours is not null and pickup_contact is not null)
 || case when p_admin then jsonb_build_object('pickup_hours',pickup_hours,'pickup_contact',pickup_contact,'code_hours',code_hours) else '{}'::jsonb end
 into return_policy from private.konsoliss_return_policy where singleton;
 return jsonb_build_object('return_policy',return_policy,'packages',rows,'bookings',orders,'couriers',couriers,'warehouses',warehouses,'storage_policy',storage_policy);
end $function$;

CREATE OR REPLACE FUNCTION private.konsoliss_warehouse_notify(p_piece uuid, p_event text, p_event_key text, p_admin boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare owner_id uuid; recipient uuid; title text; body text;
begin
 select customer_id into owner_id from public.konsoliss_consignment_pieces where id=p_piece;
 if owner_id is null then return;end if;
 if p_admin then
  case p_event
   when 'registered' then title:='New incoming package';body:='Review carrier, warehouse address and package ownership.';
   when 'service_requested' then title:='Warehouse service requested';body:='Review the request and publish a priced service scope.';
   when 'service_paid' then title:='Warehouse service paid';body:='Payment is confirmed. The requested work may now be performed.';
   when 'return_requested' then title:='Supplier return requested';body:='Review the return request. Customer-arranged shipping is paid directly to the courier; quote shipping only for Wantiss-arranged returns.';
   when 'return_paid' then title:='Supplier return paid';body:='Return payment is confirmed. Check storage fees, prepare pickup or arrange the quoted shipping.';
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
   when 'return_paid' then title:='Supplier return payment confirmed';body:='Return payment is confirmed. Wait for collection readiness or arranged shipping; outstanding storage charges must also be settled.';
   when 'return_ready' then title:='Package ready for collection';body:='Open package details for the collection code, pickup address and opening hours. Arrange your own prepaid courier only when ready.';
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
end $function$;

CREATE OR REPLACE FUNCTION konsoliss_preview_internal.konsoliss_warehouse_preview_save(p_owner uuid, p_revision bigint, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare who uuid:=auth.uid(); target uuid:=coalesce(p_owner,who); s private.konsoliss_warehouse_preview_sessions%rowtype; staff boolean:=p_owner is not null;
begin
 if who is null or (staff and not private.konsoliss_warehouse_staff()) then raise exception 'PREVIEW_ACCESS_DENIED' using errcode='42501'; end if;
 if p_action is null or p_revision is null then raise exception 'PREVIEW_INVALID'; end if;
 if not private.konsoliss_preview_valid(p_data) then raise exception 'PREVIEW_INVALID'; end if;
 if staff then
  if p_action not in ('konsoliss_warehouse_verify_carrier','konsoliss_warehouse_receive','konsoliss_warehouse_quote_service','konsoliss_warehouse_complete_service','konsoliss_warehouse_cancel_service','konsoliss_warehouse_quote_return','konsoliss_warehouse_release_return','konsoliss_warehouse_prepare_pickup','konsoliss_warehouse_collect_return','konsoliss_warehouse_set_storage_hold','konsoliss_warehouse_waive_storage','konsoliss_warehouse_customs_review','konsoliss_warehouse_allocate','preview_add_evidence','preview_reset') then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 else
  if p_action not in ('konsoliss_warehouse_register','konsoliss_warehouse_cancel_incoming','konsoliss_warehouse_request_service','konsoliss_warehouse_pay_service','konsoliss_warehouse_cancel_service','konsoliss_warehouse_request_return','konsoliss_warehouse_cancel_return','konsoliss_warehouse_pay_return','konsoliss_warehouse_pay_storage') then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 end if;
 select * into s from private.konsoliss_warehouse_preview_sessions where owner_id=target for update;
 if not found or s.revision<>p_revision then raise exception 'PREVIEW_CHANGED_REFRESH'; end if;
 -- Customer test writes may not invent staff measurements, receipt, warehouse evidence,
 -- approved customs, completed services, release or assigned containers.
 if not staff then
  if p_data->'return_policy' is distinct from s.data->'return_policy' or p_data->'warehouses'<>s.data->'warehouses' or p_data->'couriers'<>s.data->'couriers' or p_data->'storage_policy'<>s.data->'storage_policy' then raise exception 'PREVIEW_ACTION_DENIED'; end if;
  if exists(select 1 from jsonb_array_elements(p_data->'packages') n left join lateral (select v from jsonb_array_elements(s.data->'packages') v where v->>'id'=n->>'id') old on true where
   (old.v is null and (p_action<>'konsoliss_warehouse_register' or n->>'received_at' is not null or n->>'carrier_status'<>'submitted' or n->>'measured_cbm' is not null or n->>'verified_at' is not null or n->>'repacked_at' is not null or n->>'warehouse_returned_at' is not null or n->>'allocation_status' is not null or coalesce((n->>'photo_count')::integer,0)<>0))
   or (old.v is not null and (n - array['carrier_status','services','verification_status','repack_status','return_id','return_status','return_mode','return_destination','service_cents','shipping_cents','storage']) is distinct from (old.v - array['carrier_status','services','verification_status','repack_status','return_id','return_status','return_mode','return_destination','service_cents','shipping_cents','storage']))
   or (old.v is not null and n->>'carrier_status' is distinct from old.v->>'carrier_status' and not (p_action='konsoliss_warehouse_cancel_incoming' and old.v->>'carrier_status'='submitted' and n->>'carrier_status'='rejected'))
   or (old.v is not null and n->>'return_status' in ('quoted','released') and n->>'return_status' is distinct from old.v->>'return_status' and not (p_action='konsoliss_warehouse_request_return' and n->>'return_status'='quoted' and n->>'return_mode'='customer_courier' and n->>'shipping_cents'='0' and (old.v->>'return_status' is null or old.v->>'return_status'='rejected')))
   or (old.v is not null and exists(select 1 from jsonb_array_elements(coalesce(n->'services','[]')) ns where ns->>'status' in ('quoted','completed','refunded') and not exists(select 1 from jsonb_array_elements(coalesce(old.v->'services','[]')) os where os=ns)))
  ) then raise exception 'PREVIEW_ACTION_DENIED'; end if;
  if exists(select 1 from jsonb_array_elements(s.data->'packages') o where not exists(select 1 from jsonb_array_elements(p_data->'packages') n where n->>'id'=o->>'id')) then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 end if;
 update private.konsoliss_warehouse_preview_sessions set data=p_data,revision=revision+1,updated_at=now() where owner_id=target returning * into s;
 return jsonb_build_object('owner_id',s.owner_id,'revision',s.revision,'data',s.data,'updated_at',s.updated_at);
end $function$;

-- Defense in depth for any other staff RPC that tries to write a release directly.
create function private.konsoliss_return_pickup_release_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' then
  if new.mode='arranged' and not exists(select 1 from private.konsoliss_return_policy where singleton and arranged_enabled) then raise exception 'WANTISS_RETURN_SHIPPING_UNAVAILABLE' using errcode='55000';end if;
 elsif new.mode='customer_courier' and new.status='released' and old.status is distinct from new.status then
  if not exists(select 1 from private.konsoliss_return_pickups k where k.return_id=new.id and k.consumed_at is not null and k.collection_code is null) then raise exception 'SECURE_COLLECTION_REQUIRED' using errcode='55000';end if;
 end if;
 return new;
end $$;
revoke all on function private.konsoliss_return_pickup_release_guard() from public,anon,authenticated,service_role;
create trigger konsoliss_return_pickup_release_guard before insert or update of status on private.konsoliss_supplier_returns for each row execute function private.konsoliss_return_pickup_release_guard();
create function private.konsoliss_return_pickup_piece_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.warehouse_returned_at is distinct from old.warehouse_returned_at and new.warehouse_returned_at is not null
 and exists(select 1 from private.konsoliss_supplier_returns r where r.piece_id=old.id and r.mode='customer_courier' and r.status<>'rejected'
  and not exists(select 1 from private.konsoliss_return_pickups k where k.return_id=r.id and k.consumed_at is not null and k.collection_code is null and r.status='released')) then raise exception 'SECURE_COLLECTION_REQUIRED' using errcode='55000';end if;
 return new;
end $$;
revoke all on function private.konsoliss_return_pickup_piece_guard() from public,anon,authenticated,service_role;
create trigger konsoliss_return_pickup_piece_guard before update of warehouse_returned_at on public.konsoliss_consignment_pieces for each row execute function private.konsoliss_return_pickup_piece_guard();
