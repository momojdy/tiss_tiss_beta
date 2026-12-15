alter table private.wantiss_profile_selections
  add column reaction text,
  add constraint wantiss_work_reaction_choice check (
    reaction is null or (
      kind = 'reacted' and selected and reaction in ('thumbs_up', 'heart', 'laugh', 'surprised', 'sad', 'thanks')
    )
  );

create or replace function private.wantiss_get_profile_activity(p_owner uuid,p_old_likes text[],p_old_collections text[])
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
      select jsonb_agg(jsonb_build_object('kind',s.kind,'source',t.source,'id',t.source_key,'reaction',s.reaction)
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

create or replace function private.wantiss_set_profile_selection(p_owner uuid,p_source text,p_key text,p_kind text,p_selected boolean)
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
  on conflict(user_id,target_id,kind) do update set
    selected=excluded.selected,
    reaction=case when excluded.selected then saved.reaction else null end,
    updated_at=now()
  where saved.selected is distinct from excluded.selected;
  return p_selected;
end;
$$;

create function private.wantiss_set_work_reaction(p_owner uuid,p_work uuid,p_reaction text)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.wantiss_profile_activity_actor(p_owner);
begin
  if p_reaction is not null and p_reaction not in ('thumbs_up','heart','laugh','surprised','sad','thanks') then
    raise exception 'That reaction is unavailable' using errcode='22023';
  end if;

  -- Use the same Work visibility and ownership checks as the existing React action.
  perform private.wantiss_set_profile_selection(p_owner,'work',p_work::text,'reacted',p_reaction is not null);
  if p_reaction is not null then
    update private.wantiss_profile_selections
    set reaction=p_reaction,updated_at=now()
    where user_id=actor and target_id=p_work and kind='reacted' and selected and reaction is distinct from p_reaction;
  end if;
  return p_reaction;
end;
$$;

create function public.wantiss_set_work_reaction(p_owner uuid,p_work uuid,p_reaction text)
returns text language sql security invoker set search_path='' as $$
  select private.wantiss_set_work_reaction(p_owner,p_work,p_reaction);
$$;

revoke all on function private.wantiss_set_work_reaction(uuid,uuid,text) from public, anon;
revoke all on function public.wantiss_set_work_reaction(uuid,uuid,text) from public, anon;
grant execute on function private.wantiss_set_work_reaction(uuid,uuid,text) to authenticated;
grant execute on function public.wantiss_set_work_reaction(uuid,uuid,text) to authenticated;
