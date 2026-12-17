create schema auth;
create schema private;
create role anon;
create role authenticated;
grant usage on schema private to authenticated;
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table public.profiles (
  id uuid primary key, profile_nickname text, full_name text, avatar_url text, profile_bio text,
  wantiss_number text, membership_tier text
);
create table public.user_friendships (
  id uuid primary key default gen_random_uuid(), requester_id uuid not null, recipient_id uuid not null, status text,
  updated_at timestamptz not null default now(), unique(requester_id,recipient_id)
);
create table public.wantiss_follows (
  follower_id uuid, followed_id uuid, created_at timestamptz not null default now(),
  primary key(follower_id,followed_id)
);
create table public.user_profile_visibility (
  user_id uuid primary key, discover_wantiss_id boolean, membership_visibility text, membership_visibility_confirmed boolean
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid, vendor_id uuid, title text, body text, feature_name text,
  notification_type text, destination text, metadata jsonb, read boolean, created_at timestamptz not null default now()
);
