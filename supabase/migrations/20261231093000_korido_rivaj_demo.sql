-- Rivaj practice only. All balances are play credits in hundredths.
create schema rivaj;
revoke all on schema rivaj from public, anon, authenticated;
create table rivaj.games (
 id uuid primary key default gen_random_uuid(),
 p1 uuid not null, p2 uuid, bot boolean not null, stake int not null check(stake between 1 and 100000),
 phase text not null check(phase in ('waiting','playing','finished','cancelled')),
 pos int[] not null default '{76,4}', stock int[] not null default '{10,10}',
 walls int[] not null default '{}', turn int not null default 1,
 ply int not null default 0, seen jsonb not null default '{"76:4:1":1}',
 deadline timestamptz not null, winner int check(winner in (1,2)), reason text,
 check (p1<>p2), check ((phase='finished')=(winner is not null))
);
create table rivaj.players (
 uid uuid primary key, balance bigint not null default 1000 check(balance>=0),
 game uuid references rivaj.games(id), version bigint not null default 0
);
alter table rivaj.games enable row level security;
alter table rivaj.players enable row level security;
revoke all on all tables in schema rivaj from public, anon, authenticated;
create index rivaj_due on rivaj.games(deadline) where phase in ('playing','waiting');
create index rivaj_pair on rivaj.games(stake,deadline) where phase='waiting';

-- Cells are 0..80 in row order. A wall starts at the top left cell of
-- a 2x2 square, plus 100 (horizontal) or 200 (vertical).
create function rivaj.neighbors(c int,w int[]) returns int[]
language plpgsql immutable set search_path='' as $$
declare r int[]:='{}'; d int; t int; edge int;
begin
 foreach d in array array[-9,9,-1,1] loop
  t:=c+d;
  if t not between 0 and 80 or abs(c%9-t%9)>1 then continue; end if;
  if abs(d)=9 then
   edge:=100+least(c,t);
   if edge=any(w) or (c%9>0 and edge-1=any(w)) then continue; end if;
  else
   edge:=200+least(c,t);
   if edge=any(w) or (c>=9 and edge-9=any(w)) then continue; end if;
  end if;
  r:=array_append(r,t);
 end loop;
 return r;
end $$;

create function rivaj.moves(c int,o int,w int[]) returns int[]
language plpgsql immutable set search_path='' as $$
declare r int[]:=rivaj.neighbors(c,w); beyond int:=2*o-c; opts int[];
begin
 if o=any(r) then
  r:=array_remove(r,o); opts:=array_remove(rivaj.neighbors(o,w),c);
  if beyond=any(opts) then r:=array_append(r,beyond); else r:=r||opts; end if;
 end if;
 return r;
end $$;

create function rivaj.distance(c int,goal int,w int[]) returns int
language plpgsql immutable set search_path='' as $$
declare q int[]:=array[c]; idx int:=1; dist int[]:=array_fill(-1,array[81]); u int; t int;
begin
 dist[c+1]:=0;
 while idx<=cardinality(q) loop
  u:=q[idx]; idx:=idx+1;
  if u/9=goal then return dist[u+1]; end if;
  foreach t in array rivaj.neighbors(u,w) loop
   if dist[t+1]<0 then dist[t+1]:=dist[u+1]+1; q:=array_append(q,t); end if;
  end loop;
 end loop;
 return 999;
end $$;

create function rivaj.wall_ok(a int,b int,w int[],v int) returns boolean
language plpgsql immutable set search_path='' as $$
declare c int:=v%100; step int:=case when v<200 then 1 else 9 end;
begin
 if v is null or v not between 100 and 270 or c>70 or c%9>7
   or w && array[c+100,c+200,v-step,v+step] then return false; end if;
 return rivaj.distance(a,0,w||v)<999 and rivaj.distance(b,8,w||v)<999;
end $$;

create function rivaj.bot_move(g rivaj.games) returns int
language plpgsql set search_path='' as $$
declare best int; score int:=9999; d int; t int; a int:=g.pos[1]; b int:=g.pos[2]; c int; before_d int;
begin
 foreach t in array rivaj.moves(b,a,g.walls) loop
  d:=rivaj.distance(t,8,g.walls);
  if d=0 then return t; end if;
  if d<score then best:=t; score:=d; end if;
 end loop;
 -- Consider a barrier immediately ahead of the runner when behind.
 if g.stock[2]>0 and g.ply%4=1 then
  before_d:=rivaj.distance(a,0,g.walls);
  if before_d<=score+1 then
   foreach c in array array[a-9,a-10] loop
    t:=100+c;
    if rivaj.wall_ok(a,b,g.walls,t) and rivaj.distance(a,0,g.walls||t)>before_d
       and rivaj.distance(b,8,g.walls||t)<=score+1 then return t; end if;
   end loop;
  end if;
 end if;
 return best;
end $$;

