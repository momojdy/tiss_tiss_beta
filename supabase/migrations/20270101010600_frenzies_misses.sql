-- Virtual practice only. Each resolver runs under the existing match lock.
-- strikes: consecutive by seat, match totals by seat, consecutive shared misses.
alter table practice_arena.matches add column strikes int[] not null default '{0,0,0,0,0}';
alter table rivaj.games add column strikes int[] not null default '{0,0,0,0,0}';
alter table golgol.games add column strikes int[] not null default '{0,0,0,0,0}';
alter table lagoon.games add column strikes int[] not null default '{0,0,0,0,0}';

-- true = missed, false = submitted, null = no decision owed this turn.
create function practice_arena.count_misses(c int[], a boolean, b boolean)
returns int[] language plpgsql immutable set search_path='' as $$
declare m boolean[]:=array[a,b];
begin
 c:=coalesce(c,'{0,0,0,0,0}');
 for i in 1..2 loop
  if m[i] then c[i]:=c[i]+1;c[i+2]:=c[i+2]+1;
  elsif not m[i] then c[i]:=0;end if;
 end loop;
 c[5]:=case when a and b then c[5]+1 else 0 end;
 return c;
end $$;

-- Null continues, zero refunds, otherwise pay the surviving seat.
create function practice_arena.miss_result(c int[]) returns int
language sql immutable set search_path='' as $$
 select case when c[5]>=2 or ((c[1]>=2 or c[3]>=3) and (c[2]>=2 or c[4]>=3)) then 0
  when c[1]>=2 or c[3]>=3 then 2 when c[2]>=2 or c[4]>=3 then 1 end
$$;
revoke all on function practice_arena.count_misses,practice_arena.miss_result from public,anon,authenticated;

create or replace function practice_arena.save(g practice_arena.matches) returns practice_arena.matches
language plpgsql set search_path='' as $$
begin
 update practice_arena.matches set strikes=g.strikes,b=g.b,phase=g.phase,deadline=g.deadline,rev=rev+case when g.phase=phase and phase in ('pick','draw') and g.round=round and g.deadline=deadline then 0 else 1 end,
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

create or replace function golgol.save(g golgol.games) returns void language plpgsql set search_path='' as $$
begin
 update golgol.games set strikes=g.strikes,phase=g.phase,scores=g.scores,picks=g.picks,turn=g.turn,
  ply=g.ply,history=g.history,retry=g.retry,deadline=g.deadline,winner=g.winner,reason=g.reason,p2=g.p2
 where id=g.id and phase in ('waiting','playing');
 if not found then return; end if;
 if g.phase='finished' then
  update golgol.players set balance=balance+2*g.stake
   where uid=case when g.winner=1 then g.p1 else g.p2 end and game=g.id;
 elsif g.phase='cancelled' then
  update golgol.players set balance=balance+g.stake,version=version+1 where game=g.id;
 end if;
end $$;

create or replace function rivaj.save(g rivaj.games) returns void language plpgsql set search_path='' as $$
begin
 update rivaj.games set strikes=g.strikes,opening=g.opening,phase=g.phase,pos=g.pos,stock=g.stock,walls=g.walls,turn=g.turn,
  ply=g.ply,seen=g.seen,deadline=g.deadline,winner=g.winner,reason=g.reason,p2=g.p2
 where id=g.id and phase in ('waiting','playing');
 if not found then return; end if;
 if g.phase='finished' then
  update rivaj.players set balance=balance+2*g.stake
   where uid=case when g.winner=1 then g.p1 else g.p2 end and game=g.id;
 elsif g.phase='cancelled' then
  update rivaj.players set balance=balance+g.stake,game=null,version=version+1 where game=g.id and uid in (g.p1,g.p2);
 end if;
end $$;

create or replace function lagoon.save(g lagoon.games) returns void language plpgsql set search_path='' as $$
begin
 update lagoon.games set strikes=g.strikes,retried=g.retried,phase=g.phase,deadline=g.deadline,p2=g.p2,rev=g.rev,round_no=g.round_no,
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

create or replace function practice_arena.flick(g practice_arena.matches,p int,dx int,dy int)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare magnitude float8; travel float8; ticks int; x float8[];y float8[];vx float8[]:=array_fill(0::float8,array[6]);vy float8[]:=vx;
 r float8;d float8;nx float8;ny float8;imp float8;v float8;moving boolean;
 frames jsonb:='[]';scale float8:=(array[1,.85,.68,.5])[1+(g.round-1)/3];
 after_scale float8:=scale;first_alive bool;second_alive bool;before_board jsonb:=g.board;
