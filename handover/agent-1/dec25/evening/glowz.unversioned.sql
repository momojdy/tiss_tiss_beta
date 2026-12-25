begin;
set local search_path=wantiss_operator_private,pg_catalog;
create table calendars(
 id uuid primary key default gen_random_uuid(), operator_id uuid not null,
 feature text generated always as ('glowz'::text) stored,
 professional uuid not null references auth.users, membership uuid references public.business_members(id),
 openings tstzmultirange not null default '{}', version bigint not null default 1,
 unique(operator_id,id),foreign key(operator_id,feature) references operators(id,feature)
);
create table service_resources(
 operator_id uuid not null, service uuid not null, calendar uuid not null,
 feature text generated always as ('glowz'::text) stored,
 primary key(operator_id,service,calendar),
 foreign key(operator_id,feature,service) references drafts(operator_id,feature,id),
 foreign key(operator_id,calendar) references calendars(operator_id,id)
);
create table appointments(
 id uuid primary key default gen_random_uuid(),operator_id uuid not null,service uuid not null,
 feature text generated always as ('glowz'::text) stored,
 actor uuid not null references auth.users, request_id uuid not null, slot tstzrange not null,
 unique(operator_id,actor,request_id),unique(operator_id,id),
 foreign key(operator_id,feature,service) references drafts(operator_id,feature,id)
);
create table appointment_calendars(
 operator_id uuid not null, appointment uuid not null, calendar uuid not null,
 primary key(appointment,calendar),foreign key(operator_id,calendar) references calendars(operator_id,id),
 foreign key(operator_id,appointment) references appointments(operator_id,id)
);
create trigger calendar_identity before update of id,operator_id,professional,membership on calendars
 for each row execute function immutable_binding();
create trigger appointment_identity before update or delete on appointments for each row execute function immutable_binding();
create trigger appointment_binding before update or delete on appointment_calendars for each row execute function immutable_binding();

-- Assignment changes serialize with the service row and advance its revision.
create function assignment_changed() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then raise insufficient_privilege; end if;
 update wantiss_operator_private.drafts set revision=revision+1
 where id=coalesce(new.service,old.service) and operator_id=coalesce(new.operator_id,old.operator_id);
 return null;
end $$;
create trigger assignment_revision after insert or update or delete on service_resources
 for each row execute function assignment_changed();

create function professional_allowed(c calendars) returns void language plpgsql set search_path='' as $$
declare o wantiss_operator_private.operators;
begin
 select * into strict o from wantiss_operator_private.operators where id=c.operator_id for share;
 perform 1 from auth.users where id=c.professional and deleted_at is null and (banned_until is null or banned_until<=clock_timestamp()) for share;
 if not found then raise insufficient_privilege;end if;
 if o.business_id is null then
  if c.membership is not null or c.professional is distinct from o.individual_id then raise insufficient_privilege;end if;
 else
  perform 1 from public.business_members where id=c.membership and business_id=o.business_id and user_id=c.professional for share;
  if not found then raise insufficient_privilege;end if;
 end if;
 if wantiss_operator_private.decision(o.id,c.professional,c.membership,'professional') is null then raise insufficient_privilege;end if;
end $$;

create function schedule(op uuid,resource uuid,expected bigint,windows tstzmultirange)
returns bigint language plpgsql set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare c calendars; proof uuid;
begin
 perform private.wantiss_lock_glowz_calendar(resource);
 select * into c from calendars where operator_id=op and id=resource for update;
 if not found then raise insufficient_privilege;end if;
 perform professional_allowed(c);
 proof:=authorize(op,'glowz','schedule');
 if expected is distinct from c.version or windows is null or exists(
   select from unnest(windows) r where lower_inf(r) or upper_inf(r) or not isfinite(lower(r)) or not isfinite(upper(r)))
   then raise exception 'Refresh schedule' using errcode='PT409';end if;
 update calendars set openings=windows,version=version+1 where id=resource returning version into expected;
 insert into history(actor,operator_id,action,record_id,revision,decision_id) values(auth.uid(),op,'schedule',resource,expected,proof);
 return expected;
end $$;

-- Null request and slot read the current intersection. Internal use only.
create function service_window(op uuid,item uuid,expected jsonb default null,request uuid default null,period tstzrange default null)
returns jsonb language plpgsql set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare ids uuid[]; current_ids uuid[]; rev bigint; proof uuid; c calendars;
 snapshot jsonb; free tstzmultirange; busy tstzmultirange; prior appointments; ref uuid;
begin
 select array_agg(calendar order by calendar) into ids from service_resources where operator_id=op and service=item;
 if ids is null then raise insufficient_privilege;end if;
 perform private.wantiss_lock_glowz_calendars(ids);
 select revision into rev from drafts where operator_id=op and id=item and feature='glowz' for update;
 if not found then raise insufficient_privilege;end if;
 select array_agg(calendar order by calendar) into current_ids from service_resources where operator_id=op and service=item;
 perform private.wantiss_check_glowz_calendar_set(ids,current_ids);
 perform 1 from calendars where operator_id=op and id=any(ids) order by id for update;
 for c in select * from calendars where operator_id=op and id=any(ids) order by id loop
  perform professional_allowed(c);
 end loop;
 proof:=authorize(op,'glowz',case when request is null then 'availability' else 'allocate' end);
 if request is not null then
  select * into prior from appointments where operator_id=op and actor=auth.uid() and request_id=request;
  if found then
   if prior.service<>item or period is distinct from prior.slot then raise exception 'Request conflict' using errcode='PT409';end if;
   return jsonb_build_object('id',prior.id);
  end if;
 end if;
 select jsonb_build_object('service',item,'revision',rev,'versions',jsonb_object_agg(id,version)),
   range_intersect_agg(openings) into snapshot,free from calendars where operator_id=op and id=any(ids);
 select coalesce(range_agg(a.slot),'{}'::tstzmultirange) into busy from appointments a join appointment_calendars ac
  on a.operator_id=ac.operator_id and a.id=ac.appointment where ac.operator_id=op and ac.calendar=any(ids);
 if request is null then return jsonb_build_object('snapshot',snapshot,'available',free-busy);end if;
 if expected is distinct from snapshot then raise exception 'Refresh availability' using errcode='PT409';end if;
 perform private.wantiss_check_glowz_slot(auth.uid(),rev,rev,true,free,busy,period);
 insert into appointments(operator_id,service,actor,request_id,slot) values(op,item,auth.uid(),request,period) returning id into ref;
 insert into appointment_calendars select op,ref,unnest(ids);
 update calendars set version=version+1 where operator_id=op and id=any(ids);
 insert into history(actor,operator_id,action,record_id,revision,decision_id) values(auth.uid(),op,'allocate',ref,rev,proof);
 return jsonb_build_object('id',ref);
end $$;
alter table calendars enable row level security;
alter table service_resources enable row level security;
alter table appointments enable row level security;
alter table appointment_calendars enable row level security;
revoke all on all tables in schema wantiss_operator_private from public,anon,authenticated,service_role;
revoke all on all functions in schema wantiss_operator_private from public,anon,authenticated,service_role;
commit;
