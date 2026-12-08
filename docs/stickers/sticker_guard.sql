-- Additive Wantiss sticker catalogue guards. No catalogue, assets or messages are seeded.
-- Existing CMS and conversation authorizations remain authoritative.
create or replace function private.wantiss_sticker_asset_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    if old.asset_key like 'stickers.%' and tg_op = 'UPDATE' then
      if new.asset_key is distinct from old.asset_key or new.storage_path is distinct from old.storage_path then raise exception 'Sticker asset identity is immutable'; end if;
    end if;
    if old.asset_key like 'stickers.%' and old.status = 'published' then
      if tg_op = 'DELETE' then raise exception 'Published sticker artwork must be retained'; end if;
      if new is distinct from old then raise exception 'Published sticker artwork is immutable'; end if;
      return new;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.asset_key like 'stickers.%' or split_part(new.storage_path,'/',2)='stickers' then
    if new.asset_key !~ '^stickers\.[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}$'
      or split_part(new.storage_path,'/',2)<>'stickers'
      or split_part(new.storage_path,'/',3)<>split_part(new.asset_key,'.',2)
      or split_part(new.storage_path,'/',4)<>split_part(new.asset_key,'.',3)||'.png'
      or array_length(string_to_array(new.storage_path,'/'),1)<>4
      or split_part(new.asset_key,'.',3) !~ '^[0-9a-f]{64} or new.height is distinct from 512 then
      raise exception 'Invalid sticker asset metadata';
    end if;
    if not exists(select 1 from storage.objects o where o.bucket_id='wantiss-cms-assets' and o.name=new.storage_path) then
      raise exception 'Sticker asset file not found';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_asset_guard() from public, anon, authenticated;
create trigger wantiss_sticker_asset_guard before insert or update or delete on public.wantiss_cms_assets for each row execute function private.wantiss_sticker_asset_guard();

