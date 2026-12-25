-- App boundary. Install atomically with operators before any exposure.
begin;
revoke execute on function public.wantiss_operator_contexts(text),
 public.wantiss_operator_save_draft(uuid,text,uuid,bigint,text) from authenticated;
create function public.wantiss_operator_list_v1(p_feature text)
returns table(actor_id uuid,feature text,operator_id uuid,scope text,workspace uuid)
language sql security definer set search_path='' as $$
 select auth.uid(),p_feature,c.operator_id,c.scope,c.workspace from public.wantiss_operator_contexts(p_feature) c
$$;

create function public.wantiss_operator_drafts_v1(p_expected_actor uuid,p_feature text,p_operator uuid,
 p_resource uuid default null,p_after uuid default null)
returns table(actor_id uuid,feature text,operator_id uuid,resource_id uuid,revision text,title text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from p_expected_actor then raise insufficient_privilege; end if;
 perform wantiss_operator_private.authorize(p_operator,p_feature,'view');
 if p_resource is not null and p_after is not null then raise invalid_parameter_value;end if;
 return query select auth.uid(),d.feature,d.operator_id,d.id,d.revision::text,d.title
  from wantiss_operator_private.drafts d
  where d.operator_id=p_operator and d.feature=p_feature and (p_resource is null or d.id=p_resource)
   and (p_after is null or d.id>p_after) order by d.id limit 50;
 if p_resource is not null and not found then raise insufficient_privilege;end if;
end $$;

create function public.wantiss_operator_save_v1(p_expected_actor uuid,p_feature text,p_operator uuid,
 p_resource uuid,p_revision bigint,p_title text)
returns table(actor_id uuid,feature text,operator_id uuid,resource_id uuid,revision text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from p_expected_actor then raise insufficient_privilege; end if;
 return query select auth.uid(),p_feature,p_operator,s.record_id,s.version::text
 from public.wantiss_operator_save_draft(p_operator,p_feature,p_resource,p_revision,p_title) s;
end $$;
revoke all on function public.wantiss_operator_list_v1(text),
 public.wantiss_operator_drafts_v1(uuid,text,uuid,uuid,uuid),
 public.wantiss_operator_save_v1(uuid,text,uuid,uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_operator_list_v1(text),
 public.wantiss_operator_drafts_v1(uuid,text,uuid,uuid,uuid),
 public.wantiss_operator_save_v1(uuid,text,uuid,uuid,bigint,text) to authenticated;
commit;
