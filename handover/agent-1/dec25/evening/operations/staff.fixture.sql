alter table auth.users add email_confirmed_at timestamptz default now();
alter table businesses add name text;
create table wantiss_admin_staff(user_id uuid primary key,status text,role text,invitation_expires_at timestamptz,invited_at timestamptz);
create table wantiss_admin_permission_grants(id uuid primary key default gen_random_uuid(),staff_user_id uuid,
 permission_key text,access_level text,expires_at timestamptz,revoked_at timestamptz,revoked_by uuid,
 granted_by uuid,reason text check(length(trim(reason)) between 3 and 500));
create table wantiss_admin_audit_log(id bigint generated always as identity primary key,actor_user_id uuid,
 action text,resource_type text,resource_id text,reason text,before_state jsonb,after_state jsonb);
