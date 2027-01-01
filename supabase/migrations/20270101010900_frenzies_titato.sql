-- Titato shares the practice ledger, participant locks, miss counter and expiry worker.
alter table practice_arena.matches drop constraint matches_kind_check,
 add constraint matches_kind_check check(kind in ('rps','oddEven','lls','bout','kwos','titato'));

-- Board indices are zero-based here. Gold can start a line, never extend one.
create function practice_arena.titato_score(cells jsonb,mark int) returns int
language sql immutable strict set search_path='' as $$
 select count(*)::int from generate_series(0,24) i
 cross join (values (1,0),(0,1),(1,1),(-1,1)) d(dx,dy)
 where i%5+2*dx between 0 and 4 and i/5+2*dy<5
 and (cells->>i)::int in (mark,3)
 and (cells->>(i+dx+5*dy))::int=mark
 and (cells->>(i+2*dx+10*dy))::int=mark
$$;

create function practice_arena.titato_begin(g practice_arena.matches)
returns practice_arena.matches language plpgsql set search_path='' as $$
begin
 if g.round=1 then g.board:=to_jsonb(array_fill(0,array[25]));end if;
 g.phase:='pick';
 g.deadline:=clock_timestamp()+interval '15 seconds';
 g.picks:=array[null::int,null::int];
 -- Lock the computer's choice before accepting input from the device.
 if g.bot then
  g.picks[2]:=(select i from generate_series(1,case when g.round=13 then 2 else 25 end) i
   where g.round=13 or g.board->>(i-1)='0' order by random() limit 1);
 end if;
 return g;
end $$;

create function practice_arena.titato_step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare expired boolean:=clock_timestamp()>=g.deadline; p int; a int; b int;
begin
 if cmd='leave' and (g.phase='show' or not expired) then g.winner:=3-s;g.reason:='leave';g.phase:='finished';return g;end if;
 if g.phase='show' then
  if expired then
   g.round:=least(13,g.round+1);
   return practice_arena.titato_begin(g);
  end if;
  return g;
 end if;
 if not expired then
  if cmd is distinct from 'pick' or g.picks[s] is not null or val is null
     or jsonb_typeof(val)<>'number' or val::text !~ '^([1-9]|1[0-9]|2[0-5])$' then return g;end if;
  p:=val::text::int;
  if (g.round=13 and p>2) or (g.round<13 and g.board->>(p-1)<>'0') then return g;end if;
  g.picks[s]:=p;
  if array_position(g.picks,null) is not null then return g;end if;
 end if;
 a:=g.picks[1]; b:=g.picks[2];
 g.strikes:=practice_arena.count_misses(g.strikes,a is null,b is null);
 p:=practice_arena.miss_result(g.strikes);
 if p is not null then
  g.winner:=nullif(p,0);g.reason:='timeout';
  g.phase:=case when p=0 then 'cancelled' else 'finished' end;
  return g;
 end if;
 if g.round=13 then
  if a is null or b is null then
   -- Discard an incomplete showdown without exposing the submitted choice.
   g.phase:='show';g.picks:=array[null::int,null::int];
   g.deadline:=clock_timestamp()+interval '1.5 seconds';return g;
  end if;
  g.winner:=case when a=b then 1 else 2 end;g.reason:='last_line';
 else
  if a=b then g.board:=jsonb_set(g.board,array[(a-1)::text],'3');
  else
   if a is not null then g.board:=jsonb_set(g.board,array[(a-1)::text],'1');end if;
   if b is not null then g.board:=jsonb_set(g.board,array[(b-1)::text],'2');end if;
  end if;
  g.score:=array[practice_arena.titato_score(g.board,1),practice_arena.titato_score(g.board,2)];
  if g.round>=8 and g.score[1]<>g.score[2] then
   g.winner:=case when g.score[1]>g.score[2] then 1 else 2 end;g.reason:='score';
  end if;
 end if;
 g.history:=g.history||jsonb_build_array(jsonb_build_array(a,b,g.score));
 g.phase:=case when g.winner is null then 'show' else 'finished' end;
 g.deadline:=clock_timestamp()+interval '1.5 seconds';
 return g;
end $$;
revoke all on function practice_arena.titato_score(jsonb,int),
 practice_arena.titato_begin(practice_arena.matches),
 practice_arena.titato_step(practice_arena.matches,int,text,jsonb) from public,anon,authenticated;

create or replace function practice_arena.begin_round(g practice_arena.matches)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare slots int:=case g.kind when 'rps' then 3 when 'oddEven' then 4 when 'lls' then 9 else least(14,5+2*(g.round-1)) end;
begin
 if g.kind='titato' then return practice_arena.titato_begin(g);end if;
 if g.kind='kwos' then return practice_arena.kw_start(g,'place',false);end if;
 g.phase:=case when g.kind='bout' then 'draw' else 'pick' end;
 g.deadline:=clock_timestamp()+make_interval(secs=>case g.kind when 'rps' then case when g.round=1 then 90 else 60 end when 'oddEven' then 8 when 'lls' then 15 else 30 end);
 if g.kind='bout' then g.deal:=(select jsonb_agg(i order by random()) from generate_series(1,slots) i);end if;
 -- The practice opponent commits before the human, using the same choices.
 g.picks:=array[null::int,case when g.bot then 1+floor(random()*slots)::int end];
 return g;
end $$;

create or replace function practice_arena.step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare expired bool:=clock_timestamp()>=g.deadline; a int;b int;pick int; slots int; p int; tx float8;ty float8;mag float8;
begin
 if g.phase in ('finished','cancelled') then return g;end if;
 if g.kind='titato' and g.phase<>'waiting' then return practice_arena.titato_step(g,s,cmd,val);end if;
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
 if u is null or kind_id is null or kind_id not in ('bout','lls','oddEven','rps','kwos','titato') then raise exception 'invalid seat';end if;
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
     if not g.bot and g.kind not in ('kwos','titato') then g.deadline:=g.deadline+interval '1 second';end if;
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
  revealed:=g.phase in ('show','order') or g.reason in ('score','level','timeout','last_line');
  other:=case when revealed then g.picks[3-side] end;
  info:=jsonb_build_object('strikes',g.strikes,'id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
   'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,'turn',g.turn,'score',g.score,
   'winner',g.winner,'reason',g.reason,'mine',g.picks[side],'other',other,
   'board',case when g.kind<>'titato' then g.board end,
   'tiles',case when g.kind='titato' and g.phase<>'waiting' and jsonb_array_length(g.board)=25 then g.board end,'replay',g.replay,'history',case when g.kind<>'bout' then g.history end,
   'draw',case when g.deal is not null then jsonb_build_object('attempt',g.round-1,'count',jsonb_array_length(g.deal),
    'mine',g.picks[side]-1,'other',other-1,'mineValue',case when revealed then g.deal->(g.picks[side]-1) end,'otherValue',g.deal->(other-1)) end);
  end if;
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',info,'issue',issue);
end $$;
