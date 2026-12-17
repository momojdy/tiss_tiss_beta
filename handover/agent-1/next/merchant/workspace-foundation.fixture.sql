create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
grant usage on schema private,auth to authenticated;
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table public.businesses(id uuid primary key,name text,country text,verification text,is_live boolean,created_at timestamptz);
create table public.business_members(business_id uuid,user_id uuid,role text,primary key(business_id,user_id));
create table public.business_applications(id uuid primary key,user_id uuid,business_id uuid,status text);
create table private.fixture_operations_reviewers(user_id uuid primary key);
create table private.goodies_settlement_config(starts_at timestamptz,enabled boolean);
create table public.goodies_orders(business_id uuid,status text,created_at timestamptz,commissionable_subtotal numeric,
  payment_refunded_amount numeric,total numeric,platform_commission_amount numeric);
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
grant select(id,name,country,verification,is_live,created_at) on public.businesses to authenticated;
grant select(business_id,user_id,role) on public.business_members to authenticated;
create policy member_scope on public.business_members for select to authenticated using (user_id=auth.uid());
create policy workspace_scope on public.businesses for select to authenticated using (
  is_live or exists(select from public.business_members m where m.business_id=businesses.id and m.user_id=auth.uid()));
create function public.wantiss_has_permission(p_key text,p_level text) returns boolean
language sql stable security definer set search_path='' as $$
  select p_key='operations' and p_level='view' and exists(
    select from private.fixture_operations_reviewers r where r.user_id=auth.uid())
$$;
create function private.goodies_settlement_balance(uuid) returns jsonb language sql set search_path='' as $$
  select jsonb_build_object('currency','USD')
$$;
