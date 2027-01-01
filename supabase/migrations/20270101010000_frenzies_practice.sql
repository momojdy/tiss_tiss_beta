-- Practice only. No cash accounts, rewards or paid entry points.
create schema practice_arena;
revoke all on schema practice_arena from public,anon,authenticated;
create table practice_arena.matches(
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('rps','oddEven','lls','bout')),
 a uuid not null,b uuid,bot boolean not null,stake int not null check(stake between 1 and 100000),
 phase text not null default 'waiting',deadline timestamptz not null,
 rev int not null default 0, round int not null default 1,turn int not null default 1,
 score int[] not null default '{0,0}',picks int[] default '{NULL,NULL}',deal jsonb,
 board jsonb default '[[65,315],[150,315],[235,315],[65,85],[150,85],[235,85]]',
 replay jsonb, history jsonb default '[]',reason text,winner int check(winner in (1,2)),
 check(a<>b),check((phase='finished')=(winner is not null)));
create table practice_arena.users(
 uid uuid,kind text,balance bigint not null default 1000 check(balance>=0),version bigint not null default 0,
 active uuid references practice_arena.matches,primary key(uid,kind));
-- Private timing evidence for later manual review. Never use response speed alone to ban anyone.
create table practice_arena.actions(
 match_id uuid references practice_arena.matches(id) on delete cascade, revision int,
 side int check(side in (1,2)), action text, received_at timestamptz not null, deadline timestamptz,
 primary key(match_id,revision,side,action));
alter table practice_arena.actions enable row level security;
alter table practice_arena.matches enable row level security;
alter table practice_arena.users enable row level security;
create index arena_due on practice_arena.matches(deadline) where phase not in ('finished','cancelled');
create index arena_pair on practice_arena.matches(kind,stake,deadline) where phase='waiting';
create index arena_active on practice_arena.users(active);
revoke all on all tables in schema practice_arena from public,anon,authenticated;

-- Coordinates are shared across all screen sizes. Integrate at 60 Hz, record at 30 Hz.
-- Substeps never exceed 11 units. Transfer the normal component of approaching velocities.
create function practice_arena.flick(g practice_arena.matches,p int,dx int,dy int)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare x float8[];y float8[];vx float8[]:=array_fill(0::float8,array[6]);vy float8[]:=vx;
 r float8;d float8;nx float8;ny float8;imp float8;v float8;moving boolean;
 frames jsonb:='[]';scale float8:=(array[1,.85,.68,.5])[1+(g.round-1)/3];
 after_scale float8:=scale;first_alive bool;second_alive bool;before_board jsonb:=g.board;
