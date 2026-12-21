-- Run inside the transaction of the selected feature upgrade.
create function private.wantiss_lock_workspace_manager(p_business uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.business_members
  where business_id=p_business and user_id=auth.uid() and role in ('owner','admin')
  for share;
  if not found then raise exception 'Workspace manager required' using errcode='42501'; end if;
end $$;
revoke all on function private.wantiss_lock_workspace_manager(uuid) from public,anon,authenticated,service_role;
