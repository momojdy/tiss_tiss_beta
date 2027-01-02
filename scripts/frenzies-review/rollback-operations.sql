-- Run only after resolving any active pause. Restores normal admission.
do $$
begin
  lock table frenzies_ops.admission in share mode;
  if exists(select from frenzies_ops.admission where paused) then
    raise exception 'Resolve the admission pause before rollback';
  end if;
end $$;
drop trigger practice_join on practice_arena.matches;
drop trigger practice_entry on practice_arena.matches;
drop trigger practice_join on rivaj.games;
drop trigger practice_entry on rivaj.games;
drop trigger practice_join on golgol.games;
drop trigger practice_entry on golgol.games;
drop trigger practice_join on lagoon.games;
drop trigger practice_entry on lagoon.games;
drop function frenzies_ops.guard_entry();
drop view frenzies_ops.health;
drop table frenzies_ops.admission;
drop schema frenzies_ops;
