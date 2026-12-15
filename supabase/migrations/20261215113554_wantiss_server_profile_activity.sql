-- Existing catalogue source keys resolve to server-issued foreign keys. Member Works have their own IDs.
create table private.wantiss_profile_targets (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('following','arts_lits','work')),
  source_key text not null check (char_length(source_key) between 1 and 240),
  work_owner uuid references auth.users(id) on delete cascade,
  check ((source='work') = (work_owner is not null)),
  unique (source, source_key)
);
create table private.wantiss_profile_works (
  id uuid primary key references private.wantiss_profile_targets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  caption text not null check (char_length(caption) between 1 and 1000),
  media_path text unique,
  private_work boolean not null,
  creator_signature text,
  created_at timestamptz not null default now()
);
create index wantiss_profile_works_owner on private.wantiss_profile_works(user_id,created_at desc,id);
create table private.wantiss_profile_selections (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null references private.wantiss_profile_targets(id) on delete cascade,
  kind text not null check (kind in ('liked','collected','reacted')),
  selected boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, target_id, kind)
);
create index wantiss_profile_selections_target on private.wantiss_profile_selections(target_id);
alter table private.wantiss_profile_targets enable row level security;
alter table private.wantiss_profile_works enable row level security;
alter table private.wantiss_profile_selections enable row level security;
revoke all on private.wantiss_profile_targets,private.wantiss_profile_works,private.wantiss_profile_selections
  from public,anon,authenticated,service_role;

create function private.wantiss_profile_activity_actor(p_owner uuid)
returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or actor is distinct from p_owner or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'Sign in to use profile activity' using errcode='42501';
  end if;
  return actor;
end;
$$;

create function private.wantiss_profile_work_is_visible(p_owner uuid,p_private boolean)
returns boolean language sql stable set search_path='' as $$
  select auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and (
    auth.uid()=p_owner or (not p_private and not exists (
      select 1 from public.user_friendships f where f.status='blocked' and
        ((f.requester_id=auth.uid() and f.recipient_id=p_owner) or (f.requester_id=p_owner and f.recipient_id=auth.uid()))
    ))
  );
$$;

create function private.wantiss_get_profile_activity(p_owner uuid,p_old_likes text[],p_old_collections text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner);
begin
  -- Older device saves import once per content reference. A server-side removal always wins.
  insert into private.wantiss_profile_selections(user_id,target_id,kind,selected)
  select actor,t.id,case when t.source='following' then 'liked' else 'collected' end,true
  from private.wantiss_profile_targets t
  where (t.source='following' and t.source_key=any(p_old_likes[1:256]))
     or (t.source='arts_lits' and t.source_key=any(p_old_collections[1:256]))
  on conflict do nothing;

  return jsonb_build_object(
    'selections',coalesce((
      select jsonb_agg(jsonb_build_object('kind',s.kind,'source',t.source,'id',t.source_key)
        order by s.updated_at desc,t.id,s.kind)
      from private.wantiss_profile_selections s
      join private.wantiss_profile_targets t on t.id=s.target_id
      left join private.wantiss_profile_works w on w.id=t.id
      where s.user_id=actor and s.selected and
        (t.source<>'work' or private.wantiss_profile_work_is_visible(w.user_id,w.private_work))
    ),'[]'::jsonb),
    'works',coalesce((
      select jsonb_agg(to_jsonb(w) order by w.created_at desc,w.id desc)
      from private.wantiss_profile_works w
      where w.user_id=actor or (private.wantiss_profile_work_is_visible(w.user_id,w.private_work) and exists (
        select 1 from private.wantiss_profile_selections s where s.target_id=w.id and s.user_id=actor and s.selected
      ))
    ),'[]'::jsonb)
  );
end;
$$;

