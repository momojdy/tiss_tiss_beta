begin;
set local lock_timeout='3s';
do $guard$
begin
  if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null
     or (select count(*) from pg_catalog.pg_proc p
         where p.pronamespace='private'::regnamespace and p.proname='wantiss_stayz_vendor_save_v1'
         and p.prosecdef and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='289592c85eb3123b13e50b4b0d19f32b64f5744fb22e678226810214bf0e8900') <> 1
  then raise exception 'Missing dependency or changed routine private.wantiss_stayz_vendor_save_v1'; end if;
end $guard$;
do $guard$
begin
  if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null
     or (select count(*) from pg_catalog.pg_proc p
         where p.pronamespace='private'::regnamespace and p.proname='wantiss_stayz_review_decision_v1'
         and p.prosecdef and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4870039621522cf793b6bbcff4d37dee621d4c745f6ebfbb5e5d59f427cf969f') <> 1
  then raise exception 'Missing dependency or changed routine private.wantiss_stayz_review_decision_v1'; end if;
end $guard$;
create or replace function private.wantiss_stayz_vendor_save_v1(
  p_business uuid, p_listing uuid, p_request uuid, p_version timestamptz, p_fields jsonb, p_submit boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  listing public.stayz_listings%rowtype;
  saved_id uuid;
begin
  perform wantiss_discovery_private.stayz_require_property_manager(p_business);
  if p_submit is null then raise exception 'Missing property save action' using errcode = '22023'; end if;
  if p_listing is null then
    if p_request is null or p_version is not null or p_submit then
      raise exception 'Save the property draft first' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_business::text || '/' || p_request::text, 65170826));
    perform private.wantiss_lock_workspace_manager(p_business);
    select listing_id into saved_id from wantiss_discovery_private.stayz_draft_requests
    where business_id = p_business and request_id = p_request;
    if not found then
      saved_id := public.stayz_save_property(null,p_business,p_fields,false);
      insert into wantiss_discovery_private.stayz_draft_requests values (p_business,p_request,saved_id);
    end if;
  else
    select * into listing from public.stayz_listings where id = p_listing and business_id = p_business for update;
    if not found then raise exception 'Property unavailable' using errcode = 'P0002'; end if;
    perform private.wantiss_lock_workspace_manager(p_business);
    if listing.updated_at is distinct from p_version or listing.published
      or listing.moderation_status not in ('draft','paused','rejected') then
      raise exception 'Property changed or is no longer editable. Reopen it first.' using errcode = '40001';
    end if;
    saved_id := public.stayz_save_property(p_listing,p_business,p_fields,p_submit);
  end if;
  select * into strict listing from public.stayz_listings where id = saved_id and business_id = p_business;
  return jsonb_build_object('id',listing.id,'version',listing.updated_at,'status',listing.moderation_status);
end
$$;
create or replace function private.wantiss_stayz_review_decision_v1(p_listing uuid, p_version text, p_publish boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  listing public.stayz_listings%rowtype;
begin
  if auth.uid() is null
    or not coalesce(public.wantiss_has_permission('ecosystem','edit'),false)
    or not coalesce(public.wantiss_has_permission('content.publish','manage'),false) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into strict listing from public.stayz_listings where id = p_listing for update;
  if auth.uid() is null
    or not coalesce(public.wantiss_has_permission('ecosystem','edit'),false)
    or not coalesce(public.wantiss_has_permission('content.publish','manage'),false) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_publish is null or wantiss_discovery_private.stayz_location_version(listing) is distinct from p_version
    or (listing.moderation_status <> 'in_review' and (p_publish or not listing.published)) then
    raise exception 'Property changed or is no longer awaiting this decision. Reload it first.' using errcode = '40001';
  end if;
  perform public.stayz_admin_property_decision(listing.id,p_publish);
end
$$;
commit;
