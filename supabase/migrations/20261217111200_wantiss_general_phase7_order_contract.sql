-- Phase 7 order contract. Wallet/card physical sales, 10% of product subtotal only.
-- No checkout is activated, no debit/charge, refund or settlement worker is registered.
-- Tax/return-window policy must be explicitly configured. Merchant shipping rules and 
-- single/multi-merchant flow are separate release decisions; no presumed zero fees/tax.
create table wantiss_import_private.general_market_order_policy (
 market_id uuid primary key references public.wantiss_shopping_markets(market_id),
 tax_bps integer check(tax_bps between 0 and 10000),
 tax_base text check(tax_base in ('products','products_and_shipping')),
 return_window_days integer check(return_window_days between 0 and 365),
 acceptance_window_minutes integer check(acceptance_window_minutes between 1 and 10080),
 shipping_mode text check(shipping_mode in ('merchant','wantiss','pickup')),
 checkout_ready boolean not null default false,
 check(not checkout_ready or (tax_bps is not null and tax_base is not null and return_window_days is not null and acceptance_window_minutes is not null and shipping_mode is not null))
);
create table wantiss_import_private.general_shipping_rates(
 business_id uuid not null references public.businesses(id),
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 fee_minor bigint not null check(fee_minor between 0 and 100000000000),
 active boolean not null default false,
 primary key(business_id,market_id,currency)
);
create index general_shipping_market on wantiss_import_private.general_shipping_rates(market_id);
create table wantiss_import_private.general_orders(
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id),
 business_id uuid not null references public.businesses(id), market_id uuid not null references public.wantiss_shopping_markets(market_id),
 operation_key uuid not null, currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 payment_rail text not null check(payment_rail in ('wallet','card')),
 subtotal_minor bigint not null check(subtotal_minor>0), shipping_minor bigint not null check(shipping_minor>=0), tax_minor bigint not null check(tax_minor>=0),
 commission_bps integer not null check(commission_bps between 0 and 10000),
 commission_minor bigint not null check(commission_minor>=0 and commission_minor<=subtotal_minor),
 total_minor bigint generated always as (subtotal_minor+shipping_minor+tax_minor) stored,
 merchant_net_minor bigint generated always as (subtotal_minor-commission_minor+shipping_minor) stored,
 address_snapshot jsonb not null check(jsonb_typeof(address_snapshot)='object'),
 state text not null default 'payment_pending' check(state in ('payment_pending','awaiting_acceptance','accepted','shipped','delivered','cancelled','rejected','return_requested','returned')),
 payment_state text not null default 'unpaid' check(payment_state in ('unpaid','paid','refund_pending','refunded','disputed')),
 payment_reference text, refund_reference text, settlement_reference text,
 acceptance_deadline timestamptz, delivered_at timestamptz, settle_after timestamptz, settled_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(customer_id,operation_key),unique(payment_rail,payment_reference),unique(payment_rail,refund_reference),
 check(payment_state='unpaid' or payment_reference is not null),
 check(payment_state<>'refunded' or refund_reference is not null),
 check(settled_at is null or (settlement_reference is not null and delivered_at is not null and settle_after is not null and settled_at>=settle_after))
);
create index general_order_customer on wantiss_import_private.general_orders(customer_id,created_at desc,id);
create index general_order_business on wantiss_import_private.general_orders(business_id,created_at desc,id);
create index general_order_market on wantiss_import_private.general_orders(market_id);
create table wantiss_import_private.general_order_lines(
 order_id uuid not null references wantiss_import_private.general_orders(id),
 sku_id uuid not null references wantiss_import_private.general_catalogue_skus(id),
 product_title text not null, sku_name text not null,
 quantity integer not null check(quantity between 1 and 10000),
 unit_price_minor bigint not null check(unit_price_minor>0),
 primary key(order_id,sku_id)
);
create index general_order_line_sku on wantiss_import_private.general_order_lines(sku_id);
alter table wantiss_import_private.general_market_order_policy enable row level security;
alter table wantiss_import_private.general_shipping_rates enable row level security;
alter table wantiss_import_private.general_orders enable row level security;
alter table wantiss_import_private.general_order_lines enable row level security;
revoke all on wantiss_import_private.general_market_order_policy,wantiss_import_private.general_shipping_rates,wantiss_import_private.general_orders,wantiss_import_private.general_order_lines from public,anon,authenticated,service_role;
-- Integer arithmetic, half-up per order. No commission on shipping or tax.
create function wantiss_import_private.general_order_totals(p_subtotal bigint,p_shipping bigint,p_tax_minor bigint,p_commission_bps integer) returns jsonb
language plpgsql immutable set search_path='' as $$
declare tax bigint; fee bigint;
begin
 if p_subtotal is null or p_subtotal not between 1 and 1000000000000 or p_shipping is null or p_shipping not between 0 and 100000000000 or p_tax_minor is null or p_tax_minor not between 0 and 1000000000000 or p_commission_bps is null or p_commission_bps not between 0 and 10000 then raise exception 'GENERAL_ORDER_POLICY_UNCONFIGURED' using errcode='22023'; end if;
 tax:=p_tax_minor; -- server-quoted under an explicitly configured tax policy
 fee:=round(p_subtotal::numeric*p_commission_bps/10000)::bigint;
 return jsonb_build_object('subtotal_minor',p_subtotal,'shipping_minor',p_shipping,'tax_minor',tax,'commission_minor',fee,'total_minor',p_subtotal+p_shipping+tax,'merchant_net_minor',p_subtotal-fee+p_shipping);
end $$;
revoke all on function wantiss_import_private.general_order_totals(bigint,bigint,bigint,integer) from public,anon,authenticated,service_role;
