-- Disposable local verification only. Synthetic integer units, no application schemas.
create table accounts (id int primary key, balance int not null check (balance >= 0));
insert into accounts select i, 10000 from generate_series(1,100) i;
create table offers (
  id int primary key, creator int references accounts, rival int references accounts,
  stake int not null check (stake > 0), expires timestamptz not null,
  status text not null default 'open', fee int not null default 0
);
create function reserve_offer(key int, owner_id int, amount int, at_time timestamptz)
returns void language plpgsql as $$
begin
  insert into offers(id,creator,stake,expires) values(key,owner_id,amount,at_time + interval '168 hours')
    on conflict do nothing;
  if found then update accounts set balance=balance-amount where id=owner_id; end if;
end $$;

create function respond(key int, challenger int, at_time timestamptz) returns text language plpgsql as $$
declare o offers;
begin
  select * into strict o from offers where id=key for update;
  if o.status <> 'open' then return o.status; end if;
  if at_time >= o.expires then
    update accounts set balance=balance+o.stake where id=o.creator;
    update offers set status='expired' where id=key;
    return 'expired';
  end if;
  if challenger is null or challenger=o.creator then return 'open'; end if;
  update accounts set balance=balance-o.stake where id=challenger and balance>=o.stake;
  if not found then return 'insufficient'; end if;
  update offers set rival=challenger,status='accepted' where id=key;
  return 'accepted';
end $$;

create table cups (
  id int generated always as identity primary key, game text not null, price int not null check(price>0),
  seats int default 0 check(seats between 0 and 32), phase text default 'filling',
  scheduled timestamptz, vote_end timestamptz, ballot int default 0,
  champion int references accounts, fee int default 0
);
create unique index filling_tier on cups(game,price) where phase='filling';
create table entrants (
  cup int references cups, player int references accounts, online boolean default false,
  primary key(cup,player)
);
-- The client requests a specific instance. A stale request must never enroll
-- someone in the next instance without their confirmation.
create function register(c int, p int) returns boolean language plpgsql as $$
declare t cups;
begin
  select * into strict t from cups where id=c for update;
  if t.phase <> 'filling' then return false; end if;
  insert into entrants(cup,player) values(c,p) on conflict do nothing;
  if not found then return false; end if;
  update accounts set balance=balance-t.price where id=p;
  update cups set seats=seats+1, phase=case when seats=31 then 'full' else 'filling' end where id=c;
  if t.seats=31 then insert into cups(game,price) values(t.game,t.price); end if;
  return true;
end $$;

create table attempts(cup int references cups, ballot int, started timestamptz, primary key(cup,ballot));
create table votes(cup int, ballot int, player int, primary key(cup,ballot,player),
  foreign key(cup,ballot) references attempts, foreign key(cup,player) references entrants);
create function open_vote(c int, ts timestamptz, zone text) returns int language plpgsql as $$
declare t cups;
begin
  select * into strict t from cups where id=c for update;
  if t.phase <> 'scheduled' or ts>=t.scheduled or t.vote_end>ts then return null; end if;
  if (select count(*) from entrants where cup=c and online)<>32 then return null; end if;
  if (select count(*) from attempts where cup=c and
      (started at time zone zone)::date=(ts at time zone zone)::date)>=2 then return null; end if;
  insert into attempts values(c,t.ballot+1,ts);
  update cups set ballot=ballot+1,vote_end=ts+interval '5 minutes' where id=c;
  return t.ballot+1;
end $$;
create function approve(c int, b int, p int, ts timestamptz) returns void language plpgsql as $$
declare t cups;
begin
  select * into strict t from cups where id=c for update;
  if t.phase<>'scheduled' or t.ballot<>b or ts>=least(t.vote_end,t.scheduled) then return; end if;
  if not exists(select from attempts where cup=c and ballot=b and started<=ts) then return; end if;
  insert into votes select c,b,p from entrants where cup=c and player=p on conflict do nothing;
  if (select count(*) from votes where cup=c and ballot=b)=32 then
    update cups set phase='playing',vote_end=null where id=c;
  end if;
end $$;

create table fixtures (
  cup int references cups, round_no int check(round_no between 1 and 5), slot int,
  a int, b int, winner int, primary key(cup,round_no,slot),
  foreign key(cup,a) references entrants, foreign key(cup,b) references entrants,
  check(a<>b and winner in (a,b))
);
create function draw_round(c int, r int) returns void language plpgsql as $$
declare n int;
begin
  perform from cups where id=c and phase='playing' for update;
  if not found or exists(select from fixtures where cup=c and round_no=r) then return; end if;
  with remaining as (
    select player from entrants where cup=c and r=1
    union all select winner from fixtures where cup=c and round_no=r-1 and winner is not null
  ), shuffled as (select player,row_number() over(order by random()) as pos from remaining)
  insert into fixtures(cup,round_no,slot,a,b)
    select c,r,(pos-1)/2,min(player),max(player) from shuffled group by (pos-1)/2;
  get diagnostics n=row_count;
  if n<>32/(2^r) then raise exception 'incomplete previous round'; end if;
end $$;

-- Results must be supplied by the scenario. The draw never decides a winner.
create function record_win(c int,r int,s int,p int) returns void language plpgsql as $$
declare t cups;
begin
  select * into strict t from cups where id=c for update;
  if t.phase<>'playing' or p is null then return; end if;
  update fixtures set winner=p where cup=c and round_no=r and slot=s and winner is null;
  if found and r=5 then
    update accounts set balance=balance+32*t.price*9/10 where id=p;
    update cups set phase='finished',champion=p,fee=32*t.price/10 where id=c;
  end if;
end $$;

-- Only a normal, externally supplied decisive result can settle a challenge.
create function complete_offer(key int, victor int) returns void language plpgsql as $$
declare o offers;
begin
  select * into strict o from offers where id=key for update;
  if o.status<>'accepted' or victor is null or victor not in (o.creator,o.rival) then return; end if;
  update offers set status='finished',fee=2*stake/10 where id=key;
  update accounts set balance=balance+2*o.stake-2*o.stake/10 where id=victor;
end $$;

-- Fixture input represents a confirmed absence after attendance review.
-- Both absent stays unresolved pending an owner decision.
create function attendance(c int,r int,s int,a_present boolean,b_present boolean)
returns void language plpgsql as $$
declare f fixtures;
begin
  if a_present is not distinct from b_present or a_present is null or b_present is null then return; end if;
  select * into strict f from fixtures where cup=c and round_no=r and slot=s;
  perform record_win(c,r,s,case when a_present then f.a else f.b end);
end $$;
