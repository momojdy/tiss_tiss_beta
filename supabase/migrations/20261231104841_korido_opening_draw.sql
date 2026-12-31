-- Opt-in practice clients. The opening and reveal run under the existing game lock
-- and deadline sweep. Never serialize the shuffled deck to either player.
alter table rivaj.games add column opening jsonb;

create function rivaj.deal(attempt int,bot boolean) returns jsonb
language plpgsql set search_path='' as $$
declare n int:=least(14,5+attempt*2);
begin
 return jsonb_build_object('attempt',attempt,'count',n,
   'deck',(select jsonb_agg(i order by random()) from generate_series(1,n) i),
   'picks',jsonb_build_array(null,case when bot then floor(random()*n)::int end));
end $$;
revoke all on function rivaj.deal from public,anon,authenticated;

-- All callers hold the game row lock. Only the first transition pays out.
create or replace function rivaj.save(g rivaj.games) returns void language plpgsql set search_path='' as $$
begin
 update rivaj.games set opening=g.opening,phase=g.phase,pos=g.pos,stock=g.stock,walls=g.walls,turn=g.turn,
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

create or replace function rivaj.expire(g rivaj.games) returns rivaj.games language plpgsql set search_path='' as $$
begin
 if g.deadline<=clock_timestamp() and g.phase in ('waiting','playing') then
  if g.phase='waiting' then g.phase:='cancelled';
  elsif g.opening ? 'values' then
   if g.opening#>>'{values,0}'=g.opening#>>'{values,1}' then
    g.opening:=rivaj.deal((g.opening->>'attempt')::int+1,g.bot);
   else
    g.turn:=case when (g.opening#>>'{values,0}')::int>(g.opening#>>'{values,1}')::int then 1 else 2 end;
    g.opening:=null;
    g.seen:=jsonb_build_object('76:4:'||g.turn,1);
    if g.bot and g.turn=2 then g:=rivaj.advance(g,rivaj.bot_move(g)); end if;
   end if;
   g.deadline:=clock_timestamp()+interval '30 seconds';
  elsif g.opening is not null then
   if g.opening->'picks'='[null,null]'::jsonb then
    g.phase:='cancelled';
   else
    g.phase:='finished';g.winner:=case when g.opening#>>'{picks,0}' is null then 2 else 1 end;
    g.reason:='timeout';
   end if;
   g.opening:=null;
  else g.phase:='finished'; g.winner:=3-g.turn; g.reason:='timeout'; end if;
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
   elsif cmd='pick' and g.phase='playing' and g.opening is not null
         and revision= -1-(g.opening->>'attempt')::int and g.opening->'picks'->>(side-1) is null
         and val>=0 and val<(g.opening->>'count')::int then
    g.opening:=jsonb_set(g.opening,array['picks',(side-1)::text],to_jsonb(val));
    picks:=g.opening->'picks';
    if picks->>0 is not null and picks->>1 is not null then
     g.opening:=g.opening||jsonb_build_object('values',jsonb_build_array(
       g.opening->'deck'->((picks->>0)::int),g.opening->'deck'->((picks->>1)::int)));
     g.deadline:=clock_timestamp()+interval '4 seconds';
    end if;
    perform rivaj.save(g);
   elsif cmd='move' and g.opening is null and g.phase='playing' and side=g.turn and revision=g.ply then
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