begin
 if p is null and dx is null and dy is null then
  frames:=jsonb_build_array(g.board);
 elsif p is null or p not between 1 and 6 or (p-1)/3+1<>g.turn or g.board->(p-1)->>0 is null
   or dx is null or dy is null or abs(dx::bigint)>100 or abs(dy::bigint)>100 or dx*dx+dy*dy not between 100 and 10201
 then raise exception 'invalid shot';end if;
 for i in 1..6 loop
  x[i]:=(g.board->(i-1)->>0)::float8;y[i]:=(g.board->(i-1)->>1)::float8;
 end loop;
 if p is not null then
  -- Keep the vector direction, including diagonal rounding, but cap its power.
  magnitude:=sqrt(dx*dx+dy*dy);
  v:=least(100,magnitude);
  travel:=case when v<=25 then 1.6*v else 40+2.4*(v-25) end;
  -- Initial center spacing is 230. Leave clearance beyond the 40-unit collision diameter.
  if g.round=1 then travel:=travel*150/220; end if;
  -- Invert the discrete stopping distance n*speed - drag*n*(n-1)/2.
  ticks:=ceil((sqrt(1+8*travel/.17)-1)/2);
  r:=(travel/ticks + .17*(ticks-1)/2)/magnitude;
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
 end if;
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

create or replace function practice_arena.kw_step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare b jsonb:=g.board;sd boolean:=(b->>'sd')::boolean;stage text:=b->>'stage';
 own int:=case when sd then 2 else 1 end; x int; prev int; dr int; idx text:=(s-1)::text;
 bombs jsonb:=b->'bombs'; path jsonb; paths jsonb:=b->'paths'; used jsonb:=b->'used';
 hit boolean[]:='{false,false}';hits int[];lead int[];distance int[];ev jsonb; next_stage text:='move';
