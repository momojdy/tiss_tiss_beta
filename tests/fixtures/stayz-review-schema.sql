\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon, authenticated;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,created_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
grant usage on schema storage to anon,authenticated;
grant select,insert,delete on storage.objects to authenticated;
grant select on storage.objects to anon;
create table public.stayz_reservations(id uuid primary key,listing_id uuid,user_id uuid,status text,end_at timestamptz);
alter table public.stayz_reservations enable row level security;
grant select,insert on public.stayz_reservations to authenticated;
create policy stayz_reservations_own_select on public.stayz_reservations for select to authenticated using(user_id=auth.uid());
create policy stayz_reservations_own_insert on public.stayz_reservations for insert to authenticated with check(user_id=auth.uid());
create table public.stayz_reviews(id uuid primary key default gen_random_uuid(),reservation_id uuid references public.stayz_reservations(id),listing_id uuid,user_id uuid,rating integer check(rating between 1 and 5),text text,created_at timestamptz default now(),unique(reservation_id,user_id));
alter table public.stayz_reviews enable row level security;
grant select,insert on public.stayz_reviews to authenticated;
grant select on public.stayz_reviews to anon;
create policy stayz_reviews_read on public.stayz_reviews for select to anon,authenticated using(true);
create policy stayz_reviews_own_insert on public.stayz_reviews for insert to authenticated with check(user_id=auth.uid());
create view public.stayz_reviews_view with (security_invoker=true) as select id,reservation_id,listing_id,user_id,rating,text as body,created_at,'Guest'::text as author from public.stayz_reviews;
grant select on public.stayz_reviews_view to anon,authenticated;
insert into public.stayz_reservations values
('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001','completed',now()-interval '1 day'),
('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001','cancelled',now()-interval '1 day'),
('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001','confirmed',now()+interval '1 day');