begin
 if p is null or p not between 1 and 6 or (p-1)/3+1<>g.turn or g.board->(p-1)->>0 is null
   or dx is null or dy is null or abs(dx::bigint)>100 or abs(dy::bigint)>100 or dx*dx+dy*dy not between 100 and 10201
 then raise exception 'invalid shot';end if;
 for i in 1..6 loop
  x[i]:=(g.board->(i-1)->>0)::float8;y[i]:=(g.board->(i-1)->>1)::float8;
 end loop;
 -- Limit opening velocity identically for either starting seat.
 r:=case when g.round=1 then .082 else .092 end;
 vx[p]:=dx*r;vy[p]:=dy*r;
 for tick in 1..150 loop
  moving:=false;
  for i in 1..6 loop
   if x[i] is null then continue;end if;
   x[i]:=x[i]+vx[i];y[i]:=y[i]+vy[i];
  end loop;
  for pass in 1..3 loop
   for i in 1..5 loop
    if x[i] is null then continue;end if;
    for j in i+1..6 loop
     if x[j] is null then continue;end if;
     nx:=x[j]-x[i];ny:=y[j]-y[i];d:=sqrt(nx*nx+ny*ny);
     if d>=40 or d=0 then continue;end if;
     nx:=nx/d;ny:=ny/d;r:=(40-d)/2;
     x[i]:=x[i]-nx*r;x[j]:=x[j]+nx*r;y[i]:=y[i]-ny*r;y[j]:=y[j]+ny*r;
     imp:=.96*((vx[i]-vx[j])*nx+(vy[i]-vy[j])*ny);
     if imp>0 then
      vx[i]:=vx[i]-imp*nx;vy[i]:=vy[i]-imp*ny;
      vx[j]:=vx[j]+imp*nx;vy[j]:=vy[j]+imp*ny;
     end if;
    end loop;
   end loop;
  end loop;
  for i in 1..6 loop
   if x[i] is null then continue;end if;
   if abs(x[i]-150)>150*scale or abs(y[i]-200)>200*scale then x[i]:=null;y[i]:=null;continue;end if;
   v:=sqrt(vx[i]^2+vy[i]^2);
   if v>.17 then moving:=true;vx[i]:=vx[i]*(1-.17/v);vy[i]:=vy[i]*(1-.17/v);
   else vx[i]:=0;vy[i]:=0;end if;
  end loop;
  if tick%2=0 or not moving then
   select jsonb_agg(case when x[k] is not null then jsonb_build_array(round(x[k]::numeric,3),round(y[k]::numeric,3)) end order by k)
   into g.board from generate_series(1,6) k;
   frames:=frames||jsonb_build_array(g.board);
  end if;
  exit when not moving;
 end loop;
 -- Always settle the shot before evaluating a collapse.
 for stage in 1..2 loop
  if stage=2 then
   if g.round%3<>0 then exit;end if;
   after_scale:=(array[1,.85,.68,.5,0])[1+g.round/3];
   for i in 1..6 loop
    if (case when g.round=12 then (x[i]-150)^2+(y[i]-200)^2>16^2
       else abs(x[i]-150)>150*after_scale or abs(y[i]-200)>200*after_scale end) then
     x[i]:=null;g.board:=jsonb_set(g.board,array[(i-1)::text],'null');
    end if;
   end loop;
  end if;
  first_alive:=coalesce(x[1],x[2],x[3]) is not null;
  second_alive:=coalesce(x[4],x[5],x[6]) is not null;
  if not first_alive or not second_alive then
   g.winner:=case when first_alive then 1 when second_alive then 2 else 3-g.turn end;
   g.reason:=case when not(first_alive or second_alive) then 'both' when stage=1 then 'out' when g.round=12 then 'stand' else 'collapse' end;
   exit;
  end if;
 end loop;
 g.replay:=jsonb_build_object('start',before_board,'frames',frames,'scale',scale,'after',after_scale,'shot',g.round,'side',g.turn);
 g.history:=g.history||jsonb_build_array(jsonb_build_array(g.turn,p,dx,dy,g.board));
 g.phase:=case when g.winner is null then 'flight' else 'finished' end;
 g.deadline:=clock_timestamp()+interval '4 seconds';
 return g;
end $$;

create function practice_arena.begin_round(g practice_arena.matches)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare slots int:=case g.kind when 'rps' then 3 when 'oddEven' then 4 when 'lls' then 9 else least(14,5+2*(g.round-1)) end;
begin
 g.phase:=case when g.kind='bout' then 'draw' else 'pick' end;
 g.deadline:=clock_timestamp()+make_interval(secs=>case g.kind when 'rps' then case when g.round=1 then 90 else 60 end when 'oddEven' then 8 when 'lls' then 15 else 30 end);
 if g.kind='bout' then g.deal:=(select jsonb_agg(i order by random()) from generate_series(1,slots) i);end if;
 -- The practice opponent commits before the human, using the same choices.
 g.picks:=array[null::int,case when g.bot then 1+floor(random()*slots)::int end];
 return g;
end $$;

