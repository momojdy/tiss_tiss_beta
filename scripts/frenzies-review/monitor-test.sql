-- Local transactional fixture. Cron is unavailable on the disposable cluster.
create schema cron;
create table cron.job(jobid int,jobname text,active boolean);
create table cron.job_run_details(jobid int,runid int,status text,end_time timestamptz);
insert into cron.job values (1,'korido_demo_deadlines',true),(2,'ricochet_demo_deadlines',true),
  (3,'gol_practice_deadlines',true),(4,'frenzies_arena_deadlines',true);
insert into cron.job_run_details select jobid,jobid,'succeeded',clock_timestamp() from cron.job;
-- MONITOR FUNCTION
do $$
declare s frenzies_ops.samples;
begin
  assert not has_function_privilege('authenticated','frenzies_ops.sample_health()','execute');
  assert not has_table_privilege('anon','frenzies_ops.samples','select');
  insert into frenzies_ops.samples values(now()-interval '8 days','{}','{}','{}');
  perform frenzies_ops.sample_health();
  select * into strict s from frenzies_ops.samples;
  assert s.stale_games='{}' and s.unhealthy_jobs='{}';
  update cron.job set active=false where jobid=1;
  update cron.job_run_details set end_time=now()-interval '1 minute' where jobid=2;
  insert into cron.job_run_details values(3,5,'failed',now()),(3,6,'failed',now());
  perform frenzies_ops.sample_health();
  select * into s from frenzies_ops.samples order by sampled_at desc limit 1;
  assert cardinality(s.stale_games)=8;
  assert cardinality(s.unhealthy_jobs)=3;
  update cron.job set active=true;
  insert into cron.job_run_details select jobid,10+jobid,'succeeded',clock_timestamp() from cron.job;
  perform frenzies_ops.sample_health();
  select * into s from frenzies_ops.samples order by sampled_at desc limit 1;
  assert cardinality(s.unhealthy_jobs)=0;
end $$;
