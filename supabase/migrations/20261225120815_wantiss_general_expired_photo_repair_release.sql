-- Operator-only recovery of an expired, previously authorized source-photo repair.
-- Never mark missing bytes ready, remove objects, impersonate a requester, or
-- release an active/in-flight or unrelated reservation. The existing finish
-- routine settles the original reservation and enforces storage absence.
create function wantiss_import_private.release_expired_general_photo_repair(
  p_business uuid,p_draft uuid,p_group text,p_index integer
) returns boolean language plpgsql security invoker set search_path='' as $$
declare
  d wantiss_import_private.general_drafts%rowtype;
  m wantiss_import_private.general_media%rowtype;
  t wantiss_import_private.general_photo_repairs%rowtype;
  url text;
begin
  if p_group not in ('gallery','description_images') or p_index not between 0 and 199 then return false; end if;
  -- Match the lock order of the canonical media-finish function.
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into d from wantiss_import_private.general_drafts
    where id=p_draft and business_id=p_business for update;
  if not found or d.status<>'draft' or d.rights_confirmed is not true or d.market_id is null
     or d.platform is not null or not wantiss_import_private.merchant_manager_allowed(d.created_by,d.business_id) then return false; end if;
  select s.apify_snapshot->p_group->>p_index into url
    from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id and s.business_id=d.business_id;
  if url is null or exists(select from wantiss_import_private.general_ready_media_sources(d.id) sm where sm.source_url=url) then return false; end if;
  select * into t from wantiss_import_private.general_photo_repairs
    where draft_id=d.id and source_url=url for update;
  if not found or t.request_id is null or t.expires_at>=now()-interval '10 minutes' then return false; end if;
  select * into m from wantiss_import_private.general_media
    where draft_id=d.id and source_url=url and state='reserved' and actor_id=d.created_by
      and created_at<now()-interval '15 minutes'
      and created_at<=t.expires_at
    order by created_at desc limit 1 for update;
  if not found or exists(select from storage.objects o where o.bucket_id='wantiss-general-draft-media' and o.name=m.object_path) then return false; end if;
  -- Exactly the original scoped repair and actor; no arbitrary source or actor argument.
  perform public.wantiss_general_media_finish(d.created_by,d.business_id,d.id,m.id,false);
  return true;
end $$;
revoke all on function wantiss_import_private.release_expired_general_photo_repair(uuid,uuid,text,integer) from public,anon,authenticated,service_role;
