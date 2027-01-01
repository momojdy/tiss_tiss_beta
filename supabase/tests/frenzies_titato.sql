begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid:=gen_random_uuid();v uuid:=gen_random_uuid();a jsonb;b jsonb;g practice_arena.matches; k text:='titato';mid uuid; r int;
begin
 assert practice_arena.titato_score('[3,1,1,1]',1)=2;
 assert practice_arena.titato_score('[1,3,1]',1)=0;
 assert practice_arena.titato_score('[0,0,0,0,1,1,1]',1)=0;
 assert practice_arena.titato_score('[0,0,3,0,0,0,2,2,2,0,2,0,2,0,2]',2)=4;
 perform set_config('request.jwt.claim.sub',u::text,true);
 a:=public.frenzies_practice(k,'pair',0,null,null,'100');
 mid:=(a#>>'{game,id}')::uuid;
 perform set_config('request.jwt.claim.sub',v::text,true);
 b:=public.frenzies_practice(k,'pair',0,null,null,'100');
 assert b#>>'{game,id}'=mid::text;
 for i in 1..13 loop
  r:=(b#>>'{game,rev}')::int;
  perform set_config('request.jwt.claim.sub',u::text,true);
  if i between 2 and 12 then
   a:=public.frenzies_practice(k,'pick',1,mid,r,'1');
   assert a#>>'{game,mine}' is null;
  end if;
  a:=public.frenzies_practice(k,'pick',1,mid,r,to_jsonb(case when i=13 then 1 else i end));
  assert a#>>'{game,mine}' is not null;
  perform set_config('request.jwt.claim.sub',v::text,true);
  b:=public.frenzies_practice(k,'sync',1,mid,r,null);
  assert b#>>'{game,other}' is null and jsonb_array_length(b#>'{game,history}')=i-1;
  b:=public.frenzies_practice(k,'pick',1,mid,r,to_jsonb(case when i=13 then 2 else i end));
  if i<13 then
   assert b#>>'{game,phase}'='show' and b#>'{game,tiles}'->>(i-1)='3';
   update practice_arena.matches set deadline=clock_timestamp()-interval '1s' where id=mid;
   b:=public.frenzies_practice(k,'sync',1,mid,r,null);
  end if;
 end loop;
 assert b#>>'{game,winner}'='2' and b->>'balance'='1100';
 b:=public.frenzies_practice(k,'pick',1,mid,r,'2');
 assert b->>'balance'='1100';
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 a:=public.frenzies_practice(k,'computer',0,null,null,'100');
 mid:=(a#>>'{game,id}')::uuid;
 select * into strict g from practice_arena.matches where id=mid;
 assert g.picks[2] between 1 and 25 and a#>>'{game,other}' is null;
 g.deadline:=clock_timestamp();g:=practice_arena.titato_step(g,1,'pick','1');
 assert g.phase='show' and g.picks[1] is null;
 g.round:=2;g:=practice_arena.titato_begin(g);g.deadline:=clock_timestamp();
 g:=practice_arena.titato_step(g,1,'sync',null);
 assert g.winner=2 and g.reason='timeout';
end $$;
rollback;
