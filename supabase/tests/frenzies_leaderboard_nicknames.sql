-- Isolated local fixtures, no customer records.
begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  insert into public.profiles(id, profile_nickname, avatar_url) values (u, '  Solèy  ', 'avatar.jpg');
  insert into public.frenzies_player_stats(user_id,lifetime_points,total_games_won,total_games_played,updated_at)
  values (u,20,1,1,now());
  assert exists(select 1 from public.frenzies_get_leaderboard() where is_you and name='Solèy' and avatar_url='avatar.jpg');
end $$;
rollback;
