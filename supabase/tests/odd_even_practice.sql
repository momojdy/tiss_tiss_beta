-- Isolated test database only. Uses synthetic auth subjects.
begin;
do $$
<<id_test>>
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); id uuid; x jsonb; i int; j int; w int;
begin
 assert not has_function_privilege('anon','public.odd_even_practice(text,bigint,uuid,integer,integer)','execute');
 assert not has_table_privilege('authenticated','odd_even.games','select');
 perform set_config('request.jwt.claim.sub',a::text,true);
 x:=public.odd_even_practice('pair',0);
 id:=(x#>>'{game,id}')::uuid;
 assert x#>>'{game,phase}'='waiting';
 assert public.odd_even_practice('pair',0)#>>'{game,id}'=id::text;
 perform set_config('request.jwt.claim.sub',b::text,true);
 x:=public.odd_even_practice('pair',0);
 assert x#>>'{game,id}'=id::text and x#>>'{game,side}'='2';
 for i in 1..4 loop
   for j in 1..4 loop
     update odd_even.games set phase='pick',score='{0,0}',picks='{NULL,NULL}',turn=1,deadline=clock_timestamp()+interval '8 seconds' where games.id=id_test.id;
     perform set_config('request.jwt.claim.sub',b::text,true);
     x:=public.odd_even_practice('lock',1,id,1,j);
     assert x#>>'{game,other}' is null;
     assert public.odd_even_practice('lock',1,id,1,5-j)#>>'{game,mine}'=j::text;
     perform set_config('request.jwt.claim.sub',a::text,true);
     assert public.odd_even_practice()#>>'{game,other}' is null;
     x:=public.odd_even_practice('lock',1,id,1,i);
     assert x#>>'{game,other}'=j::text;
     w:=case when (i+j)%2=1 then 0 else 1 end;
     assert x->'game'->'score'->>w='1';
     assert public.odd_even_practice('lock',1,id,1,i)=x;
   end loop;
 end loop;
 for i in 1..2 loop
   perform public.odd_even_practice('next',1,id,i);
   perform set_config('request.jwt.claim.sub',b::text,true);
   perform public.odd_even_practice('next',1,id,i);
   assert public.odd_even_practice('lock',1,id,i,1)#>>'{game,mine}' is null;
   perform public.odd_even_practice('lock',1,id,i+1,3);
   perform set_config('request.jwt.claim.sub',a::text,true);
   x:=public.odd_even_practice('lock',1,id,i+1,3);
 end loop;
 assert x#>>'{game,winner}'='2' and x#>>'{game,phase}'='finished';
 perform public.odd_even_practice('ack',1,id,3);
 assert public.odd_even_practice('pair',0)->'game' is null;
 x:=public.odd_even_practice('computer',2);
 id:=(x#>>'{game,id}')::uuid;
 assert x#>>'{game,other}' is null;
 begin
   perform public.odd_even_practice('lock',3,id,1,5);raise exception 'accepted invalid card';
 exception when raise_exception then assert sqlerrm='bad_card';end;
 update odd_even.games set deadline=clock_timestamp() where games.id=id_test.id;
 x:=public.odd_even_practice('lock',3,id,1,2);
 assert x#>>'{game,reason}'='timeout' and x#>>'{game,other}' is null;
 perform public.odd_even_practice('leave',3,id,1);
 assert public.odd_even_practice()->'game' is null;
end $$;
rollback;
