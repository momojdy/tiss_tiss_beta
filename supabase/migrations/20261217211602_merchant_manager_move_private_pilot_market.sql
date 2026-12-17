-- The connector can reopen an unavailable private pilot listing for a market move.
-- Existing order guards, workspace ownership and market grants remain authoritative.
create function public.wantiss_merchant_manager_prepare_pilot_market(
  p_access text,p_resource text,p_business uuid,p_draft uuid,p_revision bigint,p_market uuid
) returns bigint language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  d wantiss_import_private.general_drafts%rowtype;
  c wantiss_import_private.general_catalogue%rowtype;
begin
  select s.user_id into actor from wantiss_import_private.merchant_manager_sessions s
  where s.access_hash=p_access and s.resource=p_resource and s.access_expires_at>now()
    and s.expires_at>now() and s.revoked_at is null;
  if actor is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business)
     or not wantiss_import_private.catalogue_pilot_can_publish_directly(p_business,p_market,actor)
     or not exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=p_market and g.user_id=actor
         and g.capability='publish' and g.revoked_at is null and g.expires_at>now() and not g.public_catalogue
     ) then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501';
  end if;

  select * into d from wantiss_import_private.general_drafts where id=p_draft and business_id=p_business;
  if not found or d.revision is distinct from p_revision then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if d.status='draft' then return d.revision; end if;
  if d.status<>'published' or d.market_id is not distinct from p_market then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;

  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into c from wantiss_import_private.general_catalogue where draft_id=d.id and business_id=p_business for update;
  if not found or c.status<>'published' or not c.pilot_only then
    raise exception 'GENERAL_PUBLICATION_RESTRICTED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active for update;
  if exists(select 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active
     and (k.inventory<>0 or k.reserved<>0)) then
    raise exception 'GENERAL_ACTIVE_INVENTORY' using errcode='55000';
  end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
  return public.wantiss_general_reopen_published(p_business,p_draft,p_revision);
end $$;

revoke all on function public.wantiss_merchant_manager_prepare_pilot_market(text,text,uuid,uuid,bigint,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_merchant_manager_prepare_pilot_market(text,text,uuid,uuid,bigint,uuid) to service_role;
