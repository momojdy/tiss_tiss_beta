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
   -- The high card selects the order. At expiry, retain the existing high-card-first rule.
   elsif cmd='order' and g.phase='playing' and g.opening ? 'values' and val in (1,2)
     and revision= -1-(g.opening->>'attempt')::int
     and (g.opening->'values'->>(side-1))::int>(g.opening->'values'->>(2-side))::int then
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
     g.opening:=g.opening||jsonb_build_object('values',jsonb_build_array(
       g.opening->'deck'->((picks->>0)::int),g.opening->'deck'->((picks->>1)::int)));
     g.deadline:=clock_timestamp()+case when picks->>0=picks->>1 or
      (g.bot and (g.opening#>>'{values,1}')::int>(g.opening#>>'{values,0}')::int)
      then interval '4 seconds' else interval '15 seconds' end;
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
