-- Expose narrow invoker APIs, keep the authenticated definer bodies outside the Data API schema.
create schema konsoliss_return_internal;
revoke all on schema konsoliss_return_internal from public,anon,authenticated,service_role;
grant usage on schema konsoliss_return_internal to authenticated;
alter function public.konsoliss_warehouse_configure_returns(boolean,text,text,integer,text) set schema konsoliss_return_internal;
alter function public.konsoliss_warehouse_prepare_pickup(uuid) set schema konsoliss_return_internal;
alter function public.konsoliss_warehouse_collection_code(uuid) set schema konsoliss_return_internal;
alter function public.konsoliss_warehouse_collect_return(uuid,text,text,text,text) set schema konsoliss_return_internal;
create function public.konsoliss_warehouse_configure_returns(p_arranged_enabled boolean,p_pickup_hours text,p_pickup_contact text,p_code_hours integer,p_reason text)
returns void language sql security invoker set search_path='' as $$
 select konsoliss_return_internal.konsoliss_warehouse_configure_returns(p_arranged_enabled,p_pickup_hours,p_pickup_contact,p_code_hours,p_reason)
$$;
create function public.konsoliss_warehouse_prepare_pickup(p_return uuid)
returns void language sql security invoker set search_path='' as $$
 select konsoliss_return_internal.konsoliss_warehouse_prepare_pickup(p_return)
$$;
create function public.konsoliss_warehouse_collection_code(p_return uuid)
returns text language sql stable security invoker set search_path='' as $$
 select konsoliss_return_internal.konsoliss_warehouse_collection_code(p_return)
$$;
create function public.konsoliss_warehouse_collect_return(p_return uuid,p_code text,p_scan text,p_courier text,p_waybill text)
returns void language sql security invoker set search_path='' as $$
 select konsoliss_return_internal.konsoliss_warehouse_collect_return(p_return,p_code,p_scan,p_courier,p_waybill)
$$;
revoke all on function public.konsoliss_warehouse_configure_returns(boolean,text,text,integer,text),public.konsoliss_warehouse_prepare_pickup(uuid),public.konsoliss_warehouse_collection_code(uuid),public.konsoliss_warehouse_collect_return(uuid,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.konsoliss_warehouse_configure_returns(boolean,text,text,integer,text),public.konsoliss_warehouse_prepare_pickup(uuid),public.konsoliss_warehouse_collection_code(uuid),public.konsoliss_warehouse_collect_return(uuid,text,text,text,text) to authenticated;
-- Defense in depth; no direct access is granted. These restrictive policies make denial explicit.
create policy return_policy_no_client_access on private.konsoliss_return_policy as restrictive for all to anon,authenticated,service_role using(false) with check(false);
create policy return_pickup_no_client_access on private.konsoliss_return_pickups as restrictive for all to anon,authenticated,service_role using(false) with check(false);
create index konsoliss_return_pickups_warehouse_idx on private.konsoliss_return_pickups(warehouse_id);
create index konsoliss_return_pickups_ready_by_idx on private.konsoliss_return_pickups(ready_by);
