-- Isolated local database with synthetic profiles only.
begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); m uuid; people jsonb;
begin
  assert not has_function_privilege('anon','public.frenzies_match_people(uuid)','EXECUTE');
  assert has_function_privilege('authenticated','public.frenzies_match_people(uuid)','EXECUTE');
  insert into public.profiles(id,profile_nickname,avatar_url) values (u,'Sky','a.jpg'),(v,'Rain',null);
  perform set_config('request.jwt.claim.sub',u::text,true);
  m:=(public.frenzies_practice('rps','pair',0,null,null,'100')#>>'{game,id}')::uuid;
  assert public.frenzies_match_people(m)#>>'{self,name}'='Sky';
  perform set_config('request.jwt.claim.sub',v::text,true);
  assert public.frenzies_match_people(m)='{}'::jsonb;
  perform public.frenzies_practice('rps','pair',0,null,null,'100');
  people:=public.frenzies_match_people(m);
  assert people#>>'{self,name}'='Rain' and people#>>'{other,avatar}'='a.jpg';
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert public.frenzies_match_people(m)#>>'{other,name}'='Rain';
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  assert public.frenzies_match_people(m)='{}'::jsonb;
end $$;
rollback;
