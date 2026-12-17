-- Founder decisions: one selected-cart checkout, independent merchant child orders;
-- merchant-configured delivery areas or store pickup. Future Wantiss centers stay disabled.
create table wantiss_import_private.general_checkout_parents(
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id),
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 operation_key uuid not null, currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 payment_rail text not null check(payment_rail in ('wallet','card')),
 total_minor bigint not null check(total_minor>0), refunded_minor bigint not null default 0 check(refunded_minor between 0 and total_minor),
 payment_state text not null default 'unpaid' check(payment_state in ('unpaid','paid','partially_refunded','refunded','disputed')),
 canonical_payment_ref text, created_at timestamptz not null default now(),
 unique(customer_id,operation_key),unique(payment_rail,canonical_payment_ref),check(payment_state='unpaid' or canonical_payment_ref is not null)
);
alter table wantiss_import_private.general_checkout_parents enable row level security;
revoke all on wantiss_import_private.general_checkout_parents from public,anon,authenticated,service_role;
create index general_checkout_market on wantiss_import_private.general_checkout_parents(market_id);
alter table wantiss_import_private.general_orders add column parent_id uuid not null references wantiss_import_private.general_checkout_parents(id),
 add column fulfillment_method text not null check(fulfillment_method in ('delivery','store_pickup','wantiss_collection')),
 add constraint general_order_one_merchant_per_parent unique(parent_id,business_id);
create table wantiss_import_private.general_delivery_areas(
 business_id uuid not null references public.businesses(id), market_id uuid not null references public.wantiss_shopping_markets(market_id),
 currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 department text not null check(length(department) between 1 and 100), city text not null check(length(city) between 1 and 100),
 fee_minor bigint not null check(fee_minor between 0 and 100000000000), enabled boolean not null default true,
 primary key(business_id,market_id,currency,department,city)
);
create index general_delivery_market on wantiss_import_private.general_delivery_areas(market_id);
create table wantiss_import_private.general_store_pickup(
 business_id uuid not null references public.businesses(id),market_id uuid not null references public.wantiss_shopping_markets(market_id),
 enabled boolean not null default false,
 primary key(business_id,market_id)
);
create index general_pickup_market on wantiss_import_private.general_store_pickup(market_id);
alter table wantiss_import_private.general_delivery_areas enable row level security;
alter table wantiss_import_private.general_store_pickup enable row level security;
revoke all on wantiss_import_private.general_delivery_areas,wantiss_import_private.general_store_pickup from public,anon,authenticated,service_role;
create function public.wantiss_general_set_delivery_area(p_business_id uuid,p_market_id uuid,p_currency text,p_department text,p_city text,p_fee_minor bigint,p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) then raise exception 'GENERAL_MARKET_INVALID' using errcode='22023'; end if;
 insert into wantiss_import_private.general_delivery_areas(business_id,market_id,currency,department,city,fee_minor,enabled)
 values(p_business_id,p_market_id,p_currency,lower(btrim(p_department)),lower(btrim(p_city)),p_fee_minor,p_enabled)
 on conflict(business_id,market_id,currency,department,city) do update set fee_minor=excluded.fee_minor,enabled=excluded.enabled;
 return p_enabled;
end $$;
create function public.wantiss_general_set_store_pickup(p_business_id uuid,p_market_id uuid,p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) or (p_enabled and not exists(select 1 from public.businesses where id=p_business_id and length(btrim(address))>0 and length(btrim(city))>0 and length(btrim(country))>0)) then raise exception 'GENERAL_PICKUP_LOCATION_REQUIRED' using errcode='22023'; end if;
 insert into wantiss_import_private.general_store_pickup(business_id,market_id,enabled) values(p_business_id,p_market_id,p_enabled) on conflict(business_id,market_id) do update set enabled=excluded.enabled;
 return p_enabled;
