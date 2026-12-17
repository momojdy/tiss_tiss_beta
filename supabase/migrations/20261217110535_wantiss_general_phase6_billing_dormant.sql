-- Phase 6 founder decision: billing dormant; draft plan versions for review only.
-- No provider price IDs, billing routes, subscriptions, verified events, allowances or charges.
alter table wantiss_import_private.settings add column billing_enabled boolean not null default false;
create table wantiss_import_private.billing_event_receipts (
 provider text not null check(provider in ('stripe','apple','google')),
 event_id text not null check(length(event_id) between 1 and 255),
 subscription_id uuid not null references wantiss_import_private.subscriptions(id),
 event_kind text not null check(event_kind in ('paid','past_due','cancelled','refunded','disputed','reinstated')),
 provider_period_ref text not null check(length(provider_period_ref) between 1 and 255),
 provider_occurred_at timestamptz not null,
 verified_at timestamptz not null,
 canonical_financial_ref text not null check(length(canonical_financial_ref) between 1 and 255),
 quota_period_id uuid references wantiss_import_private.quota_periods(id),
 received_at timestamptz not null default now(),
 primary key(provider,event_id)
);
create index import_receipts_subscription on wantiss_import_private.billing_event_receipts(subscription_id,provider_occurred_at);
create index import_receipts_quota on wantiss_import_private.billing_event_receipts(quota_period_id);
create unique index import_one_paid_cycle on wantiss_import_private.billing_event_receipts(subscription_id,provider_period_ref) where event_kind='paid';
alter table wantiss_import_private.billing_event_receipts enable row level security;
revoke all on wantiss_import_private.billing_event_receipts from public,anon,authenticated,service_role;
-- Draft commercial proposals only. Source refresh and any unsupported add-ons intentionally 0.
insert into wantiss_import_private.plan_versions(plan_code,version,display_name,price_minor,currency,interval_months,import_limit,refresh_limit,upload_limit,upload_bytes_limit,attempt_limit,concurrency_limit,max_skus,max_assets,available)
values ('starter',1,'Starter',499,'USD',1,100,0,250,250000000,150,1,500,24,false),
('growth',1,'Growth',1499,'USD',1,500,0,1000,1000000000,750,2,1000,24,false),
('pro',1,'Pro',2999,'USD',1,1000,0,2000,2000000000,1500,3,2000,24,false)
on conflict(plan_code,version) do nothing;
