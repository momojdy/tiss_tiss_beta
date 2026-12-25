-- After operator scope and v1. No grants are issued by installation.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog,wantiss_operator_private,pg_temp;

create table wantiss_operator_private.review_state(
 op uuid primary key references operators, version bigint not null default 1,
 status text not null default 'pending' check(status in ('pending','approved','suspended','revoked')),
 receipt uuid not null unique default gen_random_uuid()
);
create table wantiss_operator_private.revocation_requests(
 id uuid primary key default gen_random_uuid(), op uuid not null references operators,
 submitted_by uuid not null references auth.users, version bigint not null,
 reason text not null check(btrim(reason)<>''), submitted_at timestamptz not null default clock_timestamp(),
 outcome text check(outcome in ('accepted','declined','superseded')),
 resolved_by uuid references auth.users, resolved_at timestamptz,
 unique(op,submitted_by,version,submitted_at)
);
create unique index operator_request_pending on revocation_requests(op,submitted_by,version) where outcome is null;
alter table review_state enable row level security;
alter table revocation_requests enable row level security;
revoke all on review_state,revocation_requests from public,anon,authenticated,service_role;

-- Preserve the separate actor/action adapter. Approval alone never grants operator rights.
alter function wantiss_operator_private.decision(uuid,uuid,uuid,text) rename to action_grant;
create function wantiss_operator_private.decision(op uuid,actor uuid,member uuid,action text)
returns uuid language plpgsql volatile security invoker set search_path='' as $$
declare approved uuid;
begin
 select s.receipt into approved from wantiss_operator_private.review_state s
  where s.op=$1 and s.status='approved' for share;
 if approved is null then return null; end if;
 return wantiss_operator_private.action_grant($1,$2,$3,$4);
end $$;

create function wantiss_operator_private.check_staff(expected uuid,f text,act text)
returns boolean language plpgsql volatile security invoker set search_path='' as $$
declare a uuid:=auth.uid(); staff_role text; k text:=(f||'.operators.'||act);
begin
 if a is null or a is distinct from expected or f is null or f not in ('glowz','gatherz')
  or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' then raise insufficient_privilege;end if;
 select s.role into staff_role from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id
 where s.user_id=a and s.status='active' and s.role in ('staff','super_admin')
 and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and (s.invitation_expires_at is null or s.invitation_expires_at>clock_timestamp())
 and (s.invited_at is null or s.invitation_expires_at is null) for share of s,u;
 if not found then raise insufficient_privilege;end if;
 if staff_role='super_admin' then return true;end if;
 if act='request' then return false;end if;
 if act is null or act not in ('approve','suspend','revoke') then raise insufficient_privilege;end if;
 perform 1 from public.wantiss_admin_permission_grants g
 where g.staff_user_id=a and g.permission_key=k and g.access_level='manage'
 and g.revoked_at is null and (g.expires_at is null or g.expires_at>clock_timestamp())
 order by g.id for share;
 if not found or public.wantiss_has_permission(k,'manage') is not true or not exists(
  select from public.wantiss_admin_permission_grants g where g.staff_user_id=a and g.permission_key=k
  and g.access_level='manage' and g.revoked_at is null and (g.expires_at is null or g.expires_at>clock_timestamp()))
 then raise insufficient_privilege;end if;
 return false;
end $$;

create function public.wantiss_operator_request_revocation_v1(p_actor uuid,p_feature text,p_operator uuid,p_reason text)
returns uuid language plpgsql security definer set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare v bigint; rid uuid;
begin
 perform check_staff(p_actor,p_feature,'request');
 if nullif(btrim(p_reason),'') is null then raise invalid_parameter_value;end if;
 perform 1 from operators where id=p_operator and feature=p_feature for share;
 if not found then raise insufficient_privilege;end if;
 select version into v from review_state where op=p_operator and status in ('approved','suspended') for share;
 if not found then raise insufficient_privilege; end if;
 perform check_staff(p_actor,p_feature,'request');
 insert into revocation_requests(op,submitted_by,version,reason) values(p_operator,p_actor,v,btrim(p_reason))
 on conflict(op,submitted_by,version) where outcome is null do nothing returning id into rid;
 if rid is null then
  select id into rid from revocation_requests where op=p_operator and submitted_by=p_actor and version=v and outcome is null
   and reason=btrim(p_reason);
  if rid is null then raise exception 'Request already pending' using errcode='PT409';end if;
 else
  insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,after_state)
   values(p_actor,'operator.request',p_feature,p_operator::text,jsonb_build_object('request',rid,'revision',v));
 end if;
 return rid;
end $$;

create function public.wantiss_operator_requests_v1(p_actor uuid,p_feature text)
returns table(request_id uuid,operator_id uuid,revision text,requester uuid,reason text,submitted_at timestamptz)
language plpgsql security definer set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
begin
 perform check_staff(p_actor,p_feature,'super');
 return query select r.id,r.op,r.version::text,r.submitted_by,r.reason,r.submitted_at
 from revocation_requests r join operators o on o.id=r.op
 where o.feature=p_feature and r.outcome is null order by r.submitted_at,r.id;
end $$;

