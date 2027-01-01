alter table lagoon.games add column retried boolean not null default false;
create or replace function lagoon.step(g lagoon.games,s int,cmd text,v jsonb)
returns lagoon.games language plpgsql set search_path='' as $$
declare n timestamptz:=clock_timestamp(); old_phase text:=g.phase; left_ms int:=ceil(extract(epoch from (g.deadline-n))*1000);
 elapsed int; h int; d int; i int; t int; speed int; hit_at int[]:='{999999,999999}';
begin
 if g.phase in ('finished','cancelled') then return g;end if;
 if g.phase='waiting' then
  if cmd='cancel' or left_ms<=0 then g.phase:='cancelled';end if;
 elsif g.phase='setup' then
  if cmd='place' and left_ms>0 and not g.ready[s] then
   if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)<>jsonb_array_length(g.gems[s])
      or exists(select from jsonb_array_elements(v) z where jsonb_typeof(z)<>'number' or z::text !~ '^([0-9]|1[0-4]|[23][0-9]{5})$')
      then raise exception 'invalid_layout';end if;
   if exists(select from jsonb_array_elements_text(v) z
        where lagoon.px(z::int) not between 16 and 284 or lagoon.py(z::int) not between 260 and 382
        or (abs(lagoon.px(z::int)-150)<26 and lagoon.py(z::int)>366))
      or exists(with points as (select ordinality n, lagoon.px(value::int) x, lagoon.py(value::int) y
          from jsonb_array_elements_text(v) with ordinality)
        select from points a join points b on a.n<b.n where (a.x-b.x)^2+(a.y-b.y)^2<484)
      then raise exception 'invalid_layout';end if;
   g.gems[s]:=v;g.ready[s]:=true;
  end if;
  if g.bot then g.ready[2]:=true; end if;
  if left_ms<=0 or g.ready[1] and g.ready[2] then
   g.phase:='memory';g.deadline:=n+interval '6s';
  end if;
 elsif g.phase='memory' and left_ms<=0 then
  g.phase:='aim';g.deadline:=g.deadline+case when g.gold then interval '45s' else interval '20s' end;
  -- The computer commits without access to the player's shot.
  if g.bot and not g.gold then g.shots[2]:=lagoon.bot(g.gems[1],false,0,round(2400+random()*4000)::int);end if;
 elsif g.phase='aim' then
  elapsed:=(case when g.gold then 45000 else 20000 end)-left_ms;
  if g.gold then
    for i in 1..2 loop
     if g.shots[i] is not null then
      t:=(g.shots[i]->>'time')::int;
      if g.shots[i]->>'hit' is not null then hit_at[i]:=t;
      elsif elapsed>=t+300 then
        g.shots[i]:=null;g.misses[i]:=g.misses[i]+1;
        if g.misses[i]%2=0 then g.charges[3-i]:=true;end if;
      end if;
     end if;
    end loop;
    if cmd='guard' and left_ms>15000 and g.charges[s] and v::text in ('1','2','3')
       -- Defensive coordinates are rotated in the attacker's view.
       and not (v::text='1' and lagoon.px((g.gems[s]->>0)::int)>230 and lagoon.py((g.gems[s]->>0)::int)>325 or v::text='2' and lagoon.px((g.gems[s]->>0)::int)<70 and lagoon.py((g.gems[s]->>0)::int)>325) then
      g.defense[s]:=v::text::int;g.charges[s]:=false;
    end if;
    if g.bot and g.charges[2] and left_ms>15000 then g.defense[2]:=3;g.charges[2]:=false;end if;
    if left_ms<=15000 then g.defense:='{0,0}';end if;
    if g.bot and g.shots[2] is null and elapsed>=4200*(g.misses[2]+1) and left_ms>0 then
      g.shots[2]:=lagoon.bot(g.gems[1],true,g.defense[1],elapsed);
    end if;
  end if;
  if cmd='shoot' and left_ms>0 and g.shots[s] is null then
   -- Client timestamps cannot backdate a shot.
   speed:=elapsed;
   g.shots[s]:=lagoon.trace(g.gems[3-s],(v->>'angle')::int,(v->>'power')::int,g.gold,g.defense[3-s],speed);
  end if;
  if g.gold then
   if least(hit_at[1],hit_at[2])+100<=least(elapsed,45100) and least(hit_at[1],hit_at[2])<=45000 then
     g.last_times:=hit_at;
     if greatest(hit_at[1],hit_at[2])>45000 or abs(hit_at[1]-hit_at[2])>100 then
      g.winner:=case when hit_at[1]<hit_at[2] then 1 else 2 end;g.reason:='gold';
     else g.winner:=0;g.reason:='close';end if;
   elsif left_ms<=-100 then
    g.winner:=case when abs(g.totals[1]-g.totals[2])<=100 then 0 when g.totals[1]<g.totals[2] then 1 else 2 end;
    g.reason:='limit';
   end if;
  elsif left_ms<=0 or (g.shots[1] is not null and g.shots[2] is not null and
    (not g.bot or elapsed>=(g.shots[2]->>'time')::int-(g.shots[2]->>'travel')::int)) then
   for i in 1..2 loop
     g.timeouts[i]:=case when g.shots[i] is null then g.timeouts[i]+1 else 0 end;
     g.last_times[i]:=0;
     if g.shots[i]->>'hit' is not null then
       g.score[i]:=g.score[i]+1;g.last_times[i]:=(g.shots[i]->>'time')::int;
       g.totals[i]:=g.totals[i]+g.last_times[i];
     end if;
   end loop;
   g.phase:='reveal';g.deadline:=n+interval '5s';
  end if;
 elsif g.phase='reveal' and left_ms<=0 then
  if greatest(g.timeouts[1],g.timeouts[2])>=2 then
   g.winner:=case when g.timeouts[1]=g.timeouts[2] then 0 when g.timeouts[1]>=2 then 2 else 1 end;g.reason:='timeout';
  elsif greatest(g.score[1],g.score[2])>=3 or g.round_no>=7 then
   if g.score[1]<>g.score[2] then g.winner:=case when g.score[1]>g.score[2] then 1 else 2 end;g.reason:='score';
   elsif g.score[1]=3 and abs(g.last_times[1]-g.last_times[2])>100 then
    g.winner:=case when g.last_times[1]<g.last_times[2] then 1 else 2 end;g.reason:='speed';
   else g.gold:=true;end if;
  end if;
  if g.winner is null then
   g.phase:='setup';g.deadline:=n+interval '20s';g.ready:='{t,t}';
   if g.gold then g.gems:=array['[7]'::jsonb,'[7]'::jsonb];g.ready:='{f,f}';
   else
    g.round_no:=g.round_no+1;
    for i in 1..2 loop
      h:=(g.shots[3-i]->>'hit')::int;
      if h is not null then
       g.gems[i]:=(select jsonb_agg(z) from jsonb_array_elements(g.gems[i]) z where z<>to_jsonb(h));
       g.ready[i]:=false;
      end if;
    end loop;
   end if;
   if g.bot then g.ready[2]:=true; end if;
   if g.ready[1] and g.ready[2] then g.phase:='memory';g.deadline:=n+interval '6s';end if;
   g.shots:=array[null::jsonb,null::jsonb];
  end if;
 end if;
 if cmd='resign' and g.winner is null and old_phase not in ('waiting','reveal') then
   g.winner:=3-s;g.reason:='resign';
 end if;
 -- One extra golden attempt on the original stakes. A repeated dead heat is a void.
 if g.winner=0 and g.reason in ('close','limit') and not g.retried then
   g.retried:=true;g.winner:=null;g.reason:=null;g.phase:='setup';g.deadline:=n+interval '20s';
   g.ready:=array[false,g.bot];g.gems:=array['[7]'::jsonb,'[7]'::jsonb];g.misses:='{0,0}';
   g.defense:='{0,0}';g.charges:='{false,false}';g.shots:=array[null::jsonb,null::jsonb];
 elsif g.winner is not null then g.phase:='finished';end if;
 if old_phase<>g.phase then g.rev:=g.rev+1;end if;
 return g;
