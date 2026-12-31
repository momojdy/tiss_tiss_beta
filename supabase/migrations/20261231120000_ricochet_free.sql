-- Legacy ids 0..14 remain readable. New points use y * 1000 + x.
create function lagoon.px(i int) returns int language sql immutable strict set search_path='' as $$
 select case when i<15 then 30+60*(i%5) else i%1000 end;
$$;
create function lagoon.py(i int) returns int language sql immutable strict set search_path='' as $$
 select case when i<15 then 274+42*(i/5) else i/1000 end;
$$;
revoke all on function lagoon.px,lagoon.py from public,anon,authenticated;
alter table lagoon.games alter column deadline set default clock_timestamp()+interval '30s';

create or replace function lagoon.trace(targets jsonb,angle int,power int,gold boolean,guard int,elapsed int)
returns jsonb language plpgsql immutable set search_path='' as $$
declare
 x float8:=150; y float8:=390; dx float8:=sin(radians(angle::float8)); dy float8:=-cos(radians(angle::float8));
 nx float8; ny float8; tmp float8; path jsonb:='[[150,390,0]]'; b int:=0; h int; i int; t int;
 xs int[]:='{}'; ys int[]:='{}';ids int[]:='{}';dist int:=0; bounced boolean;
begin
 if angle is null or angle not between -77 and 77 or power is null or power not between 0 and 100 then raise exception 'invalid_shot'; end if;
 for i in select value::int from jsonb_array_elements_text(targets) loop
   xs:=xs||(300-lagoon.px(i));ys:=ys||(400-lagoon.py(i));ids:=ids||i;
 end loop;
 <<flight>>
 for k in 1..(460+power*5) loop
  dist:=k;nx:=x+dx;ny:=y+dy;bounced:=false;
  if nx<=5 or nx>=295 then dx:=-dx;bounced:=true;end if;
  if ny<=5 or ny>=395 then dy:=-dy;bounced:=true;end if;
  if guard=1 and ny<65 and nx<60 or guard=2 and ny<65 and nx>240 then x:=nx;y:=ny;exit;end if;
  if guard=3 and nx between 105 and 195 and (y-155)*(ny-155)<=0 then dy:=-dy;bounced:=true;end if;
  if nx between 50 and 90 and (y-x-130)*(ny-nx-130)<=0 then
   tmp:=dx;dx:=dy;dy:=tmp;bounced:=true;
  elsif nx between 210 and 250 and (y+x-430)*(ny+nx-430)<=0 then
   tmp:=dx;dx:=-dy;dy:=-tmp;bounced:=true;
  end if;
  if bounced then
    if b>=4 then exit;end if;
    b:=b+1; path:=path||jsonb_build_array(jsonb_build_array(round(x),round(y),k));
    nx:=x+dx;ny:=y+dy;
  end if;
  x:=nx;y:=ny;
  if y<155 then
    for j in 1..cardinality(ids) loop
     if (x-xs[j])^2+(y-ys[j])^2<=196 then
       if not gold or b>0 then h:=ids[j];end if;
       exit flight;
     end if;
    end loop;
  end if;
 end loop;
 t:=round(dist*1000.0/(420+power*3));
 return jsonb_build_object('path',path||jsonb_build_array(jsonb_build_array(round(x),round(y),dist)),
 'hit',h,'travel',t,'time',elapsed+t,'bounces',b);
end $$;

create or replace function lagoon.bot(targets jsonb,gold boolean,guard int,elapsed int)
returns jsonb language plpgsql set search_path='' as $$
declare shot jsonb; a int; target int; d int; x int;
begin
 target:=(targets->>floor(random()*jsonb_array_length(targets))::int)::int;
 x:=300-lagoon.px(target);
 d:=lagoon.py(target)-10;
 -- Aim at a real crystal or its reflected position, with a small practice error.
 if gold then x:=case when x>150 then 590-x else 10-x end;end if;
 a:=round(degrees(atan2((x-150)::float8,d::float8)))::int;
 shot:=lagoon.trace(targets,a,85,gold,guard,elapsed);
 if shot->>'hit' is null then
   for k in 1..9 loop
    a:=round(random()*114-57)::int;
    shot:=lagoon.trace(targets,a,85,gold,guard,elapsed);
    exit when shot->>'hit' is not null;
   end loop;
 end if;
 return lagoon.trace(targets,a+round(random()*6-3)::int,85,gold,guard,elapsed);
