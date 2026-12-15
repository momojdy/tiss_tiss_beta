begin;

create table private.wantiss_work_drafts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  edit_version uuid not null,
  caption text not null check (char_length(caption)<=1000),
  media_path text,
  private_work boolean not null,
  signed boolean not null,
  signature_choice text not null check (signature_choice in ('auto','dark','white','pink')),
  signature_color text check (signature_color in ('#221926','#FFFFFF','#B30081')),
  remember_privacy boolean not null,
  updated_at timestamptz not null default now(),
  check (media_path is not null or char_length(btrim(caption))>0)
);
alter table private.wantiss_work_drafts enable row level security;
revoke all on private.wantiss_work_drafts from public,anon,authenticated;
create index wantiss_work_drafts_owner on private.wantiss_work_drafts(user_id,updated_at desc);

create function private.wantiss_work_drafts_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(auth.uid());
begin
  return coalesce((select jsonb_agg(to_jsonb(d)-'user_id' order by d.updated_at desc,d.id)
    from private.wantiss_work_drafts d where d.user_id=actor),'[]'::jsonb);
end;
$$;

create function private.wantiss_save_unpublished_work(
  p_id uuid,p_request uuid,p_expected uuid,p_caption text,p_media_path text,p_private boolean,
  p_sign boolean,p_signature_choice text,p_signature_color text,p_remember boolean,p_publish boolean
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=private.wantiss_profile_activity_actor(auth.uid());
  draft private.wantiss_work_drafts%rowtype;
  published private.wantiss_profile_works%rowtype;
  saved jsonb;
begin
  if p_id is null or p_request is null or p_publish is null or p_private is null or p_sign is null or p_remember is null
    or p_signature_choice is null or p_signature_choice not in ('auto','dark','white','pink')
    or p_caption is null or char_length(btrim(p_caption))>1000
    or (p_media_path is null and btrim(p_caption)='')
    or (p_sign and (p_signature_color is null or p_signature_color not in ('#221926','#FFFFFF','#B30081'))) then
    raise exception 'Invalid Work draft' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('wantiss-work-drafts:'||actor::text,0));
  select * into published from private.wantiss_profile_works where id=p_id;
  if published.id is not null then
    if p_publish and published.user_id=actor and published.edit_version=p_request then return to_jsonb(published); end if;
    raise exception 'Work is already published' using errcode='40001';
  end if;

  select * into draft from private.wantiss_work_drafts where id=p_id and user_id=actor for update;
  if not p_publish and draft.edit_version=p_request then return to_jsonb(draft)-'user_id'; end if;
  if draft.edit_version is distinct from p_expected then raise exception 'Work draft has changed' using errcode='40001'; end if;

  if p_media_path is not null then
    if split_part(p_media_path,'/',1)<>actor::text or p_media_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
      or not exists(select 1 from storage.objects o where o.bucket_id='wantiss-works' and o.name=p_media_path and o.owner_id=actor::text) then
      raise exception 'Work artwork was not uploaded' using errcode='22023';
    end if;
  end if;

  if p_publish then
    if p_remember then
      saved:=private.wantiss_save_work_with_privacy(actor,p_id,p_request,null,false,p_caption,p_media_path,
        p_private,p_sign,p_signature_choice,p_signature_color);
    else
      saved:=private.wantiss_save_work_artwork(actor,p_id,p_request,null,false,p_caption,p_media_path,
        p_private,p_sign,p_signature_choice,p_signature_color);
    end if;
    delete from private.wantiss_work_drafts where id=p_id and user_id=actor;
    return saved;
  end if;

  if draft.id is null and (select count(*) from private.wantiss_work_drafts where user_id=actor)>=5 then
    raise exception 'Delete a draft to save another Work' using errcode='54000';
  end if;
  insert into private.wantiss_work_drafts as d(id,user_id,edit_version,caption,media_path,private_work,signed,
    signature_choice,signature_color,remember_privacy)
  values(p_id,actor,p_request,btrim(p_caption),p_media_path,p_private,p_sign,
    p_signature_choice,case when p_sign then p_signature_color end,p_remember)
  on conflict(id) do update set edit_version=excluded.edit_version,caption=excluded.caption,media_path=excluded.media_path,
    private_work=excluded.private_work,signed=excluded.signed,signature_choice=excluded.signature_choice,
    signature_color=excluded.signature_color,remember_privacy=excluded.remember_privacy,updated_at=now()
  where d.user_id=actor
  returning to_jsonb(d)-'user_id' into saved;
  if saved is null then raise exception 'Work draft is unavailable' using errcode='42501'; end if;
  return saved;
