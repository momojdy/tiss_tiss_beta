begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid:=gen_random_uuid();v uuid:=gen_random_uuid();a jsonb;b jsonb;c jsonb;g practice_arena.matches;k text;
begin
 foreach k in array array['bout','lls','rps','oddEven'] loop
  perform set_config('request.jwt.claim.sub',u::text,true);
  a:=public.frenzies_practice(k,'pair',0,null,null,'1001');
  assert a->>'issue'='funds';
  a:=public.frenzies_practice(k,'pair',0,null,null,'100');
  assert a->>'balance'='900';
  perform set_config('request.jwt.claim.sub',v::text,true);
  b:=public.frenzies_practice(k,'pair',0,null,null,'200');
  assert b#>>'{game,phase}'='waiting';
  b:=public.frenzies_practice(k,'cancel',1,(b#>>'{game,id}')::uuid,0,null);
  assert b->>'balance'='1000';
  perform public.frenzies_practice(k,'ack',1,(b#>>'{game,id}')::uuid,1,null);
  b:=public.frenzies_practice(k,'pair',2,null,null,'100');
  select * into g from practice_arena.matches where practice_arena.matches.a=u and kind=k;
  assert g.b=v;
  b:=public.frenzies_practice(k,'pick',3,g.id,g.rev,'1');
  perform set_config('request.jwt.claim.sub',u::text,true);
  a:=public.frenzies_practice(k,'sync',1,g.id,g.rev,null);
  assert a#>>'{game,other}' is null and a#>>'{game,draw,otherValue}' is null;
  a:=public.frenzies_practice(k,'pick',1,g.id,g.rev,'2');
  assert a#>>'{game,other}'='1';
  if k='rps' then
   assert a->>'balance'='1100';
   c:=public.frenzies_practice(k,'pick',1,g.id,g.rev,'2');
   assert c->>'balance'='1100';
  elsif k='bout' then
   assert a#>>'{game,phase}'='order';
   select * into g from practice_arena.matches where id=g.id;
   perform set_config('request.jwt.claim.sub',case when g.turn=1 then u else v end::text,true);
   c:=public.frenzies_practice(k,'order',1,g.id,g.rev,'2');
   assert (c#>>'{game,turn}')::int=3-g.turn;
   -- Both opening seats stop well before contacting the other row.
   g.phase:='shoot';g.turn:=1;g.round:=1;
   assert (practice_arena.flick(g,2,0,-100)).board->1='[150,165]'::jsonb;
   g.turn:=2;
   assert (practice_arena.flick(g,5,0,100)).board->4='[150,235]'::jsonb;
   g.turn:=1;g.round:=2;
   -- Clear lane. Travel 40, 100, 160 and 220 units at each quarter.
   g.board:='[null,[150,315],null,[65,85],null,null]';
   assert (practice_arena.flick(g,2,0,-25)).board->1='[150,275]'::jsonb;
   assert (practice_arena.flick(g,2,0,-50)).board->1='[150,215]'::jsonb;
   assert (practice_arena.flick(g,2,0,-75)).board->1='[150,155]'::jsonb;
   assert (practice_arena.flick(g,2,0,-100)).board->1='[150,95]'::jsonb;
   -- The former easy knockout now leaves the rival on the table.
   g.board:='[[65,315],[150,260],[235,315],[65,85],[150,85],[235,85]]';
   assert (practice_arena.flick(g,2,0,-100)).board->4<>'null'::jsonb;
   g.board:=jsonb_set(g.board,'{1}','[150,230]');
   g:=practice_arena.flick(g,2,0,-100);
   assert g.board->4='null'::jsonb and g.board->1<>'null'::jsonb;
   g.round:=12;g.board:='[null,[150,205],null,[205,145],null,null]';
   g:=practice_arena.flick(g,2,0,-10);
   assert g.winner=1 and g.reason='stand';
   g.winner:=null;g.board:='[[90,120],null,null,[208,280],null,null]';
   g:=practice_arena.flick(g,1,10,0);
   assert g.winner=2 and g.reason='both';
   g.winner:=null;g.round:=1;g.board:='[[52,315],null,null,[52,355],null,null]';
   g:=practice_arena.flick(g,1,-70,70);
   assert g.winner=2 and g.reason='both';
  elsif k='oddEven' then assert a#>>'{game,score,0}'='1';
  else assert a#>>'{game,score,0}'='0' and a#>>'{game,score,1}'='1';end if;
 end loop;
end $$;
-- Same stake carries over once. No credit can be collected twice on a void.
do $$
declare u uuid:=gen_random_uuid();v uuid:=gen_random_uuid();a jsonb;b jsonb;mid uuid;g practice_arena.matches; k text;
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 a:=public.frenzies_practice('rps','pair',0,null,null,'1234'::jsonb);
 assert a->>'issue'='funds';
 a:=public.frenzies_practice('rps','pair',0,null,null,'194');
 mid:=(a#>>'{game,id}')::uuid;
 perform set_config('request.jwt.claim.sub',v::text,true);
 b:=public.frenzies_practice('rps','pair',0,null,null,'194');
 for i in 1..2 loop
  select * into strict g from practice_arena.matches where id=mid;
  perform set_config('request.jwt.claim.sub',u::text,true);
  a:=public.frenzies_practice('rps','pick',1,mid,g.rev,'2');
  a:=public.frenzies_practice('rps','pick',1,mid,g.rev,'3');
  assert a#>>'{game,mine}'='2';
  perform set_config('request.jwt.claim.sub',v::text,true);
  b:=public.frenzies_practice('rps','pick',1,mid,g.rev,'2');
  if i=1 then
   assert b->>'balance'='806' and b#>>'{game,phase}'='show';
   update practice_arena.matches set deadline=clock_timestamp() where id=mid;
   perform practice_arena.sweep();
  end if;
 end loop;
 assert b->>'balance'='1000' and b#>>'{game,phase}'='cancelled';
 perform practice_arena.sweep();
 assert (select sum(balance) from practice_arena.users where active=mid)=2000;
 -- Expiring an unanswered waiting seat refunds it exactly once.
 a:=public.frenzies_practice('bout','pair',0,null,null,'123');
 mid:=(a#>>'{game,id}')::uuid;
 update practice_arena.matches set deadline=clock_timestamp() where id=mid;
 perform practice_arena.sweep();perform practice_arena.sweep();
 assert (select balance from practice_arena.users where active=mid)=1000;
 -- Exercise every game through the real computer queue, including clock forfeits.
 foreach k in array array['oddEven','rps','lls','bout'] loop
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  a:=public.frenzies_practice(k,'computer',0,null,null,'105');
  mid:=(a#>>'{game,id}')::uuid;
  assert a->>'balance'='895' and a#>>'{game,other}' is null;
  for j in 1..5 loop
   update practice_arena.matches set deadline=clock_timestamp() where id=mid and phase<>'finished';
   perform practice_arena.sweep();
  end loop;
  assert (select winner=2 and reason='timeout' from practice_arena.matches where id=mid);
 end loop;
end $$;
rollback;
