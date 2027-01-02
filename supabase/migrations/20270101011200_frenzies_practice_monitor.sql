-- Aggregate practice telemetry only. Never stores match, profile or account IDs.
create table frenzies_ops.samples (
  sampled_at timestamptz primary key,
  games jsonb not null,
  unhealthy_jobs text[] not null,
  stale_games text[] not null
);
alter table frenzies_ops.samples enable row level security;
revoke all on frenzies_ops.samples from public,anon,authenticated;

create function frenzies_ops.sample_health() returns void
language plpgsql security invoker set search_path='' set lock_timeout='2s' as $$
declare
  ts timestamptz:=clock_timestamp();
  snapshot jsonb;
  bad_jobs text[];
  stale text[];
  previous jsonb;
  was_unhealthy boolean;
begin
  select games, cardinality(unhealthy_jobs)+cardinality(stale_games)>0
    into previous,was_unhealthy from frenzies_ops.samples order by sampled_at desc limit 1;
  select jsonb_object_agg(game,to_jsonb(h)-'game'),
    coalesce(array_agg(game order by game) filter(where oldest_overdue_seconds>30
      and (previous->game->>'oldest_overdue_seconds')::numeric>30),'{}')
    into snapshot,stale from frenzies_ops.health h;

  -- Bound work even if a job stops running. Use the global runid index.
  with recent as materialized (
    select jobid,runid,status,end_time from cron.job_run_details order by runid desc limit 1024
  ), expected(name,seconds) as (
    values ('korido_demo_deadlines',5),('ricochet_demo_deadlines',2),
      ('gol_practice_deadlines',5),('frenzies_arena_deadlines',5)
  )
  select coalesce(array_agg(e.name order by e.name),'{}') into bad_jobs
  from expected e left join cron.job j on j.jobname=e.name
  where j.active is not true or not exists (
    select from recent r where r.jobid=j.jobid and r.status='succeeded'
      and r.end_time >= ts - (e.seconds*2+2)*interval '1 second'
  ) or (
    select count(*)=2 and bool_and(status='failed') from
      (select r.status from recent r where r.jobid=j.jobid and r.status in ('failed','succeeded')
       order by r.runid desc limit 2) last_runs
  );
  insert into frenzies_ops.samples values(ts,snapshot,bad_jobs,stale);
  delete from frenzies_ops.samples where sampled_at<ts-interval '7 days';
  if cardinality(bad_jobs)+cardinality(stale)>0 then
    if was_unhealthy is not true then
      raise warning 'Frenzies practice incident. Deadline jobs %, overdue games %',bad_jobs,stale;
    end if;
  elsif was_unhealthy then
    raise log 'Frenzies practice health recovered';
  end if;
end $$;
revoke all on function frenzies_ops.sample_health() from public,anon,authenticated;
select cron.schedule('frenzies_practice_monitor','15 seconds','select frenzies_ops.sample_health()');
