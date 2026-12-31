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
 -- Only a resolved replay can identify the one destroyed enemy diamond.
 if g.phase <> 'reveal' and g.shots[side]->>'hit' is not null then
   g.shots[side]:=jsonb_set(g.shots[side],'{hit}','-1'::jsonb);
 end if;
 return jsonb_build_object('balance',p.balance,'version',p.version,'game',
   (to_jsonb(g)-'p1'-'p2'-'gems'-'shots')||jsonb_build_object('side',side,'server',clock_timestamp(),
     'mine',g.gems[side],'enemy',case when visible then g.gems[3-side] else '[]'::jsonb end,
     'locked',g.shots[side] is not null,
     'shots',case when g.gold or g.phase in ('reveal','finished') then g.shots end));
end $$;
