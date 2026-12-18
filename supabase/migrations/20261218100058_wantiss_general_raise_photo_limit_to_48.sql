-- Raise General's hard media limit while retaining plan quotas, rights and authorization.
CREATE OR REPLACE FUNCTION public.wantiss_general_media_admit(p_actor uuid, p_business_id uuid, p_draft_id uuid, p_operation_key uuid, p_source_url text, p_bytes integer, p_sha256 text, p_width integer, p_height integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=48; media_facts jsonb;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or (d.status not in ('draft','rejected') and not wantiss_import_private.general_pilot_gallery_allowed(p_business_id,p_draft_id,p_actor)) or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
 if not wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,p_actor)
  and not (d.platform is null and d.market_id is not null
    and wantiss_import_private.merchant_manager_allowed(p_actor,p_business_id)) then
  raise exception 'GENERAL_MEDIA_ROLLOUT_DISABLED' using errcode='55000';
 end if;
 if p_source_url is not null then
  if d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(p_actor,p_business_id) then
   select s.apify_snapshot into media_facts from wantiss_import_private.merchant_manager_sources s
    where s.draft_id=d.id and s.business_id=d.business_id;
  elsif d.platform is not null then
   media_facts:=d.source_facts;
  end if;
  if not (coalesce(media_facts->'gallery','[]') ? p_source_url or coalesce(media_facts->'description_images','[]') ? p_source_url) then
   raise exception 'GENERAL_MEDIA_NOT_SELECTED' using errcode='22023';
  end if;
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and operation_key=p_operation_key;
 if found then
  if m.actor_id is distinct from p_actor or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes or m.source_url is distinct from p_source_url then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and sha256=p_sha256 and state='ready' limit 1;
 if found then return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id'; end if;
 if d.job_id is not null then
  select least(48,coalesce(p.max_assets,48)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,48)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $function$
;

CREATE OR REPLACE FUNCTION public.wantiss_general_order_media(p_business_id uuid, p_draft_id uuid, p_revision bigint, p_media_ids uuid[])
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare draft wantiss_import_private.general_drafts%rowtype;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into draft from wantiss_import_private.general_drafts
    where id=p_draft_id and business_id=p_business_id for update;
  if not found or draft.revision is distinct from p_revision or draft.status not in ('draft','rejected') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if p_media_ids is null or cardinality(p_media_ids)>48
    or cardinality(p_media_ids)<>(select count(distinct supplied.id) from unnest(p_media_ids) supplied(id))
    or array(select id from unnest(p_media_ids) supplied(id) order by id) <> array(
      select id from wantiss_import_private.general_media
      where draft_id=draft.id and state='ready' order by id
    ) then
    raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023';
  end if;

  if p_media_ids=draft.photo_order then
    return draft.revision;
  end if;
  update wantiss_import_private.general_drafts
    set photo_order=p_media_ids,revision=revision+1,updated_at=now()
    where id=draft.id returning revision into draft.revision;
  return draft.revision;
end $function$
;