create function private.wantiss_set_profile_selection(p_owner uuid,p_source text,p_key text,p_kind text,p_selected boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner); target uuid;
begin
  if p_selected is null or not coalesce(
    (p_source='following' and p_kind='liked') or (p_source='arts_lits' and p_kind='collected')
    or (p_source='work' and p_kind in ('liked','collected','reacted')),false) then
    raise exception 'That activity is unavailable' using errcode='22023';
  end if;
  select t.id into target from private.wantiss_profile_targets t
  where t.source=p_source and t.source_key=p_key
    and (t.source<>'work' or not p_selected or exists (
      select 1 from private.wantiss_profile_works w where w.id=t.id
        and private.wantiss_profile_work_is_visible(w.user_id,w.private_work)
    ));
  if target is null then raise exception 'That item is unavailable' using errcode='22023'; end if;
  insert into private.wantiss_profile_selections as saved(user_id,target_id,kind,selected)
  values(actor,target,p_kind,p_selected)
  on conflict(user_id,target_id,kind) do update set selected=excluded.selected,updated_at=now()
  where saved.selected is distinct from excluded.selected;
  return p_selected;
end;
$$;

create function private.wantiss_read_profile_works(p_person uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(w) order by w.created_at desc,w.id desc),'[]'::jsonb)
  from private.wantiss_profile_works w
  where w.user_id=p_person and private.wantiss_profile_work_is_visible(w.user_id,w.private_work);
$$;

create function private.wantiss_publish_profile_work(p_owner uuid,p_id uuid,p_caption text,p_media_path text,p_private boolean,p_sign boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner); entry private.wantiss_profile_works%rowtype; signature text;
begin
  select * into entry from private.wantiss_profile_works where id=p_id and user_id=actor;
  if found then return to_jsonb(entry); end if;
  if p_id is null or p_caption is null or char_length(btrim(p_caption)) not between 1 and 1000
     or p_private is null or p_sign is null then
    raise exception 'Enter a caption to save a Work' using errcode='22023';
  end if;
  if p_media_path is not null and (
     p_media_path not in (actor::text||'/'||p_id::text||'.jpg',actor::text||'/'||p_id::text||'.png',actor::text||'/'||p_id::text||'.webp')
     or not exists (
      select 1 from storage.objects o where o.bucket_id='wantiss-works' and o.name=p_media_path and o.owner_id=actor::text
     )
  ) then raise exception 'Work image was not uploaded' using errcode='22023'; end if;
  if p_sign then
    select profile_signature_ink into signature from public.profiles where id=actor;
    if signature is null then raise exception 'Save a creator signature first' using errcode='22023'; end if;
  end if;
  insert into private.wantiss_profile_targets(id,source,source_key,work_owner) values(p_id,'work',p_id::text,actor)
    on conflict(id) do nothing;
  if not found then
    select * into entry from private.wantiss_profile_works where id=p_id and user_id=actor;
    if not found then raise exception 'Work reference is unavailable' using errcode='42501'; end if;
    return to_jsonb(entry);
  end if;
  insert into private.wantiss_profile_works(id,user_id,caption,media_path,private_work,creator_signature)
  values(p_id,actor,btrim(p_caption),p_media_path,p_private,signature)
  returning * into entry;
  return to_jsonb(entry);
end;
$$;

create function private.wantiss_delete_profile_works(p_owner uuid,p_ids uuid[])
returns table(media_path text) language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner);
begin
  return query delete from private.wantiss_profile_targets t using private.wantiss_profile_works w
  where t.id=w.id and w.user_id=actor and t.id=any(p_ids) returning w.media_path;
end;
$$;

-- Files are signed by Storage only for the owner or a viewer allowed to read the Work.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wantiss-works','wantiss-works',false,6291456,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;

create function private.wantiss_profile_work_media_visible(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.wantiss_profile_works w where w.media_path=p_name
    and private.wantiss_profile_work_is_visible(w.user_id,w.private_work));