create function practice_arena.step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare expired bool:=clock_timestamp()>=g.deadline; a int;b int;pick int; slots int; p int; tx float8;ty float8;mag float8;
begin
 if g.phase in ('finished','cancelled') then return g;end if;
 if g.phase='waiting' then
  if expired or cmd='cancel' then g.phase:='cancelled';g.reason:='waiting';end if;
 elsif g.phase in ('show','flight') then
  if expired then
   if g.phase='show' then g.round:=g.round+1;g:=practice_arena.begin_round(g);
   else
    g.round:=g.round+1;g.turn:=3-g.turn;g.phase:='shoot';g.replay:=null;
    g.deadline:=clock_timestamp()+interval '15 seconds';
   end if;
  end if;
 elsif expired and not (g.bot and g.turn=2 and g.phase in ('order','shoot')) then
  if g.phase in ('shoot','order') then g.winner:=3-g.turn;
  elsif g.picks[1] is null and g.picks[2] is null then
   if g.kind='rps' and g.round=1 then g.round:=2;g:=practice_arena.begin_round(g);
   else g.phase:='cancelled';end if;
  elsif g.kind='oddEven' then
   pick:=case when g.picks[1] is null then 2 else 1 end;
   g.score[pick]:=g.score[pick]+1;
   if g.score[pick]=3 then g.winner:=pick;
   else g.phase:='show';g.deadline:=clock_timestamp()+interval '4 seconds';end if;
  else g.winner:=case when g.picks[1] is null then 2 else 1 end;end if;
  if g.winner is not null or g.phase='cancelled' then g.reason:='timeout';end if;
 elsif g.phase in ('draw','pick') and cmd='pick' and g.picks[s] is null then
  slots:=case g.kind when 'rps' then 3 when 'oddEven' then 4 when 'lls' then 9 else jsonb_array_length(g.deal) end;
  pick:=(val::text)::int;
  if pick is null or pick not between 1 and slots then raise exception 'invalid pick';end if;
  g.picks[s]:=pick;a:=g.picks[1];b:=g.picks[2];
  if a is not null and b is not null then
   g.phase:='show';g.deadline:=clock_timestamp()+interval '5 seconds';
   if g.kind='bout' then
    if a<>b then
     g.turn:=case when (g.deal->>(a-1))::int>(g.deal->>(b-1))::int then 1 else 2 end;
     g.phase:='order';g.deadline:=clock_timestamp()+interval '15 seconds';
    end if;
   elsif g.kind='rps' then
    if a<>b then g.winner:=case when (a-b+3)%3=1 then 1 else 2 end;
    elsif g.round>=2 then g.phase:='cancelled';g.reason:='level';end if;
   elsif g.kind='oddEven' then
    pick:=case when (a+b)%2=1 then 1 else 2 end;
    g.score[pick]:=g.score[pick]+1;
    if g.score[pick]=3 then g.winner:=pick;end if;
   else
    -- Each player commits one loading lane and one lock in one private input.
    if (a-1)/3<>(b-1)%3 then g.score[1]:=g.score[1]+1;end if;
    if (b-1)/3<>(a-1)%3 then g.score[2]:=g.score[2]+1;end if;
    if greatest(g.score[1],g.score[2])>=3 or g.round>=7 then
     if g.score[1]<>g.score[2] then g.winner:=case when g.score[1]>g.score[2] then 1 else 2 end;
     elsif g.round>=8 or (g.history->-1->2->>0)::int>=3 then g.phase:='cancelled';g.reason:='level';end if;
    end if;
   end if;
   g.history:=g.history||jsonb_build_array(jsonb_build_array(a,b,g.score));
  end if;
 elsif g.phase='order' and ((s=g.turn and cmd='order') or (g.bot and g.turn=2 and clock_timestamp()>g.deadline-interval '12s')) then
  pick:=case when g.bot and g.turn=2 then 1 else val::text::int end;
  if pick is null or pick not in (1,2) then raise exception 'invalid order';end if;
  if pick=2 then g.turn:=3-g.turn;end if;
  g.phase:='shoot';g.round:=1;g.deal:=null;g.picks:='{NULL,NULL}';g.deadline:=clock_timestamp()+interval '15s';
 elsif g.phase='shoot' then
  if g.bot and g.turn=2 and clock_timestamp()>=g.deadline-interval '13s' then
   -- A simple nearest-target shot, with no search or access to future inputs.
   select i,(g.board->(j-1)->>0)::float8-(g.board->(i-1)->>0)::float8,
      (g.board->(j-1)->>1)::float8-(g.board->(i-1)->>1)::float8 into p,tx,ty
   from generate_series(4,6) i cross join generate_series(1,3) j
   where g.board->(i-1)->>0 is not null and g.board->(j-1)->>0 is not null
   order by abs((g.board->(i-1)->>0)::float8-(g.board->(j-1)->>0)::float8),i,j limit 1;
   mag:=sqrt(tx^2+ty^2);
   g:=practice_arena.flick(g,p,round(94*tx/mag)::int,round(94*ty/mag)::int);
  elsif cmd='shoot' and s=g.turn then
   g:=practice_arena.flick(g,(val->>0)::int,(val->>1)::int,(val->>2)::int);
  end if;
 end if;
 if cmd='leave' and g.phase not in ('waiting','cancelled','finished') and g.winner is null then
  g.winner:=3-s;g.reason:='leave';g.replay:=null;
 end if;
 if g.winner is not null then g.phase:='finished';g.reason:=coalesce(g.reason,'score');end if;
 return g;
