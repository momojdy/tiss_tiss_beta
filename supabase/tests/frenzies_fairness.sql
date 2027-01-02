-- Seat symmetry and terminal conditions in isolated practice.
begin;
set local plpgsql.check_asserts=on;
do $$
declare
 g practice_arena.matches; h practice_arena.matches; k text; wins int;
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); j jsonb; m uuid;
begin
 g.bot:=false;g.board:='{}';g.round:=1;g.history:='[]';g.strikes:='{0,0,0,0,0}';g.score:='{2,2}';
 foreach k in array array['oddEven','kwos'] loop
  g.kind:=k;
  for x in 1..4 loop
   wins:=0;
   for y in 1..4 loop
    h:=case when k='kwos' then practice_arena.kw_start(g,'parity',true) else practice_arena.begin_round(g) end;
    h:=practice_arena.step(h,2,'pick',to_jsonb(y));
    assert h.phase='pick' and h.winner is null;
    h:=practice_arena.step(h,1,'pick',to_jsonb(x));
    assert h.phase='finished' and h.winner=case when (x+y)%2=1 then 1 else 2 end;
    if h.winner=1 then wins:=wins+1;end if;
   end loop;
   assert wins=2;
  end loop;
 end loop;

 g.kind:='rps';g.round:=7;
 for x in 1..3 loop
  for y in 1..3 loop
   h:=practice_arena.begin_round(g);
   h:=practice_arena.step(h,1,'pick',to_jsonb(x));
   h:=practice_arena.step(h,2,'pick',to_jsonb(y));
   if x=y then assert h.phase='show' and h.winner is null;
   else assert h.phase='finished' and h.winner=case when (x-y+3)%3=1 then 1 else 2 end;end if;
  end loop;
 end loop;
 g.bot:=true;
 for i in 1..5 loop
  g:=practice_arena.begin_round(g);
  assert g.picks[2] between 1 and 3;
  g:=practice_arena.step(g,1,'pick',to_jsonb(g.picks[2]));
  assert g.phase='show' and g.winner is null;
  g.deadline:=clock_timestamp();g:=practice_arena.step(g,1,'sync',null);
  assert g.phase='pick' and g.picks[2] is not null and g.picks[1] is null;
 end loop;
 g.deadline:=clock_timestamp();g:=practice_arena.step(g,1,'sync',null);
 assert g.winner=2 and g.reason='timeout';

 -- A warning is private to the active seat and is consistent with defeat.
 perform set_config('request.jwt.claim.sub',a::text,true);
 j:=public.korido_demo('draw_pair',0,null,null,148);
 m:=(j#>>'{game,id}')::uuid;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.korido_demo('draw_pair',0,null,null,148);
 for seat in 1..2 loop
  update rivaj.games set opening=null, turn=seat, seen='{"75:4:2":2,"76:3:1":2}' where id=m;
  perform set_config('request.jwt.claim.sub',case when seat=1 then a else b end::text,true);
  j:=public.korido_demo('sync');
  assert j#>'{game,repeatLoss}'=case when seat=1 then '[75]'::jsonb else '[3]'::jsonb end;
  assert not (j->'game' ? 'seen');
  perform set_config('request.jwt.claim.sub',case when seat=1 then b else a end::text,true);
  assert public.korido_demo('sync')#>'{game,repeatLoss}'='[]'::jsonb;
 end loop;
 perform set_config('request.jwt.claim.sub',b::text,true);
 j:=public.korido_demo('move',1,m,0,3);
 assert j#>>'{game,winner}'='1' and j#>>'{game,reason}'='repeat';
end $$;
rollback;

begin;
set local plpgsql.check_asserts=on;
do $$
declare g practice_arena.matches; cells jsonb; dx int;dy int; lines int:=0;
begin
 -- All 48 triples on a five by five board. Gold is directional.
 for dx,dy in values (1,0),(0,1),(1,1),(-1,1) loop
  for i in 0..24 loop
   if i%5+2*dx not between 0 and 4 or i/5+2*dy>4 then continue;end if;
   lines:=lines+1;
   for mark in 1..2 loop
    for gold in 0..2 loop
     cells:=to_jsonb(array_fill(0,array[25]));
     for j in 0..2 loop
      cells:=jsonb_set(cells,array[(i+j*(dx+5*dy))::text],to_jsonb(case when j=gold then 3 else mark end));
     end loop;
     assert practice_arena.titato_score(cells,mark)=(gold=0)::int;
     assert practice_arena.titato_score(cells,3-mark)=0;
    end loop;
   end loop;
  end loop;
 end loop;
 assert lines=48;
 g.kind:='titato';g.round:=13;g.bot:=false;g.score:='{1,1}';g.history:='[]';
 for x in 1..2 loop
  for y in 1..2 loop
   g.winner:=null;g:=practice_arena.begin_round(g);
   g:=practice_arena.step(g,1,'pick',to_jsonb(x));
   g:=practice_arena.step(g,2,'pick',to_jsonb(y));
   assert g.phase='finished' and g.winner=case when x=y then 1 else 2 end;
  end loop;
 end loop;
end $$;
rollback;