create function rivaj.advance(g rivaj.games,v int) returns rivaj.games
language plpgsql set search_path='' as $$
declare s int:=g.turn; k text; hits int;
begin
 if g.phase<>'playing' or v is null then raise exception 'illegal_move'; end if;
 if v>=100 then
  if g.stock[s]<=0 or not rivaj.wall_ok(g.pos[1],g.pos[2],g.walls,v) then raise exception 'illegal_wall'; end if;
  g.walls:=g.walls||v; g.stock[s]:=g.stock[s]-1;
  g.seen:='{}'; -- Wall sets only grow, so prior positions cannot recur.
 elsif v=any(rivaj.moves(g.pos[s],g.pos[3-s],g.walls)) then
  g.pos[s]:=v;
 else raise exception 'illegal_move'; end if;
 g.ply:=g.ply+1; g.turn:=3-s;
 k:=g.pos[1]||':'||g.pos[2]||':'||g.turn;
 hits:=coalesce((g.seen->>k)::int,0)+1;
 g.seen:=jsonb_set(g.seen,array[k],to_jsonb(hits));
 if g.pos[s]/9=(s-1)*8 then g.winner:=s; g.reason:='goal';
 elsif hits>=3 then g.winner:=3-s; g.reason:='repeat';
 elsif cardinality(rivaj.moves(g.pos[3-s],g.pos[s],g.walls))=0 and g.stock[3-s]=0 then
  g.winner:=s; g.reason:='blocked';
 end if;
 g.deadline:=clock_timestamp()+interval '30 seconds';
 if g.winner is not null then g.phase:='finished'; end if;
 return g;
end $$;

-- All callers hold the game row lock. Only the first transition pays out.
create function rivaj.save(g rivaj.games) returns void language plpgsql set search_path='' as $$
begin
 update rivaj.games set phase=g.phase,pos=g.pos,stock=g.stock,walls=g.walls,turn=g.turn,
  ply=g.ply,seen=g.seen,deadline=g.deadline,winner=g.winner,reason=g.reason,p2=g.p2
 where id=g.id and phase in ('waiting','playing');
 if not found then return; end if;
 if g.phase='finished' then
  update rivaj.players set balance=balance+2*g.stake
   where uid=case when g.winner=1 then g.p1 else g.p2 end and game=g.id;
 elsif g.phase='cancelled' then
  update rivaj.players set balance=balance+g.stake,game=null,version=version+1 where uid=g.p1 and game=g.id;
 end if;
end $$;

create function rivaj.expire(g rivaj.games) returns rivaj.games language plpgsql set search_path='' as $$
begin
 if g.deadline<=clock_timestamp() and g.phase in ('waiting','playing') then
  if g.phase='waiting' then g.phase:='cancelled';
  else g.phase:='finished'; g.winner:=3-g.turn; g.reason:='timeout'; end if;
  perform rivaj.save(g);
 end if;
 return g;
end $$;

create function rivaj.sweep() returns void language plpgsql set search_path='' as $$
declare g rivaj.games;
begin
 for g in select * from rivaj.games where phase in ('waiting','playing') and deadline<=now()
   order by deadline limit 200 for update skip locked loop perform rivaj.expire(g); end loop;
end $$;

create function rivaj.play(cmd text, token bigint, match_id uuid, revision int, val int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p rivaj.players; g rivaj.games; side int; issue text; options int[]:='{}';
begin
 if u is null then raise exception 'sign_in_required'; end if;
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
    g.phase:='finished'; g.winner:=3-side; g.reason:='resign'; perform rivaj.save(g);
   elsif cmd='move' and g.phase='playing' and side=g.turn and revision=g.ply then
    begin
     g:=rivaj.advance(g,val);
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
     select * into g from rivaj.games where phase='waiting' and stake=val and p1<>u
      and deadline>clock_timestamp() order by deadline limit 1 for update skip locked;
    end if;
    if g.id is null then
     insert into rivaj.games(p1,bot,stake,phase,deadline) values
      (u,cmd='computer',val,case when cmd='computer' then 'playing' else 'waiting' end,
       clock_timestamp()+case when cmd='computer' then interval '30 seconds' else interval '60 seconds' end)
      returning * into g;
     side:=1;
    else
     side:=2; g.p2:=u; g.phase:='playing'; g.deadline:=clock_timestamp()+interval '30 seconds';
     g.turn:=case when random()<0.5 then 1 else 2 end;
     perform rivaj.save(g);
    end if;
    update rivaj.players set game=g.id,balance=balance-val,version=version+1 where uid=u;
   end if;
  end if;
 end if;
 select * into p from rivaj.players where uid=u;
 if p.game is null then return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue); end if;
 if g.phase='playing' and side=g.turn then options:=rivaj.moves(g.pos[side],g.pos[3-side],g.walls); end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue,'game',
  (to_jsonb(g)-'p1'-'p2'-'seen')||jsonb_build_object('side',side,'options',options,'server',clock_timestamp()));
end $$;

create function public.korido_demo(cmd text default 'sync',token bigint default null,match_id uuid default null,revision int default null,val int default null)
returns jsonb language sql security invoker set search_path='' as $$
 select rivaj.play(cmd,token,match_id,revision,val);
$$;
revoke all on all functions in schema rivaj from public, anon, authenticated;
revoke all on function public.korido_demo from public,anon,authenticated;
grant usage on schema rivaj to authenticated;
grant execute on function rivaj.play, public.korido_demo to authenticated;
select cron.schedule('korido_demo_deadlines','5 seconds','select rivaj.sweep()');
