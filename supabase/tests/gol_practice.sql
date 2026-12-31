-- Run after the migration. Everything, including simulated users, rolls back.
begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); j jsonb; m uuid; i int; k int; points int; r int; x golgol.games;
begin
 for i in 0..5 loop
  points:=0;
  for k in 0..5 loop
   select null::uuid,a,b,false,100,'playing',array[0,0],array[i,k],1,0,'[]'::jsonb,false,now(),null::int,null::text into x;
   x:=golgol.resolve(x);
   assert x.scores[1]+x.scores[2]=1;
   assert (x.scores[2]=1) = (i=any((array[[0,1,3],[0,1,2],[1,2,5],[0,3,4],[3,4,5],[2,4,5]])[k+1:k+1]));
   points:=points+x.scores[1];
  end loop;
  assert points=3;
 end loop;
 perform set_config('request.jwt.claim.sub',a::text,true);
 j:=public.gol_practice('pair',0,null,null,100);
 m:=(j#>>'{game,id}')::uuid;
 assert (j->>'balance')::int=900;
 perform set_config('request.jwt.claim.sub',b::text,true);
 j:=public.gol_practice('pair',0,null,null,100);
 assert j#>>'{game,id}'=m::text;
 for r in 0..2 loop
  -- Two seconds to pair or three to reveal, then 15 seconds for input.
  assert ceil(extract(epoch from ((j#>>'{game,deadline}')::timestamptz-(j#>>'{game,server}')::timestamptz))) = (case when r=0 then 17 else 18 end);
  j:=public.gol_practice('pick',1,m,r,5);
  assert j#>>'{game,mine}' is null;
  update golgol.games set deadline=clock_timestamp()+interval '14 seconds' where id=m;
  perform set_config('request.jwt.claim.sub',a::text,true);
  j:=public.gol_practice('pick',1,m,r,0);
  j:=public.gol_practice('pick',1,m,r,4);
  assert j#>>'{game,mine}'='0';
  perform set_config('request.jwt.claim.sub',b::text,true);
  j:=public.gol_practice();
  assert j#>>'{game,mine}' is null and not ((j->'game') ? 'picks');
  j:=public.gol_practice('pick',1,m,r,case when r=1 then 0 else 5 end);
 end loop;
 assert j#>>'{game,winner}'='1';
 perform set_config('request.jwt.claim.sub',a::text,true);
 j:=public.gol_practice('pick',1,m,2,0);
 assert j->>'balance'='1100';
 j:=public.gol_practice('ack',1,m);
 j:=public.gol_practice('computer',2,null,null,100);
 m:=(j#>>'{game,id}')::uuid;
 assert ceil(extract(epoch from ((j#>>'{game,deadline}')::timestamptz-(j#>>'{game,server}')::timestamptz)))=15;
 for r in 1..3 loop
  update golgol.games set deadline=now() where id=m;
  perform golgol.sweep();
 end loop;
 j:=public.gol_practice();
 assert j#>>'{game,winner}'='2';
 j:=public.gol_practice('ack',3,m);
 j:=public.gol_practice('pair',4,null,null,100);
 m:=(j#>>'{game,id}')::uuid;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.gol_practice('ack',1,(public.gol_practice()#>>'{game,id}')::uuid);
 perform public.gol_practice('pair',2,null,null,100);
 for r in 1..2 loop
  update golgol.games set deadline=now() where id=m;
  perform golgol.sweep();
 end loop;
 j:=public.gol_practice();
 assert j#>>'{game,phase}'='cancelled' and j->>'balance'='900';
end $$;
rollback;
