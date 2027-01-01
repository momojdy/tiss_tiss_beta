-- Kwòs uses the existing locked virtual accounts. Never expose the raw board or
-- history while a match is live. Tile IDs are 0..35, row major from seat one's view.
alter table practice_arena.matches drop constraint matches_kind_check,
 add constraint matches_kind_check check(kind in ('rps','oddEven','lls','bout','kwos'));

create function practice_arena.kw_start(g practice_arena.matches,stage text,sd boolean)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare b jsonb:=g.board; p int; lane int; layout jsonb; n int:=case when sd then 2 else 1 end;
begin
 if stage='place' then
  b:='{"paths":[[-1],[-1]],"bombs":[[],[]],"hits":[0,0],"lead":[0,0],"used":[0,0],"event":null}';
 end if;
 b:=b||jsonb_build_object('stage',stage,'sd',sd);
 g.phase:='pick';g.picks:='{NULL,NULL}';
 if g.bot then
  -- Commit using only the computer's own position, before the player's input.
  if stage='place' then
   select jsonb_agg(tile) into layout from
     ((select tile from generate_series(0,17) tile order by random() limit n)
      union all (select tile from generate_series(18,35) tile order by random() limit 3+n)) q;
   b:=jsonb_set(b,'{bombs,1}',layout);g.picks[2]:=1;
  elsif stage='parity' then g.picks[2]:=1+floor(random()*4)::int;
  else
   p:=(b#>>'{paths,1,-1}')::int;
   lane:=case when p=-1 then floor(random()*6)::int else greatest(0,least(5,p%6+floor(random()*3)::int-1)) end;
   g.picks[2]:=case when p=-1 then lane else (p/6+1)*6+lane end;
  end if;
 end if;
 g.board:=b;
 g.deadline:=clock_timestamp()+case when stage='place' then interval '20s' else interval '8s' end;
 return g;
end $$;

create function practice_arena.kw_step(g practice_arena.matches,s int,cmd text,val jsonb)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare b jsonb:=g.board;sd boolean:=(b->>'sd')::boolean;stage text:=b->>'stage';
 own int:=case when sd then 2 else 1 end; x int; prev int; dr int; idx text:=(s-1)::text;
 bombs jsonb:=b->'bombs'; path jsonb; paths jsonb:=b->'paths'; used jsonb:=b->'used';
 hit boolean[]:='{false,false}';hits int[];lead int[];distance int[];ev jsonb; next_stage text:='move';
begin
 if g.phase='show' and clock_timestamp()>=g.deadline then
  g.round:=g.round+1;
  return practice_arena.kw_start(g,b->>'next',sd or b->>'next'='place');
 end if;
 if g.phase='pick' and clock_timestamp()>=g.deadline then
  g.reason:='timeout';
  if g.picks[1] is null and g.picks[2] is null then g.phase:='cancelled';
  else g.winner:=case when g.picks[1] is null then 2 else 1 end;g.phase:='finished';end if;
  return g;
 end if;
 if cmd='leave' then g.winner:=3-s;g.reason:='leave';g.phase:='finished';return g;end if;
 if g.phase<>'pick' or cmd is distinct from 'pick' or g.picks[s] is not null then return g;end if;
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
  if prev>=0 and prev/6=x/6 then used:=jsonb_set(used,array[(i-1)::text],to_jsonb((used->>(i-1))::int+1));end if;
  hit[i]:=(bombs->(2-i))@>to_jsonb(x) or (sd and (bombs->(i-1))@>to_jsonb(x));
  if hit[i] then
   if sd or jsonb_array_length(path)<=3 then path:='[-1]';
   else path:=(path - (-1)) - (-1);end if;
  else path:=path||to_jsonb(x);end if;
  paths:=jsonb_set(paths,array[(i-1)::text],path);
  x:=(path->>-1)::int;
  distance[i]:=case when x=-1 then 0 when i=1 then 6-x/6 else x/6+1 end;
  hits[i]:=(b->'hits'->>(i-1))::int+hit[i]::int;
  lead[i]:=(b->'lead'->>(i-1))::int;
 end loop;
 for i in 1..2 loop
  if sd and distance[i]>distance[3-i] then lead[i]:=lead[i]+1;end if;
  select coalesce(jsonb_agg(t),'[]') into path from jsonb_array_elements(bombs->(i-1)) t
   where t<>to_jsonb(g.picks[3-i]) and (not sd or t<>to_jsonb(g.picks[i]));
  bombs:=jsonb_set(bombs,array[(i-1)::text],path);
 end loop;
 if greatest(distance[1],distance[2])=6 then
  if distance[1]<>distance[2] then g.reason:='cross';g.winner:=case when distance[1]=6 then 1 else 2 end;
  elsif hits[1]<>hits[2] then g.reason:='hits';g.winner:=case when hits[1]<hits[2] then 1 else 2 end;
  elsif not sd then next_stage:='place';
  elsif lead[1]<>lead[2] then g.reason:='lead';g.winner:=case when lead[1]>lead[2] then 1 else 2 end;
  else next_stage:='parity';end if;
 end if;
 ev:=jsonb_build_object('from',b->'paths','to',paths,'moves',g.picks,'hit',hit,'hits',hits,'lead',lead,'used',used,'sd',sd);
 g.history:=g.history||jsonb_build_array(ev||jsonb_build_object('layout',b->'bombs'));
 g.board:=b||jsonb_build_object('paths',paths,'bombs',bombs,'event',ev,'hits',hits,'lead',lead,'used',used,'next',next_stage);
 g.phase:=case when g.winner is null then 'show' else 'finished' end;
 g.deadline:=clock_timestamp()+interval '2.5s';
 return g;
end $$;
revoke all on function practice_arena.kw_step, practice_arena.kw_start from public,anon,authenticated;
-- Arena dispatch and seat-specific projections. Existing virtual settlement stays shared.
create or replace function practice_arena.begin_round(g practice_arena.matches)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare slots int:=case g.kind when 'rps' then 3 when 'oddEven' then 4 when 'lls' then 9 else least(14,5+2*(g.round-1)) end;
begin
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
   info:=jsonb_build_object('id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
    'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,
    'winner',g.winner,'reason',g.reason,'mine',g.picks[side],
    'other',case when g.reason='parity' then g.picks[3-side] end,
    'kw',case when jsonb_typeof(g.board)='object' then (g.board-'bombs')||jsonb_build_object(
     'own',case when g.board->>'sd'='false' then g.board->'bombs'->(side-1) else '[]'::jsonb end,
     'log',case when g.phase in ('finished','cancelled') then g.history end) end);
  else
  revealed:=g.phase in ('show','order') or g.reason in ('score','level','timeout');
  other:=case when revealed then g.picks[3-side] end;
  info:=jsonb_build_object('id',g.id,'phase',g.phase,'rev',g.rev,'bot',g.bot,'stake',g.stake,'round',g.round,
   'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp()))),'side',side,'turn',g.turn,'score',g.score,
   'winner',g.winner,'reason',g.reason,'mine',g.picks[side],'other',other,
   'board',g.board,'replay',g.replay,'history',case when g.kind<>'bout' then g.history end,
   'draw',case when g.deal is not null then jsonb_build_object('attempt',g.round-1,'count',jsonb_array_length(g.deal),
    'mine',g.picks[side]-1,'other',other-1,'mineValue',case when revealed then g.deal->(g.picks[side]-1) end,'otherValue',g.deal->(other-1)) end);
  end if;
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',info,'issue',issue);
end $$;