end $$;
create function public.wantiss_general_fulfillment_settings(p_business_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 return jsonb_build_object('areas',coalesce((select jsonb_agg(to_jsonb(a)-'business_id' order by market_id,department,city) from wantiss_import_private.general_delivery_areas a where business_id=p_business_id),'[]'),
 'pickup',coalesce((select jsonb_agg(to_jsonb(p)-'business_id' order by market_id) from wantiss_import_private.general_store_pickup p where business_id=p_business_id),'[]'),'wantiss_collection_enabled',false);
end $$;
create function wantiss_import_private.country_matches(p_code text,p_name text) returns boolean language sql immutable set search_path='' as $$
 select upper(btrim(p_name))=upper(p_code) or lower(btrim(p_name))=case upper(p_code) when 'US' then 'united states' when 'HT' then 'haiti' when 'DO' then 'dominican republic' when 'PH' then 'philippines' when 'CA' then 'canada' end
$$;
-- The parent quote uses selected cart lines grouped by merchant, exact saved buyer address and
-- merchant fulfillment choice. Currency/market must currently be identical; FX requires verified canonical rate locks.
-- A fresh server quote is mandatory again when payment is implemented.
create function wantiss_import_private.general_child_quote(p_market_id uuid,p_business_id uuid,p_items jsonb,p_method text,p_address_id uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare p wantiss_import_private.general_market_order_policy%rowtype; setting wantiss_import_private.settings%rowtype; x jsonb; k record; item_ids uuid[]:='{}'; qty integer; subtotal bigint:=0; fee bigint; tax bigint; curr text; lines jsonb:='[]'; sku uuid; addr public.user_addresses%rowtype; market_code text; pickup jsonb;
begin
 select * into setting from wantiss_import_private.settings where singleton;
 select * into p from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready;
 if not found or not setting.catalogue_enabled or not setting.checkout_enabled then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000'; end if;
 select country_code into market_code from public.wantiss_shopping_markets where market_id=p_market_id and is_listed;
 if not found then raise exception 'GENERAL_MARKET_INVALID' using errcode='22023'; end if;
 if jsonb_typeof(p_items)<>'array' or p_items is null or jsonb_array_length(p_items) not between 1 and 50 or octet_length(p_items::text)>16000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
 for x in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(x)<>'object' or x-'sku_id'-'quantity'<>'{}' or coalesce(x->>'sku_id','') !~ '^[0-9a-fA-F-]{36}$' or jsonb_typeof(x->'quantity')<>'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,5}$' then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  sku:=(x->>'sku_id')::uuid;qty:=(x->>'quantity')::integer;
  if sku=any(item_ids) or qty not between 1 and 10000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  item_ids:=array_append(item_ids,sku);
  select c.id product_id,c.title,c.currency,c.business_id,k0.id,k0.name,k0.price_minor,k0.inventory-k0.reserved stock into k
  from wantiss_import_private.general_catalogue_skus k0 join wantiss_import_private.general_catalogue c on c.id=k0.product_id where k0.id=sku and wantiss_import_private.catalogue_visible(c.id,p_market_id);
  if not found or k.business_id<>p_business_id or k.stock<qty or (curr is not null and curr<>k.currency) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023'; end if;
  curr:=k.currency;subtotal:=subtotal+k.price_minor*qty;
  lines:=lines||jsonb_build_array(jsonb_build_object('product_id',k.product_id,'title',k.title,'sku_id',k.id,'sku_name',k.name,'unit_price_minor',k.price_minor,'quantity',qty));
 end loop;
 if p_method='delivery' then
  select * into addr from public.user_addresses where id=p_address_id and user_id=auth.uid();
  if not found or not coalesce(wantiss_import_private.country_matches(market_code,addr.country),false) then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501'; end if;
  select fee_minor into fee from wantiss_import_private.general_delivery_areas where business_id=p_business_id and market_id=p_market_id and currency=curr and department=lower(btrim(addr.department)) and city=lower(btrim(addr.city)) and enabled;
 elsif p_method='store_pickup' then
  select jsonb_build_object('address',b.address,'city',b.city,'country',b.country) into pickup from public.businesses b join wantiss_import_private.general_store_pickup ps on ps.business_id=b.id where b.id=p_business_id and ps.market_id=p_market_id and ps.enabled and wantiss_import_private.country_matches(market_code,b.country) and length(btrim(b.address))>0;
  if found then fee:=0; end if;
 else raise exception 'GENERAL_FULFILLMENT_UNAVAILABLE' using errcode='55000'; end if;
 if fee is null then raise exception 'GENERAL_DELIVERY_AREA_UNAVAILABLE' using errcode='55000'; end if;
 tax:=round((subtotal+case when p.tax_base='products_and_shipping' then fee else 0 end)::numeric*p.tax_bps/10000)::bigint;
 return wantiss_import_private.general_order_totals(subtotal,fee,tax,setting.general_commission_bps)||jsonb_build_object('currency',curr,'business_id',p_business_id,'market_id',p_market_id,'items',lines,'fulfillment_method',p_method,'pickup',pickup);
end $$;
create function public.wantiss_general_cart_quote(p_market_id uuid,p_groups jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare g jsonb; q jsonb; result jsonb:='[]'; ids uuid[]:='{}'; bid uuid; curr text; subtotal bigint:=0; shipping bigint:=0; tax bigint:=0; total bigint:=0; num_lines integer:=0;
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_groups is null or jsonb_typeof(p_groups)<>'array' or jsonb_array_length(p_groups) not between 1 and 20 or octet_length(p_groups::text)>64000 then raise exception 'GENERAL_INVALID_CART' using errcode='22023'; end if;
 for g in select value from jsonb_array_elements(p_groups) loop
  if jsonb_typeof(g)<>'object' or g-'business_id'-'items'-'fulfillment_method'-'address_id'<>'{}' or g->>'business_id' is null then raise exception 'GENERAL_INVALID_CART' using errcode='22023'; end if;
  bid:=(g->>'business_id')::uuid;if bid=any(ids) then raise exception 'GENERAL_DUPLICATE_MERCHANT' using errcode='22023'; end if;
  ids:=array_append(ids,bid);
  q:=wantiss_import_private.general_child_quote(p_market_id,bid,g->'items',g->>'fulfillment_method',(g->>'address_id')::uuid);
  num_lines:=num_lines+jsonb_array_length(q->'items'); if num_lines>100 then raise exception 'GENERAL_CART_LIMIT' using errcode='22023'; end if;
  if curr is not null and curr<>q->>'currency' then raise exception 'GENERAL_MIXED_CURRENCY_REQUIRES_RATE_QUOTE' using errcode='22023'; end if;
  curr:=q->>'currency';subtotal:=subtotal+(q->>'subtotal_minor')::bigint;shipping:=shipping+(q->>'shipping_minor')::bigint;tax:=tax+(q->>'tax_minor')::bigint;total:=total+(q->>'total_minor')::bigint;
  result:=result||jsonb_build_array(q-'commission_minor'-'merchant_net_minor');
 end loop;
 return jsonb_build_object('market_id',p_market_id,'currency',curr,'subtotal_minor',subtotal,'shipping_minor',shipping,'tax_minor',tax,'total_minor',total,'merchants',result,'payment_methods',jsonb_build_array('wallet','card'));
end $$;
revoke all on function public.wantiss_general_set_delivery_area(uuid,uuid,text,text,text,bigint,boolean),public.wantiss_general_set_store_pickup(uuid,uuid,boolean),public.wantiss_general_fulfillment_settings(uuid),wantiss_import_private.country_matches(text,text),wantiss_import_private.general_child_quote(uuid,uuid,jsonb,text,uuid),public.wantiss_general_cart_quote(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_set_delivery_area(uuid,uuid,text,text,text,bigint,boolean),public.wantiss_general_set_store_pickup(uuid,uuid,boolean),public.wantiss_general_fulfillment_settings(uuid),public.wantiss_general_cart_quote(uuid,jsonb) to authenticated;
