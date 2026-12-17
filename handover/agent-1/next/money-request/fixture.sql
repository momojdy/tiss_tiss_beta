create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
grant usage on schema private to authenticated,service_role;
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb stable language sql as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
create table public.wallets(id uuid primary key default gen_random_uuid(),user_id uuid not null unique,
  balance numeric(20,2) not null default 0 check(balance>=0),updated_at timestamptz default now());
create table public.money_requests(id uuid primary key,requester_id uuid not null,payer_id uuid not null,
  amount numeric(20,2) not null,currency text not null,status text not null default 'pending',
  resolved_at timestamptz,wallet_transaction_id uuid);
create table public.wallet_payments(id uuid primary key default gen_random_uuid(),user_id uuid not null,
  money_request_id uuid references public.money_requests(id),amount numeric(20,2) not null,currency text not null,
  payment_method text not null,status text not null check(status in ('pending','processing','succeeded','failed','cancelled')),
  stripe_payment_intent_id text,updated_at timestamptz,metadata jsonb not null default '{}'::jsonb);
create table public.wallet_transactions(id uuid primary key default gen_random_uuid(),user_id uuid not null,amount numeric(20,2),
  original_amount numeric(20,2),original_currency text,wallet_amount numeric(20,2),wallet_currency text,wantiss_rate numeric,
  feature_name text,counterparty_user_id uuid,activity_type text,direction text,status text,description text,reference_id text,
  metadata jsonb not null default '{}'::jsonb,
  constraint wallet_transactions_original_currency_check check(original_currency in ('USD','HTG','DOP')));
create table public.wallet_notifications(user_id uuid,title text,body text,notification_type text,reference_id text,metadata jsonb);
create table public.exchange_rates(id uuid primary key default gen_random_uuid(),from_currency text not null,to_currency text not null,
  market_rate numeric not null,wantiss_rate numeric not null,created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz,is_active boolean not null default true,
  constraint exchange_rates_to_currency_check check(to_currency in ('USD','HTG','DOP')));
create table private.goodies_fx_refresh_config(singleton boolean default true,wantiss_multiplier numeric,
  last_rate_id uuid,enabled boolean default true);
insert into private.goodies_fx_refresh_config values(true,null,null,true);
create function public.accept_money_request(p_request_id uuid) returns boolean language sql as $$ select false $$;
revoke all on function public.accept_money_request(uuid) from public,anon;
grant execute on function public.accept_money_request(uuid) to authenticated;
create function public.settle_card_money_request(uuid,text) returns boolean language sql as $$ select false $$;
revoke all on function public.settle_card_money_request(uuid,text) from public,anon,authenticated;
grant execute on function public.settle_card_money_request(uuid,text) to service_role;
