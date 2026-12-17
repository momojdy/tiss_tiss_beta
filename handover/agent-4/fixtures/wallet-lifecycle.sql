-- Small synthetic schema for candidate SQL. It models table contracts used by
-- this test and deliberately has no provider, document upload, or hosted data.
create schema auth;
create schema private;
create schema storage;
create schema extensions;
create schema stayz_private;
create extension pgcrypto schema extensions;
create role anon;
create role authenticated;
create role service_role;
create function auth.uid() returns uuid stable language sql as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
create table auth.mfa_factors(user_id uuid,factor_type text,status text);
create table public.profiles(id uuid primary key,wantiss_number text,full_name text,avatar_url text);
create table public.wallets(id uuid primary key default gen_random_uuid(),user_id uuid unique,balance numeric not null,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.wallet_transactions(id uuid primary key default gen_random_uuid(),user_id uuid,amount numeric,wallet_amount numeric,wallet_currency text,status text,description text,feature_name text,counterparty_user_id uuid,activity_type text,direction text,reference_id text,metadata jsonb default '{}',created_at timestamptz default now());
create table public.wallet_points_transactions(id uuid default gen_random_uuid(),user_id uuid,source_feature text,transaction_type text,direction text,points_amount integer,status text,title text,subtitle text,reference_id text,metadata jsonb,created_at timestamptz default now());
create table public.wallet_notifications(user_id uuid,notification_type text,metadata jsonb,read boolean,created_at timestamptz);
create table public.wantiss_admin_account_restrictions(id uuid primary key default gen_random_uuid(),target_user_id uuid,kind text,scope text,status text,starts_at timestamptz,ends_at timestamptz);
create table public.wantiss_admin_staff(user_id uuid,role text,status text,invitation_expires_at timestamptz);
create table public.wantiss_admin_financial_actions(target_user_id uuid,action_type text,status text);
create table public.wantiss_admin_refund_requests(target_user_id uuid,status text);
create table public.qr_identity_records(id uuid primary key default gen_random_uuid(),qr_type text,owner_user_id uuid,wallet_id uuid references public.wallets(id) on delete cascade,business_id uuid,token_hash text,status text default 'active',created_at timestamptz default now(),updated_at timestamptz default now(),revoked_at timestamptz,last_used_at timestamptz);
create unique index fixture_active_receiving_qr on public.qr_identity_records(wallet_id) where qr_type='wallet_receive' and status='active';
create table public.business_members(business_id uuid,user_id uuid);
create table public.money_requests(id uuid primary key default gen_random_uuid(),requester_id uuid,payer_id uuid,status text);
create table public.wallet_payments(user_id uuid,status text,money_request_id uuid);
create table public.help_pay_requests(id uuid primary key default gen_random_uuid(),creator_id uuid,initial_cents integer,status text,order_id uuid);
create table public.help_pay_contributions(request_id uuid,contributor_id uuid,payment_method text,status text constraint help_pay_contributions_status_check check(status in ('paid','refunded','refund_pending')));
create table public.goodies_orders(id uuid primary key,customer_id uuid,payment_method text,payment_status text,status text,delivery_dispute_status text);
create table public.stayz_reservations(id uuid,user_id uuid,status text,end_at timestamptz);
create table public.stayz_checkout_quotes(id uuid);
create table public.stayz_listings(id uuid);
create table public.settings_support_requests(id uuid primary key default gen_random_uuid(),user_id uuid,email text,subject text,message text);
create table public.notifications(user_id uuid,title text,body text,notification_type text,feature_name text,destination text,metadata jsonb);
create table public.exchange_rates(id uuid default gen_random_uuid(),from_currency text,to_currency text,market_rate numeric,is_active boolean,expires_at timestamptz,created_at timestamptz);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
alter table public.wallet_transactions enable row level security;
create policy fixture_own_wallet_transactions on public.wallet_transactions for select to authenticated using(user_id=auth.uid());
grant usage on schema auth,storage to authenticated;
grant select on public.wallets,public.wallet_transactions to authenticated;
grant select,insert,update,delete on storage.objects to authenticated;
-- Supply only the staff directory's test boundary. Full staff policy is in the paired schema suite.
create function public.wantiss_has_permission(p_key text,p_access text) returns boolean stable language sql as $$
  select p_key='wallet.kyc.review' and p_access='manage' and exists (
    select from public.wantiss_admin_staff where user_id=auth.uid() and status='active' and role='super_admin'
  )
$$;