end $$;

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
   -- Only a bounded correction for transit is accepted in practice.
   speed:=greatest(0,elapsed-200,least(elapsed,(v->>'elapsed')::int));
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
 if g.winner is not null then g.phase:='finished';end if;
 if old_phase<>g.phase then g.rev:=g.rev+1;end if;
 return g;
end $$;

-- Called under the match row lock. Only the first terminal transition pays.
create or replace function lagoon.play(cmd text,token bigint,match_id uuid,revision int,val jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p lagoon.players;g lagoon.games;before_g lagoon.games;side int;amount int;issue text; visible boolean;
begin
 if u is null then raise exception 'sign_in_required'; end if;
 perform pg_advisory_xact_lock(72093,hashtext(u::text));
 insert into lagoon.players(uid) values(u) on conflict do nothing;
 select * into p from lagoon.players where uid=u;
 if p.game is not null then
  select * into strict g from lagoon.games where id=p.game for update;
  if u is distinct from g.p1 and u is distinct from g.p2 then raise exception 'not_participant';end if;
  side:=case when u=g.p1 then 1 else 2 end;
  if cmd='ack' and match_id=g.id and g.phase='finished' then
    update lagoon.players set game=null,version=version+1 where uid=u;
  else
    before_g:=g;
    g:=lagoon.step(g,side,case when match_id=g.id and revision=g.rev then cmd else 'sync' end,val);
    if before_g is distinct from g then perform lagoon.save(g);end if;
  end if;
 elsif token=p.version then
  if cmd='refill' and p.balance<100000 then
   update lagoon.players set balance=least(balance+1000,100000),version=version+1 where uid=u;
  elsif cmd in ('computer','pair') then
   amount:=val::text::int;
   if amount is null or amount not between 1 and 100000 or amount>p.balance then issue:='funds';
   else
    if cmd='pair' then
     perform pg_advisory_xact_lock(72094,amount);
     select * into g from lagoon.games where phase='waiting' and stake=amount and p1<>u
      and deadline>clock_timestamp() order by deadline limit 1 for update skip locked;
    end if;
    if g.id is null then
     insert into lagoon.games(p1,bot,stake,phase,deadline) values
      (u,cmd='computer',amount,case when cmd='computer' then 'setup' else 'waiting' end,
       clock_timestamp()+case when cmd='computer' then interval '30s' else interval '60s' end)
       returning * into g;
     side:=1;
     if g.bot then
       g.gems[2]:=(select jsonb_agg(z) from (select z from generate_series(0,14) z order by random() limit 5) q);
       perform lagoon.save(g);
     end if;
    else
     side:=2;g.p2:=u;g.phase:='setup';g.rev:=g.rev+1;g.deadline:=clock_timestamp()+interval '30s';
     perform lagoon.save(g);
    end if;
    update lagoon.players set game=g.id,balance=balance-amount,version=version+1 where uid=u;
   end if;
  end if;
 end if;
 select * into p from lagoon.players where uid=u;
 if p.game is null then return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue); end if;
 visible:=g.phase='memory';
 -- Redact only this response copy. The stored hit is needed for scoring and removal.
 if g.shots[side]->>'hit' is not null then
   g.shots[side]:=jsonb_set(g.shots[side],'{hit}','-1'::jsonb);
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',
   (to_jsonb(g)-'p1'-'p2'-'gems'-'shots')||jsonb_build_object('side',side,'server',clock_timestamp(),
     'mine',g.gems[side],'enemy',case when visible then g.gems[3-side] else '[]'::jsonb end,
     'locked',g.shots[side] is not null,
     'shots',case when g.gold or g.phase in ('reveal','finished') then g.shots end));
end $$;
