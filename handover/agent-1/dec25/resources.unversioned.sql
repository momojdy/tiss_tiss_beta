-- Internal primitives. Inputs come from locked server records only.
begin;
create function private.wantiss_check_glowz_calendar_set(expected uuid[], current_ids uuid[])
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Calendar access denied' using errcode='42501'; end if;
 if coalesce(array_ndims(expected),0)<>1 or coalesce(array_ndims(current_ids),0)<>1 then
  raise exception 'Refresh calendar assignment' using errcode='PT409';
 end if;
 if array_position(expected,null) is not null or array_position(current_ids,null) is not null
    or not (expected @> current_ids and current_ids @> expected) then
  raise exception 'Refresh calendar assignment' using errcode='PT409';
 end if;
end $$;

-- Multiple authorized lines may draw on the same event capacity. Validate
-- their exact sum before casting, then use the existing single-pool guard.
create function private.wantiss_check_gatherz_demand(
 buyer uuid, expected_event uuid, locked_event uuid, allowed boolean,
 admissions bigint[], remaining bigint
) returns bigint language plpgsql security invoker set search_path='' as $$
declare required numeric;
begin
 if buyer is null or auth.uid() is distinct from buyer or allowed is not true or
    expected_event is null or expected_event is distinct from locked_event then
  raise exception 'Event access denied' using errcode='42501';
 end if;
 if coalesce(array_ndims(admissions),0)<>1 or exists(select from unnest(admissions) n where n is null or n<1) then
  raise exception 'Refresh event availability' using errcode='PT409';
 end if;
 select sum(n) into required from unnest(admissions) n;
 if required is null or required>9223372036854775807 then
  raise exception 'Refresh event availability' using errcode='PT409';
 end if;
 perform private.wantiss_check_gatherz_capacity(buyer,expected_event,locked_event,allowed,required::bigint,remaining);
 return required::bigint;
end $$;
revoke all on function private.wantiss_check_glowz_calendar_set(uuid[],uuid[]),
 private.wantiss_check_gatherz_demand(uuid,uuid,uuid,boolean,bigint[],bigint)
 from public,anon,authenticated,service_role;
commit;
