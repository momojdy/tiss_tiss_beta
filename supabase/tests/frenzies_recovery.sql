-- Disposable local database only. Exercise the application role and synthetic users.
begin;
set local plpgsql.check_asserts = on;

create function pg_temp.practice(k text, action text, token int, mid uuid, rev int)
returns jsonb language sql security invoker as $$
  select case k
    when 'korido' then public.korido_demo(action,token,mid,rev,100)
    when 'gol' then public.gol_practice(action,token,mid,rev,100)
    when 'ricochet' then public.ricochet_demo(action,token,mid,rev,'100')
    else public.frenzies_practice(k,action,token,mid,rev,'100')
  end
$$;

do $$
declare f regprocedure; t regclass;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
    and proname in ('korido_demo','gol_practice','ricochet_demo','frenzies_practice') loop
    assert not has_function_privilege('anon',f,'EXECUTE'), f::text;
    assert has_function_privilege('authenticated',f,'EXECUTE'), f::text;
  end loop;
  for t in select oid::regclass from pg_class where relkind='r'
    and relnamespace in ('rivaj'::regnamespace,'lagoon'::regnamespace,'golgol'::regnamespace,'practice_arena'::regnamespace) loop
    assert not has_table_privilege('authenticated',t,'SELECT,INSERT,UPDATE,DELETE'), t::text;
    assert not has_table_privilege('anon',t,'SELECT,INSERT,UPDATE,DELETE'), t::text;
  end loop;
end $$;

set local role authenticated;
do $$
declare k text; a uuid; b uuid; mid uuid; s jsonb; rev int; quit text;
begin
  foreach k in array array['rps','oddEven','kwos','titato','bout','korido','gol','ricochet'] loop
    a:=gen_random_uuid(); b:=gen_random_uuid();
    perform set_config('request.jwt.claim.sub',a::text,true);
    s:=pg_temp.practice(k,'pair',0,null,null);
    mid:=(s#>>'{game,id}')::uuid;
    assert mid is not null and s->>'balance'='900', k || ' first debit';
    s:=pg_temp.practice(k,'pair',0,null,null);
    assert (s#>>'{game,id}')::uuid=mid and s->>'balance'='900', k || ' duplicate entry';
    perform set_config('request.jwt.claim.sub',b::text,true);
    s:=pg_temp.practice(k,'pair',0,null,null);
    assert (s#>>'{game,id}')::uuid=mid and s->>'balance'='900', k || ' join';

    perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
    s:=pg_temp.practice(k,'sync',1,mid,0);
    assert s#>>'{game,id}' is null and s->>'balance'='1000', k || ' unrelated sync';

    perform set_config('request.jwt.claim.sub',a::text,true);
    s:=pg_temp.practice(k,'sync',1,mid,0);
    rev:=coalesce((s#>>'{game,rev}')::int,(s#>>'{game,ply}')::int,0);
    quit:=case when k in ('korido','gol','ricochet') then 'resign' else 'leave' end;
    perform pg_temp.practice(k,quit,1,mid,rev);
    s:=pg_temp.practice(k,quit,1,mid,rev);
    assert s#>>'{game,phase}'='finished' and s->>'balance'='900', k || ' resignation';
    perform set_config('request.jwt.claim.sub',b::text,true);
    for i in 1..2 loop
      s:=pg_temp.practice(k,'sync',1,mid,rev);
      assert s->>'balance'='1100' and s#>>'{game,winner}'=s#>>'{game,side}', k || ' winner settlement';
    end loop;
  end loop;
end $$;
rollback;
