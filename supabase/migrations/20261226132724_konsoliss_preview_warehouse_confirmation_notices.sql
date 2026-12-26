-- Isolated warehouse preview notices. Live warehouse notifications remain unchanged.
create table private.konsoliss_warehouse_preview_notices (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references private.konsoliss_warehouse_preview_sessions(owner_id) on delete cascade,
 piece_id text not null check(piece_id ~ '^preview-[A-Za-z0-9_-]{1,90}$'),
 event text not null check(event in ('carrier_accepted','carrier_rejected','received')),
 created_at timestamptz not null default now(),
 read_at timestamptz,
 unique(owner_id,piece_id,event)
);
alter table private.konsoliss_warehouse_preview_notices enable row level security;
revoke all on private.konsoliss_warehouse_preview_notices from public,anon,authenticated,service_role;
create policy preview_notice_no_direct_client_access on private.konsoliss_warehouse_preview_notices for all to anon,authenticated using(false) with check(false);

create function konsoliss_preview_internal.preview_notices(p_expected_owner uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from p_expected_owner then raise exception 'PREVIEW_ACCESS_DENIED' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
   'id',n.id,'piece_id',n.piece_id,'event',n.event,'created_at',n.created_at,'read',n.read_at is not null
 ) order by n.created_at desc,n.id),'[]'::jsonb) from private.konsoliss_warehouse_preview_notices n where n.owner_id=auth.uid());
end $$;
create function konsoliss_preview_internal.preview_notice_read(p_expected_owner uuid,p_notice uuid)
returns void language plpgsql security definer set search_path='' as $$
declare affected integer;
begin
 if auth.uid() is null or auth.uid() is distinct from p_expected_owner then raise exception 'PREVIEW_ACCESS_DENIED' using errcode='42501';end if;
 if p_notice is not null and not exists(select 1 from private.konsoliss_warehouse_preview_notices where owner_id=auth.uid() and id=p_notice) then raise exception 'PREVIEW_NOTICE_UNAVAILABLE' using errcode='42501';end if;
 update private.konsoliss_warehouse_preview_notices set read_at=now() where owner_id=auth.uid() and (p_notice is null or id=p_notice) and read_at is null;
 get diagnostics affected=row_count;
 if affected>0 then
  begin perform realtime.send('{}'::jsonb,'cursor_changed','wantiss:inbox:'||auth.uid()::text,true);
  exception when others then raise warning 'Preview notice read refresh failed (%)',sqlstate;end;
 end if;
end $$;
revoke all on function konsoliss_preview_internal.preview_notices(uuid),konsoliss_preview_internal.preview_notice_read(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function konsoliss_preview_internal.preview_notices(uuid),konsoliss_preview_internal.preview_notice_read(uuid,uuid) to authenticated;
create function public.konsoliss_warehouse_preview_notices(p_expected_owner uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select konsoliss_preview_internal.preview_notices(p_expected_owner);
$$;
create function public.konsoliss_warehouse_preview_notice_read(p_expected_owner uuid,p_notice uuid) returns void language sql security invoker set search_path='' as $$
 select konsoliss_preview_internal.preview_notice_read(p_expected_owner,p_notice);
$$;
revoke all on function public.konsoliss_warehouse_preview_notices(uuid),public.konsoliss_warehouse_preview_notice_read(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.konsoliss_warehouse_preview_notices(uuid),public.konsoliss_warehouse_preview_notice_read(uuid,uuid) to authenticated;

CREATE OR REPLACE FUNCTION konsoliss_preview_internal.konsoliss_warehouse_preview_save(p_owner uuid, p_revision bigint, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare who uuid:=auth.uid(); target uuid:=coalesce(p_owner,who); s private.konsoliss_warehouse_preview_sessions%rowtype; staff boolean:=p_owner is not null; changed_notices integer:=0;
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
 -- Only a successful staff transition can emit a test notification. No real notifications are written.
 if staff and p_action='preview_reset' then
  delete from private.konsoliss_warehouse_preview_notices where owner_id=target;
  get diagnostics changed_notices=row_count;
 elsif staff and p_action in ('konsoliss_warehouse_verify_carrier','konsoliss_warehouse_receive') then
  insert into private.konsoliss_warehouse_preview_notices(owner_id,piece_id,event)
  select target,n.v->>'id',case when p_action='konsoliss_warehouse_receive' then 'received' when n.v->>'carrier_status'='carrier_accepted' then 'carrier_accepted' else 'carrier_rejected' end
  from jsonb_array_elements(p_data->'packages') n(v)
  join jsonb_array_elements(s.data->'packages') o(v) on n.v->>'id'=o.v->>'id'
  where (n.v->>'id') ~ '^preview-[A-Za-z0-9_-]{1,90}$'
    and ((p_action='konsoliss_warehouse_verify_carrier' and o.v->>'carrier_status'='submitted' and n.v->>'carrier_status' in ('carrier_accepted','rejected'))
      or (p_action='konsoliss_warehouse_receive' and o.v->>'carrier_status'='carrier_accepted' and o.v->>'received_at' is null and n.v->>'received_at' is not null and n.v->>'measured_cbm' is not null))
  on conflict(owner_id,piece_id,event) do nothing;
  get diagnostics changed_notices=row_count;
 end if;
 update private.konsoliss_warehouse_preview_sessions set data=p_data,revision=revision+1,updated_at=now() where owner_id=target returning * into s;
 if changed_notices>0 then
  begin
   perform realtime.send('{}'::jsonb,'cursor_changed','wantiss:inbox:'||target::text,true);
  exception when others then raise warning 'Preview inbox refresh failed (%)',sqlstate;
  end;
 end if;
 return jsonb_build_object('owner_id',s.owner_id,'revision',s.revision,'data',s.data,'updated_at',s.updated_at);
end $function$;
