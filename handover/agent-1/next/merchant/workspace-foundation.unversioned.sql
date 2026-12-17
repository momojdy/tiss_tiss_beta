begin;

-- Single read shape for the existing workspace identity and restrictions.
-- Keep feature and financial entitlements under their existing authorities.
create function private.merchant_workspace_identity(
  p_business uuid,p_name text,p_country text,p_verification text,p_live boolean,p_member_role text
) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('business_id',p_business,'name',p_name,'country',p_country,
    'verification',p_verification,'is_live',p_live,'member_role',p_member_role);
$$;
revoke all on function private.merchant_workspace_identity(uuid,text,text,text,boolean,text)
  from public,anon,authenticated,service_role;
grant execute on function private.merchant_workspace_identity(uuid,text,text,text,boolean,text) to authenticated;

create function public.wantiss_my_merchant_workspace_context(p_business uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare context jsonb;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'Workspace access denied' using errcode='42501';
  end if;
  select private.merchant_workspace_identity(b.id,b.name,b.country::text,b.verification::text,b.is_live,bm.role::text)
  into context
  from public.businesses b join public.business_members bm on bm.business_id=b.id
  where b.id=p_business and bm.user_id=auth.uid();
  if not found then raise exception 'Workspace access denied' using errcode='42501'; end if;
  return context;
end;
$$;

-- The existing application operations review controls which workspace can be
-- inspected in this view. Keep verification writes and documents in that workflow.
create function public.wantiss_admin_application_merchant_context(p_application uuid,p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare context jsonb;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or
    public.wantiss_has_permission('operations','view') is not true then
    raise exception 'Application review access denied' using errcode='42501';
  end if;
  select private.merchant_workspace_identity(b.id,b.name,b.country::text,b.verification::text,b.is_live,null)
  into context
  from public.wantiss_admin_application_businesses(p_application) a join public.businesses b on b.id=a.business_id
  where b.id=p_business;
  if not found then raise exception 'Application workspace unavailable' using errcode='P0002'; end if;
  return context;
end;
$$;

-- This interface delegates calculation and permissions to feature authorities.
-- Unsupported workloads fail explicitly and never return financial zeroes.
create function public.wantiss_merchant_financial_report(
  p_business uuid,p_feature text,p_from timestamptz,p_to timestamptz
) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'Workspace access denied' using errcode='42501';
  end if;
  case p_feature
    when 'goodies' then return public.goodies_vendor_dashboard_range(p_business,p_from,p_to);
    else raise exception 'merchant_feature_finance_unavailable' using errcode='0A000';
  end case;
end;
$$;

revoke all on function public.wantiss_my_merchant_workspace_context(uuid),
  public.wantiss_admin_application_merchant_context(uuid,uuid),
  public.wantiss_merchant_financial_report(uuid,text,timestamptz,timestamptz)
  from public,anon,authenticated,service_role;
grant execute on function public.wantiss_my_merchant_workspace_context(uuid),
  public.wantiss_admin_application_merchant_context(uuid,uuid),
  public.wantiss_merchant_financial_report(uuid,text,timestamptz,timestamptz) to authenticated;
commit;
