-- Piece-specific service/return availability; reject unreconciled legacy aggregate assignments.
create function private.konsoliss_warehouse_piece_unallocated(p_piece uuid,p_customer uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.konsoliss_consignment_pieces p where p.id=p_piece and p.customer_id=p_customer)
 and not exists(select 1 from private.konsoliss_warehouse_allocations where piece_id=p_piece)
 and not exists(
  select 1 from public.konsoliss_container_assignments a
  left join lateral (select coalesce(sum(x.cbm),0) as allocated,coalesce(sum(x.cbm) filter(where x.state='loaded'),0) as loaded from private.konsoliss_warehouse_allocations x where x.customer_id=a.user_id and x.container_id=a.container_id) exact on true
  where a.user_id=p_customer and a.is_current and (a.allocated_cbm is distinct from exact.allocated or a.loaded_cbm is distinct from exact.loaded)
 )
$$;
revoke all on function private.konsoliss_warehouse_piece_unallocated(uuid,uuid) from public,anon,authenticated;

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
 case when p.received_at is not null then greatest(0,floor(extract(epoch from (coalesce(p.warehouse_returned_at,now())-p.received_at))/86400))::integer end days_in_storage,
 private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) as unallocated,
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
$function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_allocate(p_piece uuid, p_container uuid, p_action text, p_evidence text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.konsoliss_consignment_pieces%rowtype;c public.konsoliss_containers%rowtype;a public.konsoliss_container_assignments%rowtype;old private.konsoliss_warehouse_allocations%rowtype;route text;v_alloc numeric;v_load numeric;v_status text;v_add integer;owner_id uuid;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if p_action is null or p_action not in('stage','load') or length(trim(coalesce(p_evidence,'')))<15 then raise exception 'SCAN_EVIDENCE_REQUIRED' using errcode='22023';end if;
 select customer_id into owner_id from public.konsoliss_consignment_pieces where id=p_piece;
 if not found then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||owner_id::text,0));
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=owner_id for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or p.measured_cbm is null then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 perform 1 from public.konsoliss_booking_orders where id=p.order_id for update;
 if private.konsoliss_active_paid_cbm(p.order_id,p.customer_id)<=0 then raise exception 'PAID_CBM_REQUIRED' using errcode='55000';end if;
 if exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status in('requested','quoted','paid')) or exists(select 1 from private.konsoliss_warehouse_piece_ops where piece_id=p.id and (verification_status='requested' or repack_status='requested')) then raise exception 'OPEN_WAREHOUSE_SERVICE' using errcode='55000';end if;
 select status,additional_cents into v_status,v_add from public.konsoliss_cargo_customs_decisions where piece_id=p.id order by decision_version desc limit 1;
 if v_status is distinct from 'approved' or v_add is distinct from 0 then raise exception 'APPROVED_CUSTOMS_REVIEW_REQUIRED' using errcode='55000';end if;
 select q.route_code into route from public.konsoliss_booking_orders b join public.konsoliss_booking_quotes q on b.quote_id=q.id where b.id=p.order_id;
 select * into c from public.konsoliss_containers where id=p_container and status='filling' for update;
 if not found or c.warehouse_route_code is distinct from route or not exists(select 1 from public.konsoliss_booking_routes where code=route and service_verified) then raise exception 'ROUTE_COMPATIBLE_FILLING_CONTAINER_REQUIRED' using errcode='55000';end if;
 select * into a from public.konsoliss_container_assignments where container_id=c.id and user_id=p.customer_id and is_current for update;
 if not found then raise exception 'CUSTOMER_CONTAINER_ASSIGNMENT_REQUIRED' using errcode='55000';end if;
 select coalesce(sum(cbm),0),coalesce(sum(cbm) filter(where state='loaded'),0) into v_alloc,v_load from private.konsoliss_warehouse_allocations where customer_id=p.customer_id and container_id=c.id;
 if a.allocated_cbm is distinct from v_alloc or a.loaded_cbm is distinct from v_load then raise exception 'ALLOCATION_RECONCILIATION_REQUIRED' using errcode='55000';end if;
 select * into old from private.konsoliss_warehouse_allocations where piece_id=p.id for update;
 if found and old.container_id<>c.id then raise exception 'PIECE_ALREADY_ALLOCATED' using errcode='55000';end if;
 if p_action='stage' then
  if old.piece_id is not null then raise exception 'ALREADY_STAGED' using errcode='55000';end if;
  insert into private.konsoliss_warehouse_allocations(piece_id,container_id,customer_id,cbm,state) values(p.id,c.id,p.customer_id,p.measured_cbm,'staged');
 else
  if old.piece_id is null or old.state<>'staged' then raise exception 'STAGED_PIECE_REQUIRED' using errcode='55000';end if;
  update private.konsoliss_warehouse_allocations set state='loaded',loaded_at=now() where piece_id=p.id;
 end if;
 select coalesce(sum(cbm),0),coalesce(sum(cbm) filter(where state='loaded'),0) into v_alloc,v_load from private.konsoliss_warehouse_allocations where customer_id=p.customer_id and container_id=c.id;
 update public.konsoliss_container_assignments set allocated_cbm=v_alloc,loaded_cbm=v_load where id=a.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.'||p_action,'consignment_piece',p.id::text,jsonb_build_object('container',c.id,'evidence',p_evidence,'cbm',p.measured_cbm));
