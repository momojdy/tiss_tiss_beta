-- Owner-internal only. Requires ../vertical-preconditions.sql.
begin;
create function private.wantiss_lock_glowz_calendars(p_ids uuid[])
returns void language plpgsql security invoker set search_path='' as $$
declare resource uuid;
begin
 if coalesce(cardinality(p_ids),0)=0 or array_ndims(p_ids)<>1 or array_position(p_ids,null) is not null then
  raise exception 'Incomplete calendar set' using errcode='22023';
 end if;
 -- Lock the complete set before acquiring any calendar row locks.
 for resource in select distinct u.id from unnest(p_ids) as u(id) order by u.id loop
  perform private.wantiss_lock_glowz_calendar(resource);
 end loop;
end $$;

-- Compare server-resolved identifiers within one authority. Neither side
-- establishes permission. The caller must lock the current authority rows.
create function private.wantiss_check_resource_binding(
 p_expected_scope uuid,p_locked_scope uuid,p_expected_resource uuid,p_locked_resource uuid,
 p_expected_revision bigint,p_locked_revision bigint,p_allowed boolean
) returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_allowed is not true or p_expected_scope is null
   or p_expected_scope is distinct from p_locked_scope or p_expected_resource is null
   or p_expected_resource is distinct from p_locked_resource then
  raise exception 'Resource access denied' using errcode='42501';
 end if;
 if p_expected_revision is null or p_expected_revision is distinct from p_locked_revision then
  raise exception 'Refresh resource' using errcode='PT409';
 end if;
end $$;
revoke all on function private.wantiss_lock_glowz_calendars(uuid[]),
 private.wantiss_check_resource_binding(uuid,uuid,uuid,uuid,bigint,bigint,boolean)
 from public,anon,authenticated,service_role;
commit;
