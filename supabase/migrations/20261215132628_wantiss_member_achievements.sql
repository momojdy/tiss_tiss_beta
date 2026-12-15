create schema wantiss_achievement_private;
revoke all on schema wantiss_achievement_private from public, anon, authenticated;
grant usage on schema wantiss_achievement_private to authenticated;

create table wantiss_achievement_private.catalog (
  slot smallint primary key check (slot between 1 and 887),
  title text not null check (char_length(btrim(title)) between 1 and 90),
  criteria text not null check (char_length(btrim(criteria)) between 1 and 600),
  published boolean not null default false
);

create table wantiss_achievement_private.awards (
  member_id uuid not null references auth.users(id) on delete cascade,
  achievement_slot smallint not null references wantiss_achievement_private.catalog(slot),
  earned_at timestamptz not null default now(),
  primary key (member_id, achievement_slot)
);

alter table wantiss_achievement_private.catalog enable row level security;
alter table wantiss_achievement_private.awards enable row level security;
revoke all on all tables in schema wantiss_achievement_private from public, anon, authenticated;
grant select on wantiss_achievement_private.catalog, wantiss_achievement_private.awards to authenticated;

create policy member_achievement_published on wantiss_achievement_private.catalog
for select to authenticated using ((select auth.uid()) is not null and published);

create policy member_achievement_own_awards on wantiss_achievement_private.awards
for select to authenticated using ((select auth.uid()) = member_id);

-- A launch can publish an approved subset. Draft definitions and other members'
-- awards cannot affect this read. No app writer or unlock rule is installed.
create function public.wantiss_my_achievements(p_include_catalog boolean default false)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with catalog as (
    select c.slot, c.title, c.criteria, a.earned_at
    from wantiss_achievement_private.catalog c
    left join wantiss_achievement_private.awards a
      on a.achievement_slot = c.slot and a.member_id = (select auth.uid())
    where c.published and (select auth.uid()) is not null
  )
  select jsonb_build_object(
    'target', 887,
    'earned', count(earned_at),
    'catalog', case when p_include_catalog then coalesce(
      jsonb_agg(jsonb_build_object('slot', slot, 'title', title, 'criteria', criteria,
        'earned_at', earned_at) order by slot), '[]'::jsonb) end
  )
  from catalog;
$$;

revoke all on function public.wantiss_my_achievements(boolean) from public, anon, authenticated;
grant execute on function public.wantiss_my_achievements(boolean) to authenticated;
