-- Keep privileged preview implementations outside the exposed public API schema.
-- Public wrappers are invoker functions; the isolated implementation still checks
-- authenticated customer ownership or active super-admin on every request.
create schema konsoliss_preview_internal;
revoke all on schema konsoliss_preview_internal from public,anon,authenticated;
grant usage on schema konsoliss_preview_internal to authenticated;
alter function public.konsoliss_warehouse_preview_snapshot(uuid,jsonb) set schema konsoliss_preview_internal;
alter function public.konsoliss_warehouse_preview_list() set schema konsoliss_preview_internal;
alter function public.konsoliss_warehouse_preview_save(uuid,bigint,text,jsonb) set schema konsoliss_preview_internal;

create function public.konsoliss_warehouse_preview_snapshot(p_owner uuid default null,p_seed jsonb default null) returns jsonb
language sql security invoker set search_path='' as $$
 select konsoliss_preview_internal.konsoliss_warehouse_preview_snapshot(p_owner,p_seed)
$$;
create function public.konsoliss_warehouse_preview_list() returns jsonb
language sql security invoker set search_path='' as $$
 select konsoliss_preview_internal.konsoliss_warehouse_preview_list()
$$;
create function public.konsoliss_warehouse_preview_save(p_owner uuid,p_revision bigint,p_action text,p_data jsonb) returns jsonb
language sql security invoker set search_path='' as $$
 select konsoliss_preview_internal.konsoliss_warehouse_preview_save(p_owner,p_revision,p_action,p_data)
$$;
revoke all on function public.konsoliss_warehouse_preview_snapshot(uuid,jsonb),public.konsoliss_warehouse_preview_list(),public.konsoliss_warehouse_preview_save(uuid,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.konsoliss_warehouse_preview_snapshot(uuid,jsonb),public.konsoliss_warehouse_preview_list(),public.konsoliss_warehouse_preview_save(uuid,bigint,text,jsonb) to authenticated;
revoke all on all functions in schema konsoliss_preview_internal from public,anon,authenticated;
grant execute on function konsoliss_preview_internal.konsoliss_warehouse_preview_snapshot(uuid,jsonb),konsoliss_preview_internal.konsoliss_warehouse_preview_list(),konsoliss_preview_internal.konsoliss_warehouse_preview_save(uuid,bigint,text,jsonb) to authenticated;
create policy preview_no_direct_customer_access on private.konsoliss_warehouse_preview_sessions for all to anon,authenticated using(false) with check(false);
