-- Operator-only, parameterized read. $1 = match UUID, $2 = verified account UUID.
-- Expected virtual-credit movement from the result, never proof of a ledger posting.
with seats as (
  select kind as game,phase,stake,winner,case when a=$2 then 1 else 2 end as seat
  from practice_arena.matches where id=$1 and kind<>'lls' and $2 in (a,b)
  union all select 'korido',phase,stake,winner,case when p1=$2 then 1 else 2 end
  from rivaj.games where id=$1 and $2 in (p1,p2)
  union all select 'ricochet',phase,stake,winner,case when p1=$2 then 1 else 2 end
  from lagoon.games where id=$1 and $2 in (p1,p2)
  union all select 'gol',phase,stake,winner,case when p1=$2 then 1 else 2 end
  from golgol.games where id=$1 and $2 in (p1,p2)
)
select game,phase,stake,
  case when phase='cancelled' or (phase='finished' and winner=0) then 0
       when phase='finished' and winner=seat then stake
       when phase='finished' and winner in (1,2) then -stake end as expected_net
from seats;
