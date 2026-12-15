alter table private.wantiss_profile_works
  drop constraint wantiss_profile_works_caption_check,
  add column edit_version uuid,
  add column creator_signature_choice text check (creator_signature_choice in ('auto','dark','white','pink')),
  add column creator_signature_color text check (creator_signature_color in ('#221926','#FFFFFF','#B30081')),
  add constraint wantiss_work_has_content check (char_length(caption) <= 1000 and (media_path is not null or char_length(btrim(caption)) > 0));

create function private.wantiss_save_work_artwork(
  p_owner uuid, p_id uuid, p_request uuid, p_expected uuid, p_edit boolean, p_caption text,
  p_media_path text, p_private boolean, p_sign boolean, p_signature_choice text, p_signature_color text
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.wantiss_profile_activity_actor(p_owner);
  entry private.wantiss_profile_works%rowtype;
  signature text;
begin
  if p_id is null or p_request is null or p_edit is null or p_private is null or p_sign is null
    or p_caption is null or char_length(btrim(p_caption)) > 1000
    or (p_media_path is null and btrim(p_caption) = '') then
    raise exception 'Enter a caption or add artwork' using errcode='22023';
  end if;

  -- A target lock serializes publishing, editing and deleting this Work.
  if not p_edit then
    insert into private.wantiss_profile_targets(id,source,source_key,work_owner)
      values (p_id,'work',p_id::text,actor) on conflict(id) do nothing;
  end if;
  perform 1 from private.wantiss_profile_targets
    where id=p_id and source='work' and work_owner=actor for update;
  if not found then raise exception 'Work is unavailable' using errcode='42501'; end if;

  select * into entry from private.wantiss_profile_works where id=p_id and user_id=actor for update;
  if entry.edit_version = p_request then return to_jsonb(entry); end if;
  if (not p_edit and entry.id is not null) or
    (p_edit and (entry.id is null or entry.edit_version is distinct from p_expected)) then
    raise exception 'Work has changed' using errcode='40001';
  end if;

  if p_media_path is not null and p_media_path is distinct from entry.media_path and (
    split_part(p_media_path,'/',1) <> actor::text
    or p_media_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    or not exists (
      select 1 from storage.objects o
      where o.bucket_id='wantiss-works' and o.name=p_media_path and o.owner_id=actor::text
    )
  ) then raise exception 'Work artwork was not uploaded' using errcode='22023'; end if;

  if p_sign then
    signature := entry.creator_signature;
    if signature is null then
      select profile_signature_ink into signature from public.profiles where id=actor;
    end if;
    if signature is null or p_signature_choice is null or p_signature_color is null
      or p_signature_choice not in ('auto','dark','white','pink')
      or p_signature_color not in ('#221926','#FFFFFF','#B30081') then
      raise exception 'Work signature is unavailable' using errcode='22023';
    end if;
  end if;

  insert into private.wantiss_profile_works(
    id,user_id,caption,media_path,private_work,creator_signature,edit_version,creator_signature_choice,creator_signature_color
  )
  values (
    p_id,actor,btrim(p_caption),p_media_path,p_private,signature,p_request,
    case when p_sign then p_signature_choice end,case when p_sign then p_signature_color end
  )
  on conflict(id) do update set
    caption=excluded.caption, media_path=excluded.media_path, private_work=excluded.private_work,
    creator_signature=excluded.creator_signature, edit_version=excluded.edit_version,
    creator_signature_choice=excluded.creator_signature_choice, creator_signature_color=excluded.creator_signature_color
  returning * into entry;
  return to_jsonb(entry);
end;
$$;

create function public.wantiss_save_work_artwork(
  p_owner uuid, p_id uuid, p_request uuid, p_expected uuid, p_edit boolean, p_caption text,
  p_media_path text, p_private boolean, p_sign boolean, p_signature_choice text, p_signature_color text
)
returns jsonb language sql security invoker set search_path='' as $$
  select private.wantiss_save_work_artwork(p_owner,p_id,p_request,p_expected,p_edit,p_caption,
    p_media_path,p_private,p_sign,p_signature_choice,p_signature_color);
$$;

revoke all on function private.wantiss_save_work_artwork(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  public.wantiss_save_work_artwork(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text) from public,anon,authenticated,service_role;
grant execute on function private.wantiss_save_work_artwork(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  public.wantiss_save_work_artwork(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text) to authenticated;