create function public.wantiss_operator_decide_v1(p_actor uuid,p_feature text,p_operator uuid,p_revision bigint,
 p_action text,p_reason text,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare s review_state; prior text; resulting text; permission text; actor uuid:=auth.uid();
begin
 if p_action is null or p_action not in ('approve','suspend','revoke','decline') or nullif(btrim(p_reason),'') is null
  or (p_action='decline' and p_request is null) or (p_request is not null and p_action not in ('revoke','decline'))
 then raise invalid_parameter_value;end if;
 permission:=case when p_request is not null then 'super' else p_action end;
 -- A request is never an authorization. Serialize on the immutable operator.
 if actor is null or actor is distinct from p_actor then raise insufficient_privilege;end if;
 perform 1 from operators where id=p_operator and feature=p_feature for update;
 if not found then raise insufficient_privilege;end if;
 perform check_staff(actor,p_feature,permission);
 insert into review_state(op) values(p_operator) on conflict do nothing;
 select * into strict s from review_state where op=p_operator for update;
 if p_request is not null then
  perform 1 from revocation_requests where id=p_request and op=p_operator and version=s.version and outcome is null for update;
  if not found then raise exception 'Request changed' using errcode='PT409';end if;
 end if;
 perform check_staff(actor,p_feature,permission);
 if s.version is distinct from p_revision then raise exception 'Refresh operator' using errcode='PT409';end if;
 prior:=s.status;
 if p_action='decline' then
  update revocation_requests set outcome='declined',resolved_by=actor,resolved_at=clock_timestamp() where id=p_request;
 else
  resulting:=case p_action when 'approve' then 'approved' when 'suspend' then 'suspended' when 'revoke' then 'revoked' end;
  if prior=resulting then raise exception 'Already decided' using errcode='PT409';end if;
  update review_state set status=resulting,version=version+1,receipt=gen_random_uuid() where op=p_operator returning * into s;
  update revocation_requests set outcome=case when id=p_request then 'accepted' else 'superseded' end,
   resolved_by=actor,resolved_at=clock_timestamp() where op=p_operator and outcome is null;
 end if;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(actor,'operator.'||p_action,p_feature,p_operator::text,btrim(p_reason),
  jsonb_build_object('status',prior,'revision',p_revision),
  jsonb_build_object('status',s.status,'revision',s.version,'request',p_request,'receipt',s.receipt));
 return jsonb_build_object('actor',actor,'feature',p_feature,'operator',p_operator,'revision',s.version::text,'status',s.status);
end $$;

-- Action-specific review queue. Resource IDs are scoped by operator and kind.
create function public.wantiss_operator_review_v1(p_actor uuid,p_feature text,p_action text,
 p_operator uuid default null,p_kind text default null,p_resource uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare result jsonb;
begin
 if p_action is null or p_action not in ('approve','suspend','revoke') or
  num_nonnulls(p_operator,p_kind,p_resource) not in (0,3) then raise invalid_parameter_value;end if;
 perform check_staff(p_actor,p_feature,p_action);
 with context as (
  select o.id,coalesce(s.status,'pending') status,coalesce(s.version,1)::text revision,
   jsonb_build_object('actor',p_actor,'feature',o.feature,'operator',o.id,'workspace',o.business_id,
    'owner',case when o.business_id is null then 'independent' else 'business' end,
    'name',coalesce(nullif(btrim(b.name),''),o.id::text)) ctx
  from operators o left join review_state s on s.op=o.id left join public.businesses b on b.id=o.business_id
  where o.feature=p_feature and (p_operator is null or o.id=p_operator)
 ), resources as (
  select id,ctx,'application' kind,id resource,revision,status,ctx->>'name' title from context
  union all
  select c.id,c.ctx,case when d.feature='glowz' then 'service' else 'event' end,d.id,d.revision::text,'draft',d.title
  from context c join drafts d on d.operator_id=c.id and d.feature=p_feature
 )
 select coalesce(jsonb_agg(jsonb_build_object('feature',p_feature,'operator',id,'context',ctx,
  'kind',kind,'resource',resource,'revision',revision,'status',status) ||
  case when p_operator is null then '{}'::jsonb else jsonb_build_object('title',title) end
  order by id,kind,resource),'[]'::jsonb) into result from resources
 where p_operator is null or (kind=p_kind and resource=p_resource);
 if p_operator is null then return jsonb_build_object('actor',p_actor,'feature',p_feature,'rows',result);end if;
 if jsonb_array_length(result)<>1 then raise insufficient_privilege;end if;
 return result->0;
end $$;

revoke all on function wantiss_operator_private.action_grant(uuid,uuid,uuid,text),
 wantiss_operator_private.decision(uuid,uuid,uuid,text),wantiss_operator_private.check_staff(uuid,text,text)
 from public,anon,authenticated,service_role;
revoke all on function public.wantiss_operator_review_v1(uuid,text,text,uuid,text,uuid),
 public.wantiss_operator_decide_v1(uuid,text,uuid,bigint,text,text,uuid),
 public.wantiss_operator_requests_v1(uuid,text),
 public.wantiss_operator_request_revocation_v1(uuid,text,uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_operator_review_v1(uuid,text,text,uuid,text,uuid),
 public.wantiss_operator_decide_v1(uuid,text,uuid,bigint,text,text,uuid),
 public.wantiss_operator_requests_v1(uuid,text),
 public.wantiss_operator_request_revocation_v1(uuid,text,uuid,text)
 to authenticated;
commit;
