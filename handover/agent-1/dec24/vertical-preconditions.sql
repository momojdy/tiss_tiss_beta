-- Internal preconditions only. No client entry points or commercial decisions.
-- The owning RPC must derive all facts from current authorized rows AFTER taking
-- the resource lock, and retain its locks through the protected write.
begin;
create function private.wantiss_lock_glowz_calendar(p_calendar uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_calendar is null then raise exception 'Missing calendar' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('glowz:calendar:'||p_calendar::text,241221));
end $$;

create function private.wantiss_check_glowz_slot(
 p_buyer uuid, p_expected_revision bigint, p_locked_revision bigint,
 p_authorized boolean, p_open tstzmultirange, p_busy tstzmultirange, p_slot tstzrange
) returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_buyer is distinct from auth.uid() or p_authorized is not true then
   raise exception 'Calendar access denied' using errcode='42501';
 end if;
 if p_expected_revision is null or p_expected_revision is distinct from p_locked_revision
    or p_slot is null or isempty(p_slot) or lower_inf(p_slot) or upper_inf(p_slot)
    or not isfinite(lower(p_slot)) or not isfinite(upper(p_slot))
    or lower(p_slot)>=upper(p_slot) or (p_open @> p_slot) is not true
    or (p_busy && p_slot) is not false then
   raise exception 'Refresh availability' using errcode='PT409';
 end if;
end $$;

-- The event authority computes required admissions, including any approved
-- bundle multiplier. Do not infer capacity from price, tier label or demo QR.
create function private.wantiss_check_gatherz_capacity(
 p_buyer uuid, p_expected_event uuid, p_locked_event uuid, p_authorized boolean,
 p_required bigint, p_remaining bigint
) returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_buyer is distinct from auth.uid() or p_authorized is not true
    or p_expected_event is null or p_expected_event is distinct from p_locked_event then
   raise exception 'Event access denied' using errcode='42501';
 end if;
 if p_required is null or p_required<1 or p_remaining is null or p_required>p_remaining then
   raise exception 'Refresh event availability' using errcode='PT409';
 end if;
end $$;
revoke all on function private.wantiss_lock_glowz_calendar(uuid),
 private.wantiss_check_glowz_slot(uuid,bigint,bigint,boolean,tstzmultirange,tstzmultirange,tstzrange),
 private.wantiss_check_gatherz_capacity(uuid,uuid,uuid,boolean,bigint,bigint)
 from public,anon,authenticated,service_role;
commit;
