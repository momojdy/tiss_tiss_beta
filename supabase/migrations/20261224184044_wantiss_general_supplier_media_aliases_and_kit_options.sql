-- Preserve exact admitted source references when a supplier JPEG is deduplicated.
-- No additional storage or inventory is created and the original admission gates remain.
alter table wantiss_import_private.general_media add constraint general_media_draft_id_id_key unique(draft_id,id);
create table wantiss_import_private.general_media_source_aliases(
 draft_id uuid not null,
 media_id uuid not null,
 source_url text not null check(length(source_url) between 1 and 4096),
 operation_key uuid not null,
 actor_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(draft_id,operation_key),
 foreign key(draft_id,media_id) references wantiss_import_private.general_media(draft_id,id) on delete cascade
);
create index general_media_source_aliases_media_idx on wantiss_import_private.general_media_source_aliases(draft_id,media_id);
alter table wantiss_import_private.general_media_source_aliases enable row level security;
revoke all on wantiss_import_private.general_media_source_aliases from public,anon,authenticated,service_role;

-- Only ready media from the requested draft can supply a reference. Prefer a direct
-- association over a historical alias; a removed asset never provides a photo.
create function wantiss_import_private.general_ready_media_sources(p_draft uuid)
 returns table(source_url text,media_id uuid)
 language sql stable set search_path to '' as $$
 select distinct on (s.source_url) s.source_url,s.media_id
 from (
  select m.source_url,m.id as media_id,0 as priority,m.created_at
  from wantiss_import_private.general_media m where m.draft_id=p_draft and m.state='ready' and m.source_url is not null
  union all
  select a.source_url,a.media_id,1 as priority,a.created_at
  from wantiss_import_private.general_media_source_aliases a
  join wantiss_import_private.general_media m on m.id=a.media_id and m.draft_id=a.draft_id
  where a.draft_id=p_draft and m.state='ready'
 ) s order by s.source_url,s.priority,s.created_at,s.media_id
$$;
revoke all on function wantiss_import_private.general_ready_media_sources(uuid) from public,anon,authenticated,service_role;

-- Composite power-tool configurations may arrive as one supplier property with no
-- provider option IDs. Use merchant-authored structured labels only when every exact
-- supplier SKU is preserved and every resulting combination is unique. The raw
-- source record is unchanged. Existing structured provider axes take precedence.
create function wantiss_import_private.general_resolve_staged_kit_options(p_source jsonb,p_rows jsonb)
 returns jsonb language plpgsql immutable set search_path to '' as $$
declare s jsonb; label text; n integer; sid text; parts text[]; opts jsonb;
 mode text; row_mode text; result jsonb:='[]'; seen_ids text[]:='{}'; seen_options jsonb[]:='{}';
begin
 if jsonb_typeof(p_source) is distinct from 'array' or jsonb_typeof(p_rows) is distinct from 'array' then return p_source; end if;
 if jsonb_array_length(p_source)=0 or jsonb_array_length(p_source)<>jsonb_array_length(p_rows) then return p_source; end if;
 for s in select value from jsonb_array_elements(p_source) loop
  sid:=s->>'source_sku_id';
  if nullif(sid,'') is null or sid=any(seen_ids) or jsonb_typeof(s->'options') is distinct from 'array'
   or coalesce(jsonb_typeof(s->'option_values'),'null')<>'null' then return p_source; end if;
  if jsonb_array_length(s->'options')<>1 or jsonb_typeof(s->'options'->0) is distinct from 'string' then return p_source; end if;
  select count(*),min(d->>'name') into n,label from jsonb_array_elements(p_rows) d where d->>'source_sku_id'=sid;
  if n<>1 or label is null then return p_source; end if;
  parts:=regexp_match(label,'^Model: ([^;]+); Kit: ([^;]+); Packaging: ([^;]+)$');
  if parts is not null then
   row_mode:='model_kit_packaging'; opts:=jsonb_build_object('model',btrim(parts[1]),'kit',btrim(parts[2]),'packaging',btrim(parts[3]));
  else
   parts:=regexp_match(label,'^Kit: ([^;]+); Packaging: ([^;]+)$');
   if parts is not null then row_mode:='kit_packaging'; opts:=jsonb_build_object('kit',btrim(parts[1]),'packaging',btrim(parts[2]));
   else
    parts:=regexp_match(label,'^Design: ([^;]+); Kit: ([^;]+)$');
    if parts is null then return p_source; end if;
    row_mode:='design_kit'; opts:=jsonb_build_object('design',btrim(parts[1]),'kit',btrim(parts[2]));
   end if;
  end if;
  if exists(select 1 from jsonb_each_text(opts) v where length(v.value) not between 1 and 160)
   or (mode is not null and mode<>row_mode)
   or opts=any(seen_options) then return p_source; end if;
  mode:=row_mode;
  seen_ids:=array_append(seen_ids,sid);
  seen_options:=array_append(seen_options,opts);
  result:=result||jsonb_build_array(jsonb_set(s,'{option_values}',opts,true));
 end loop;
 return result;
