-- Operator-only. No new client RPCs. Existing matches may always drain.
create schema frenzies_ops;
revoke all on schema frenzies_ops from public, anon, authenticated;

create table frenzies_ops.admission (
  game text primary key,
  paused boolean not null default false
);
insert into frenzies_ops.admission(game) values
  ('rps'),('oddEven'),('kwos'),('titato'),('bout'),('korido'),('gol'),('ricochet');
alter table frenzies_ops.admission enable row level security;
revoke all on frenzies_ops.admission from public, anon, authenticated;

create function frenzies_ops.guard_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text; stopped boolean;
begin
  if tg_table_schema='practice_arena' then
    k:=new.kind;
    if k='lls' then return new; end if;
  else
    k:=tg_argv[0];
  end if;
  -- A pause waits for earlier admissions, then blocks later ones. Raising
  -- rolls back the entire RPC, including any prior virtual-credit debit.
  select paused into strict stopped from frenzies_ops.admission where game=k for share;
  if stopped then
    raise exception using errcode='PFR01', message='Practice temporarily unavailable';
  end if;
  return new;
end $$;
revoke all on function frenzies_ops.guard_entry() from public, anon, authenticated;

create trigger practice_entry before insert on practice_arena.matches
  for each row execute function frenzies_ops.guard_entry();
create trigger practice_join before update of b on practice_arena.matches
  for each row when (old.b is null and new.b is not null)
  execute function frenzies_ops.guard_entry();

do $$
declare s text; k text;
begin
  for s,k in values ('rivaj','korido'),('golgol','gol'),('lagoon','ricochet') loop
    execute format('create trigger practice_entry before insert on %I.games
      for each row execute function frenzies_ops.guard_entry(%L)',s,k);
    execute format('create trigger practice_join before update of p2 on %I.games
      for each row when (old.p2 is null and new.p2 is not null)
      execute function frenzies_ops.guard_entry(%L)',s,k);
  end loop;
end $$;

-- Aggregate observations only. Deadlines are measured against database time.
create view frenzies_ops.health as
with active as (
  select kind as game, phase, deadline from practice_arena.matches
    where kind <> 'lls' and phase not in ('finished','cancelled')
  union all select 'korido',phase,deadline from rivaj.games where phase not in ('finished','cancelled')
  union all select 'gol',phase,deadline from golgol.games where phase not in ('finished','cancelled')
  union all select 'ricochet',phase,deadline from lagoon.games where phase not in ('finished','cancelled')
)
select a.game, a.paused,
  count(m.game) filter(where phase='waiting') as waiting,
  -- Current queues expire after 60 seconds. Revisit this estimate if that changes.
  greatest(0,60+extract(epoch from statement_timestamp()-
    min(deadline) filter(where phase='waiting'))) as estimated_queue_age_seconds,
  count(m.game) filter(where phase<>'waiting') as playing,
  count(m.game) filter(where deadline<statement_timestamp()) as overdue,
  greatest(0,extract(epoch from statement_timestamp()-min(deadline))) as oldest_overdue_seconds
from frenzies_ops.admission a left join active m using(game)
group by a.game,a.paused;
revoke all on frenzies_ops.health from public, anon, authenticated;