$$;
create function private.wantiss_profile_work_media_detached(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and split_part(p_name,'/',1)=auth.uid()::text
    and not exists(select 1 from private.wantiss_profile_works w where w.media_path=p_name);
$$;

create policy wantiss_works_owner_upload on storage.objects for insert to authenticated with check (
  bucket_id='wantiss-works' and split_part(name,'/',1)=auth.uid()::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
);
create policy wantiss_works_authorized_read on storage.objects for select to authenticated using (
  bucket_id='wantiss-works' and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
  and (owner_id=auth.uid()::text or private.wantiss_profile_work_media_visible(name))
);
create policy wantiss_works_owner_cleanup on storage.objects for delete to authenticated using (
  bucket_id='wantiss-works' and owner_id=auth.uid()::text and private.wantiss_profile_work_media_detached(name)
);

create function public.wantiss_get_profile_activity(p_owner uuid,p_old_likes text[] default '{}',p_old_collections text[] default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select private.wantiss_get_profile_activity(p_owner,p_old_likes,p_old_collections);
$$;
create function public.wantiss_set_profile_selection(p_owner uuid,p_source text,p_key text,p_kind text,p_selected boolean)
returns boolean language sql security invoker set search_path='' as $$
  select private.wantiss_set_profile_selection(p_owner,p_source,p_key,p_kind,p_selected);
$$;
create function public.wantiss_read_profile_works(p_person uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.wantiss_read_profile_works(p_person);
$$;
create function public.wantiss_publish_profile_work(p_owner uuid,p_id uuid,p_caption text,p_media_path text,p_private boolean,p_sign boolean)
returns jsonb language sql security invoker set search_path='' as $$
  select private.wantiss_publish_profile_work(p_owner,p_id,p_caption,p_media_path,p_private,p_sign);
$$;
create function public.wantiss_delete_profile_works(p_owner uuid,p_ids uuid[])
returns table(media_path text) language sql security invoker set search_path='' as $$
  select * from private.wantiss_delete_profile_works(p_owner,p_ids);
$$;

revoke all on function private.wantiss_profile_activity_actor(uuid),private.wantiss_profile_work_is_visible(uuid,boolean)
  from public,anon,authenticated,service_role;
revoke all on function private.wantiss_get_profile_activity(uuid,text[],text[]),
  private.wantiss_set_profile_selection(uuid,text,text,text,boolean),private.wantiss_read_profile_works(uuid),
  private.wantiss_publish_profile_work(uuid,uuid,text,text,boolean,boolean),private.wantiss_delete_profile_works(uuid,uuid[]),
  private.wantiss_profile_work_media_visible(text),private.wantiss_profile_work_media_detached(text),
  public.wantiss_get_profile_activity(uuid,text[],text[]),public.wantiss_set_profile_selection(uuid,text,text,text,boolean),
  public.wantiss_read_profile_works(uuid),public.wantiss_publish_profile_work(uuid,uuid,text,text,boolean,boolean),
  public.wantiss_delete_profile_works(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function private.wantiss_get_profile_activity(uuid,text[],text[]),
  private.wantiss_set_profile_selection(uuid,text,text,text,boolean),private.wantiss_read_profile_works(uuid),
  private.wantiss_publish_profile_work(uuid,uuid,text,text,boolean,boolean),private.wantiss_delete_profile_works(uuid,uuid[]),
  private.wantiss_profile_work_media_visible(text),private.wantiss_profile_work_media_detached(text),
  public.wantiss_get_profile_activity(uuid,text[],text[]),public.wantiss_set_profile_selection(uuid,text,text,text,boolean),
  public.wantiss_read_profile_works(uuid),public.wantiss_publish_profile_work(uuid,uuid,text,text,boolean,boolean),
  public.wantiss_delete_profile_works(uuid,uuid[]) to authenticated;

-- Register only the content already shipped by the two existing design surfaces.
insert into private.wantiss_profile_targets(source,source_key) values
  ('following','corner'),
  ('following','seasonal-style'),
  ('following','style-new'),
  ('following','style-buyer'),
  ('following','tech-edit'),
  ('following','weekend'),
  ('following','ritual'),
  ('following','stationery-buyer'),
  ('following','desk-edit'),
  ('following','popular-home'),
  ('following','kitchen'),
  ('following','ritual-buyer'),
  ('following','pantry'),
  ('following','outdoors'),
  ('following','paper'),
  ('arts_lits','The Secret Garden'),
  ('arts_lits','Jane Eyre'),
  ('arts_lits','Leaves of Grass'),
  ('arts_lits','Persuasion'),
  ('arts_lits','The Waves'),
  ('arts_lits','Alice in Wonderland'),
  ('arts_lits','Walden'),
  ('arts_lits','Frankenstein'),
  ('arts_lits','Sense and Sensibility'),
  ('arts_lits','p01'),
  ('arts_lits','p02'),
  ('arts_lits','p03'),
  ('arts_lits','p04'),
  ('arts_lits','p05'),
  ('arts_lits','p06'),
  ('arts_lits','p07'),
  ('arts_lits','p08'),
  ('arts_lits','p09'),
  ('arts_lits','p10'),
  ('arts_lits','p11'),
  ('arts_lits','p12'),
  ('arts_lits','The Shape of Silence'),
  ('arts_lits','Between Worlds'),
  ('arts_lits','The Language of Earth'),
  ('arts_lits','Sunflowers'),
  ('arts_lits','Young Woman with a Water Pitcher'),
  ('arts_lits','The Death of Socrates'),
  ('arts_lits','Discovery: al-made-in-haiti-1'),
  ('arts_lits','Discovery: al-made-in-haiti-2'),
  ('arts_lits','Discovery: al-made-in-haiti-3'),
  ('arts_lits','Discovery: al-behind-the-craft-1'),
  ('arts_lits','Discovery: al-behind-the-craft-2'),
  ('arts_lits','Discovery: al-voices-of-haiti-1'),
  ('arts_lits','Discovery: al-voices-of-haiti-2'),
  ('arts_lits','Discovery: al-voices-of-haiti-3'),
  ('arts_lits','Discovery: al-yet-to-be-unveiled-1'),
  ('arts_lits','Discovery: al-yet-to-be-unveiled-2'),
  ('arts_lits','Discovery: al-yet-to-be-unveiled-3'),
  ('arts_lits','Discovery: al-a-piece-of-home-1'),
  ('arts_lits','Discovery: al-a-piece-of-home-2'),
  ('arts_lits','Discovery: al-a-piece-of-home-3'),
  ('arts_lits','Discovery: al-roots-heritage-1'),
  ('arts_lits','Discovery: al-recently-viewed-04'),
  ('arts_lits','Discovery: al-recently-viewed-02'),
  ('arts_lits','Discovery: al-recently-viewed-03'),
  ('arts_lits','Discovery: al-trending-05'),
  ('arts_lits','Discovery: al-trending-02'),
  ('arts_lits','Discovery: al-trending-03'),
  ('arts_lits','Discovery: al-trending-04'),
  ('arts_lits','Discovery: al-poetry-01'),
  ('arts_lits','Discovery: al-poetry-02'),
  ('arts_lits','Discovery: al-poetry-03'),
  ('arts_lits','Discovery: al-awards-01'),
  ('arts_lits','Discovery: al-awards-02'),
  ('arts_lits','Discovery: al-awards-03'),
  ('arts_lits','Discovery: al-comics-01'),
  ('arts_lits','Discovery: al-comics-02'),
  ('arts_lits','Discovery: al-comics-03'),
  ('arts_lits','Discovery: al-emerging-01'),
  ('arts_lits','Discovery: al-emerging-02'),
  ('arts_lits','Discovery: al-emerging-03'),
  ('arts_lits','Discovery: al-independent-01'),
  ('arts_lits','Discovery: al-independent-02'),
  ('arts_lits','Discovery: al-independent-03'),
  ('arts_lits','Discovery: al-recommended-01'),
  ('arts_lits','Discovery: al-recommended-02'),
  ('arts_lits','Discovery: al-recommended-03'),
  ('arts_lits','Discovery: al-trending-01'),
  ('arts_lits','Discovery: al-curated-01'),
  ('arts_lits','Discovery: al-curated-02'),
  ('arts_lits','Discovery: al-curated-03'),
  ('arts_lits','Discovery: al-audio-guides-01'),
  ('arts_lits','Discovery: al-audio-guides-02'),
  ('arts_lits','Discovery: al-audio-guides-03'),
  ('arts_lits','Discovery: al-events-01'),
  ('arts_lits','Discovery: al-events-02'),
  ('arts_lits','Discovery: al-events-03'),
  ('arts_lits','Discovery: al-limited-01'),
  ('arts_lits','Discovery: al-limited-02'),
  ('arts_lits','Discovery: al-limited-03'),
  ('arts_lits','Discovery: al-merchandise-01'),
  ('arts_lits','Discovery: al-merchandise-02'),
  ('arts_lits','Discovery: al-merchandise-03'),
  ('arts_lits','Discovery: al-commissions-01'),
  ('arts_lits','Discovery: al-commissions-02'),
  ('arts_lits','Discovery: al-gifting-01'),
  ('arts_lits','Discovery: al-gifting-02'),
  ('arts_lits','Discovery: al-gifting-03');