end;
$$;

create function private.wantiss_remove_work_draft(p_id uuid,p_expected uuid)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(auth.uid()); attachment text;
begin
  perform pg_advisory_xact_lock(hashtextextended('wantiss-work-drafts:'||actor::text,0));
  delete from private.wantiss_work_drafts where id=p_id and user_id=actor and edit_version=p_expected
    returning media_path into attachment;
  if not found and exists(select 1 from private.wantiss_work_drafts where id=p_id and user_id=actor) then
    raise exception 'Work draft has changed' using errcode='40001';
  end if;
  return attachment;
end;
$$;

create function private.wantiss_set_published_work_privacy(p_id uuid,p_private boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(auth.uid());
begin
  update private.wantiss_profile_works set private_work=p_private where id=p_id and user_id=actor and p_private is not null;
  if not found then raise exception 'Work is unavailable' using errcode='42501'; end if;
  return p_private;
end;
$$;

create function private.wantiss_freeze_published_work()
returns trigger language plpgsql set search_path='' as $$
begin
  if (to_jsonb(new)-'private_work'-'edit_version') is distinct from (to_jsonb(old)-'private_work'-'edit_version') then
    raise exception 'Published Work content is locked' using errcode='22023';
  end if;
  return new;
end;
$$;
create trigger wantiss_freeze_published_work before update on private.wantiss_profile_works
  for each row execute function private.wantiss_freeze_published_work();

create or replace function private.wantiss_profile_work_media_detached(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and split_part(p_name,'/',1)=auth.uid()::text
    and not exists(select 1 from private.wantiss_profile_works w where w.media_path=p_name)
    and not exists(select 1 from private.wantiss_work_drafts d where d.media_path=p_name);
$$;

create function public.wantiss_work_drafts_list()
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.wantiss_work_drafts_list();
$$;
create function public.wantiss_save_unpublished_work(
  p_id uuid,p_request uuid,p_expected uuid,p_caption text,p_media_path text,p_private boolean,
  p_sign boolean,p_signature_choice text,p_signature_color text,p_remember boolean,p_publish boolean
)
returns jsonb language sql security invoker set search_path='' as $$
  select private.wantiss_save_unpublished_work(p_id,p_request,p_expected,p_caption,p_media_path,p_private,
    p_sign,p_signature_choice,p_signature_color,p_remember,p_publish);
$$;
create function public.wantiss_remove_work_draft(p_id uuid,p_expected uuid)
returns text language sql security invoker set search_path='' as $$
  select private.wantiss_remove_work_draft(p_id,p_expected);
$$;
create function public.wantiss_set_published_work_privacy(p_id uuid,p_private boolean)
returns boolean language sql security invoker set search_path='' as $$
  select private.wantiss_set_published_work_privacy(p_id,p_private);
$$;

alter table public.wantiss_moments add column privacy_override text check(privacy_override in ('public','private'));

create function private.wantiss_can_view_contact_moment(p_owner uuid,p_privacy text)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and (
    auth.uid()=p_owner or (private.wantiss_discussion_unblocked(auth.uid(),p_owner) and (
      p_privacy is null and public.wantiss_can_view_moments(p_owner)
      or p_privacy='public'
        and not exists(select 1 from public.wantiss_contact_visibility v
          where v.owner_id=p_owner and v.contact_id=auth.uid() and v.hide_my_moments)
        and not exists(select 1 from public.wantiss_contact_visibility v
          where v.owner_id=auth.uid() and v.contact_id=p_owner and v.hide_their_moments)
    ))
  );
$$;
alter policy "privacy controlled moments read" on public.wantiss_moments to authenticated
  using (private.wantiss_can_view_contact_moment(user_id,privacy_override));
alter policy "authorized moment viewers read media" on storage.objects to authenticated using (
  bucket_id='wantiss-moments' and exists(
    select 1 from public.wantiss_moments m
    where m.media_path=objects.name and private.wantiss_can_view_contact_moment(m.user_id,m.privacy_override)
  )
);

create function private.wantiss_set_contact_moment_privacy(p_id uuid,p_privacy text)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(auth.uid());
begin
  if p_privacy is null or p_privacy not in ('public','private') then
    raise exception 'Invalid Moment privacy' using errcode='22023';
  end if;
  update public.wantiss_moments set privacy_override=p_privacy where id=p_id and user_id=actor;
  if not found then raise exception 'Moment is unavailable' using errcode='42501'; end if;
  return p_privacy;
end;
$$;
create function public.wantiss_set_contact_moment_privacy(p_id uuid,p_privacy text)
returns text language sql security invoker set search_path='' as $$
  select private.wantiss_set_contact_moment_privacy(p_id,p_privacy);
$$;

create function private.wantiss_freeze_published_moment()
returns trigger language plpgsql set search_path='' as $$
begin
  if (to_jsonb(new)-tg_argv[0]-'updated_at') is distinct from (to_jsonb(old)-tg_argv[0]-'updated_at') then
    raise exception 'Published Moment content is locked' using errcode='22023';
  end if;
  return new;
end;
$$;
create trigger wantiss_freeze_contact_moment before update on public.wantiss_moments
  for each row execute function private.wantiss_freeze_published_moment('privacy_override');
create trigger wantiss_freeze_flyz_moment before update on public.flyz_moments
  for each row execute function private.wantiss_freeze_published_moment('visibility');

create function private.wantiss_moment_media_detached(p_bucket text,p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select case p_bucket
    when 'wantiss-moments' then not exists(select 1 from public.wantiss_moments where media_path=p_name)
    when 'flyz-moments' then not exists(select 1 from public.flyz_moments where media_url=p_name)
    else true end;
$$;
create policy wantiss_protect_published_moment_media_update on storage.objects as restrictive
  for update to authenticated using (private.wantiss_moment_media_detached(bucket_id,name))
  with check (private.wantiss_moment_media_detached(bucket_id,name));
create policy wantiss_protect_published_moment_media_delete on storage.objects as restrictive
  for delete to authenticated using (private.wantiss_moment_media_detached(bucket_id,name));

revoke all on function private.wantiss_freeze_published_work(),private.wantiss_freeze_published_moment()
  from public,anon,authenticated;
revoke all on function private.wantiss_work_drafts_list(),public.wantiss_work_drafts_list(),
  private.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean),
  public.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean),
  private.wantiss_remove_work_draft(uuid,uuid),public.wantiss_remove_work_draft(uuid,uuid),
  private.wantiss_set_published_work_privacy(uuid,boolean),public.wantiss_set_published_work_privacy(uuid,boolean),
  private.wantiss_can_view_contact_moment(uuid,text),private.wantiss_moment_media_detached(text,text),
  private.wantiss_set_contact_moment_privacy(uuid,text),public.wantiss_set_contact_moment_privacy(uuid,text)
  from public,anon;
grant execute on function private.wantiss_work_drafts_list(),public.wantiss_work_drafts_list(),
  private.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean),
  public.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean),
  private.wantiss_remove_work_draft(uuid,uuid),public.wantiss_remove_work_draft(uuid,uuid),
  private.wantiss_set_published_work_privacy(uuid,boolean),public.wantiss_set_published_work_privacy(uuid,boolean),
  private.wantiss_can_view_contact_moment(uuid,text),private.wantiss_moment_media_detached(text,text),
  private.wantiss_set_contact_moment_privacy(uuid,text),public.wantiss_set_contact_moment_privacy(uuid,text)
  to authenticated;

