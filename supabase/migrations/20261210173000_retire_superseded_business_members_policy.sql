-- The Business Space hardening migration made client membership access
-- read-only. The earlier FOR ALL policy still participates in SELECT policy
-- expansion, where it loops back through the businesses member read policy.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'business_members'
      and policyname = 'business_members_owner_manage'
  ) then
    return;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'business_members'
      and policyname = 'Members can view their memberships'
      and cmd = 'SELECT' and roles = array['authenticated']::name[]
  ) or has_table_privilege('authenticated', 'public.business_members', 'INSERT,UPDATE,DELETE')
    or has_any_column_privilege('authenticated', 'public.business_members', 'INSERT,UPDATE') then
    raise exception 'Reconcile Business Space membership read policies and grants before retiring the legacy policy';
  end if;

  drop policy business_members_owner_manage on public.business_members;
end;
$$;
