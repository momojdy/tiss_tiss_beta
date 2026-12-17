-- Reserve and mirror this forward migration through Agent 2.
create or replace function private.wantiss_feature_palette_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  entry record;
  appearance record;
  field record;
  payload jsonb;
  base_version integer;
  actor uuid := auth.uid();
begin
  if tg_op = 'DELETE' then
    if old.content_key = 'wantiss.feature-palettes' then
      raise exception 'Palette history is immutable' using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.content_key = 'wantiss.feature-palettes' and
     (new.content_key, new.locale, new.version, new.payload, new.created_by)
       is distinct from (old.content_key, old.locale, old.version, old.payload, old.created_by) then
    raise exception 'Palette versions are immutable' using errcode = '42501';
  end if;
  if new.content_key <> 'wantiss.feature-palettes' then return new; end if;

  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.created_by is distinct from actor
      or not public.wantiss_has_permission('content.manage', 'edit') then
      raise exception 'Palette drafts require content editing permission' using errcode = '42501';
    end if;
  elsif old.status = 'draft' and old.created_by is distinct from actor then
    raise exception 'Only the draft author can change its status' using errcode = '42501';
  elsif old.status = 'archived' then
    raise exception 'Restore an archived palette as a new draft' using errcode = '42501';
  end if;

  payload := new.payload;
  if new.locale <> 'en' or jsonb_typeof(payload) is distinct from 'object'
     or payload->'schema' is distinct from '1'::jsonb
     or coalesce(payload->>'baseVersion','') !~ '^(0|[1-9][0-9]{0,9})$'
     or jsonb_typeof(payload->'baseVersion') is distinct from 'number'
     or jsonb_typeof(payload->'features') is distinct from 'object'
     or payload - array['schema','baseVersion','features'] <> '{}'::jsonb then
    raise exception 'Invalid feature palette document' using errcode = '22023';
  end if;
  if (payload->>'baseVersion')::numeric > 2147483647 then
    raise exception 'Invalid palette base version' using errcode = '22023';
  end if;

  for entry in select * from jsonb_each(payload->'features') loop
    if entry.key not in ('general','marketplace','business','wallet','goodies','stayz','bidz','glowz','artslits','gatherz','prezo','woulib','flyz','frenzies','konsoliss','habita','services','rideza','streamz','dealz','globiz','lutz')
       or jsonb_typeof(entry.value) <> 'object' then
      raise exception 'Invalid palette feature' using errcode = '22023';
    end if;
    for appearance in select * from jsonb_each(entry.value) loop
      if appearance.key not in ('light','dark') or jsonb_typeof(appearance.value) <> 'object' then
        raise exception 'Invalid palette appearance' using errcode = '22023';
      end if;
      for field in select * from jsonb_each(appearance.value) loop
        if field.key = 'menuOpacity' then
          if jsonb_typeof(field.value) <> 'number' then
            raise exception 'Menu opacity must be a number' using errcode = '22023';
          end if;
          if (field.value #>> '{}')::numeric not between 0 and 1 then
            raise exception 'Menu opacity must be between 0 and 1' using errcode = '22023';
          end if;
        elsif field.key not in ('primary','secondary','accent','messageIndicator','notificationIndicator','unreadMessageDot','unreadNotificationDot','menuBackground','menuIcon','menuText','selectedIndicator','unselectedIndicator')
          or jsonb_typeof(field.value) <> 'string' or length(field.value #>> '{}') <> 7 or (field.value #>> '{}') !~ '^#[0-9a-fA-F]{6}$' then
          raise exception 'Invalid feature palette HEX field' using errcode = '22023';
        end if;
      end loop;
    end loop;
  end loop;

  if new.status = 'published' then
    if old.status <> 'draft' or not public.wantiss_has_permission('content.publish', 'manage') then
      raise exception 'Palette publication requires content publishing permission' using errcode = '42501';
    end if;
    select coalesce(max(version), 0) into base_version
      from public.wantiss_cms_content where content_key = new.content_key and locale = new.locale
      and published_at is not null;
    if base_version <> (payload->>'baseVersion')::integer or new.version <= base_version then
      raise exception 'The published feature palette changed. Reload it and reapply the edits.' using errcode = 'PT409';
    end if;
  end if;
  return new;
end;
$$;
