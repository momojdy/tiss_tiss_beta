begin;
set local lock_timeout='3s';
-- One switch per staff account, feature and action. Reuses the canonical
-- permission rows, grant RPC and grant audit trigger. No new staff roles.
create function public.wantiss_operator_delegate_v1(p_actor uuid,p_staff uuid,p_feature text,
 p_action text,p_enable boolean,p_reason text,p_until timestamptz default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wantiss_operator_private,pg_temp as $$
declare k text; old_ids uuid[]; fresh uuid;
begin
 perform check_staff(p_actor,p_feature,'super');
 if p_action is null or p_action not in ('approve','suspend','revoke') or p_enable is null
  or length(trim(coalesce(p_reason,''))) not between 3 and 500 or p_actor=p_staff
  or (not p_enable and p_until is not null) then raise invalid_parameter_value;end if;
 k:=p_feature||'.operators.'||p_action;
 perform 1 from public.wantiss_admin_staff where user_id=p_staff for update;
 if not found then raise insufficient_privilege;end if;
 select array_agg(id order by id) into old_ids from (
  select id from public.wantiss_admin_permission_grants
   where staff_user_id=p_staff and permission_key=k and revoked_at is null order by id for update
 ) locked;
 perform check_staff(p_actor,p_feature,'super');
 if p_enable and p_until is not null and p_until<=clock_timestamp() then raise invalid_parameter_value;end if;
 -- Retain each original reason. Concatenating a withdrawal reason can
 -- exceed the existing 500-character limit. Record it on the audit event.
 update public.wantiss_admin_permission_grants set revoked_at=clock_timestamp(),revoked_by=p_actor
  where id=any(old_ids) and revoked_at is null;
 if p_enable then
  fresh:=public.wantiss_admin_grant_permission(p_staff,k,'manage',p_reason,p_until);
 end if;
 if fresh is not null or old_ids is not null then
  insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
   values(p_actor,case when p_enable then 'operator.delegate' else 'operator.withdraw' end,
    k,p_staff::text,trim(p_reason),jsonb_build_object('grants',old_ids),jsonb_build_object('grant',fresh,'expires',p_until));
 end if;
 return jsonb_build_object('actor',p_actor,'staff',p_staff,'feature',p_feature,'action',p_action,
  'grant',fresh,'withdrawn',coalesce(cardinality(old_ids),0));
end $$;
revoke all on function public.wantiss_operator_delegate_v1(uuid,uuid,text,text,boolean,text,timestamptz)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_operator_delegate_v1(uuid,uuid,text,text,boolean,text,timestamptz) to authenticated;
commit;