end $$;
revoke all on function wantiss_import_private.general_resolve_staged_kit_options(jsonb,jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.wantiss_general_media_admit(p_actor uuid, p_business_id uuid, p_draft_id uuid, p_operation_key uuid, p_source_url text, p_bytes integer, p_sha256 text, p_width integer, p_height integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; alias_row wantiss_import_private.general_media_source_aliases%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=48; media_facts jsonb;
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
  if m.actor_id is distinct from p_actor or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes or m.source_url is distinct from p_source_url or m.width is distinct from p_width or m.height is distinct from p_height then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 -- Replay an alias mutation by its own stable key, never by an unrelated source URL.
 select * into alias_row from wantiss_import_private.general_media_source_aliases
  where draft_id=d.id and operation_key=p_operation_key;
 if found then
  select * into strict m from wantiss_import_private.general_media where id=alias_row.media_id and draft_id=d.id;
  if alias_row.actor_id is distinct from p_actor or alias_row.source_url is distinct from p_source_url
   or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes
   or m.width is distinct from p_width or m.height is distinct from p_height then
   raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023';
  end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 -- A recorded source URL must not be silently rebound to different pixels.
 if p_source_url is not null then
  select gm.* into m from wantiss_import_private.general_media gm
  where gm.draft_id=d.id and gm.state in ('ready','reserved')
   and (gm.source_url=p_source_url or exists(select 1 from wantiss_import_private.general_media_source_aliases ma
     where ma.draft_id=d.id and ma.media_id=gm.id and ma.source_url=p_source_url))
  order by (gm.state='ready') desc,gm.created_at,gm.id limit 1;
  if found then
   if m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes
    or m.width is distinct from p_width or m.height is distinct from p_height then
    raise exception 'GENERAL_MEDIA_SOURCE_CONFLICT' using errcode='22023';
   end if;
   if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
   return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
  end if;
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and sha256=p_sha256 and state='ready' order by created_at,id limit 1;
 if found then
  if m.bytes is distinct from p_bytes or m.width is distinct from p_width or m.height is distinct from p_height then
   raise exception 'GENERAL_MEDIA_SOURCE_CONFLICT' using errcode='22023';
  end if;
  if p_source_url is not null and m.source_url is distinct from p_source_url then
   -- This URL was admitted above from this draft's recorded supplier facts. The
   -- same validated JPEG hash is already ready; preserve provenance, not bytes.
   if (select count(*) from wantiss_import_private.general_media_source_aliases where draft_id=d.id)>=400 then
    raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000';
   end if;
   insert into wantiss_import_private.general_media_source_aliases(draft_id,media_id,source_url,operation_key,actor_id)
    values(d.id,m.id,p_source_url,p_operation_key,p_actor);
   update wantiss_import_private.general_drafts set revision=revision+1,updated_at=now() where id=d.id;
  end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 if d.job_id is not null then
  select least(48,coalesce(p.max_assets,48)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,48)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_get_draft(p_business_id uuid, p_draft_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'listing_markets',public.wantiss_general_listing_markets(p_business_id,p_draft_id),
 'requires_specific_category',d.platform is null and d.job_id is null and not exists(
  select 1 from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id and s.business_id=d.business_id),
 'pending_photos',(select count(*) from wantiss_import_private.general_media where draft_id=d.id and state='reserved'),
 'stored_sources',coalesce((select jsonb_object_agg(m.source_url,m.media_id)
  from wantiss_import_private.general_ready_media_sources(d.id) m),'{}'::jsonb),
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()),
 'merchant_direct_publication',wantiss_import_private.catalogue_pilot_can_publish_directly(p_business_id,d.market_id,auth.uid()),
 'photo_upload_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid())
   or (d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(auth.uid(),p_business_id)),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',coalesce(pool.inventory,k.inventory),'active',k.active,'inventory_pool_id',k.inventory_pool_id)) from wantiss_import_private.general_catalogue_skus k left join wantiss_import_private.general_catalogue_skus pool on pool.product_id=k.product_id and pool.id=k.inventory_pool_id join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.link_staged_general_options_on_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare product uuid; facts jsonb; sku record; resolved jsonb;
begin
 if new.status<>'published' or old.status='published' then return new; end if;
 select apify_snapshot into facts from wantiss_import_private.merchant_manager_sources where draft_id=new.id and business_id=new.business_id;
 if facts is null then return new; end if;
 select id into product from wantiss_import_private.general_catalogue where draft_id=new.id and business_id=new.business_id and status='published';
 if product is null then return new; end if;
 resolved:=wantiss_import_private.general_resolve_staged_kit_options(
  wantiss_import_private.general_resolve_staged_options(wantiss_import_private.array_or_empty(facts->'skus'),new.sku_rows),new.sku_rows);
 for sku in
  select cs.id,src->'option_values' opts,src->>'image_url' image_url
  from wantiss_import_private.general_catalogue_skus cs
  join lateral (select v from jsonb_array_elements(new.sku_rows) a(v) where v->>'name'=cs.name and v->>'source_sku_id' is not null
   and (select count(*) from jsonb_array_elements(new.sku_rows) r where r->>'name'=cs.name)=1) draft_row on true
  join lateral (select x src from jsonb_array_elements(resolved) x where x->>'source_sku_id'=draft_row.v->>'source_sku_id') s on true
  where cs.product_id=product and cs.active and cs.option_values is null
 loop
  if jsonb_typeof(sku.opts)='object' and sku.opts<>'{}'::jsonb then
   update wantiss_import_private.general_catalogue_skus set option_values=sku.opts where id=sku.id and product_id=product;
  end if;
  insert into wantiss_import_private.general_variant_media(product_id,sku_id,media_id)
   select product,sku.id,cm.media_id from wantiss_import_private.general_catalogue_media cm
   join wantiss_import_private.general_media m on m.id=cm.media_id and m.state='ready'
   where cm.product_id=product and m.draft_id=new.id and exists(
    select 1 from wantiss_import_private.general_ready_media_sources(new.id) sm
    where sm.media_id=m.id and sm.source_url=sku.image_url) order by cm.position limit 1
   on conflict(product_id,sku_id) do nothing;
 end loop;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.dispatch_general_photo_repair(p_business uuid, p_draft uuid, p_group text, p_index integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare url text; ticket text; request bigint;
begin
 if p_group not in ('gallery','description_images') or p_index not between 0 and 199 then return null; end if;
 select s.apify_snapshot->p_group->>p_index into url
 from wantiss_import_private.general_drafts d join wantiss_import_private.merchant_manager_sources s
 on d.id=s.draft_id and d.business_id=s.business_id
 where d.id=p_draft and d.business_id=p_business and d.status='draft' and d.rights_confirmed
 and d.market_id is not null and d.platform is null and wantiss_import_private.merchant_manager_allowed(d.created_by,d.business_id);
 if url is null or exists(select from wantiss_import_private.general_media where draft_id=p_draft and source_url=url and state in ('ready','reserved'))
 or exists(select from wantiss_import_private.general_ready_media_sources(p_draft) sm where sm.source_url=url)
 or (select count(*) from wantiss_import_private.general_media where draft_id=p_draft and state in ('ready','reserved'))>=48 then return null; end if;
 ticket:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into wantiss_import_private.general_photo_repairs as t(draft_id,source_url,ticket_hash,expires_at)
 values(p_draft,url,sha256(convert_to(ticket,'UTF8')),now()+interval '3 minutes')
 on conflict(draft_id,source_url) do update set ticket_hash=excluded.ticket_hash,expires_at=excluded.expires_at
 where t.expires_at<now();
 if not found then return null; end if;
 request:=net.http_post(url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/wantiss-general-photo-recovery',
  headers:=jsonb_build_object('Content-Type','application/json','x-repair-ticket',ticket),
  body:='{}'::jsonb,timeout_milliseconds:=45000);
 update wantiss_import_private.general_photo_repairs set request_id=request where draft_id=p_draft and source_url=url;
 return request;
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_claim_photo_repair(p_ticket text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare task wantiss_import_private.general_photo_repairs%rowtype;
 d wantiss_import_private.general_drafts%rowtype;
 c jsonb;
begin
 if length(p_ticket)<>64 then return null; end if;
 update wantiss_import_private.general_photo_repairs
 set ticket_hash=null where ticket_hash=sha256(convert_to(p_ticket,'UTF8')) and expires_at>now()
 returning * into task;
 if not found then return null; end if;
 select * into d from wantiss_import_private.general_drafts where id=task.draft_id;
 if not found or d.status<>'draft' or d.platform is not null or d.market_id is null or d.rights_confirmed is not true
 or not wantiss_import_private.merchant_manager_allowed(d.created_by,d.business_id)
 or exists(select from wantiss_import_private.general_media where draft_id=d.id and source_url=task.source_url and state in ('reserved','ready'))
 or exists(select from wantiss_import_private.general_ready_media_sources(d.id) sm where sm.source_url=task.source_url)
 then return null; end if;
 c:=public.wantiss_general_media_context(d.created_by,d.business_id,d.id);
 if (c->>'staged_source_upload_enabled')::boolean is not true or
  ((c->'gallery') ? task.source_url or (c->'description_images') ? task.source_url) is not true
 then return null; end if;
 return jsonb_build_object('p_actor',d.created_by,'p_business_id',d.business_id,'p_draft_id',d.id,'source',task.source_url);
end $function$;
