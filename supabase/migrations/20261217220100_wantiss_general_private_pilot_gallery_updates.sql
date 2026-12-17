-- Permit an explicitly authorized private pilot gallery to gain photos without withdrawing the listing.
create function wantiss_import_private.general_pilot_gallery_allowed(p_business uuid,p_draft uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
 select wantiss_import_private.merchant_manager_allowed(p_actor,p_business) and exists (
   select 1 from wantiss_import_private.general_drafts d
   join wantiss_import_private.general_catalogue c on c.draft_id=d.id and c.business_id=d.business_id
   where d.id=p_draft and d.business_id=p_business and d.status='published' and d.rights_confirmed
     and c.status='published' and c.pilot_only and c.market_id=d.market_id
     and wantiss_import_private.catalogue_pilot_can_publish_directly(p_business,c.market_id,p_actor)
     and exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=c.market_id and g.user_id=p_actor and g.capability='publish'
         and g.revoked_at is null and g.expires_at>now() and not g.public_catalogue
     )
     and not exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=c.market_id and g.capability='publish'
         and g.revoked_at is null and g.expires_at>now() and g.public_catalogue
     )
     and not exists (
       select 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active
         and (k.inventory<>0 or k.reserved<>0)
     )
 );
$$;
revoke all on function wantiss_import_private.general_pilot_gallery_allowed(uuid,uuid,uuid)
 from public,anon,authenticated,service_role;

create function public.wantiss_merchant_manager_append_pilot_photos(
 p_access text,p_resource text,p_business uuid,p_draft uuid,p_market uuid,p_photo_ids uuid[]
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid;
 product uuid;
 attached integer;
begin
 select user_id into actor from wantiss_import_private.merchant_manager_sessions
 where access_hash=p_access and resource=p_resource and access_expires_at>now()
   and expires_at>now() and revoked_at is null;
 if actor is null or not wantiss_import_private.general_pilot_gallery_allowed(p_business,p_draft,actor) then
   raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
 end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 perform 1 from wantiss_import_private.general_drafts where id=p_draft and business_id=p_business for update;
 select c.id into product from wantiss_import_private.general_catalogue c
 where c.draft_id=p_draft and c.business_id=p_business and c.market_id=p_market for update;
 if product is null or not wantiss_import_private.general_pilot_gallery_allowed(p_business,p_draft,actor) then
   raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501';
 end if;
 if p_photo_ids is null or cardinality(p_photo_ids) not between 1 and 8 or exists(
   select 1 from unnest(p_photo_ids) k(id)
   left join wantiss_import_private.general_media a on a.id=k.id and a.draft_id=p_draft and a.state='ready'
   where a.id is null
 ) then raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023'; end if;
 insert into wantiss_import_private.general_catalogue_media (product_id,media_id,position)
 select product,f.id,(select coalesce(max(position),0) from wantiss_import_private.general_catalogue_media where product_id=product)
   +row_number() over(order by f.first_seen)
 from (
   select id,min(n) as first_seen from unnest(p_photo_ids) with ordinality k(id,n)
   where not exists(select 1 from wantiss_import_private.general_catalogue_media a where a.product_id=product and a.media_id=k.id)
   group by id
 ) f;
 get diagnostics attached = row_count;
 if attached>0 then
   update wantiss_import_private.general_drafts
   set photo_order=(select array_agg(a.media_id order by a.position) from wantiss_import_private.general_catalogue_media a where a.product_id=product),
       revision=revision+1,updated_at=now()
   where id=p_draft;
 end if;
 return jsonb_build_object('product_id',product,'added_photos',attached);
end $$;
revoke all on function public.wantiss_merchant_manager_append_pilot_photos(text,text,uuid,uuid,uuid,uuid[])
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_merchant_manager_append_pilot_photos(text,text,uuid,uuid,uuid,uuid[])
 to service_role;

create or replace function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24; media_facts jsonb;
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
  select least(24,coalesce(p.max_assets,24)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,24)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $$;

create or replace function public.wantiss_general_media_finish(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_media_id uuid,p_success boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and id=p_media_id and actor_id=p_actor for update;
 if not found then raise exception 'GENERAL_MEDIA_NOT_FOUND' using errcode='P0002'; end if;
 if m.state='ready' and p_success then return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id'; end if;
 if m.state<>'reserved' or p_success is null then raise exception 'GENERAL_MEDIA_OPERATION_CONFLICT' using errcode='22023'; end if;
 if p_success then
  if not wantiss_import_private.general_member(p_business_id,p_actor) or (d.status not in ('draft','rejected') and not wantiss_import_private.general_pilot_gallery_allowed(p_business_id,p_draft_id,p_actor)) or not d.rights_confirmed or not exists(
   select 1 from storage.objects o where o.bucket_id='wantiss-general-draft-media' and o.name=m.object_path and o.metadata->>'mimetype'='image/jpeg' and o.metadata->>'size'=m.bytes::text) then raise exception 'GENERAL_MEDIA_NOT_VERIFIED' using errcode='42501'; end if;
 else
  if exists(select 1 from storage.objects o where o.bucket_id='wantiss-general-draft-media' and o.name=m.object_path) then raise exception 'GENERAL_MEDIA_CLEANUP_REQUIRED' using errcode='55000'; end if;
 end if;
 if m.reservation_id is not null then perform wantiss_import_private.settle(m.reservation_id,case when p_success then 1 else 0 end,case when p_success then m.bytes else 0 end,0); end if;
 update wantiss_import_private.general_media set state=case when p_success then 'ready' else 'failed' end where id=m.id returning * into m;
 if p_success then update wantiss_import_private.general_drafts set revision=revision+1,updated_at=now() where id=d.id; end if;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $$;
