-- Match membership is the only lookup key. Never accept a supplied player id.
create function practice_arena.match_people(match_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with seats as (
    select a as first_id, b as second_id, bot from practice_arena.matches where id = match_id
    union all select p1,p2,bot from rivaj.games where id = match_id
    union all select p1,p2,bot from lagoon.games where id = match_id
  ), participants as (
    select first_id as uid from seats where auth.uid() in (first_id,second_id)
    union all
    select second_id from seats where not bot and auth.uid() in (first_id,second_id)
  )
  select coalesce(jsonb_object_agg(case when p.id = auth.uid() then 'self' else 'other' end,
    jsonb_build_object('name',nullif(left(trim(p.profile_nickname),32),''),'avatar',p.avatar_url)), '{}'::jsonb)
  from participants join public.profiles p on p.id = participants.uid
$$;

create function public.frenzies_match_people(match_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select practice_arena.match_people(match_id)
$$;
revoke all on function practice_arena.match_people(uuid), public.frenzies_match_people(uuid) from public, anon;
grant execute on function practice_arena.match_people(uuid), public.frenzies_match_people(uuid) to authenticated;
