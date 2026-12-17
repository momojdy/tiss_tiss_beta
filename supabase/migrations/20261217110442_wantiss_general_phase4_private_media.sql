-- Private assets. Upload only through the authenticated media worker; no direct client bucket policy.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wantiss-general-draft-media','wantiss-general-draft-media',false,5242880,array['image/jpeg']);
create table wantiss_import_private.general_media (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references wantiss_import_private.general_drafts(id),
 operation_key uuid not null,
 actor_id uuid references auth.users(id) on delete set null,
 reservation_id uuid unique references wantiss_import_private.reservations(id),
 object_path text not null unique,
 source_url text,
 bytes integer not null check(bytes between 1 and 5242880),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 width integer not null check(width between 64 and 4096),
 height integer not null check(height between 64 and 4096),
 state text not null default 'reserved' check(state in ('reserved','ready','failed','removed')),
 created_at timestamptz not null default now(),
 unique(draft_id,operation_key), check(width::bigint*height<=12000000)
);
create index general_media_draft_idx on wantiss_import_private.general_media(draft_id,state,created_at);
create index general_media_actor_idx on wantiss_import_private.general_media(actor_id);
alter table wantiss_import_private.general_media enable row level security;
revoke all on wantiss_import_private.general_media from public,anon,authenticated,service_role;
-- Restrictive policies also guard against any existing broad permissive storage policy.
create policy general_media_no_direct_select on storage.objects as restrictive for select to anon,authenticated using(bucket_id<>'wantiss-general-draft-media');
create policy general_media_no_direct_insert on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id<>'wantiss-general-draft-media');
create policy general_media_no_direct_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'wantiss-general-draft-media') with check(bucket_id<>'wantiss-general-draft-media');
create policy general_media_no_direct_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'wantiss-general-draft-media');

create function public.wantiss_general_media_context(p_actor uuid,p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return jsonb_build_object('status',d.status,'rights_confirmed',d.rights_confirmed,'platform',d.platform,
 'gallery',coalesce(d.source_facts->'gallery','[]'),'description_images',coalesce(d.source_facts->'description_images','[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.object_path,'width',m.width,'height',m.height) order by m.created_at,m.id) from wantiss_import_private.general_media m where m.draft_id=d.id and m.state='ready'),'[]'));
end $$;
create function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.status not in ('draft','rejected') or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
 if p_source_url is not null and not(coalesce(d.source_facts->'gallery','[]') ? p_source_url or coalesce(d.source_facts->'description_images','[]') ? p_source_url) then raise exception 'GENERAL_MEDIA_NOT_SELECTED' using errcode='22023'; end if;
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
create function public.wantiss_general_media_finish(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_media_id uuid,p_success boolean) returns jsonb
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
  if not wantiss_import_private.general_member(p_business_id,p_actor) or d.status not in ('draft','rejected') or not d.rights_confirmed or not exists(
   select 1 from storage.objects o where o.bucket_id='wantiss-general-draft-media' and o.name=m.object_path and o.metadata->>'mimetype'='image/jpeg' and o.metadata->>'size'=m.bytes::text) then raise exception 'GENERAL_MEDIA_NOT_VERIFIED' using errcode='42501'; end if;
 else
  if exists(select 1 from storage.objects o where o.bucket_id='wantiss-general-draft-media' and o.name=m.object_path) then raise exception 'GENERAL_MEDIA_CLEANUP_REQUIRED' using errcode='55000'; end if;
 end if;
 if m.reservation_id is not null then perform wantiss_import_private.settle(m.reservation_id,case when p_success then 1 else 0 end,case when p_success then m.bytes else 0 end,0); end if;
 update wantiss_import_private.general_media set state=case when p_success then 'ready' else 'failed' end where id=m.id returning * into m;
 if p_success then update wantiss_import_private.general_drafts set revision=revision+1,updated_at=now() where id=d.id; end if;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
end $$;
create function public.wantiss_general_remove_media(p_business_id uuid,p_draft_id uuid,p_media_id uuid,p_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found or d.revision is distinct from p_revision or d.status not in ('draft','rejected') then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 update wantiss_import_private.general_media set state='removed' where id=p_media_id and draft_id=d.id and state='ready';
 if not found then raise exception 'GENERAL_MEDIA_NOT_FOUND' using errcode='P0002'; end if;
 update wantiss_import_private.general_drafts set revision=revision+1,updated_at=now() where id=d.id returning * into d;
 return d.revision;
end $$;
revoke all on function public.wantiss_general_media_context(uuid,uuid,uuid),public.wantiss_general_media_admit(uuid,uuid,uuid,uuid,text,integer,text,integer,integer),public.wantiss_general_media_finish(uuid,uuid,uuid,uuid,boolean),public.wantiss_general_remove_media(uuid,uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_media_context(uuid,uuid,uuid),public.wantiss_general_media_admit(uuid,uuid,uuid,uuid,text,integer,text,integer,integer),public.wantiss_general_media_finish(uuid,uuid,uuid,uuid,boolean) to service_role;
grant execute on function public.wantiss_general_remove_media(uuid,uuid,uuid,bigint) to authenticated;
