-- Surface facts already staged by Merchant Manager through the existing private draft editor.
create or replace function wantiss_import_private.draft_view(d wantiss_import_private.general_drafts)
returns jsonb language sql stable set search_path='' as $$
  select (to_jsonb(d)-'snapshot_id'-'created_by'-'operation_key'-'business_id') || coalesce((
    select jsonb_build_object(
      'platform',s.platform,'source_product_id',s.product_id,
      'source_facts',s.apify_snapshot,'source_mode','staged_apify'
    )
    from wantiss_import_private.merchant_manager_sources s
    where d.platform is null and s.draft_id=d.id and s.business_id=d.business_id and s.apify_snapshot is not null
  ),'{}'::jsonb)
$$;

create or replace function public.wantiss_general_list_drafts(p_business_id uuid,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'status',d.status,'platform',coalesce(d.platform,s.platform),'revision',d.revision,'job_id',d.job_id,'updated_at',d.updated_at) order by d.updated_at desc,d.id)
 from (select * from wantiss_import_private.general_drafts where business_id=p_business_id order by updated_at desc,id offset p_offset limit p_limit) d
 left join wantiss_import_private.merchant_manager_sources s
 on d.platform is null and s.draft_id=d.id and s.business_id=d.business_id and s.apify_snapshot is not null),'[]');
end $$;

create or replace function public.wantiss_general_media_context(p_actor uuid,p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; staged_facts jsonb;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(p_actor,p_business_id) then
   select s.apify_snapshot into staged_facts from wantiss_import_private.merchant_manager_sources s
     where s.draft_id=d.id and s.business_id=d.business_id;
 end if;
 return jsonb_build_object('status',d.status,'rights_confirmed',d.rights_confirmed,'platform',d.platform,
 'staged_source_upload_enabled',staged_facts is not null,
 'gallery',coalesce(coalesce(staged_facts,d.source_facts)->'gallery','[]'),
 'description_images',coalesce(coalesce(staged_facts,d.source_facts)->'description_images','[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.object_path,'width',m.width,'height',m.height) order by array_position(d.photo_order,m.id),m.created_at,m.id) from wantiss_import_private.general_media m where m.draft_id=d.id and m.state='ready'),'[]'));
end $$;

create or replace function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24; media_facts jsonb;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.status not in ('draft','rejected') or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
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