-- Do not change the existing permissive storage policies for non-sticker assets.
-- Dedicated immutable paths cannot be overwritten, renamed or removed by clients.
create policy wantiss_sticker_storage_no_update on storage.objects as restrictive for update to authenticated
using (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'))
with check (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'));
create policy wantiss_sticker_storage_no_delete on storage.objects as restrictive for delete to authenticated
using (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'));

create or replace function private.wantiss_sticker_catalogue_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p jsonb; i jsonb; pack_id text; asset_key_value text;
  pack_ids text[] := array[]::text[]; sticker_ids text[]; asset_keys text[] := array[]::text[];
begin
  if new.content_key <> 'wantiss.stickers' or new.status <> 'published' then return new; end if;
  if new.locale <> 'en' or jsonb_typeof(new.payload) is distinct from 'object'
    or new.payload->'schema' is distinct from '1'::jsonb
    or jsonb_typeof(new.payload->'packs') is distinct from 'array' then
    raise exception 'Invalid Wantiss sticker catalogue';
  end if;
  for p in select value from jsonb_array_elements(new.payload->'packs') loop
    pack_id := p->>'id';
    if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'id') is distinct from 'string'
      or coalesce(pack_id,'') !~ '^[a-z0-9][a-z0-9-]{0,63}$' or pack_id=any(pack_ids)
      or jsonb_typeof(p->'label') is distinct from 'string' or length(btrim(p->>'label')) not between 1 and 120
      or jsonb_typeof(p->'columns') is distinct from 'number' or coalesce(p->>'columns','') !~ '^[3-6]$'
      or jsonb_typeof(p->'items') is distinct from 'array' then
      raise exception 'Invalid or duplicate sticker pack';
    end if;
    pack_ids:=array_append(pack_ids,pack_id);
    sticker_ids:=array[]::text[];
    for i in select value from jsonb_array_elements(p->'items') loop
      asset_key_value:=i->>'assetKey';
      if jsonb_typeof(i) is distinct from 'object' or jsonb_typeof(i->'id') is distinct from 'string'
        or coalesce(i->>'id','') !~ '^[a-z0-9][a-z0-9-]{0,63}$' or (i->>'id')=any(sticker_ids)
        or jsonb_typeof(i->'label') is distinct from 'string' or length(btrim(i->>'label')) not between 1 and 120
        or jsonb_typeof(i->'assetKey') is distinct from 'string' or coalesce(asset_key_value,'') !~ '^stickers\.[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}$'
        or split_part(asset_key_value,'.',2)<>pack_id or asset_key_value=any(asset_keys)
        or (i?'hidden' and jsonb_typeof(i->'hidden') is distinct from 'boolean') then
        raise exception 'Invalid, duplicate or cross-pack sticker';
      end if;
      sticker_ids:=array_append(sticker_ids,i->>'id');
      asset_keys:=array_append(asset_keys,asset_key_value);
      if not exists(select 1 from public.wantiss_cms_assets a join storage.objects o on o.bucket_id='wantiss-cms-assets' and o.name=a.storage_path
        where a.asset_key=asset_key_value and a.status='published' and a.content_type='image/png' and a.width=512 and a.height=512) then
        raise exception 'Sticker artwork must be published and available';
      end if;
    end loop;
    if p?'iconKey' and (jsonb_typeof(p->'iconKey') is distinct from 'string'
      or not exists(select 1 from jsonb_array_elements(p->'items') v where v->>'assetKey'=p->>'iconKey' and coalesce(v->'hidden','false'::jsonb)='false'::jsonb)) then
      raise exception 'Collection icon must be a visible sticker in the same pack';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_catalogue_guard() from public, anon, authenticated;
create trigger wantiss_sticker_catalogue_guard before insert or update on public.wantiss_cms_content for each row execute function private.wantiss_sticker_catalogue_guard();

-- This narrow, invoker-security endpoint is the capability gate for the new picker.
-- It exposes only the published CMS record already readable via RLS.
create or replace function public.wantiss_sticker_catalogue()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce((select jsonb_build_object('version',c.version,'catalogue',c.payload)
    from public.wantiss_cms_content c where c.content_key='wantiss.stickers' and c.locale='en'
      and c.status='published' order by c.version desc limit 1),
    '{"version":0,"catalogue":{"schema":1,"packs":[]}}'::jsonb);
$$;
revoke all on function public.wantiss_sticker_catalogue() from public, anon;
grant execute on function public.wantiss_sticker_catalogue() to authenticated;

-- Preserve ordinary text (including Unicode emoji). Only the reserved marker is
-- validated; existing membership, read receipts, blocking and Goodies rules remain.
create or replace function private.wantiss_sticker_message_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if tg_op='UPDATE' then
    if new.body is not distinct from old.body then return new; end if;
  end if;
  if left(new.body,length('[wantiss-sticker-v1]')) <> '[wantiss-sticker-v1]' then return new; end if;
  if auth.uid() is null or new.sender_id is distinct from auth.uid() then
    raise exception 'Sign in to send a sticker' using errcode='42501';
  end if;
  k:=substr(new.body,length('[wantiss-sticker-v1]')+1);
  if k !~ '^stickers\.[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}$'
    or not exists(
      select 1 from public.wantiss_cms_content c
      cross join lateral jsonb_array_elements(c.payload->'packs') p
      cross join lateral jsonb_array_elements(p->'items') i
      join public.wantiss_cms_assets a on a.asset_key=i->>'assetKey' and a.status='published'
      where c.content_key='wantiss.stickers' and c.locale='en' and c.status='published'
        and i->>'assetKey'=k and coalesce(i->'hidden','false'::jsonb)='false'::jsonb
    ) then
    raise exception 'This sticker is not currently available' using errcode='22023';
  end if;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_message_guard() from public, anon, authenticated;
create trigger wantiss_sticker_message_guard before insert or update of body on public.messages for each row execute function private.wantiss_sticker_message_guard();

      or new.content_type<>'image/png' or new.width is distinct from 512 or new.height is distinct from 512 then
      raise exception 'Invalid sticker asset metadata';
    end if;
    if not exists(select 1 from storage.objects o where o.bucket_id='wantiss-cms-assets' and o.name=new.storage_path) then
      raise exception 'Sticker asset file not found';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_asset_guard() from public, anon, authenticated;
create trigger wantiss_sticker_asset_guard before insert or update or delete on public.wantiss_cms_assets for each row execute function private.wantiss_sticker_asset_guard();

-- Do not change the existing permissive storage policies for non-sticker assets.
-- Dedicated immutable paths cannot be overwritten, renamed or removed by clients.
create policy wantiss_sticker_storage_no_update on storage.objects as restrictive for update to authenticated
using (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'))
with check (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'));
create policy wantiss_sticker_storage_no_delete on storage.objects as restrictive for delete to authenticated
using (not (bucket_id='wantiss-cms-assets' and split_part(name,'/',2)='stickers'));

create or replace function private.wantiss_sticker_catalogue_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p jsonb; i jsonb; pack_id text; asset_key_value text;
  pack_ids text[] := array[]::text[]; sticker_ids text[]; asset_keys text[] := array[]::text[];
begin
  if new.content_key <> 'wantiss.stickers' or new.status <> 'published' then return new; end if;
  if new.locale <> 'en' or jsonb_typeof(new.payload) is distinct from 'object'
    or new.payload->'schema' is distinct from '1'::jsonb
    or jsonb_typeof(new.payload->'packs') is distinct from 'array' then
    raise exception 'Invalid Wantiss sticker catalogue';
  end if;
  for p in select value from jsonb_array_elements(new.payload->'packs') loop
    pack_id := p->>'id';
    if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'id') is distinct from 'string'
      or coalesce(pack_id,'') !~ '^[a-z0-9][a-z0-9-]{0,63}$' or pack_id=any(pack_ids)
      or jsonb_typeof(p->'label') is distinct from 'string' or length(btrim(p->>'label')) not between 1 and 120
      or jsonb_typeof(p->'columns') is distinct from 'number' or coalesce(p->>'columns','') !~ '^[3-6]$'
      or jsonb_typeof(p->'items') is distinct from 'array' then
      raise exception 'Invalid or duplicate sticker pack';
    end if;
    pack_ids:=array_append(pack_ids,pack_id);
    sticker_ids:=array[]::text[];
    for i in select value from jsonb_array_elements(p->'items') loop
      asset_key_value:=i->>'assetKey';
      if jsonb_typeof(i) is distinct from 'object' or jsonb_typeof(i->'id') is distinct from 'string'
        or coalesce(i->>'id','') !~ '^[a-z0-9][a-z0-9-]{0,63}$' or (i->>'id')=any(sticker_ids)
        or jsonb_typeof(i->'label') is distinct from 'string' or length(btrim(i->>'label')) not between 1 and 120
        or jsonb_typeof(i->'assetKey') is distinct from 'string' or coalesce(asset_key_value,'') !~ '^stickers\.[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}$'
        or split_part(asset_key_value,'.',2)<>pack_id or asset_key_value=any(asset_keys)
        or (i?'hidden' and jsonb_typeof(i->'hidden') is distinct from 'boolean') then
        raise exception 'Invalid, duplicate or cross-pack sticker';
      end if;
      sticker_ids:=array_append(sticker_ids,i->>'id');
      asset_keys:=array_append(asset_keys,asset_key_value);
      if not exists(select 1 from public.wantiss_cms_assets a join storage.objects o on o.bucket_id='wantiss-cms-assets' and o.name=a.storage_path
        where a.asset_key=asset_key_value and a.status='published' and a.content_type='image/png' and a.width=512 and a.height=512) then
        raise exception 'Sticker artwork must be published and available';
      end if;
    end loop;
    if p?'iconKey' and (jsonb_typeof(p->'iconKey') is distinct from 'string'
      or not exists(select 1 from jsonb_array_elements(p->'items') v where v->>'assetKey'=p->>'iconKey' and coalesce(v->'hidden','false'::jsonb)='false'::jsonb)) then
      raise exception 'Collection icon must be a visible sticker in the same pack';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_catalogue_guard() from public, anon, authenticated;
create trigger wantiss_sticker_catalogue_guard before insert or update on public.wantiss_cms_content for each row execute function private.wantiss_sticker_catalogue_guard();

-- This narrow, invoker-security endpoint is the capability gate for the new picker.
-- It exposes only the published CMS record already readable via RLS.
create or replace function public.wantiss_sticker_catalogue()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce((select jsonb_build_object('version',c.version,'catalogue',c.payload)
    from public.wantiss_cms_content c where c.content_key='wantiss.stickers' and c.locale='en'
      and c.status='published' order by c.version desc limit 1),
    '{"version":0,"catalogue":{"schema":1,"packs":[]}}'::jsonb);
$$;
revoke all on function public.wantiss_sticker_catalogue() from public, anon;
grant execute on function public.wantiss_sticker_catalogue() to authenticated;

-- Preserve ordinary text (including Unicode emoji). Only the reserved marker is
-- validated; existing membership, read receipts, blocking and Goodies rules remain.
create or replace function private.wantiss_sticker_message_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if tg_op='UPDATE' then
    if new.body is not distinct from old.body then return new; end if;
  end if;
  if left(new.body,length('[wantiss-sticker-v1]')) <> '[wantiss-sticker-v1]' then return new; end if;
  if auth.uid() is null or new.sender_id is distinct from auth.uid() then
    raise exception 'Sign in to send a sticker' using errcode='42501';
  end if;
  k:=substr(new.body,length('[wantiss-sticker-v1]')+1);
  if k !~ '^stickers\.[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}$'
    or not exists(
      select 1 from public.wantiss_cms_content c
      cross join lateral jsonb_array_elements(c.payload->'packs') p
      cross join lateral jsonb_array_elements(p->'items') i
      join public.wantiss_cms_assets a on a.asset_key=i->>'assetKey' and a.status='published'
      where c.content_key='wantiss.stickers' and c.locale='en' and c.status='published'
        and i->>'assetKey'=k and coalesce(i->'hidden','false'::jsonb)='false'::jsonb
    ) then
    raise exception 'This sticker is not currently available' using errcode='22023';
  end if;
  return new;
end;
$$;
revoke all on function private.wantiss_sticker_message_guard() from public, anon, authenticated;
create trigger wantiss_sticker_message_guard before insert or update of body on public.messages for each row execute function private.wantiss_sticker_message_guard();

-- Dedicated atomic publication: existing staff permission checks remain authoritative.
create or replace function public.wantiss_admin_publish_sticker_catalogue(p_draft_id uuid,p_expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid(); draft public.wantiss_cms_content%rowtype; current_version integer; asset record;
begin
 if actor is null or not public.wantiss_has_permission('content.manage','edit')
 or not public.wantiss_has_permission('content.publish','manage')
 or not public.wantiss_has_permission('content.assets','manage') then
   raise exception 'Not authorized' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('wantiss.stickers:en',0));
 select coalesce(max(version),0) into current_version from public.wantiss_cms_content
 where content_key='wantiss.stickers' and locale='en' and published_at is not null;
 if p_expected_version is distinct from current_version then raise exception 'Sticker publication changed; reload before publishing'; end if;
 select * into draft from public.wantiss_cms_content where id=p_draft_id and content_key='wantiss.stickers' and locale='en' and status='draft' for update;
 if not found or draft.version<=current_version or draft.payload->'baseVersion' is distinct from to_jsonb(current_version) then
   raise exception 'Stale or invalid sticker draft';
 end if;
 if jsonb_typeof(draft.payload->'packs') is distinct from 'array' then raise exception 'Invalid sticker draft'; end if;
 -- A failed catalogue guard rolls back every asset publication in this transaction.
 for asset in select distinct a.id from jsonb_array_elements(draft.payload->'packs') p
 cross join lateral jsonb_array_elements(p->'items') i
 join public.wantiss_cms_assets a on a.asset_key=i->>'assetKey'
 where a.asset_key like 'stickers.%' and a.status='draft' order by a.id
 loop
   perform public.wantiss_admin_set_cms_asset_status(asset.id,'published');
 end loop;
 perform public.wantiss_admin_publish_cms_version(p_draft_id);
end;
$$;
revoke all on function public.wantiss_admin_publish_sticker_catalogue(uuid,integer) from public,anon;
grant execute on function public.wantiss_admin_publish_sticker_catalogue(uuid,integer) to authenticated;

-- A generic CMS publication must satisfy the same permission and stale-base checks.
-- The older version is archived before the existing CMS RPC updates the new one.
create or replace function private.wantiss_sticker_publication_authority()
returns trigger language plpgsql security definer set search_path='' as $$
declare previous_version integer;
begin
 if new.content_key <> 'wantiss.stickers' or new.status <> 'published' then return new; end if;
 if auth.uid() is null or not public.wantiss_has_permission('content.manage','edit')
 or not public.wantiss_has_permission('content.publish','manage')
 or not public.wantiss_has_permission('content.assets','manage') then
   raise exception 'Not authorized to publish stickers' using errcode='42501';
 end if;
 select coalesce(max(version),0) into previous_version from public.wantiss_cms_content
 where content_key='wantiss.stickers' and locale='en' and published_at is not null and id<>new.id;
 -- When the last published version was explicitly archived, use a fresh
 -- restored draft rather than letting a stale draft revive the catalogue.
 if new.version<=previous_version or new.payload->'baseVersion' is distinct from to_jsonb(previous_version) then
   raise exception 'Stale sticker draft; restore against the latest publication';
 end if;
 return new;
end;
$$;
revoke all on function private.wantiss_sticker_publication_authority() from public,anon,authenticated;
create trigger wantiss_sticker_publication_authority before insert or update on public.wantiss_cms_content for each row execute function private.wantiss_sticker_publication_authority();

