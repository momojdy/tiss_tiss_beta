create schema auth;
create schema private;
create role anon;
create role authenticated;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;

create table private.goodies_wishes (
  id uuid primary key, owner_id uuid not null, product_id uuid not null, store_id text not null,
  expires_at timestamptz not null, blocked boolean not null default false
);
create table public.goodies_delivery_quotes (
  id uuid primary key, customer_id uuid not null, store_id text not null, address_payload jsonb not null,
  expires_at timestamptz not null, consumed_at timestamptz
);
create table private.goodies_wish_quotes (
  id uuid primary key, buyer_id uuid not null, wish_id uuid not null, delivery_quote_id uuid not null,
  expires_at timestamptz not null, wallet_key uuid not null,
  subtotal numeric not null, delivery_fee numeric not null, service_fee numeric not null
);
create table public.goodies_orders (
  id uuid primary key, order_code text not null, total numeric not null, status text not null
);
create table private.goodies_wish_orders (
  wish_id uuid not null, quote_id uuid primary key, order_id uuid not null, buyer_id uuid not null, recipient_id uuid not null
);
create table private.fixture_debits (payment_key text primary key, buyer uuid not null, amount numeric not null);
create function private.goodies_customer_can_access() returns boolean language sql stable as $$select auth.uid() is not null$$;
create function private.goodies_wish_grant_until(p_wish private.goodies_wishes,p_at timestamptz default now())
returns timestamptz language sql stable as $$
select p_wish.expires_at where p_wish.expires_at>p_at
$$;

-- Synthetic visibility and checkout probes. The runner loads the real public purchase RPC.
create function private.goodies_wish_destination(p_buyer uuid,p_wish uuid)
returns table(store_id text,address jsonb,phone text,price numeric,category text,name text)
language sql stable as $$
select w.store_id,'{"t":"fixture destination"}'::jsonb,'5550100',10::numeric,'groceries','fixture gift'
from private.goodies_wishes w where w.id=p_wish and w.owner_id<>p_buyer and not w.blocked
$$;
create function public.place_goodies_order_with_payment_once(
  p_key text,p_method text,p_store text,p_kind text,p_slot uuid,p_address jsonb,p_phone text,p_items jsonb,
  p_subtotal numeric,p_delivery numeric,p_service numeric,p_discount numeric,p_tip numeric,p_total numeric,p_coupon text,p_context jsonb
)
returns table(id uuid,order_code text,total numeric,status text)
language plpgsql as $$
declare placed uuid:=gen_random_uuid();
begin
  insert into private.fixture_debits values (p_key,auth.uid(),p_total);
  insert into public.goodies_orders values(placed,placed::text,p_total,'placed');
  return query select o.id,o.order_code,o.total,o.status from public.goodies_orders o where o.id=placed;
end;
$$;
