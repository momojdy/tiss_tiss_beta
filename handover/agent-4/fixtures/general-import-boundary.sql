create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create table auth.users(id uuid primary key, email_confirmed_at timestamptz not null default now());
create table public.profiles(id uuid primary key);
create table public.businesses(id uuid primary key, name text, verification text, vendor_id text);
create table public.business_members(business_id uuid, user_id uuid, role text, primary key(business_id,user_id));
create table public.wantiss_admin_staff (
  user_id uuid primary key, display_name text, status text, role text,
  created_by uuid, invited_at timestamptz, invitation_expires_at timestamptz
);
create table public.wantiss_admin_permission_grants (
  staff_user_id uuid, permission_key text, access_level text, reason text, granted_by uuid
);
create table public.wantiss_admin_account_restrictions (
  target_user_id uuid, status text, starts_at timestamptz, ends_at timestamptz, scope text
);
create table public.wantiss_admin_audit_log (
  actor_user_id uuid, action text, resource_type text, resource_id text, reason text, before_state jsonb, after_state jsonb
);
create table public.notifications (
  user_id uuid, title text, body text, feature_name text, notification_type text, destination text, metadata jsonb
);
-- The tracked importer routines still decide business, release and worker access.
-- This fixture grants only the role and matching staff capability they query.
create function public.wantiss_has_permission(p_key text,p_level text)
returns boolean language sql stable as $$
  select exists(
    select from public.wantiss_admin_staff s
    where s.user_id=auth.uid() and s.status='active' and (
      s.role='super_admin' or exists(
        select from public.wantiss_admin_permission_grants g
        where g.staff_user_id=s.user_id and g.permission_key=p_key
          and (g.access_level=p_level or g.access_level='manage')
      )
    )
  )
$$;
insert into auth.users(id) values
 ('10100000-0000-4000-8000-000000000001'),
 ('10100000-0000-4000-8000-000000000002'),
 ('10100000-0000-4000-8000-000000000003');
insert into public.profiles select id from auth.users;
insert into public.wantiss_admin_staff(user_id,display_name,status,role)
  values ('10100000-0000-4000-8000-000000000001','Synthetic coordinator','active','super_admin');
