create or replace function public.konsoliss_warehouse_preview_save(p_owner uuid,p_revision bigint,p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); target uuid:=coalesce(p_owner,who); s private.konsoliss_warehouse_preview_sessions%rowtype; staff boolean:=p_owner is not null;
begin
 if who is null or (staff and not private.konsoliss_warehouse_staff()) then raise exception 'PREVIEW_ACCESS_DENIED' using errcode='42501'; end if;
 if p_action is null or p_revision is null then raise exception 'PREVIEW_INVALID'; end if;
 if not private.konsoliss_preview_valid(p_data) then raise exception 'PREVIEW_INVALID'; end if;
 if staff then
  if p_action not in ('konsoliss_warehouse_verify_carrier','konsoliss_warehouse_receive','konsoliss_warehouse_quote_service','konsoliss_warehouse_complete_service','konsoliss_warehouse_cancel_service','konsoliss_warehouse_quote_return','konsoliss_warehouse_release_return','konsoliss_warehouse_set_storage_hold','konsoliss_warehouse_waive_storage','konsoliss_warehouse_customs_review','konsoliss_warehouse_allocate','preview_add_evidence','preview_reset') then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 else
  if p_action not in ('konsoliss_warehouse_register','konsoliss_warehouse_cancel_incoming','konsoliss_warehouse_request_service','konsoliss_warehouse_pay_service','konsoliss_warehouse_cancel_service','konsoliss_warehouse_request_return','konsoliss_warehouse_cancel_return','konsoliss_warehouse_pay_return','konsoliss_warehouse_pay_storage') then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 end if;
 select * into s from private.konsoliss_warehouse_preview_sessions where owner_id=target for update;
 if not found or s.revision<>p_revision then raise exception 'PREVIEW_CHANGED_REFRESH'; end if;
 -- Customer test writes may not invent staff measurements, receipt, warehouse evidence,
 -- approved customs, completed services, release or assigned containers.
 if not staff then
  if p_data->'warehouses'<>s.data->'warehouses' or p_data->'couriers'<>s.data->'couriers' or p_data->'storage_policy'<>s.data->'storage_policy' then raise exception 'PREVIEW_ACTION_DENIED'; end if;
  if exists(select 1 from jsonb_array_elements(p_data->'packages') n left join lateral (select v from jsonb_array_elements(s.data->'packages') v where v->>'id'=n->>'id') old on true where
   (old.v is null and (p_action<>'konsoliss_warehouse_register' or n->>'received_at' is not null or n->>'carrier_status'<>'submitted' or n->>'measured_cbm' is not null or n->>'verified_at' is not null or n->>'repacked_at' is not null or n->>'warehouse_returned_at' is not null or n->>'allocation_status' is not null or coalesce((n->>'photo_count')::integer,0)<>0))
   or (old.v is not null and (n - array['carrier_status','services','verification_status','repack_status','return_id','return_status','return_mode','return_destination','service_cents','shipping_cents','storage']) is distinct from (old.v - array['carrier_status','services','verification_status','repack_status','return_id','return_status','return_mode','return_destination','service_cents','shipping_cents','storage']))
   or (old.v is not null and n->>'carrier_status' is distinct from old.v->>'carrier_status' and not (p_action='konsoliss_warehouse_cancel_incoming' and old.v->>'carrier_status'='submitted' and n->>'carrier_status'='rejected'))
   or (old.v is not null and n->>'return_status' in ('quoted','released') and n->>'return_status' is distinct from old.v->>'return_status')
   or (old.v is not null and exists(select 1 from jsonb_array_elements(coalesce(n->'services','[]')) ns where ns->>'status' in ('quoted','completed','refunded') and not exists(select 1 from jsonb_array_elements(coalesce(old.v->'services','[]')) os where os=ns)))
  ) then raise exception 'PREVIEW_ACTION_DENIED'; end if;
  if exists(select 1 from jsonb_array_elements(s.data->'packages') o where not exists(select 1 from jsonb_array_elements(p_data->'packages') n where n->>'id'=o->>'id')) then raise exception 'PREVIEW_ACTION_DENIED'; end if;
 end if;
 update private.konsoliss_warehouse_preview_sessions set data=p_data,revision=revision+1,updated_at=now() where owner_id=target returning * into s;
 return jsonb_build_object('owner_id',s.owner_id,'revision',s.revision,'data',s.data,'updated_at',s.updated_at);
end $$;