end $function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_complete_service(p_piece uuid, p_kind text, p_evidence text, p_length numeric DEFAULT NULL::numeric, p_width numeric DEFAULT NULL::numeric, p_height numeric DEFAULT NULL::numeric, p_kg numeric DEFAULT NULL::numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.konsoliss_consignment_pieces%rowtype; o private.konsoliss_warehouse_piece_ops%rowtype; v numeric; r private.konsoliss_warehouse_service_orders%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_evidence,'')))<10 then raise exception 'EVIDENCE_REQUIRED' using errcode='22023';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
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

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_pay_service(p_service uuid, p_expected_cents integer, p_expected_version integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.konsoliss_warehouse_service_orders%rowtype; p public.konsoliss_consignment_pieces%rowtype; tx uuid;
begin
 r:=private.konsoliss_warehouse_service_lock(p_service,false);
 if p_expected_cents is distinct from r.quoted_cents or p_expected_version is distinct from r.quote_version or r.quoted_cents is null then raise exception 'SERVICE_QUOTE_CHANGED' using errcode='40001';end if;
 if r.status in('paid','completed') then return r.wallet_transaction_id;end if;
 if r.status<>'quoted' then raise exception 'SERVICE_NOT_QUOTED' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id;
 if p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 perform private.lock_wallet_account_access(auth.uid());
 if private.wallet_account_access(auth.uid())<>'active' then raise exception 'WALLET_NOT_ACTIVE' using errcode='42501';end if;
 update public.wallets set balance=balance-r.quoted_cents::numeric/100,updated_at=now() where user_id=auth.uid() and balance::text not in('NaN','Infinity','-Infinity') and balance>=r.quoted_cents::numeric/100;
 if not found then raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode='55000';end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(auth.uid(),r.quoted_cents::numeric/100,r.quoted_cents::numeric/100,'USD','completed','Konsoliss warehouse service','Konsoliss','konsoliss_warehouse_service','debit',r.id::text,jsonb_build_object('piece_id',r.piece_id,'kind',r.kind,'quote_version',r.quote_version)) returning id into tx;
 update private.konsoliss_warehouse_service_orders set status='paid',wallet_transaction_id=tx,paid_at=now(),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_paid','consignment_piece',r.piece_id::text,jsonb_build_object('service_id',r.id,'wallet_tx',tx,'amount_cents',r.quoted_cents));
 return tx;
end $function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_release_return(p_return uuid, p_evidence text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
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
 if p_mode is null or p_mode not in('arranged','customer_courier') or length(trim(coalesce(p_destination,''))) not between 10 and 1000 then raise exception 'RETURN_DESTINATION_AND_MODE_REQUIRED' using errcode='22023';end if;
 select * into r from private.konsoliss_supplier_returns where piece_id=p.id and status<>'rejected';
 if found then
  if (r.mode,r.destination) is distinct from (p_mode,trim(p_destination)) then raise exception 'RETURN_ALREADY_REGISTERED' using errcode='55000';end if;
  return r.id;
 end if;
 if exists(select 1 from private.konsoliss_warehouse_piece_ops where piece_id=p.id and (verification_status='requested' or repack_status='requested')) then raise exception 'PENDING_WAREHOUSE_SERVICE' using errcode='55000';end if;
 insert into private.konsoliss_supplier_returns(piece_id,customer_id,order_id,mode,destination,measured_kg,service_cents)
 values(p.id,auth.uid(),p.order_id,p_mode,trim(p_destination),p.measured_kg,private.konsoliss_return_fee(p.measured_kg)) returning * into r;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_requested','consignment_piece',p.id::text,jsonb_build_object('return',r.id,'service_cents',r.service_cents));
 return r.id;
end $function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_request_service(p_piece uuid, p_kind text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.konsoliss_consignment_pieces%rowtype;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=auth.uid() for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 insert into private.konsoliss_warehouse_piece_ops(piece_id) values(p.id) on conflict do nothing;
 if p_kind='verify' then
  update private.konsoliss_warehouse_piece_ops set verification_status='requested',updated_at=now() where piece_id=p.id and verification_status='not_requested';
 elsif p_kind='repack' then
  update private.konsoliss_warehouse_piece_ops set repack_status='requested',updated_at=now() where piece_id=p.id and repack_status='not_requested';
 else raise exception 'INVALID_SERVICE' using errcode='22023';end if;
 if found then insert into private.konsoliss_warehouse_service_orders(piece_id,customer_id,kind) values(p.id,p.customer_id,p_kind); insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_requested','consignment_piece',p.id::text,jsonb_build_object('service',p_kind));end if;
end $function$;

CREATE OR REPLACE FUNCTION private.konsoliss_warehouse_guard_assignment_return()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if tg_op='DELETE' then
  if exists(select 1 from private.konsoliss_warehouse_allocations where customer_id=old.user_id and container_id=old.container_id) then raise exception 'PHYSICAL_PACKAGE_ALLOCATION_IMMUTABLE' using errcode='55000';end if;
  return old;
 end if;
 if tg_op='UPDATE' and not new.is_current and exists(select 1 from private.konsoliss_warehouse_allocations where customer_id=old.user_id and container_id=old.container_id) then raise exception 'PHYSICAL_PACKAGE_ALLOCATION_IMMUTABLE' using errcode='55000';end if;
 if new.is_current and exists(select 1 from public.konsoliss_consignment_pieces p where p.customer_id=new.user_id) then
  if coalesce(new.allocated_cbm,0)<>(select coalesce(sum(a.cbm),0) from private.konsoliss_warehouse_allocations a where a.customer_id=new.user_id and a.container_id=new.container_id) or coalesce(new.loaded_cbm,0)<>(select coalesce(sum(a.cbm),0) from private.konsoliss_warehouse_allocations a where a.customer_id=new.user_id and a.container_id=new.container_id and state='loaded') then
   raise exception 'PIECE_SCAN_TOTALS_REQUIRED' using errcode='55000';
  end if;
 end if;
 if new.is_current and (coalesce(new.allocated_cbm,0)>0 or coalesce(new.loaded_cbm,0)>0) then
  perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||new.user_id::text,0));
  if exists(select 1 from private.konsoliss_supplier_returns r join private.konsoliss_warehouse_allocations p on p.piece_id=r.piece_id where p.customer_id=new.user_id and p.container_id=new.container_id and r.status in('requested','quoted','paid')) then
   raise exception 'UNRESOLVED_SUPPLIER_RETURN' using errcode='55000';
  end if;
 end if;
 return new;
end $function$;
