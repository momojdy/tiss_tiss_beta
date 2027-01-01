-- Keep existing ranks, permissions and ordering. Never substitute a legal name.
create or replace function public.frenzies_get_leaderboard()
returns table(rank bigint, name text, wins integer, lifetime_points integer, avatar_url text, is_you boolean)
language sql security definer set search_path = pg_catalog, public as $$
  with ranked as (
    select s.user_id,
      row_number() over (order by s.lifetime_points desc, s.total_games_won desc, s.updated_at asc, s.user_id) as player_rank,
      coalesce(nullif(trim(p.profile_nickname), ''), 'Player') as player_name,
      s.total_games_won as player_wins,
      s.lifetime_points::integer as player_points,
      p.avatar_url as player_avatar
    from public.frenzies_player_stats s
    left join public.profiles p on p.id = s.user_id
    where s.total_games_played > 0
  )
  select player_rank, player_name, player_wins, player_points, player_avatar, user_id = (select auth.uid())
  from ranked
  where player_rank <= 10 or user_id = (select auth.uid())
  order by player_rank;
$$;
revoke all on function public.frenzies_get_leaderboard() from public, anon;
grant execute on function public.frenzies_get_leaderboard() to authenticated;
