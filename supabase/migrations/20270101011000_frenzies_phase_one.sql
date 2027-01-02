-- Keep the existing RPC, grants, timeout rules and unrelated games intact.
-- Fail closed if the common dispatcher has changed since the Titato migration.
do $migration$
declare
 body text:=pg_get_functiondef('practice_arena.step(practice_arena.matches,integer,text,jsonb)'::regprocedure);
 old_rule text:=$rule$elsif g.round>=2 then g.phase:='cancelled';g.reason:='level';end if;$rule$;
begin
 if cardinality(string_to_array(body,old_rule))<>2 then raise exception 'Unexpected RPS dispatcher';end if;
 -- Equal gestures stay in show. begin_round supplies 60 seconds from round two on.
 execute replace(body,old_rule,'end if;');
end $migration$;

-- Mirror rivaj.advance's position key, including the next player to move.
-- Only flag legal moves that would lose. Goal has precedence over repetition.
do $migration$
declare
 body text:=pg_get_functiondef('rivaj.play(text,bigint,uuid,integer,integer)'::regprocedure);
 old_rule text:=$rule$'options',options,'server',clock_timestamp()$rule$;
begin
 if cardinality(string_to_array(body,old_rule))<>2 then raise exception 'Unexpected Korido response';end if;
 execute replace(body,old_rule,$new$'options',options,'server',clock_timestamp(),
   'repeatLoss',array(select dest from unnest(options) dest
     where dest/9<>(side-1)*8 and coalesce((g.seen->>(
      (case when side=1 then dest else g.pos[1] end)||':'||
      (case when side=2 then dest else g.pos[2] end)||':'||(3-side)))::int,0)>=2)$new$);
end $migration$;

-- Limit shot one to half the later range, whichever seat won the order choice.
do $migration$
declare
 body text:=pg_get_functiondef('practice_arena.flick(practice_arena.matches,integer,integer,integer)'::regprocedure);
 old_rule text:='if g.round=1 then travel:=travel*150/220; end if;';
begin
 if cardinality(string_to_array(body,old_rule))<>2 then raise exception 'Unexpected Bout Tab curve';end if;
 execute replace(body,old_rule,'travel:=travel*(case when g.round=1 then 95 else 190 end)/220;');
end $migration$;

-- A close finish or unresolved clock comparison reopens only Golden Crystal.
-- Keep the original entry, score, timeout strikes and authoritative timestamps.
do $migration$
declare
 body text:=pg_get_functiondef('lagoon.step(lagoon.games,integer,text,jsonb)'::regprocedure);
 old_rule text:=$rule$if g.winner=0 and g.reason in ('close','limit') and not g.retried then$rule$;
begin
 if cardinality(string_to_array(body,old_rule))<>2 then raise exception 'Unexpected Golden Crystal retry';end if;
 execute replace(body,old_rule,$rule$if g.winner=0 and g.reason in ('close','limit') then$rule$);
end $migration$;
