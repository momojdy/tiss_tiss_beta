begin;
do $$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();g lagoon.games;x jsonb; shot jsonb;v int; ok boolean;
begin
 assert lagoon.trace('[7]',0,80,false,0,300)->>'hit'='7';
 assert lagoon.trace('[7]',0,80,true,0,300)->>'hit' is null;
 assert (lagoon.trace('[7]',44,100,true,0,300)->>'bounces')::int>=1;
 perform set_config('request.jwt.claim.sub',a::text,true);
 x:=public.ricochet_demo('pair',0,null,null,'200');
 select * into strict g from lagoon.games where p1=a;
 assert x->>'balance'='800' and x#>>'{game,phase}'='waiting';
 perform set_config('request.jwt.claim.sub',b::text,true);
 x:=public.ricochet_demo('pair',0,null,null,'200');
 assert x#>>'{game,side}'='2' and x#>>'{game,enemy}'='[]';
 begin
  perform public.ricochet_demo('place',1,g.id,1,'[7,7,7,7,7]');
  raise exception 'accepted duplicates';
 exception when raise_exception then if sqlerrm<>'invalid_layout' then raise;end if;end;
 begin
  perform public.ricochet_demo('place',1,g.id,1,'[0,4,307150,307151,13]');
  raise exception 'accepted overlap';
 exception when raise_exception then assert sqlerrm='invalid_layout';end;
 x:=public.ricochet_demo('place',1,g.id,1,'[0,4,307150,11,13]');
 perform set_config('request.jwt.claim.sub',a::text,true);
 x:=public.ricochet_demo('place',1,g.id,1,'[1,3,7,12,14]');
 assert x#>>'{game,phase}'='memory' and x#>>'{game,enemy,2}'='307150';
 update lagoon.games set deadline=clock_timestamp() where id=g.id;
 x:=public.ricochet_demo('sync');
 assert x#>>'{game,phase}'='aim' and x#>>'{game,enemy}'='[]';
 x:=public.ricochet_demo('shoot',1,g.id,3,'{"angle":0,"power":80,"elapsed":0}');
 assert x#>>'{game,locked}'='true' and x#>>'{game,shots}' is null;
 perform public.ricochet_demo('shoot',1,g.id,3,'{"angle":75,"power":10}');
 perform set_config('request.jwt.claim.sub',b::text,true);
 x:=public.ricochet_demo('shoot',1,g.id,3,'{"angle":0,"power":80}');
 assert x#>>'{game,enemy}'='[]' and x#>>'{game,shots,1,hit}'='7';
 assert x#>>'{game,shots,0,hit}'='307150';
 assert x#>>'{game,phase}'='reveal' and x#>>'{game,score,0}'='1' and x#>>'{game,score,1}'='1';
 update lagoon.games set deadline=clock_timestamp() where id=g.id;
 x:=public.ricochet_demo('sync');
 assert x#>>'{game,phase}'='setup' and jsonb_array_length(x#>'{game,mine}')=4;
 select * into g from lagoon.games where p2=b;
 perform public.ricochet_demo('resign',1,g.id,g.rev);
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.ricochet_demo('sync')->>'balance'='1200';
 assert public.ricochet_demo('sync')->>'balance'='1200';
 g.phase:='reveal';g.deadline:=now();g.score:='{3,3}';g.last_times:='{2500,2660}';
 assert (lagoon.step(g,1,'sync',null)).winner=1;
 g.last_times:='{2500,2560}';g:=lagoon.step(g,1,'sync',null);assert g.gold;
 g.phase:='aim';g.deadline:=now()+interval '38s';g.shots[1]:=lagoon.trace('[7]',0,80,true,0,500);
 g.misses[1]:=1;g:=lagoon.step(g,1,'sync',null);assert g.charges[2];
 g.gems[2]:='[14]';g:=lagoon.step(g,2,'guard','1');assert g.charges[2] and g.defense[2]=0;
 g.gems[2]:='[10]';g:=lagoon.step(g,2,'guard','2');assert g.charges[2] and g.defense[2]=0;
 g:=lagoon.step(g,2,'guard','3');assert g.defense[2]=3;
 g.deadline:=now()-interval '1s';g.misses[2]:=1;g.totals:='{0,0}';
 g:=lagoon.step(g,1,'sync',null);
 assert g.retried and g.winner is null and g.phase='setup';
 g.phase:='aim';g.misses:='{1,1}';g.deadline:=now()-interval '1s';
 g:=lagoon.step(g,1,'sync',null);
 assert g.phase='setup' and g.winner is null and g.retried;
 -- Repeat a dead heat even after previous Golden attempts. A 100 ms lead
 -- is inside the margin. A 101 ms lead resolves for either seat.
 g.bot:=false;
 for i in 1..2 loop
  g.phase:='aim';g.deadline:=clock_timestamp()+interval '39s';
  g.shots:=array['{"time":3000,"hit":0}'::jsonb,'{"time":3100,"hit":0}'::jsonb];
  g:=lagoon.step(g,1,'sync',null);
  assert g.phase='setup' and g.winner is null and g.shots[1] is null and g.shots[2] is null;
  g.phase:='aim';g.deadline:=clock_timestamp()+interval '39s';
  g.shots[i]:='{"time":3000,"hit":0}';
  g.shots[3-i]:='{"time":3101,"hit":0}';
  assert (lagoon.step(g,1,'sync',null)).winner=i;
 end loop;
end $$;
rollback;
