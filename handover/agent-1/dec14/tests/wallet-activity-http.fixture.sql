begin;
create table public.wallet_transactions (
  id uuid primary key, user_id uuid not null, amount numeric(20,2) not null,
  wallet_amount numeric(20,2), wallet_currency text, activity_type text, direction text,
  feature_name text, reference_id text, metadata jsonb default '{}'::jsonb,
  description text, status text, created_at timestamptz not null
);
create table public.wallet_points_transactions (
  id uuid primary key, user_id uuid not null, source_feature text not null,
  transaction_type text not null, direction text not null, points_amount bigint not null,
  status text, title text not null, subtitle text, reference_id text,
  metadata jsonb default '{}'::jsonb, created_at timestamptz not null
);
alter table public.wallet_transactions enable row level security;
alter table public.wallet_points_transactions enable row level security;
insert into public.wallet_transactions
  (id,user_id,amount,wallet_amount,wallet_currency,activity_type,direction,created_at)
select ('00000000-0000-4000-8000-0000000000'||lpad(n::text,2,'0'))::uuid,
  '00000000-0000-4000-8000-000000000001', 900.00, 9.93, 'USD',
  'money_request','debit',now()-interval '1 day'
from generate_series(10,17) n;
insert into public.wallet_points_transactions
  (id,user_id,source_feature,transaction_type,direction,points_amount,title,created_at)
values ('00000000-0000-4000-8000-000000000016','00000000-0000-4000-8000-000000000001',
  'wallet','reward','credit',42,'Synthetic Wallet points',now()-interval '1 day');
commit;
