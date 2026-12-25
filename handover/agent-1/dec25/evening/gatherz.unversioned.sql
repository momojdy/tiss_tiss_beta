begin;
set local search_path=wantiss_operator_private,pg_catalog;
-- A Gatherz draft is the event. One inventory per event, never per login.
create table pools(
 id uuid primary key default gen_random_uuid(),operator_id uuid not null,event_id uuid not null,
 feature text generated always as ('gatherz'::text) stored,
 capacity bigint not null check(capacity>=0),used bigint not null default 0 check(used between 0 and capacity),
 version bigint not null default 1, unique(operator_id,event_id,id),
 foreign key(operator_id,feature,event_id) references drafts(operator_id,feature,id)
);
-- Trusted, immutable demand snapshots only. No client line, multiplier or admission input.
create table requests(
 id uuid primary key,operator_id uuid not null,event_id uuid not null,actor uuid not null references auth.users,
 feature text generated always as ('gatherz'::text) stored, event_version bigint not null,
 unique(operator_id,event_id,id), foreign key(operator_id,feature,event_id) references drafts(operator_id,feature,id)
);
create table demand(
 operator_id uuid not null,event_id uuid not null,request_id uuid not null,pool_id uuid not null,
 line uuid not null, units bigint not null check(units>0),primary key(request_id,line),
 foreign key(operator_id,event_id,request_id) references requests(operator_id,event_id,id),
 foreign key(operator_id,event_id,pool_id) references pools(operator_id,event_id,id)
);
create table allocations(
 request_id uuid primary key references requests, proof uuid not null,
 allocated_at timestamptz not null default clock_timestamp()
);
create trigger pool_identity before update of id,operator_id,event_id on pools for each row execute function immutable_binding();
create trigger request_identity before update or delete on requests for each row execute function immutable_binding();
create trigger allocation_identity before update or delete on allocations for each row execute function immutable_binding();
create trigger demand_identity before update or delete on demand for each row execute function immutable_binding();
create function guard_line() returns trigger language plpgsql set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
begin
 perform 1 from requests where id=new.request_id for update;
 if exists(select from allocations where request_id=new.request_id) then raise insufficient_privilege;end if;
 return new;
end $$;
create trigger frozen_lines before insert on demand for each row execute function guard_line();
-- Integration seam for the canonical publication decision, bound to the exact revision.
create function publication(op uuid,event uuid,rev bigint)
returns uuid language sql volatile set search_path='' as $$select null::uuid$$;

create function resize_pool(op uuid,event uuid,pool uuid,expected bigint,total bigint)
returns bigint language plpgsql set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare p pools; proof uuid;
begin
 select * into p from pools where operator_id=op and event_id=event and id=pool for update;
 if not found then raise insufficient_privilege;end if;
 proof:=authorize(op,'gatherz','capacity');
 if expected is distinct from p.version or total is null or total<p.used then
  raise exception 'Refresh pool' using errcode='PT409';end if;
 update pools set capacity=total,version=version+1 where id=pool returning version into expected;
 insert into history(actor,operator_id,action,record_id,revision,decision_id) values(auth.uid(),op,'capacity',pool,expected,proof);
 return expected;
end $$;

create function allocate_event(op uuid,event uuid,request uuid)
returns uuid language plpgsql set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare r requests; rev bigint; p pools; proof uuid; published uuid; needed bigint; units_ bigint[];
begin
 select * into r from requests where id=request and operator_id=op and event_id=event and actor=auth.uid() for update;
 if not found then raise insufficient_privilege;end if;
 select revision into rev from drafts where id=event and operator_id=op and feature='gatherz' for share;
 perform 1 from pools where operator_id=op and event_id=event and id in
  (select pool_id from demand where request_id=request) order by id for update;
 if not found then raise exception 'Missing demand' using errcode='PT409';end if;
 proof:=authorize(op,'gatherz','allocate');
 if exists(select from allocations where request_id=request) then return request;end if;
 perform private.wantiss_check_resource_binding(op,r.operator_id,event,r.event_id,r.event_version,rev,true);
 published:=publication(op,event,rev);
 if published is null then raise insufficient_privilege;end if;
 for p in select * from pools where operator_id=op and event_id=event and id in
  (select pool_id from demand where request_id=request) order by id loop
  select array_agg(units order by line) into units_ from demand where request_id=request and pool_id=p.id;
  needed:=private.wantiss_check_gatherz_demand(r.actor,event,p.event_id,true,units_,p.capacity-p.used);
  update pools set used=used+needed,version=version+1 where id=p.id;
 end loop;
 insert into allocations(request_id,proof) values(request,published);
 insert into history(actor,operator_id,action,record_id,revision,decision_id)
 values(auth.uid(),op,'allocate',request,rev,proof);
 return request;
end $$;
alter table pools enable row level security;
alter table requests enable row level security;
alter table demand enable row level security;
alter table allocations enable row level security;
revoke all on all tables in schema wantiss_operator_private from public,anon,authenticated,service_role;
revoke all on all functions in schema wantiss_operator_private from public,anon,authenticated,service_role;
commit;