end $$;

-- Caller holds the match lock. Terminal writes and refunds share the same transaction.
create function practice_arena.save(g practice_arena.matches) returns practice_arena.matches
language plpgsql set search_path='' as $$
begin
 update practice_arena.matches set b=g.b,phase=g.phase,deadline=g.deadline,rev=rev+case when g.phase=phase and phase in ('pick','draw') and g.round=round then 0 else 1 end,
 round=g.round,turn=g.turn,score=g.score,picks=g.picks,deal=g.deal,board=g.board,replay=g.replay,
 history=g.history,reason=g.reason,winner=g.winner where id=g.id and rev=g.rev
 and phase not in ('finished','cancelled') returning rev into g.rev;
 if not found then raise exception 'stale match';end if;
 if g.phase in ('cancelled','finished') then
  update practice_arena.users set balance=balance+case when g.phase='cancelled' then g.stake
   when uid=case when g.winner=1 then g.a else g.b end then 2*g.stake else 0 end
   where active=g.id;
 end if;
 return g;
end $$;

create function practice_arena.play(kind_id text,cmd text,token bigint,match_id uuid,revision int,val jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p practice_arena.users;g practice_arena.matches;prev practice_arena.matches;
 received timestamptz;side int;amount int;revealed bool;other int;info jsonb;issue text;
begin
 if u is null or kind_id is null or kind_id not in ('bout','lls','oddEven','rps') then raise exception 'invalid seat';end if;
 perform pg_advisory_xact_lock(87641,hashtext(u::text||kind_id));
 insert into practice_arena.users(uid,kind) values(u,kind_id) on conflict do nothing;
 select * into strict p from practice_arena.users where uid=u and kind=kind_id;
 if p.active is not null then
  select * into strict g from practice_arena.matches where id=p.active for update;
  if g.kind<>kind_id or (g.a<>u and g.b is distinct from u) then raise exception 'invalid match';end if;
  side:=case when g.a=u then 1 else 2 end;
  if match_id=g.id and revision=g.rev and cmd='ack' and g.phase in ('finished','cancelled') then
   update practice_arena.users set active=null,version=version+1 where uid=u and kind=kind_id;
  else
   prev:=g;received:=clock_timestamp();
   g:=practice_arena.step(g,side,case when match_id=g.id and revision=g.rev then cmd else 'sync' end,val);
   if prev is distinct from g then
    if match_id=prev.id and revision=prev.rev and received<prev.deadline and
     ((cmd='pick' and prev.phase in ('draw','pick') and prev.picks[side] is null and g.picks[side] is not null)
      or (cmd='order' and prev.phase='order' and side=prev.turn and g.phase='shoot')
      or (cmd='shoot' and prev.phase='shoot' and side=prev.turn and g.replay is not null)) then
      insert into practice_arena.actions values(prev.id,prev.rev,side,cmd,received,prev.deadline);
    end if;
    g:=practice_arena.save(g);
   end if;
  end if;
 elsif token=p.version then
  if cmd='refill' and p.balance<100000 then
   update practice_arena.users set balance=least(100000,balance+1000),version=version+1 where uid=u and kind=kind_id;
  elsif cmd in ('pair','computer') then
   amount:=val::text::int;
   if amount is null or amount not between 1 and 100000 or amount>p.balance then issue:='funds';
   else
    if cmd='pair' then
     perform pg_advisory_xact_lock(87642,hashtext(kind_id||amount::text));
     select * into g from practice_arena.matches where phase='waiting' and kind=kind_id and stake=amount and a<>u
     and deadline>clock_timestamp() order by deadline limit 1 for update skip locked;
    end if;
    if g.id is null then
     insert into practice_arena.matches(a,bot,stake,kind,deadline) values(u,cmd='computer',amount,kind_id,clock_timestamp()+interval '60s') returning * into g;
     side:=1;
    else g.b:=u;side:=2;end if;
    if g.bot or side=2 then
     g:=practice_arena.begin_round(g);
     if not g.bot then g.deadline:=g.deadline+interval '1 second';end if;
     g:=practice_arena.save(g);
    end if;
    update practice_arena.users set active=g.id,balance=balance-amount,version=version+1 where uid=u and kind=kind_id;
   end if;
  end if;
 end if;
 select * into p from practice_arena.users where uid=u and kind=kind_id;
 if p.active is not null then
  revealed:=g.phase in ('show','order') or g.reason in ('score','level','timeout');
  other:=case when revealed then g.picks[3-side] end;
  info:=jsonb_build_object('id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
   'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,'turn',g.turn,'score',g.score,
   'winner',g.winner,'reason',g.reason,'mine',g.picks[side],'other',other,
   'board',g.board,'replay',g.replay,'history',case when g.kind<>'bout' then g.history end,
   'draw',case when g.deal is not null then jsonb_build_object('attempt',g.round-1,'count',jsonb_array_length(g.deal),
    'mine',g.picks[side]-1,'other',other-1,'mineValue',case when revealed then g.deal->(g.picks[side]-1) end,'otherValue',g.deal->(other-1)) end);
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',info,'issue',issue);
end $$;

create function practice_arena.sweep() returns void language plpgsql set search_path='' as $$
declare g practice_arena.matches;old_g practice_arena.matches;
begin
 for g in select * from practice_arena.matches where phase not in ('finished','cancelled')
 and (deadline<=clock_timestamp() or (bot and turn=2 and phase in ('order','shoot') and deadline<clock_timestamp()+interval '12s'))
 order by deadline limit 100 for update skip locked loop
  old_g:=g;
  g:=practice_arena.step(g,1,'sync',null);
  if g is distinct from old_g then perform practice_arena.save(g);end if;
 end loop;
end $$;
revoke all on all functions in schema practice_arena from public,anon,authenticated;
grant usage on schema practice_arena to authenticated;
grant execute on function practice_arena.play to authenticated;
create function public.frenzies_practice(kind_id text,cmd text,token bigint,match_id uuid,revision int,val jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select practice_arena.play(kind_id,cmd,token,match_id,revision,val)
$$;
revoke all on function public.frenzies_practice from public,anon;
grant execute on function public.frenzies_practice to authenticated;
select cron.schedule('frenzies_arena_deadlines','5 seconds','select practice_arena.sweep()');