begin
 if cmd='leave' then g.winner:=3-s;g.reason:='leave';g.phase:='finished';return g;end if;
 if g.phase='show' and clock_timestamp()>=g.deadline then
  g.round:=g.round+1;
  return practice_arena.kw_start(g,b->>'next',sd or b->>'next'='place');
 end if;
 if g.phase<>'pick' then return g;end if;
 if clock_timestamp()>=g.deadline then
  g.strikes:=practice_arena.count_misses(g.strikes,g.picks[1] is null,g.picks[2] is null);
  x:=practice_arena.miss_result(g.strikes);
  if x is not null then
   g.winner:=nullif(x,0);g.reason:='timeout';
   g.phase:=case when x=0 then 'cancelled' else 'finished' end;return g;
  end if;
  if stage<>'move' then
   g.deadline:=clock_timestamp()+interval '15 seconds';return g;
  end if;
 else
  if cmd is distinct from 'pick' or g.picks[s] is not null then return g;end if;
  if stage='place' then
   if jsonb_typeof(val) is distinct from 'array' or jsonb_array_length(val)<>3+2*own then raise exception 'invalid layout';end if;
   if (select count(distinct t) from jsonb_array_elements(val) t
       where jsonb_typeof(t)='number' and t::text~'^([0-9]|[12][0-9]|3[0-5])$')<>3+2*own
     or (select count(*) from jsonb_array_elements_text(val) t where (t::int>=18)=(s=1))<>own
   then raise exception 'invalid territory';end if;
   g.board:=jsonb_set(b,array['bombs',idx],val);g.picks[s]:=1;
  else
   if jsonb_typeof(val) is distinct from 'number' or val::text!~'^([0-9]|[12][0-9]|3[0-5])$' then raise exception 'invalid selection';end if;
   x:=val::text::int;
   if stage='parity' then
    if x not between 1 and 4 then raise exception 'invalid card';end if;
   else
    prev:=(paths->(s-1)->>-1)::int;
    dr:=(x/6-prev/6)*(2*s-3);
    if (prev=-1 and x/6<>case when s=1 then 5 else 0 end)
     or (prev<>-1 and (x=prev or abs(x%6-prev%6)>1 or dr not in (0,1)
        or (dr=0 and (used->> (s-1))::int>=3))) then raise exception 'invalid step';end if;
   end if;
   g.picks[s]:=x;
  end if;
  if g.picks[1] is null or g.picks[2] is null then return g;end if;
  g.strikes:=practice_arena.count_misses(g.strikes,false,false);
 end if;
 if stage='place' then
  g.history:=g.history||jsonb_build_array(jsonb_build_object('layout',g.board->'bombs','sd',sd));
  g.round:=g.round+1;return practice_arena.kw_start(g,'move',sd);
 elsif stage='parity' then
  g.winner:=case when (g.picks[1]+g.picks[2])%2=1 then 1 else 2 end;
  g.reason:='parity';g.phase:='finished';return g;
 end if;
 -- Both destinations are checked against the same immutable pre-turn layout.
 for i in 1..2 loop
  x:=g.picks[i];path:=paths->(i-1);prev:=(path->>-1)::int;
  if x is not null then
   if prev>=0 and prev/6=x/6 then used:=jsonb_set(used,array[(i-1)::text],to_jsonb((used->>(i-1))::int+1));end if;
   hit[i]:=(bombs->(2-i))@>to_jsonb(x) or (sd and (bombs->(i-1))@>to_jsonb(x));
   if hit[i] then
    if sd or jsonb_array_length(path)<=3 then path:='[-1]';
    else path:=(path - (-1)) - (-1);end if;
   else path:=path||to_jsonb(x);end if;
  end if;
  paths:=jsonb_set(paths,array[(i-1)::text],path);
  x:=(path->>-1)::int;
  distance[i]:=case when x=-1 then 0 when i=1 then 6-x/6 else x/6+1 end;
  hits[i]:=(b->'hits'->>(i-1))::int+hit[i]::int;
  lead[i]:=(b->'lead'->>(i-1))::int;
 end loop;
 for i in 1..2 loop
  if sd and g.picks[i] is not null and distance[i]>distance[3-i] then lead[i]:=lead[i]+1;end if;
  select coalesce(jsonb_agg(t),'[]') into path from jsonb_array_elements(bombs->(i-1)) t
   where t is distinct from to_jsonb(g.picks[3-i]) and (not sd or t is distinct from to_jsonb(g.picks[i]));
  bombs:=jsonb_set(bombs,array[(i-1)::text],path);
 end loop;
 if greatest(distance[1],distance[2])=6 then
  if distance[1]<>distance[2] then g.reason:='cross';g.winner:=case when distance[1]=6 then 1 else 2 end;
  elsif hits[1]<>hits[2] then g.reason:='hits';g.winner:=case when hits[1]<hits[2] then 1 else 2 end;
  elsif not sd then next_stage:='place';
  elsif lead[1]<>lead[2] then g.reason:='lead';g.winner:=case when lead[1]>lead[2] then 1 else 2 end;
  else next_stage:='parity';end if;
 end if;
 ev:=jsonb_build_object('from',b->'paths','to',paths,'moves',jsonb_build_array(coalesce(g.picks[1],(b#>>'{paths,0,-1}')::int),coalesce(g.picks[2],(b#>>'{paths,1,-1}')::int)),'hit',hit,'hits',hits,'lead',lead,'used',used,'sd',sd);
 g.history:=g.history||jsonb_build_array(ev||jsonb_build_object('layout',b->'bombs'));
 g.board:=b||jsonb_build_object('paths',paths,'bombs',bombs,'event',ev,'hits',hits,'lead',lead,'used',used,'next',next_stage);
 g.phase:=case when g.winner is null then 'show' else 'finished' end;
 g.deadline:=clock_timestamp()+interval '2.5s';
 return g;
end $$;

create or replace function practice_arena.step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare expired bool:=clock_timestamp()>=g.deadline; a int;b int;pick int; slots int; p int; tx float8;ty float8;mag float8;
begin
 if g.phase in ('finished','cancelled') then return g;end if;
 if g.kind='kwos' and g.phase<>'waiting' then return practice_arena.kw_step(g,s,cmd,val);end if;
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
  if g.kind='rps' then
   if g.picks[1] is null and g.picks[2] is null then
    if g.round=1 then g.round:=2;g:=practice_arena.begin_round(g);
    else g.phase:='cancelled';end if;
   else g.winner:=case when g.picks[1] is null then 2 else 1 end;end if;
   if g.winner is not null or g.phase='cancelled' then g.reason:='timeout';end if;
  else
   if g.phase in ('shoot','order') then
    g.strikes:=practice_arena.count_misses(g.strikes,case when g.turn=1 then true end,case when g.turn=2 then true end);
   else
    g.strikes:=practice_arena.count_misses(g.strikes,g.picks[1] is null,g.picks[2] is null);
   end if;
   pick:=practice_arena.miss_result(g.strikes);
   if pick is not null then
    g.winner:=nullif(pick,0);g.reason:='timeout';
    g.phase:=case when pick=0 then 'cancelled' else 'finished' end;
   elsif g.phase='shoot' then
    g:=practice_arena.flick(g,null,null,null);
   elsif g.phase in ('draw','order') then
    g.deadline:=clock_timestamp()+interval '15 seconds';
   elsif g.picks[1] is null and g.picks[2] is null then
    -- Repeat the same round, without changing odd/even or spending a scoring round.
    g:=practice_arena.begin_round(g);
   else
    pick:=case when g.picks[1] is null then 2 else 1 end;
    g.score[pick]:=g.score[pick]+1;
    g.history:=g.history||jsonb_build_array(jsonb_build_array(g.picks[1],g.picks[2],g.score));
    if g.score[pick]>=3 or (g.kind='lls' and g.round>=7 and g.score[1]<>g.score[2]) then
     g.winner:=case when g.score[1]>g.score[2] then 1 else 2 end;g.reason:='score';
    elsif g.kind='lls' and g.round>=8 then g.phase:='cancelled';g.reason:='level';
    else g.phase:='show';g.deadline:=clock_timestamp()+interval '4 seconds';end if;
   end if;
  end if;
 elsif g.phase in ('draw','pick') and cmd='pick' and g.picks[s] is null then
  slots:=case g.kind when 'rps' then 3 when 'oddEven' then 4 when 'lls' then 9 else jsonb_array_length(g.deal) end;
  pick:=(val::text)::int;
  if pick is null or pick not between 1 and slots then raise exception 'invalid pick';end if;
  g.picks[s]:=pick;a:=g.picks[1];b:=g.picks[2];
  if a is not null and b is not null then
   g.strikes:=practice_arena.count_misses(g.strikes,false,false);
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
  g.strikes[g.turn]:=0;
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
   if val->>0 is null then raise exception 'invalid shot';end if;
   g.strikes[s]:=0;
   g:=practice_arena.flick(g,(val->>0)::int,(val->>1)::int,(val->>2)::int);
  end if;
 end if;
 if cmd='leave' and g.phase not in ('waiting','cancelled','finished') and g.winner is null then
  g.winner:=3-s;g.reason:='leave';g.replay:=null;
 end if;
 if g.winner is not null then g.phase:='finished';g.reason:=coalesce(g.reason,'score');end if;
 return g;
end $$;

create or replace function practice_arena.play(kind_id text,cmd text,token bigint,match_id uuid,revision int,val jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p practice_arena.users;g practice_arena.matches;prev practice_arena.matches;
 received timestamptz;side int;amount int;revealed bool;other int;info jsonb;issue text;
begin
 if u is null or kind_id is null or kind_id not in ('bout','lls','oddEven','rps','kwos') then raise exception 'invalid seat';end if;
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
     ((cmd='pick' and prev.phase in ('draw','pick') and prev.picks[side] is null and (g.picks[side] is not null or g.kind='kwos'))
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
     if not g.bot and g.kind<>'kwos' then g.deadline:=g.deadline+interval '1 second';end if;
     g:=practice_arena.save(g);
    end if;
    update practice_arena.users set active=g.id,balance=balance-amount,version=version+1 where uid=u and kind=kind_id;
   end if;
  end if;
 end if;
 select * into p from practice_arena.users where uid=u and kind=kind_id;
 if p.active is not null then
  if g.kind='kwos' then
   info:=jsonb_build_object('strikes',g.strikes,'id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
    'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,
    'winner',g.winner,'reason',g.reason,'mine',g.picks[side],
    'other',case when g.reason='parity' then g.picks[3-side] end,
    'kw',case when jsonb_typeof(g.board)='object' then (g.board-'bombs')||jsonb_build_object(
     'own',case when g.board->>'sd'='false' then g.board->'bombs'->(side-1) else '[]'::jsonb end,
     'log',case when g.phase in ('finished','cancelled') then g.history end) end);
  else
  revealed:=g.phase in ('show','order') or g.reason in ('score','level','timeout');
  other:=case when revealed then g.picks[3-side] end;
  info:=jsonb_build_object('strikes',g.strikes,'id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
   'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,'turn',g.turn,'score',g.score,
   'winner',g.winner,'reason',g.reason,'mine',g.picks[side],'other',other,
   'board',g.board,'replay',g.replay,'history',case when g.kind<>'bout' then g.history end,
   'draw',case when g.deal is not null then jsonb_build_object('attempt',g.round-1,'count',jsonb_array_length(g.deal),
    'mine',g.picks[side]-1,'other',other-1,'mineValue',case when revealed then g.deal->(g.picks[side]-1) end,'otherValue',g.deal->(other-1)) end);
  end if;
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',info,'issue',issue);
end $$;

create or replace function golgol.resolve(g golgol.games) returns golgol.games language plpgsql set search_path='' as $$
declare shot int:=g.picks[g.turn]; defense int:=g.picks[3-g.turn]; point int;
 coverage int[][]:='{{0,1,3},{0,1,2},{1,2,5},{0,3,4},{3,4,5},{2,4,5}}';
begin
 if g.phase not in ('waiting','playing') then return g; end if;
 if clock_timestamp()<g.deadline and (shot is null or defense is null) then return g; end if;
 if g.phase='playing' then
  g.strikes:=practice_arena.count_misses(g.strikes,g.picks[1] is null,g.picks[2] is null);
  point:=practice_arena.miss_result(g.strikes);
 end if;
 if g.phase='waiting' or point=0 then
   g.phase:='cancelled'; g.reason:='refund';
 elsif point is not null then
   g.phase:='finished';g.reason:='timeout';g.winner:=point;
 elsif shot is null and defense is null then
   g.retry:=true; g.ply:=g.ply+1; g.deadline:=clock_timestamp()+interval '15 seconds';
 else
   point:=case when shot is null or shot=any(coverage[defense+1:defense+1]) then 3-g.turn else g.turn end;
   g.scores[point]:=g.scores[point]+1;
   g.history:=g.history||jsonb_build_array(jsonb_build_object('striker',g.turn,'shot',shot,'defense',defense,'point',point));
   g.ply:=g.ply+1; g.turn:=3-g.turn; g.retry:=false;
   g.picks:=array[null::int,case when g.bot then floor(random()*6)::int end];
   if g.scores[point]=3 then
     g.phase:='finished'; g.winner:=point; g.reason:='score';
   else
     -- Three seconds for the reveal followed by fifteen seconds for picks.
     g.deadline:=clock_timestamp()+interval '18 seconds';
   end if;
 end if;
 perform golgol.save(g);
 return g;
end $$;

create or replace function rivaj.expire(g rivaj.games) returns rivaj.games language plpgsql set search_path='' as $$
begin
 if g.deadline<=clock_timestamp() and g.phase in ('waiting','playing') then
  if g.phase='waiting' then g.phase:='cancelled';
  elsif g.opening ? 'values' and g.opening#>>'{values,0}'=g.opening#>>'{values,1}' then
   g.opening:=rivaj.deal((g.opening->>'attempt')::int+1,g.bot);
   g.deadline:=clock_timestamp()+interval '30 seconds';
  elsif g.opening ? 'values' and g.bot and (g.opening#>>'{values,1}')::int>(g.opening#>>'{values,0}')::int then
   g.turn:=2;g.opening:=null;g.seen:='{"76:4:2":1}';
   g:=rivaj.advance(g,rivaj.bot_move(g));
  else
   if g.opening is not null and not (g.opening ? 'values') then
    g.strikes:=practice_arena.count_misses(g.strikes,g.opening#>>'{picks,0}' is null,g.opening#>>'{picks,1}' is null);
   else
    if g.opening is not null then
     g.turn:=case when (g.opening#>>'{values,0}')::int>(g.opening#>>'{values,1}')::int then 1 else 2 end;
    end if;
    g.strikes:=practice_arena.count_misses(g.strikes,case when g.turn=1 then true end,case when g.turn=2 then true end);
   end if;
   g.winner:=practice_arena.miss_result(g.strikes);
   if g.winner is not null then
    g.phase:=case when g.winner=0 then 'cancelled' else 'finished' end;
    g.winner:=nullif(g.winner,0);g.reason:='timeout';g.opening:=null;
   elsif g.opening is not null then
    g.deadline:=clock_timestamp()+interval '15 seconds';
   else
    g.turn:=3-g.turn;g.ply:=g.ply+1;g.deadline:=clock_timestamp()+interval '30 seconds';
    if g.bot and g.turn=2 then g:=rivaj.advance(g,rivaj.bot_move(g));end if;
   end if;
  end if;
  perform rivaj.save(g);
 end if;
 return g;
end $$;

create or replace function rivaj.play(cmd text, token bigint, match_id uuid, revision int, val int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare draw_mode boolean:=cmd in ('draw_computer','draw_pair'); view_draw jsonb; picks jsonb;
 u uuid:=auth.uid(); p rivaj.players; g rivaj.games; side int; issue text; options int[]:='{}';
begin
 if u is null then raise exception 'sign_in_required'; end if;
 if draw_mode then cmd:=substr(cmd,6);end if;
 perform pg_advisory_xact_lock(72091,hashtext(u::text));
 insert into rivaj.players(uid) values(u) on conflict do nothing;
 select * into p from rivaj.players where uid=u;
 if p.game is not null then
  select * into strict g from rivaj.games where id=p.game for update;
  if u is distinct from g.p1 and u is distinct from g.p2 then raise exception 'not_participant'; end if;
  side:=case when u=g.p1 then 1 else 2 end;
  g:=rivaj.expire(g);
  if match_id=g.id then
   if cmd='ack' and g.phase='finished' then
    update rivaj.players set game=null,version=version+1 where uid=u;
   elsif cmd='cancel' and g.phase='waiting' then
    g.phase:='cancelled'; perform rivaj.save(g);
   elsif cmd='resign' and g.phase='playing' then
    g.phase:='finished'; g.winner:=3-side; g.reason:='resign';g.opening:=null; perform rivaj.save(g);
   -- The high card selects the order.
   elsif cmd='order' and g.phase='playing' and g.opening ? 'values' and val in (1,2)
     and revision= -1-(g.opening->>'attempt')::int
     and (g.opening->'values'->>(side-1))::int>(g.opening->'values'->>(2-side))::int then
    g.strikes[side]:=0;
    g.turn:=case when val=1 then side else 3-side end;
    g.opening:=null;g.seen:=jsonb_build_object('76:4:'||g.turn,1);
    if g.bot and g.turn=2 then g:=rivaj.advance(g,rivaj.bot_move(g));end if;
    g.deadline:=clock_timestamp()+interval '30 seconds';
    perform rivaj.save(g);
   elsif cmd='pick' and g.phase='playing' and g.opening is not null
         and revision= -1-(g.opening->>'attempt')::int and g.opening->'picks'->>(side-1) is null
         and val>=0 and val<(g.opening->>'count')::int then
    g.opening:=jsonb_set(g.opening,array['picks',(side-1)::text],to_jsonb(val));
    picks:=g.opening->'picks';
    if picks->>0 is not null and picks->>1 is not null then
     g.strikes:=practice_arena.count_misses(g.strikes,false,false);
     g.opening:=g.opening||jsonb_build_object('values',jsonb_build_array(
       g.opening->'deck'->((picks->>0)::int),g.opening->'deck'->((picks->>1)::int)));
     g.deadline:=clock_timestamp()+case when picks->>0=picks->>1 or
      (g.bot and (g.opening#>>'{values,1}')::int>(g.opening#>>'{values,0}')::int)
      then interval '4 seconds' else interval '15 seconds' end;
    end if;
    perform rivaj.save(g);
   elsif cmd='move' and g.opening is null and g.phase='playing' and side=g.turn and revision=g.ply then
    begin
     g:=rivaj.advance(g,val);g.strikes[side]:=0;
     if g.bot and g.phase='playing' then g:=rivaj.advance(g,rivaj.bot_move(g)); end if;
     perform rivaj.save(g);
    exception when raise_exception then
     if sqlerrm not in ('illegal_wall','illegal_move') then raise; end if;
     issue:=sqlerrm;
    end;
   end if;
  end if;
 elsif token=p.version then
  if cmd='refill' and p.balance<100000 then
   update rivaj.players set balance=least(balance+1000,100000),version=version+1 where uid=u;
  elsif cmd in ('computer','pair') then
   if val is null or val not between 1 and 100000 or val>p.balance then issue:='funds';
   else
    if cmd='pair' then
     perform pg_advisory_xact_lock(72092,val);
     select * into g from rivaj.games where phase='waiting' and stake=val and p1<>u and (opening is not null)=draw_mode
      and deadline>clock_timestamp() order by deadline limit 1 for update skip locked;
    end if;
    if g.id is null then
     insert into rivaj.games(p1,bot,stake,phase,opening,deadline) values
      (u,cmd='computer',val,case when cmd='computer' then 'playing' else 'waiting' end,
       case when draw_mode then rivaj.deal(0,cmd='computer') end,
       clock_timestamp()+case when cmd='computer' then interval '30 seconds' else interval '60 seconds' end)
      returning * into g;
     side:=1;
    else
     side:=2; g.p2:=u; g.phase:='playing'; g.deadline:=clock_timestamp()+interval '30 seconds';
     g.turn:=case when draw_mode then 1 when random()<0.5 then 1 else 2 end;
     perform rivaj.save(g);
    end if;
    update rivaj.players set game=g.id,balance=balance-val,version=version+1 where uid=u;
   end if;
  end if;
 end if;
 select * into p from rivaj.players where uid=u;
 if p.game is null then return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue); end if;
 if g.phase='playing' and g.opening is not null then
  view_draw:=jsonb_build_object('attempt',g.opening->'attempt','count',g.opening->'count',
    'mine',g.opening->'picks'->(side-1));
  if g.opening ? 'values' then
   view_draw:=view_draw||jsonb_build_object('other',g.opening->'picks'->(2-side),
     'mineValue',g.opening->'values'->(side-1),'otherValue',g.opening->'values'->(2-side));
  end if;
 elsif g.phase='playing' and side=g.turn then options:=rivaj.moves(g.pos[side],g.pos[3-side],g.walls); end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue,'game',
  (to_jsonb(g)-'opening'-'p1'-'p2'-'seen')||jsonb_build_object('draw',view_draw,'side',side,'options',options,'server',clock_timestamp()));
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
  -- Only initial placement and the golden layout are mandatory.
  if (g.gold or g.round_no=1) and (left_ms<=0 or (g.ready[1] and g.ready[2])) then
   g.strikes:=practice_arena.count_misses(g.strikes,not g.ready[1],not g.ready[2]);
   g.winner:=practice_arena.miss_result(g.strikes);
   if g.winner is not null then g.reason:='timeout';
   elsif not (g.ready[1] and g.ready[2]) then
    g.deadline:=n+interval '15 seconds';
   end if;
  end if;
  if (g.ready[1] and g.ready[2]) or (left_ms<=0 and not g.gold and g.round_no<>1) then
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
    g.strikes:=practice_arena.count_misses(g.strikes,
     g.misses[1]=0 and g.shots[1] is null,not g.bot and g.misses[2]=0 and g.shots[2] is null);
    g.winner:=practice_arena.miss_result(g.strikes);
    if g.winner is not null then g.reason:='timeout';
    elsif g.strikes[1]>0 or g.strikes[2]>0 then
     g.deadline:=n+interval '45s';g.rev:=g.rev+1;
     g.shots:='{NULL,NULL}';g.misses:='{0,0}';g.defense:='{0,0}';g.charges:='{false,false}';
    else
    g.winner:=case when abs(g.totals[1]-g.totals[2])<=100 then 0 when g.totals[1]<g.totals[2] then 1 else 2 end;
    g.reason:='limit';end if;
   end if;
  elsif left_ms<=0 or (g.shots[1] is not null and g.shots[2] is not null and
    (not g.bot or elapsed>=(g.shots[2]->>'time')::int-(g.shots[2]->>'travel')::int)) then
   g.strikes:=practice_arena.count_misses(g.strikes,g.shots[1] is null,g.shots[2] is null);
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
  g.winner:=practice_arena.miss_result(g.strikes);
  if g.winner is not null then g.reason:='timeout';
  elsif g.strikes[5]>0 then
   -- No shots. Repeat without consuming a scoring round.
   g.phase:='memory';g.deadline:=n+interval '6s';g.rev:=g.rev+1;return g;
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
 if cmd='resign' and g.winner is null and old_phase<>'waiting' then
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
