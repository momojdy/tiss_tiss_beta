-- Practice only. No wallet, points or tournament access.
create schema odd_even;
revoke all on schema odd_even from public, anon, authenticated;
create table odd_even.games (
 id uuid primary key default gen_random_uuid(), a uuid not null, b uuid check(b<>a),
 bot boolean not null default false, phase text not null default 'waiting',
 deadline timestamptz not null, turn int not null default 1,
 picks int[] not null default '{NULL,NULL}', score int[] not null default '{0,0}',
 ready boolean[] not null default '{false,false}', winner int, reason text,
 touched timestamptz not null default clock_timestamp()
);
create index odd_queue on odd_even.games(deadline) where phase='waiting';
create table odd_even.seats(uid uuid primary key, game uuid references odd_even.games, version bigint not null default 0);
alter table odd_even.games enable row level security;
alter table odd_even.seats enable row level security;
revoke all on all tables in schema odd_even from public,anon,authenticated;

create function odd_even.play(cmd text, token bigint, match_id uuid, round_no int, card int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); seat odd_even.seats; g odd_even.games; prev odd_even.games;
 s int; n timestamptz; point int; valid boolean; exposed boolean;
begin
 if u is null then raise exception 'sign_in_required'; end if;
 if cmd not in ('sync','pair','computer','lock','next','leave','ack') or cmd is null then raise exception 'bad_action'; end if;
 if cmd='lock' and (card is null or card not between 1 and 4) then raise exception 'bad_card';end if;
 insert into odd_even.seats(uid) values(u) on conflict do nothing;
 select * into seat from odd_even.seats where uid=u for update;
 if seat.game is null and cmd in ('pair','computer') and token=seat.version then
   if cmd='pair' then
     perform pg_advisory_xact_lock(731904,1);
     select * into g from odd_even.games where phase='waiting' and a<>u
       and deadline>clock_timestamp() and touched>clock_timestamp()-interval '4 seconds'
       order by deadline limit 1 for update;
   end if;
   if g.id is not null then
     update odd_even.games set b=u,phase='pick',deadline=clock_timestamp()+interval '8 seconds'
       where id=g.id returning * into g;
   else
     insert into odd_even.games(a,bot,phase,deadline,picks)
       values(u,cmd='computer',case when cmd='computer' then 'pick' else 'waiting' end,
       clock_timestamp()+case when cmd='computer' then interval '8 seconds' else interval '60 seconds' end,
       array[null::int,case when cmd='computer' then 1+floor(random()*4)::int end]) returning * into g;
   end if;
   update odd_even.seats set game=g.id,version=version+1 where uid=u returning * into seat;
 end if;
 if seat.game is null then return jsonb_build_object('version',seat.version);end if;
 select * into strict g from odd_even.games where id=seat.game for update;
 if u=g.a then s:=1;elsif u=g.b then s:=2;else raise exception 'invalid_seat';end if;
 prev:=g;n:=clock_timestamp();
 valid:=match_id=g.id and round_no=g.turn and token=seat.version;
 if g.phase='waiting' then
   g.touched:=n;
   if n>=g.deadline or (valid and cmd='leave') then g.phase:='cancelled';end if;
 elsif g.phase='pick' then
   if n<g.deadline and valid and cmd='lock' and g.picks[s] is null then g.picks[s]:=card;end if;
   if g.picks[1] is not null and g.picks[2] is not null then
     point:=case when (g.picks[1]+g.picks[2])%2=1 then 1 else 2 end;
   elsif n>=g.deadline then
     if g.picks[1] is null and g.picks[2] is null then g.phase:='cancelled';
     else point:=case when g.picks[1] is null then 2 else 1 end;g.reason:='timeout';end if;
   end if;
   if point is not null then
     g.score[point]:=g.score[point]+1;
     g.deadline:=n+interval '5 seconds';g.phase:='show';
     if g.score[point]=3 then g.phase:='finished';g.winner:=point;end if;
   end if;
 elsif g.phase='show' then
   if valid and cmd='next' then g.ready[s]:=true;end if;
   if n>=g.deadline or (g.ready[1] and (g.ready[2] or g.bot)) then
     g.phase:='pick';g.turn:=g.turn+1;g.ready:='{false,false}';g.reason:=null;
     g.picks:=array[null::int,case when g.bot then 1+floor(random()*4)::int end];
     g.deadline:=least(n,g.deadline)+interval '8 seconds';
   end if;
 end if;
 if valid and cmd='leave' and g.phase in ('pick','show') then
   g.phase:='finished';g.reason:='leave';g.winner:=3-s;
 end if;
 if g is distinct from prev then
   update odd_even.games set phase=g.phase,deadline=g.deadline,picks=g.picks,score=g.score,
     ready=g.ready,turn=g.turn,winner=g.winner,reason=g.reason,touched=g.touched where id=g.id;
 end if;
 if valid and cmd in ('ack','leave') and g.phase in ('finished','cancelled') then
   update odd_even.seats set game=null,version=version+1 where uid=u returning * into seat;
   delete from odd_even.games where id=g.id and not exists(select from odd_even.seats where game=g.id);
   return jsonb_build_object('version',seat.version);
 end if;
 exposed:=g.phase in ('show','finished') and g.reason is null;
 return jsonb_build_object('version',seat.version,'game',jsonb_build_object(
   'id',g.id,'side',s,'bot',g.bot,'phase',g.phase,'round',g.turn,'score',g.score,
   'winner',g.winner,'reason',g.reason,'mine',g.picks[s],'ready',g.ready[s],
   'other',case when exposed then g.picks[3-s] end,
   'seconds',greatest(0,ceil(extract(epoch from g.deadline-clock_timestamp())))));
end $$;
create function public.odd_even_practice(cmd text default 'sync', token bigint default null,
 match_id uuid default null,round_no int default null,card int default null)
returns jsonb language sql security invoker set search_path='' as $$
 select odd_even.play(cmd,token,match_id,round_no,card);
$$;
revoke all on function odd_even.play, public.odd_even_practice from public,anon,authenticated;
grant usage on schema odd_even to authenticated;
grant execute on function odd_even.play,public.odd_even_practice to authenticated;
