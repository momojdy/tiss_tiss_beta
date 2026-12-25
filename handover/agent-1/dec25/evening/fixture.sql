-- Disposable PostgreSQL only. No production review workflow or permission names.
create role authenticated;create role anon;create role service_role bypassrls;
create schema private;create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('is_anonymous',coalesce(current_setting('test.guest',true),'false'))$$;
create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);
create table businesses(id uuid primary key,verification text);
create table business_members(id uuid primary key,user_id uuid,business_id uuid,unique(user_id,business_id));
create table business_features(business_id uuid,feature text,status text,primary key(business_id,feature));
