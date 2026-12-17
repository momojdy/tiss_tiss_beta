-- Forward candidate for Agent 2's reserved migration. Do not reassign an existing target.
begin;
set local lock_timeout='3s';
lock table private.wantiss_work_drafts, private.wantiss_profile_targets in share row exclusive mode;

do $check_existing$
begin
  if exists (
    select 1 from private.wantiss_work_drafts d join private.wantiss_profile_targets t on t.id=d.id
    where t.source <> 'work' or t.work_owner is distinct from d.user_id
  ) then
    raise exception 'Existing Work target ownership requires reconciliation' using errcode='23514';
  end if;
end;
$check_existing$;

insert into private.wantiss_profile_targets(id,source,source_key,work_owner)
select d.id,'work',d.id::text,d.user_id from private.wantiss_work_drafts d
on conflict(id) do nothing;

create or replace function private.wantiss_save_unpublished_work(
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
  -- Use the same ownership row and lock as the legacy artwork publisher.
  insert into private.wantiss_profile_targets(id,source,source_key,work_owner)
    values (p_id,'work',p_id::text,actor) on conflict(id) do nothing;
  perform 1 from private.wantiss_profile_targets
    where id=p_id and source='work' and work_owner=actor for update;
  if not found then raise exception 'Work is unavailable' using errcode='42501'; end if;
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

create or replace function private.wantiss_set_profile_selection(p_owner uuid,p_source text,p_key text,p_kind text,p_selected boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner); target uuid;
begin
  if p_selected is null or not coalesce(
    (p_source='following' and p_kind='liked') or (p_source='arts_lits' and p_kind='collected')
    or (p_source='work' and p_kind in ('liked','collected','reacted')),false) then
    raise exception 'That activity is unavailable' using errcode='22023';
  end if;
  -- Clearing an existing selection must not reveal an unpublished or hidden Work ID.
  if p_source='work' and not p_selected then
    update private.wantiss_profile_selections s
    set selected=false,reaction=null,updated_at=now()
    from private.wantiss_profile_targets t
    where t.source='work' and t.source_key=p_key and s.target_id=t.id
      and s.user_id=actor and s.kind=p_kind and s.selected;
    return false;
  end if;
  select t.id into target from private.wantiss_profile_targets t
  where t.source=p_source and t.source_key=p_key
    and (t.source<>'work' or exists (
      select 1 from private.wantiss_profile_works w where w.id=t.id
        and private.wantiss_profile_work_is_visible(w.user_id,w.private_work)
    ));
  if target is null then raise exception 'That item is unavailable' using errcode='22023'; end if;
  insert into private.wantiss_profile_selections as saved(user_id,target_id,kind,selected)
  values(actor,target,p_kind,p_selected)
  on conflict(user_id,target_id,kind) do update set
    selected=excluded.selected,
    reaction=case when excluded.selected then saved.reaction else null end,
    updated_at=now()
  where saved.selected is distinct from excluded.selected;
  return p_selected;
end;
$$;

commit;
