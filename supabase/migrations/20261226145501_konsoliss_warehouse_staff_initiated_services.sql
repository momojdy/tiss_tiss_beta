CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_request_service(p_piece uuid,p_kind text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
declare p public.konsoliss_consignment_pieces%rowtype;
begin
 if auth.uid() is null or not private.konsoliss_warehouse_staff() then raise exception 'WAREHOUSE_STAFF_REQUIRED' using errcode='42501';end if;
 select * into p from public.konsoliss_consignment_pieces where id=p_piece for update;
 if not found or p.received_at is null or p.warehouse_returned_at is not null or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) or exists(select 1 from private.konsoliss_supplier_returns where piece_id=p.id and status not in('released','rejected')) then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='55000';end if;
 insert into private.konsoliss_warehouse_piece_ops(piece_id) values(p.id) on conflict do nothing;
 if p_kind='verify' then
  update private.konsoliss_warehouse_piece_ops set verification_status='requested',updated_at=now() where piece_id=p.id and verification_status='not_requested';
 elsif p_kind='repack' then
  update private.konsoliss_warehouse_piece_ops set repack_status='requested',updated_at=now() where piece_id=p.id and repack_status='not_requested';
 else raise exception 'INVALID_SERVICE' using errcode='22023';end if;
 if found then insert into private.konsoliss_warehouse_service_orders(piece_id,customer_id,kind) values(p.id,p.customer_id,p_kind); insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.service_requested','consignment_piece',p.id::text,jsonb_build_object('service',p_kind,'initiated_by','warehouse'));end if;
end $function$;
revoke execute on function public.konsoliss_warehouse_request_service(uuid,text) from public, anon;
grant execute on function public.konsoliss_warehouse_request_service(uuid,text) to authenticated, service_role;;
