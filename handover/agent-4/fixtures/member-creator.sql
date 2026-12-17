-- Synthetic foundation for the tracked member and Creator SQL. Each role
-- reads the same PostgreSQL IDs. Media objects are metadata without images or video bytes.
create schema auth;
create schema private;
create schema storage;
create role anon;
create role authenticated;
create role service_role;
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key,full_name text,profile_nickname text,avatar_url text,profile_bio text,wantiss_number text,membership_tier text,profile_signature_ink text);
create table public.user_friendships(id uuid primary key default gen_random_uuid(),requester_id uuid,recipient_id uuid,status text,created_at timestamptz default now(),updated_at timestamptz default now(),unique(requester_id,recipient_id));
create table public.wantiss_follows(follower_id uuid,followed_id uuid,created_at timestamptz default now(),primary key(follower_id,followed_id));
create table public.user_profile_visibility(user_id uuid primary key,discover_wantiss_id boolean default true,membership_visibility text default 'private',membership_visibility_confirmed boolean default false);
create table public.user_addresses(id uuid primary key,user_id uuid,street_address text,city text,country text,phone_number text);
create table public.wantiss_contact_visibility(owner_id uuid,contact_id uuid,hide_my_moments boolean default false,hide_their_moments boolean default false);
create table public.wantiss_moments(id uuid primary key,user_id uuid,body text not null,media_path text,image_url text,created_at timestamptz default now());
create table public.flyz_moments(id uuid primary key,user_id uuid,visibility text,media_url text,media_type text);
create table public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid,vendor_id uuid,title text,body text,feature_name text,notification_type text,destination text,metadata jsonb,read boolean,created_at timestamptz default now());
create table public.goodies_order_reviews(order_id uuid,customer_id uuid,business_id uuid,review_target text,review_status text);
create table public.goodies_store_schedules(business_id uuid,store_id text,is_live boolean);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,owner_id text,primary key(bucket_id,name));
insert into storage.buckets(id,name,public) values('wantiss-moments','wantiss-moments',false);
alter table public.user_profile_visibility enable row level security;
alter table public.user_addresses enable row level security;
alter table public.wantiss_moments enable row level security;
alter table storage.objects enable row level security;
create policy fixture_address_owner on public.user_addresses to authenticated using(user_id=auth.uid());
create policy fixture_preferences_owner on public.user_profile_visibility to authenticated using(user_id=auth.uid());
create policy "privacy controlled moments read" on public.wantiss_moments for select to authenticated using(user_id=auth.uid());
create policy "authorized moment viewers read media" on storage.objects for select to authenticated using(owner_id=auth.uid()::text);
grant usage on schema auth,private,storage to authenticated;
grant select (user_id) on public.user_profile_visibility to authenticated;
grant select on public.user_addresses,public.wantiss_moments,storage.objects to authenticated;
-- Legacy default visibility is outside this fixture. Tests use the tracked explicit overrides.
create function public.wantiss_can_view_moments(p_owner uuid) returns boolean stable language sql as $$select auth.uid()=p_owner$$;
create function public.can_view_flyz_moment(p_owner uuid,p_visibility text) returns boolean stable language sql as $$select auth.uid()=p_owner$$;
