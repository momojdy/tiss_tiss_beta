-- Allow 15 seconds per choice after pairing or reveal. Preserve the five-second retry.
create or replace function golgol.resolve(g golgol.games) returns golgol.games language plpgsql set search_path='' as $$
declare shot int:=g.picks[g.turn]; defense int:=g.picks[3-g.turn]; point int;
 coverage int[][]:='{{0,1,3},{0,1,2},{1,2,5},{0,3,4},{3,4,5},{2,4,5}}';
begin
 if g.phase not in ('waiting','playing') then return g; end if;
 if clock_timestamp()<g.deadline and (shot is null or defense is null) then return g; end if;
 if g.phase='waiting' or (shot is null and defense is null and g.retry) then
   g.phase:='cancelled'; g.reason:='refund';
 elsif shot is null and defense is null then
   g.retry:=true; g.ply:=g.ply+1; g.deadline:=clock_timestamp()+interval '5 seconds';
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

create or replace function golgol.play(cmd text, token bigint, match_id uuid, revision int, val int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p golgol.players; g golgol.games; side int; issue text; people jsonb;
begin
 if u is null then raise exception 'sign_in_required'; end if;
 perform pg_advisory_xact_lock(74351,hashtext(u::text));
 insert into golgol.players(uid) values(u) on conflict do nothing;
 select * into p from golgol.players where uid=u;
 if p.game is not null then
  select * into strict g from golgol.games where id=p.game for update;
  if u is distinct from g.p1 and u is distinct from g.p2 then raise exception 'not_participant'; end if;
  side:=case when u=g.p1 then 1 else 2 end;
  g:=golgol.resolve(g);
  if match_id=g.id then
   if cmd='ack' and g.phase in ('finished','cancelled') then
    update golgol.players set game=null,version=version+1 where uid=u;
   elsif cmd='cancel' and g.phase='waiting' then
    g.phase:='cancelled'; perform golgol.save(g);
   elsif cmd='resign' and g.phase='playing' then
    g.phase:='finished'; g.winner:=3-side; g.reason:='resign'; perform golgol.save(g);
   elsif cmd='pick' and g.phase='playing' and revision=g.ply and g.picks[side] is null
      and val between 0 and 5 and clock_timestamp()>=g.deadline-interval '15 seconds' and clock_timestamp()<g.deadline then
     g.picks[side]:=val;
     update golgol.games set picks=g.picks where id=g.id;
     g:=golgol.resolve(g);
   end if;
  end if;
 elsif token=p.version then
  if cmd='refill' and p.balance<100000 then
   update golgol.players set balance=least(balance+1000,100000),version=version+1 where uid=u;
  elsif cmd in ('computer','pair') then
   if val is null or val not between 1 and 100000 or val>p.balance then issue:='funds';
   else
    if cmd='pair' then
     perform pg_advisory_xact_lock(74352,val);
     select * into g from golgol.games where phase='waiting' and stake=val and p1<>u
      and deadline>clock_timestamp() order by deadline limit 1 for update skip locked;
    end if;
    if g.id is null then
     insert into golgol.games(p1,bot,stake,phase,picks,deadline) values
      (u,cmd='computer',val,case when cmd='computer' then 'playing' else 'waiting' end, array[null::int, case when cmd='computer' then floor(random()*6)::int end],
       clock_timestamp()+case when cmd='computer' then interval '15 seconds' else interval '60 seconds' end)
      returning * into g;
     side:=1;
    else
     side:=2; g.p2:=u; g.phase:='playing';
     -- Both clients have two seconds to receive the match before picks open.
     g.deadline:=clock_timestamp()+interval '17 seconds';

     perform golgol.save(g);
    end if;
    update golgol.players set game=g.id,balance=balance-val,version=version+1 where uid=u;
   end if;
  end if;
 end if;
 select * into p from golgol.players where uid=u;
 if p.game is null then return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue); end if;
 select jsonb_object_agg(case when id=g.p1 then '1' else '2' end,
   jsonb_build_object('name',nullif(left(profile_nickname,32),''),'avatar',avatar_url))
   into people from public.profiles where id in (g.p1,g.p2);
 return jsonb_build_object('balance',p.balance,'version',p.version,'issue',issue,'game',
  (to_jsonb(g)-'p1'-'p2'-'picks')||jsonb_build_object('side',side,'mine',g.picks[side],'people',people,'server',clock_timestamp()));
end $$;