end $$;
create or replace function lagoon.save(g lagoon.games) returns void language plpgsql set search_path='' as $$
begin
 update lagoon.games set retried=g.retried,phase=g.phase,deadline=g.deadline,p2=g.p2,rev=g.rev,round_no=g.round_no,
 gems=g.gems,ready=g.ready,shots=g.shots,score=g.score,totals=g.totals,timeouts=g.timeouts,gold=g.gold,
 misses=g.misses,defense=g.defense,charges=g.charges,last_times=g.last_times,winner=g.winner,reason=g.reason
 where id=g.id and phase not in ('finished','cancelled');
 if not found then return;end if;
 if g.phase='finished' then
  update lagoon.players set balance=balance+case when g.winner=0 then g.stake else 2*g.stake end
   where game=g.id and (g.winner=0 or uid=case when g.winner=1 then g.p1 else g.p2 end);
 elsif g.phase='cancelled' then
  update lagoon.players set balance=balance+g.stake,game=null,version=version+1 where uid=g.p1 and game=g.id;
 end if;
end $$;

-- One practice aim from the memory layout. No private trial shots or guard-aware search.
create or replace function lagoon.bot(targets jsonb,gold boolean,guard int,elapsed int)
returns jsonb language plpgsql set search_path='' as $$
declare target int; x int; d int; a int;
begin
 target:=(targets->>floor(random()*jsonb_array_length(targets))::int)::int;
 x:=300-lagoon.px(target);d:=lagoon.py(target)-10;
 if gold then x:=case when x>150 then 590-x else 10-x end;end if;
 a:=round(degrees(atan2((x-150)::float8,d::float8)))::int;
 return lagoon.trace(targets,a+round(random()*6-3)::int,85,gold,guard,elapsed);
end $$;
