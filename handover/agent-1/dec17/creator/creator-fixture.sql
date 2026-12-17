create schema auth;
create schema private;
create schema storage;
create role anon;
create role authenticated;
create role service_role;
grant usage on schema private to authenticated;
create function auth.uid() returns uuid stable language sql as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table auth.users(id uuid primary key);
create table public.user_friendships(requester_id uuid,recipient_id uuid,status text);
create table public.profiles(id uuid primary key,profile_signature_ink text);
create table storage.objects(bucket_id text,name text,owner_id text, primary key(bucket_id,name));
create table private.wantiss_profile_targets (
 id uuid primary key, source text not null, source_key text not null, work_owner uuid,
 unique(source,source_key), check ((source='work')=(work_owner is not null))
);
create table private.wantiss_profile_works (
 id uuid primary key references private.wantiss_profile_targets(id) on delete cascade,
 user_id uuid not null,caption text not null,media_path text,private_work boolean not null,creator_signature text,
 created_at timestamptz not null default now(),
 constraint wantiss_profile_works_caption_check check (char_length(caption) between 1 and 1000)
);
create table private.wantiss_profile_selections (user_id uuid,target_id uuid,kind text,selected boolean,updated_at timestamptz default now(),primary key (user_id,target_id,kind));
create table private.wantiss_content_comments (work_id uuid,author_id uuid,created_at timestamptz);