create or replace function public.wantiss_get_person_moments(p_user_id uuid)
returns table(id uuid,body text,image_url text,created_at timestamptz,media_path text)
language sql stable security definer set search_path='' as $$
  select m.id,m.body,null::text,m.created_at,m.media_path
  from public.wantiss_moments m
  where m.user_id=p_user_id and private.wantiss_can_view_contact_moment(m.user_id,m.privacy_override)
  order by m.created_at desc limit 40;
$$;
revoke all on function public.wantiss_get_person_moments(uuid) from public,anon;
grant execute on function public.wantiss_get_person_moments(uuid) to authenticated;

CREATE OR REPLACE FUNCTION private.wantiss_discussion_owner(p_kind text, p_target uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare viewer uuid := auth.uid(); owner_id uuid;
begin
  if viewer is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  case p_kind
    when 'work' then
      select w.user_id into owner_id from private.wantiss_profile_works w
        where w.id = p_target and private.wantiss_profile_work_is_visible(w.user_id, w.private_work);
    when 'moment' then
      select m.user_id into owner_id from public.wantiss_moments m
        where m.id = p_target and private.wantiss_can_view_contact_moment(m.user_id,m.privacy_override);
    when 'flyz_moment' then
      select m.user_id into owner_id from public.flyz_moments m
        where m.id = p_target and public.can_view_flyz_moment(m.user_id, m.visibility);
    else
      raise exception 'Content unavailable' using errcode = '22023';
  end case;
  if owner_id is null or not private.wantiss_discussion_unblocked(viewer, owner_id) then
    raise exception 'Content unavailable' using errcode = '22023';
  end if;
  return owner_id;
end;
$function$
;

commit;
