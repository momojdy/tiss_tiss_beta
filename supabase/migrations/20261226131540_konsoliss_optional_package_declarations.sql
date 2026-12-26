-- Allow three-field intake while keeping every pending parcel backed by paid space.
-- An omitted volume uses an explicitly marked temporary paid-space reservation, not a measurement.
alter table public.konsoliss_consignment_pieces add column cbm_reserved_only boolean not null default false;
comment on column public.konsoliss_consignment_pieces.cbm_reserved_only is 'True when declared_cbm was a temporary paid-space reservation rather than a customer declaration; measured_cbm is authoritative after receipt.';
create schema konsoliss_intake_internal;
revoke all on schema konsoliss_intake_internal from public,anon,authenticated,service_role;
grant usage on schema konsoliss_intake_internal to authenticated,service_role;
create function konsoliss_intake_internal.register_package(p_order uuid,p_courier text,p_tracking text,p_cbm numeric,p_description text,p_category text,p_value numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); w uuid; p uuid; t text:=upper(trim(coalesce(p_tracking,''))); description_clean text:=nullif(trim(coalesce(p_description,'')),''); requested_cbm numeric; declared_value numeric; old record; cap numeric; committed numeric; reservation numeric;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if t !~ '^[A-Z0-9._-]{6,90}$' or p_courier is null or p_category is null or p_category not in('unknown','general','electronics','battery','special')
    or (p_cbm is not null and (p_cbm<0.000001 or p_cbm>68))
    or (p_value is not null and (p_value<0 or p_value>100000000))
    or length(coalesce(description_clean,''))>400 then
  raise exception 'INVALID_PACKAGE_DECLARATION' using errcode='22023';end if;
 requested_cbm:=round(p_cbm,6); declared_value:=round(p_value,2);
 -- Serialize reservations against receipt, cancellation and every competing registration on this booking.
 perform 1 from public.konsoliss_booking_orders where id=p_order and customer_id=actor for update;
 cap:=private.konsoliss_active_paid_cbm(p_order,actor);
 if cap<=0 then raise exception 'PAID_CBM_REQUIRED' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-tracking:'||p_courier||':'||t,0));
 select r.piece_id,r.customer_id,r.order_id,pc.declared_cbm,pc.cbm_reserved_only,pc.description,pc.declared_category,pc.declared_value_usd,r.status into old
 from public.konsoliss_piece_carrier_records r join public.konsoliss_consignment_pieces pc on pc.id=r.piece_id
 where r.courier_code=p_courier and upper(r.tracking_number)=t;
 if found then
  if old.status='rejected' or (old.customer_id,old.order_id,old.cbm_reserved_only,old.description,old.declared_category,old.declared_value_usd)
    is distinct from (actor,p_order,requested_cbm is null,description_clean,p_category,declared_value)
    or (requested_cbm is not null and old.declared_cbm is distinct from requested_cbm) then raise exception 'TRACKING_UNAVAILABLE' using errcode='23505';end if;
  return old.piece_id;
 end if;
 select id into w from private.konsoliss_warehouses where active order by created_at desc limit 1;
 if w is null or not exists(select 1 from private.konsoliss_couriers where code=p_courier and enabled) then raise exception 'WAREHOUSE_OR_COURIER_UNAVAILABLE' using errcode='55000';end if;
 select coalesce(sum(coalesce(measured_cbm,declared_cbm)),0) into committed from public.konsoliss_consignment_pieces p0
 where p0.order_id=p_order and p0.warehouse_returned_at is null and not exists(select 1 from public.konsoliss_piece_carrier_records t0 where t0.piece_id=p0.id and t0.status='rejected');
 -- Existing minimum paid-space purchase is 0.02 CBM. Reserve up to that much, or the remaining positive balance.
 reservation:=coalesce(requested_cbm,least(0.02,cap-committed));
 if reservation<0.000001 or committed+reservation>cap then raise exception 'PAID_CBM_INSUFFICIENT' using errcode='55000';end if;
 insert into public.konsoliss_consignment_pieces(order_id,customer_id,piece_reference,description,declared_category,declared_value_usd,declared_cbm,cbm_reserved_only)
 values(p_order,actor,p_courier||':'||t,description_clean,p_category,declared_value,reservation,requested_cbm is null) returning id into p;
 insert into public.konsoliss_piece_carrier_records(piece_id,order_id,customer_id,tracking_number,courier_code,warehouse_id) values(p,p_order,actor,t,p_courier,w);
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(actor,'warehouse.package_registered','consignment_piece',p::text,jsonb_build_object('order',p_order,'courier',p_courier,'warehouse',w,'declared_cbm',requested_cbm,'reserved_cbm',reservation,'cbm_reserved_only',requested_cbm is null));
 return p;
end $$;
revoke all on function konsoliss_intake_internal.register_package(uuid,text,text,numeric,text,text,numeric) from public,anon,authenticated,service_role;
grant execute on function konsoliss_intake_internal.register_package(uuid,text,text,numeric,text,text,numeric) to authenticated,service_role;
-- Same RPC name and named arguments: older clients continue to use their explicit declarations.
create or replace function public.konsoliss_warehouse_register(p_order uuid,p_courier text,p_tracking text,p_cbm numeric,p_description text,p_category text,p_value numeric)
returns uuid language sql security invoker set search_path='' as $$
 select konsoliss_intake_internal.register_package(p_order,p_courier,p_tracking,p_cbm,p_description,p_category,p_value);
$$;
revoke all on function public.konsoliss_warehouse_register(uuid,text,text,numeric,text,text,numeric) from public,anon,authenticated,service_role;
grant execute on function public.konsoliss_warehouse_register(uuid,text,text,numeric,text,text,numeric) to authenticated,service_role;

CREATE OR REPLACE FUNCTION private.konsoliss_warehouse_projection(p_actor uuid, p_admin boolean, p_piece uuid, p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
 select p.id,p.order_id,case when p_admin then p.customer_id end customer_id,p.piece_reference,p.description,p.declared_category,p.declared_cbm,p.cbm_reserved_only,p.measured_cbm,p.measured_kg,p.received_at,p.warehouse_returned_at,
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
