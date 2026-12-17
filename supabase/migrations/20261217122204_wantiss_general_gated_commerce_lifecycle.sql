-- General commerce: independent guarded wallet/card state, promotions, immutable order snapshots.
-- No global rollout settings are enabled by this migration.
alter table wantiss_import_private.settings
 add column general_wallet_enabled boolean not null default false,
 add column general_card_enabled boolean not null default false,
 add column general_settlement_enabled boolean not null default false;
alter table wantiss_import_private.general_market_order_policy
 alter column return_window_days set default 7,
 alter column acceptance_window_minutes set default 1440;
alter table wantiss_import_private.general_checkout_parents
 add column request_hash text,
 add column payment_expires_at timestamptz,
 add column payment_attempt_ref text,
 add column payment_failure text,
 add column cancelled_at timestamptz;
create unique index general_card_attempt_unique on wantiss_import_private.general_checkout_parents(payment_attempt_ref) where payment_attempt_ref is not null;
alter table wantiss_import_private.general_orders
 add column merchant_discount_minor bigint not null default 0 check(merchant_discount_minor>=0),
 add column wantiss_discount_minor bigint not null default 0 check(wantiss_discount_minor>=0),
 add column commission_gross_minor bigint not null default 0 check(commission_gross_minor>=0),
 add column return_window_days integer not null default 7 check(return_window_days between 0 and 365),
 add column acceptance_window_minutes integer not null default 1440 check(acceptance_window_minutes between 1 and 10080),
 add column stock_state text not null default 'reserved' check(stock_state in ('reserved','sold','released')),
 add column fulfillment_reference text,
 add column return_reason text,
 add column decision_reason text,
 add column settlement_beneficiary uuid references auth.users(id);
create index general_settlement_beneficiary on wantiss_import_private.general_orders(settlement_beneficiary) where settlement_beneficiary is not null;
alter table wantiss_import_private.general_order_lines
 add column regular_unit_price_minor bigint,
 add column merchant_discount_minor bigint not null default 0 check(merchant_discount_minor>=0),
 add column wantiss_discount_minor bigint not null default 0 check(wantiss_discount_minor>=0),
 add column promotion_id uuid;
create table wantiss_import_private.general_product_promotions(
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references wantiss_import_private.general_catalogue(id),
 funding text not null check(funding in ('merchant','wantiss')),
 discount_type text not null check(discount_type in ('percent','fixed')),
 discount_value bigint not null check(discount_value between 1 and 100000000000),
 starts_at timestamptz not null, ends_at timestamptz not null,
 enabled boolean not null default true, created_by uuid references auth.users(id),
 check(ends_at>starts_at and ends_at<=starts_at+interval '366 days'),
 check(discount_type<>'percent' or discount_value<=10000)
);
create index general_promotions_product on wantiss_import_private.general_product_promotions(product_id,funding,starts_at,ends_at);
create index general_promotions_actor on wantiss_import_private.general_product_promotions(created_by);
alter table wantiss_import_private.general_product_promotions enable row level security;
revoke all on wantiss_import_private.general_product_promotions from public,anon,authenticated,service_role;
alter table wantiss_import_private.general_order_lines add constraint general_order_line_promotion_fk foreign key(promotion_id) references wantiss_import_private.general_product_promotions(id);
create index general_order_line_promotion on wantiss_import_private.general_order_lines(promotion_id) where promotion_id is not null;
create table wantiss_import_private.general_order_events(
 id uuid primary key default gen_random_uuid(), order_id uuid not null references wantiss_import_private.general_orders(id),
 actor uuid references auth.users(id), action text not null, reason text, created_at timestamptz not null default now()
);
create index general_order_events_order on wantiss_import_private.general_order_events(order_id,created_at);
create index general_order_events_actor on wantiss_import_private.general_order_events(actor);
alter table wantiss_import_private.general_order_events enable row level security;
revoke all on wantiss_import_private.general_order_events from public,anon,authenticated,service_role;
-- Only one wallet ledger effect per reference + action. New scoped activity types, no alteration of existing financial records.
create unique index wallet_general_effect_once on public.wallet_transactions(activity_type,reference_id)
 where activity_type in ('general_order_payment','general_order_refund','general_order_settlement','general_import_subscription','general_import_topup') and reference_id is not null;

create function public.wantiss_general_admin_market_policy(p_market_id uuid,p_tax_bps integer,p_tax_base text,p_return_days integer,p_acceptance_minutes integer,p_ready boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('general.orders.manage','manage');
 perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) or p_ready is null or p_return_days is null or p_acceptance_minutes is null then raise exception 'GENERAL_INVALID_POLICY' using errcode='22023';end if;
 insert into wantiss_import_private.general_market_order_policy(market_id,tax_bps,tax_base,return_window_days,acceptance_window_minutes,shipping_mode,checkout_ready)
 values(p_market_id,p_tax_bps,p_tax_base,p_return_days,p_acceptance_minutes,'merchant',p_ready)
 on conflict(market_id) do update set tax_bps=excluded.tax_bps,tax_base=excluded.tax_base,return_window_days=excluded.return_window_days,acceptance_window_minutes=excluded.acceptance_window_minutes,shipping_mode='merchant',checkout_ready=excluded.checkout_ready;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'general_market_policy_changed','general_market',p_market_id::text,btrim(p_reason),jsonb_build_object('tax_bps',p_tax_bps,'tax_base',p_tax_base,'return_window_days',p_return_days,'acceptance_window_minutes',p_acceptance_minutes,'checkout_ready',p_ready));
end $$;
create function public.wantiss_general_admin_market_policies() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('general.orders.manage','view');
 return coalesce((select jsonb_agg(jsonb_build_object('market_id',m.market_id,'display_name',m.display_name,'tax_bps',p.tax_bps,'tax_base',p.tax_base,'return_window_days',coalesce(p.return_window_days,7),'acceptance_window_minutes',coalesce(p.acceptance_window_minutes,1440),'checkout_ready',coalesce(p.checkout_ready,false)) order by m.sort_order,m.market_id)
 from public.wantiss_shopping_markets m left join wantiss_import_private.general_market_order_policy p on p.market_id=m.market_id where m.is_listed),'[]');
end $$;
create function public.wantiss_general_set_promotion(p_product_id uuid,p_funding text,p_type text,p_value bigint,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare bid uuid; result uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select business_id into bid from wantiss_import_private.general_catalogue where id=p_product_id for update;
 if not found then raise exception 'GENERAL_PRODUCT_NOT_FOUND' using errcode='P0002';end if;
 if p_funding='merchant' then
  if not wantiss_import_private.general_member(bid,auth.uid()) or not wantiss_import_private.member_allowed(bid,auth.uid(),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 elsif p_funding='wantiss' then
  perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_other_business(bid);perform wantiss_import_private.require_reason(p_reason);
 else raise exception 'GENERAL_INVALID_PROMOTION' using errcode='22023';end if;
 if p_ends_at<=now() or (p_funding='wantiss' and p_type='percent' and p_value>(select general_commission_bps from wantiss_import_private.settings where singleton)) then raise exception 'GENERAL_INVALID_PROMOTION' using errcode='22023';end if;
 if exists(select 1 from wantiss_import_private.general_product_promotions where product_id=p_product_id and funding=p_funding and enabled and tstzrange(starts_at,ends_at,'[)')&&tstzrange(p_starts_at,p_ends_at,'[)')) then raise exception 'GENERAL_PROMOTION_OVERLAP' using errcode='22023';end if;
 insert into wantiss_import_private.general_product_promotions(product_id,funding,discount_type,discount_value,starts_at,ends_at,created_by)
 values(p_product_id,p_funding,p_type,p_value,p_starts_at,p_ends_at,auth.uid()) returning id into result;
 if p_funding='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state)
 values(auth.uid(),'general_promotion_created','general_product',p_product_id::text,btrim(p_reason),jsonb_build_object('promotion_id',result,'type',p_type,'value',p_value));end if;
 return result;
end $$;
create function public.wantiss_general_disable_promotion(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare p record;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select d.*,c.business_id into p from wantiss_import_private.general_product_promotions d join wantiss_import_private.general_catalogue c on c.id=d.product_id where d.id=p_id for update of d;
 if not found then raise exception 'GENERAL_PROMOTION_NOT_FOUND' using errcode='P0002';end if;
 if p.funding='merchant' then
  if not wantiss_import_private.general_member(p.business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 else perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_other_business(p.business_id);perform wantiss_import_private.require_reason(p_reason);end if;
 update wantiss_import_private.general_product_promotions set enabled=false where id=p_id;
 if p.funding='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(auth.uid(),'general_promotion_disabled','general_product',p.product_id::text,btrim(p_reason),jsonb_build_object('promotion_id',p_id));end if;
end $$;
-- Single best non-stacking offer per SKU; Wantiss-funded discount cannot exceed floor(commission) per unit.
create function wantiss_import_private.general_price(p_product uuid,p_unit bigint,p_bps integer) returns jsonb
language sql stable set search_path='' as $$
 select coalesce((select jsonb_build_object('id',z.id,'funding',z.funding,'discount',z.discount) from (
  select p.id,p.funding,least(p_unit-1,case when p.funding='wantiss' then floor(p_unit::numeric*p_bps/10000)::bigint else p_unit-1 end,
    case when p.discount_type='percent' then round(p_unit::numeric*p.discount_value/10000)::bigint else p.discount_value end) discount
  from wantiss_import_private.general_product_promotions p where p.product_id=p_product and p.enabled and p.starts_at<=now() and p.ends_at>now()) z where z.discount>0 order by z.discount desc,(z.funding='wantiss') desc,z.id limit 1),'{}'::jsonb)
$$;
create or replace function wantiss_import_private.general_child_quote(p_market_id uuid,p_business_id uuid,p_items jsonb,p_method text,p_address_id uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare p wantiss_import_private.general_market_order_policy%rowtype; setting wantiss_import_private.settings%rowtype; x jsonb; k record; item_ids uuid[]:='{}'; qty integer; subtotal bigint:=0; fee bigint; tax bigint; curr text; lines jsonb:='[]'; sku uuid; addr public.user_addresses%rowtype; market_code text; pickup jsonb; promo jsonb; discount bigint; merchant_discount bigint:=0; wantiss_discount bigint:=0; commission_gross bigint;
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
  curr:=k.currency;
  if exists(select 1 from public.business_members where business_id=p_business_id and user_id=auth.uid()) then raise exception 'GENERAL_SELF_PURCHASE' using errcode='42501';end if;
  promo:=wantiss_import_private.general_price(k.product_id,k.price_minor,setting.general_commission_bps);discount:=coalesce((promo->>'discount')::bigint,0);
  subtotal:=subtotal+(k.price_minor-discount)*qty;
  merchant_discount:=merchant_discount+case when promo->>'funding'='merchant' then discount*qty else 0 end;
  wantiss_discount:=wantiss_discount+case when promo->>'funding'='wantiss' then discount*qty else 0 end;
  lines:=lines||jsonb_build_array(jsonb_build_object('product_id',k.product_id,'title',k.title,'sku_id',k.id,'sku_name',k.name,'unit_price_minor',k.price_minor-discount,'regular_unit_price_minor',k.price_minor,'quantity',qty,'promotion_id',promo->>'id','merchant_discount_minor',case when promo->>'funding'='merchant' then discount*qty else 0 end,'wantiss_discount_minor',case when promo->>'funding'='wantiss' then discount*qty else 0 end));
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
 commission_gross:=round((subtotal+wantiss_discount)::numeric*setting.general_commission_bps/10000)::bigint;
 return jsonb_build_object('subtotal_minor',subtotal,'shipping_minor',fee,'tax_minor',tax,'commission_minor',commission_gross-wantiss_discount,'commission_gross_minor',commission_gross,'merchant_net_minor',subtotal-commission_gross+wantiss_discount+fee,'total_minor',subtotal+fee+tax,'merchant_discount_minor',merchant_discount,'wantiss_discount_minor',wantiss_discount,'commission_bps',setting.general_commission_bps)||jsonb_build_object('currency',curr,'business_id',p_business_id,'market_id',p_market_id,'items',lines,'fulfillment_method',p_method,'pickup',pickup);
end $$;
create or replace function public.wantiss_general_cart_quote(p_market_id uuid,p_groups jsonb) returns jsonb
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
  result:=result||jsonb_build_array(q-'commission_minor'-'commission_gross_minor'-'merchant_net_minor'-'commission_bps');
 end loop;
 return jsonb_build_object('market_id',p_market_id,'currency',curr,'subtotal_minor',subtotal,'shipping_minor',shipping,'tax_minor',tax,'total_minor',total,'merchants',result,'payment_methods',(select to_jsonb(array_remove(array[case when general_wallet_enabled and curr='USD' then 'wallet' end,case when general_card_enabled and curr='USD' then 'card' end],null)) from wantiss_import_private.settings where singleton));
end $$;
-- Only a canonical paid order can post a wallet effect. Existing wallet-account trigger
-- enforces restricted spending. USD is the wallet's actual ledger currency.
create function wantiss_import_private.general_wallet_effect(p_user uuid,p_amount_minor bigint,p_direction text,p_activity text,p_reference uuid,p_meta jsonb) returns uuid
language plpgsql set search_path='' as $$
declare result uuid; existing public.wallet_transactions%rowtype; amount_units numeric:=p_amount_minor::numeric/100;
begin
 if p_user is null or p_amount_minor is null or p_amount_minor<=0 or p_amount_minor>10000000000 or p_reference is null or p_direction is null or p_activity is null or
 (p_direction,p_activity) not in (('debit','general_order_payment'),('credit','general_order_refund'),('credit','general_order_settlement'),('debit','general_import_subscription'),('debit','general_import_topup')) then raise exception 'GENERAL_INVALID_WALLET_EFFECT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_activity||':'||p_reference::text,0));
 select * into existing from public.wallet_transactions where activity_type=p_activity and reference_id=p_reference::text;
 if found then
  if (existing.user_id,existing.wallet_amount,existing.direction) is distinct from (p_user,amount_units,p_direction) then raise exception 'GENERAL_WALLET_REPLAY_CONFLICT' using errcode='23514';end if;
  return existing.id;
 end if;
 if p_direction='debit' then
  perform private.lock_wallet_account_access(p_user);
  if private.wallet_account_access(p_user)<>'active' then raise exception 'GENERAL_WALLET_NOT_ACTIVE' using errcode='42501';end if;
  update public.wallets set balance=balance-amount_units,updated_at=now() where user_id=p_user and balance::text not in ('NaN','Infinity','-Infinity') and balance>=amount_units;
  if not found then raise exception 'GENERAL_INSUFFICIENT_WALLET' using errcode='55000';end if;
 else
  update public.wallets set balance=balance+amount_units,updated_at=now() where user_id=p_user and balance::text not in ('NaN','Infinity','-Infinity');
  if not found then raise exception 'GENERAL_WALLET_NOT_FOUND' using errcode='55000';end if;
 end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(p_user,amount_units,amount_units,'USD','completed',replace(p_activity,'_',' '),'General',p_activity,p_direction,p_reference::text,p_meta) returning id into result;
 return result;
end $$;
-- Safe order projection: only the relevant buyer/merchant/admin receives it. Never expose provider IDs.
create function wantiss_import_private.general_order_view(o wantiss_import_private.general_orders,p_merchant boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',o.id,'parent_id',o.parent_id,'business_id',o.business_id,'merchant_name',(select name from public.businesses where id=o.business_id),
 'state',o.state,'payment_state',o.payment_state,'currency',o.currency,'payment_rail',o.payment_rail,'subtotal_minor',o.subtotal_minor,'shipping_minor',o.shipping_minor,'tax_minor',o.tax_minor,'total_minor',o.total_minor,'merchant_discount_minor',o.merchant_discount_minor,'wantiss_discount_minor',o.wantiss_discount_minor,
 'fulfillment_method',o.fulfillment_method,'address',o.address_snapshot,'acceptance_deadline',o.acceptance_deadline,'delivered_at',o.delivered_at,'settle_after',o.settle_after,'settled_at',o.settled_at,'fulfillment_reference',o.fulfillment_reference,'return_reason',o.return_reason,'decision_reason',o.decision_reason,'created_at',o.created_at,
 'items',coalesce((select jsonb_agg(jsonb_build_object('sku_id',l.sku_id,'title',l.product_title,'sku_name',l.sku_name,'quantity',l.quantity,'unit_price_minor',l.unit_price_minor) order by l.sku_id) from wantiss_import_private.general_order_lines l where l.order_id=o.id),'[]'))
 ||case when p_merchant then jsonb_build_object('commission_minor',o.commission_minor,'merchant_net_minor',o.merchant_net_minor) else '{}'::jsonb end
$$;
create function public.wantiss_general_orders(p_business_id uuid default null,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) or (p_business_id is not null and not exists(select 1 from public.business_members where business_id=p_business_id and user_id=auth.uid() and role in ('owner','admin'))) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(wantiss_import_private.general_order_view(x.o,p_business_id is not null) order by x.created_at desc,x.id) from (select o,o.created_at,o.id from wantiss_import_private.general_orders o where (p_business_id is null and o.customer_id=auth.uid()) or (p_business_id is not null and o.business_id=p_business_id) order by o.created_at desc,o.id offset p_offset limit p_limit) x),'[]');
end $$;
create function public.wantiss_general_admin_orders(p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('general.orders.manage','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(wantiss_import_private.general_order_view(x.o,true) order by x.created_at desc,x.id) from (select o,o.created_at,o.id from wantiss_import_private.general_orders o order by created_at desc,id offset p_offset limit p_limit) x),'[]');
end $$;
-- Snapshot of all children and selected quantities, stock reserved before a card request.
-- Wallet is committed in the same SQL transaction; provider card request is separate.
create function public.wantiss_general_begin_checkout(p_market_id uuid,p_groups jsonb,p_rail text,p_operation_key uuid,p_expected_total bigint,p_expected_currency text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s wantiss_import_private.settings%rowtype; par wantiss_import_private.general_checkout_parents%rowtype; policy wantiss_import_private.general_market_order_policy%rowtype; q jsonb; child jsonb; g jsonb; item jsonb; oid uuid; tx uuid; snap jsonb; addr public.user_addresses%rowtype; fingerprint text; bid uuid;
begin
 if not wantiss_import_private.account_allowed(auth.uid()) or p_operation_key is null or p_rail is null or p_rail not in ('wallet','card') or p_expected_total is null or p_expected_total<=0 or p_expected_currency is null then raise exception 'GENERAL_INVALID_CHECKOUT' using errcode='22023';end if;
 fingerprint:=md5(jsonb_build_object('market',p_market_id,'groups',p_groups,'rail',p_rail,'total',p_expected_total,'currency',p_expected_currency)::text);
 select * into s from wantiss_import_private.settings where singleton for update;
 select * into par from wantiss_import_private.general_checkout_parents where customer_id=auth.uid() and operation_key=p_operation_key for update;
 if found then
  if par.request_hash is distinct from fingerprint then raise exception 'GENERAL_CHECKOUT_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',par.id,'payment_state',par.payment_state,'total_minor',par.total_minor,'currency',par.currency,'payment_rail',par.payment_rail,'cancelled',par.cancelled_at is not null);
 end if;
 if not s.checkout_enabled or not s.catalogue_enabled or (p_rail='wallet' and (not s.general_wallet_enabled or p_expected_currency<>'USD')) or (p_rail='card' and (not s.general_card_enabled or p_expected_currency<>'USD')) then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000';end if;
 q:=public.wantiss_general_cart_quote(p_market_id,p_groups);
 if q->>'currency'<>p_expected_currency or (q->>'total_minor')::bigint<>p_expected_total then raise exception 'GENERAL_QUOTE_CHANGED' using errcode='40001';end if;
 select * into policy from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready for share;
 if not found then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000';end if;
 -- All General catalogue/discount/checkout writers acquire settings first; sorted SKU locks also prevent concurrent oversell.
 perform 1 from wantiss_import_private.general_catalogue_skus k where k.id in (select (j->>'sku_id')::uuid from jsonb_array_elements(q->'merchants') c cross join lateral jsonb_array_elements(c->'items') j) order by k.id for update;
 insert into wantiss_import_private.general_checkout_parents(customer_id,market_id,operation_key,currency,payment_rail,total_minor,request_hash,payment_expires_at)
 values(auth.uid(),p_market_id,p_operation_key,p_expected_currency,p_rail,p_expected_total,fingerprint,now()+interval '15 minutes') returning * into par;
 for g in select value from jsonb_array_elements(p_groups) loop
  bid:=(g->>'business_id')::uuid;
  child:=wantiss_import_private.general_child_quote(p_market_id,bid,g->'items',g->>'fulfillment_method',(g->>'address_id')::uuid);
  if child->>'fulfillment_method'='delivery' then
   select * into addr from public.user_addresses where id=(g->>'address_id')::uuid and user_id=auth.uid() for share;
   if not found then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501';end if;
   snap:=jsonb_build_object('recipient_name',addr.recipient_name,'phone_number',addr.phone_number,'country',addr.country,'department',addr.department,'city',addr.city,'street_address',addr.street_address);
  else snap:=child->'pickup';end if;
  insert into wantiss_import_private.general_orders(customer_id,business_id,market_id,parent_id,operation_key,currency,payment_rail,subtotal_minor,shipping_minor,tax_minor,commission_bps,commission_minor,commission_gross_minor,merchant_discount_minor,wantiss_discount_minor,address_snapshot,fulfillment_method,return_window_days,acceptance_window_minutes)
  values(auth.uid(),bid,p_market_id,par.id,gen_random_uuid(),p_expected_currency,p_rail,(child->>'subtotal_minor')::bigint,(child->>'shipping_minor')::bigint,(child->>'tax_minor')::bigint,(child->>'commission_bps')::integer,(child->>'commission_minor')::bigint,(child->>'commission_gross_minor')::bigint,(child->>'merchant_discount_minor')::bigint,(child->>'wantiss_discount_minor')::bigint,snap,child->>'fulfillment_method',policy.return_window_days,policy.acceptance_window_minutes) returning id into oid;
  for item in select value from jsonb_array_elements(child->'items') loop
   update wantiss_import_private.general_catalogue_skus set reserved=reserved+(item->>'quantity')::integer where id=(item->>'sku_id')::uuid and inventory-reserved>=(item->>'quantity')::integer;
   if not found then raise exception 'GENERAL_STOCK_CHANGED' using errcode='40001';end if;
   insert into wantiss_import_private.general_order_lines(order_id,sku_id,product_title,sku_name,quantity,unit_price_minor,regular_unit_price_minor,merchant_discount_minor,wantiss_discount_minor,promotion_id)
   values(oid,(item->>'sku_id')::uuid,item->>'title',item->>'sku_name',(item->>'quantity')::integer,(item->>'unit_price_minor')::bigint,(item->>'regular_unit_price_minor')::bigint,(item->>'merchant_discount_minor')::bigint,(item->>'wantiss_discount_minor')::bigint,(item->>'promotion_id')::uuid);
  end loop;
  insert into wantiss_import_private.general_order_events(order_id,actor,action) values(oid,auth.uid(),'reserved');
 end loop;
 if (select sum(total_minor) from wantiss_import_private.general_orders where parent_id=par.id)<>par.total_minor then raise exception 'GENERAL_QUOTE_CHANGED' using errcode='40001';end if;
 if p_rail='wallet' then
  tx:=wantiss_import_private.general_wallet_effect(auth.uid(),par.total_minor,'debit','general_order_payment',par.id,jsonb_build_object('parent_id',par.id));
  perform wantiss_import_private.general_mark_parent_paid(par.id,tx::text);
  par.payment_state:='paid';
 end if;
 return jsonb_build_object('id',par.id,'payment_state',par.payment_state,'total_minor',par.total_minor,'currency',par.currency,'payment_rail',par.payment_rail,'cancelled',false);
end $$;
-- Paid stock transition: never allow card/Wallet amount to originate from a client.
create function wantiss_import_private.general_mark_parent_paid(p_parent uuid,p_ref text) returns void
language plpgsql set search_path='' as $$
declare par wantiss_import_private.general_checkout_parents%rowtype; o wantiss_import_private.general_orders%rowtype; l record;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into par from wantiss_import_private.general_checkout_parents where id=p_parent for update;
 if not found or p_ref is null or length(p_ref) not between 1 and 255 then raise exception 'GENERAL_PAYMENT_INVALID' using errcode='22023';end if;
 if par.payment_state<>'unpaid' then
  if par.canonical_payment_ref=p_ref then return;end if;raise exception 'GENERAL_PAYMENT_REPLAY_CONFLICT' using errcode='23514';
 end if;
 if par.cancelled_at is not null then raise exception 'GENERAL_PAYMENT_CANCELLED' using errcode='55000';end if;
 if (select sum(total_minor) from wantiss_import_private.general_orders where parent_id=par.id) is distinct from par.total_minor then raise exception 'GENERAL_PAYMENT_TOTAL_MISMATCH' using errcode='23514';end if;
 for o in select * from wantiss_import_private.general_orders where parent_id=par.id order by id for update loop
  if o.state<>'payment_pending' or o.stock_state<>'reserved' then raise exception 'GENERAL_PAYMENT_STATE_CONFLICT' using errcode='23514';end if;
  for l in select * from wantiss_import_private.general_order_lines where order_id=o.id order by sku_id loop
   update wantiss_import_private.general_catalogue_skus set inventory=inventory-l.quantity,reserved=reserved-l.quantity where id=l.sku_id and reserved>=l.quantity and inventory>=l.quantity;
   if not found then raise exception 'GENERAL_STOCK_CONFLICT' using errcode='23514';end if;
  end loop;
  update wantiss_import_private.general_orders set payment_state='paid',payment_reference=p_ref||':'||o.id,state='awaiting_acceptance',stock_state='sold',acceptance_deadline=now()+o.acceptance_window_minutes*interval '1 minute',updated_at=now() where id=o.id;
  insert into wantiss_import_private.general_order_events(order_id,action) values(o.id,'paid');
  perform wantiss_import_private.notify_general_business(o.business_id,'general_order_paid','New General order','A paid order is awaiting your acceptance.');
 end loop;
 update wantiss_import_private.general_checkout_parents set payment_state='paid',canonical_payment_ref=p_ref where id=par.id;
end $$;
-- Release a child's stock once. Returned goods are restored only after a reviewed return.
create function wantiss_import_private.general_release_stock(p_order uuid,p_restock boolean) returns void
language plpgsql set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;l record;
begin
 select * into o from wantiss_import_private.general_orders where id=p_order for update;
 if not found then raise exception 'GENERAL_ORDER_NOT_FOUND' using errcode='P0002';end if;
 if o.stock_state='released' then return;end if;
 for l in select * from wantiss_import_private.general_order_lines where order_id=o.id order by sku_id loop
  if o.stock_state='reserved' then
   update wantiss_import_private.general_catalogue_skus set reserved=reserved-l.quantity where id=l.sku_id and reserved>=l.quantity;
   if not found then raise exception 'GENERAL_STOCK_CONFLICT' using errcode='23514';end if;
  elsif p_restock then update wantiss_import_private.general_catalogue_skus set inventory=inventory+l.quantity where id=l.sku_id;end if;
 end loop;
 update wantiss_import_private.general_orders set stock_state='released' where id=o.id;
end $$;
create function wantiss_import_private.general_finish_refund(p_order uuid,p_ref text) returns void
language plpgsql set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;par wantiss_import_private.general_checkout_parents%rowtype;next_refunded bigint;
begin
 select parent_id into par.id from wantiss_import_private.general_orders where id=p_order;
 if not found then raise exception 'GENERAL_ORDER_NOT_FOUND' using errcode='P0002';end if;
 select * into par from wantiss_import_private.general_checkout_parents where id=par.id for update;
 select * into o from wantiss_import_private.general_orders where id=p_order for update;
 if o.payment_state='refunded' then
  if o.refund_reference=p_ref then return;end if;raise exception 'GENERAL_REFUND_REPLAY_CONFLICT' using errcode='23514';
 end if;
 if o.payment_state<>'refund_pending' or o.settled_at is not null or p_ref is null or length(p_ref) not between 1 and 255 or par.payment_state not in ('paid','partially_refunded') then raise exception 'GENERAL_REFUND_NOT_ALLOWED' using errcode='55000';end if;
 next_refunded:=par.refunded_minor+o.total_minor;
 if next_refunded>par.total_minor then raise exception 'GENERAL_REFUND_AMOUNT_CONFLICT' using errcode='23514';end if;
 update wantiss_import_private.general_orders set payment_state='refunded',refund_reference=p_ref,updated_at=now() where id=o.id;
 update wantiss_import_private.general_checkout_parents set refunded_minor=next_refunded,payment_state=case when next_refunded=total_minor then 'refunded' else 'partially_refunded' end where id=par.id;
 insert into wantiss_import_private.general_order_events(order_id,action) values(o.id,'refunded');
end $$;
create function wantiss_import_private.general_request_refund(p_order uuid,p_state text,p_reason text,p_restock boolean) returns void
language plpgsql set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;tx uuid;
begin
 select * into o from wantiss_import_private.general_orders where id=p_order for update;
 if not found or p_state not in ('rejected','cancelled','returned') or o.payment_state<>'paid' or o.settled_at is not null then raise exception 'GENERAL_REFUND_NOT_ALLOWED' using errcode='55000';end if;
 update wantiss_import_private.general_orders set state=p_state,payment_state='refund_pending',decision_reason=p_reason,updated_at=now() where id=o.id;
 perform wantiss_import_private.general_release_stock(o.id,p_restock);
 if o.payment_rail='wallet' then
  if o.currency<>'USD' then raise exception 'GENERAL_WALLET_CURRENCY' using errcode='55000';end if;
  tx:=wantiss_import_private.general_wallet_effect(o.customer_id,o.total_minor,'credit','general_order_refund',o.id,jsonb_build_object('parent_id',o.parent_id,'order_id',o.id));
  perform wantiss_import_private.general_finish_refund(o.id,tx::text);
 end if;
end $$;
-- Acquiring the singleton before the parent/children serializes refunds and settlement.
create function public.wantiss_general_order_action(p_order_id uuid,p_action text,p_reason text default null,p_reference text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;par wantiss_import_private.general_checkout_parents%rowtype;buyer boolean;merchant boolean;is_admin boolean:=false;requested text:=btrim(coalesce(p_reason,''));
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select parent_id into par.id from wantiss_import_private.general_orders where id=p_order_id;
 if not found then raise exception 'GENERAL_ORDER_NOT_FOUND' using errcode='P0002';end if;
 select * into par from wantiss_import_private.general_checkout_parents where id=par.id for update;
 select * into o from wantiss_import_private.general_orders where id=p_order_id for update;
 buyer:=o.customer_id=auth.uid();
 merchant:=exists(select 1 from public.business_members where business_id=o.business_id and user_id=auth.uid() and role in ('owner','admin'));
 if p_action in ('admin_confirm_delivery','admin_accept_return','admin_reject_return') then
  perform wantiss_import_private.require_admin('general.orders.manage','manage');
  perform wantiss_import_private.require_other_business(o.business_id);
  if buyer then raise exception 'GENERAL_SELF_REVIEW' using errcode='42501';end if;
  perform wantiss_import_private.require_reason(p_reason);
  if p_action='admin_accept_return' then perform wantiss_import_private.require_admin('finance.refund','manage');end if;
  is_admin:=true;
 end if;
 if not buyer and not merchant and not is_admin then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_action='accept' and merchant and o.state='awaiting_acceptance' and o.payment_state='paid' and now()<o.acceptance_deadline then
  update wantiss_import_private.general_orders set state='accepted',updated_at=now() where id=o.id;
 elsif p_action='reject' and merchant and o.state='awaiting_acceptance' and o.payment_state='paid' then
  perform wantiss_import_private.require_reason(p_reason);perform wantiss_import_private.general_request_refund(o.id,'rejected',requested,true);
 elsif p_action='cancel' and buyer and o.state='awaiting_acceptance' and o.payment_state='paid' then
  perform wantiss_import_private.general_request_refund(o.id,'cancelled','Buyer cancelled before acceptance',true);
 elsif p_action='ship' and merchant and o.state='accepted' and o.payment_state='paid' and length(btrim(coalesce(p_reference,''))) between 2 and 250 then
  update wantiss_import_private.general_orders set state='shipped',fulfillment_reference=btrim(p_reference),updated_at=now() where id=o.id;
 elsif ((p_action='confirm_receipt' and buyer) or (p_action='admin_confirm_delivery' and is_admin)) and o.state='shipped' and o.payment_state='paid' then
  update wantiss_import_private.general_orders set state='delivered',delivered_at=now(),settle_after=now()+o.return_window_days*interval '1 day',updated_at=now() where id=o.id;
 elsif p_action='request_return' and buyer and o.state='delivered' and o.payment_state='paid' and o.settled_at is null and now()<o.settle_after then
  perform wantiss_import_private.require_reason(p_reason);
  update wantiss_import_private.general_orders set state='return_requested',return_reason=requested,updated_at=now() where id=o.id;
 elsif p_action='admin_accept_return' and is_admin and o.state='return_requested' and o.payment_state='paid' then
  -- Do not silently restock returned goods; merchant must verify usable inventory and update stock separately.
  perform wantiss_import_private.general_request_refund(o.id,'returned',requested,false);
 elsif p_action='admin_reject_return' and is_admin and o.state='return_requested' and o.payment_state='paid' then
  update wantiss_import_private.general_orders set state='delivered',decision_reason=requested,updated_at=now() where id=o.id;
 else raise exception 'GENERAL_ACTION_NOT_ALLOWED' using errcode='55000';end if;
 insert into wantiss_import_private.general_order_events(order_id,actor,action,reason) values(o.id,auth.uid(),p_action,nullif(requested,''));
 if is_admin then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(auth.uid(),p_action,'general_order',o.id::text,requested,jsonb_build_object('order_id',o.id));end if;
 select * into o from wantiss_import_private.general_orders where id=o.id;
 return wantiss_import_private.general_order_view(o,merchant or is_admin);
end $$;
-- Service sweeper may expire paid but unaccepted orders; no real schedule installed.
create function public.wantiss_general_expire_acceptance(p_limit integer default 20) returns integer
language plpgsql security definer set search_path='' as $$
declare o record;n integer:=0;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 for o in select id,parent_id from wantiss_import_private.general_orders where state='awaiting_acceptance' and payment_state='paid' and acceptance_deadline<=now() order by acceptance_deadline,id limit p_limit loop
  perform 1 from wantiss_import_private.general_checkout_parents where id=o.parent_id for update;
  perform wantiss_import_private.general_request_refund(o.id,'cancelled','Merchant acceptance expired',true);
  insert into wantiss_import_private.general_order_events(order_id,action) values(o.id,'acceptance_expired');n:=n+1;
 end loop;
 return n;
end $$;
-- Card reservation: service only. The external adapter must verify the authenticated buyer
-- and Stripe PaymentIntent server-side, never use a client-supplied amount.
create function public.wantiss_general_card_context(p_actor uuid,p_parent uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare p wantiss_import_private.general_checkout_parents%rowtype;
begin
 select * into p from wantiss_import_private.general_checkout_parents where id=p_parent and customer_id=p_actor and payment_rail='card';
 if not found or not wantiss_import_private.account_allowed(p_actor) or not exists(select 1 from wantiss_import_private.settings where singleton and checkout_enabled and general_card_enabled) or p.cancelled_at is not null or p.payment_expires_at<=now() then raise exception 'GENERAL_CARD_NOT_AVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('id',p.id,'customer_id',p.customer_id,'total_minor',p.total_minor,'currency',p.currency,'payment_state',p.payment_state,'attempt_ref',p.payment_attempt_ref);
end $$;
create function public.wantiss_general_card_bind(p_actor uuid,p_parent uuid,p_intent text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.general_checkout_parents%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.general_checkout_parents where id=p_parent and customer_id=p_actor and payment_rail='card' for update;
 if not found or p_intent is null or p_intent !~ '^pi_[A-Za-z0-9_]{8,200}$' or (p.payment_attempt_ref is not null and p.payment_attempt_ref<>p_intent) or p.cancelled_at is not null or p.payment_state<>'unpaid' then raise exception 'GENERAL_CARD_BIND_CONFLICT' using errcode='23514';end if;
 update wantiss_import_private.general_checkout_parents set payment_attempt_ref=p_intent where id=p.id;
 return true;
end $$;
create function public.wantiss_general_card_paid(p_parent uuid,p_intent text,p_amount bigint,p_currency text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.general_checkout_parents%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.general_checkout_parents where id=p_parent and payment_rail='card' for update;
 if not found or p_intent is null or p.payment_attempt_ref is distinct from p_intent or (p.total_minor,p.currency) is distinct from (p_amount,upper(p_currency)) then raise exception 'GENERAL_CARD_PAYMENT_MISMATCH' using errcode='23514';end if;
 -- Finalization continues despite kill switch, because payment may already have been accepted.
 perform wantiss_import_private.general_mark_parent_paid(p.id,p_intent);
 return true;
end $$;
create function public.wantiss_general_card_cancelled(p_parent uuid,p_intent text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.general_checkout_parents%rowtype; o record;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.general_checkout_parents where id=p_parent and payment_rail='card' for update;
 if not found or p.payment_attempt_ref is distinct from p_intent or p.payment_state<>'unpaid' then raise exception 'GENERAL_CARD_CANCEL_CONFLICT' using errcode='23514';end if;
 if p.cancelled_at is not null then return true;end if;
 for o in select id from wantiss_import_private.general_orders where parent_id=p.id order by id loop
  perform wantiss_import_private.general_release_stock(o.id,true);
  update wantiss_import_private.general_orders set state='cancelled',decision_reason='Payment cancelled',updated_at=now() where id=o.id;
 end loop;
 update wantiss_import_private.general_checkout_parents set cancelled_at=now(),payment_failure='cancelled' where id=p.id;
 return true;
end $$;
create function public.wantiss_general_card_refund_queue(p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id order_id,o.parent_id,o.total_minor,o.currency,p.canonical_payment_ref intent_id from wantiss_import_private.general_orders o join wantiss_import_private.general_checkout_parents p on p.id=o.parent_id where o.payment_rail='card' and o.payment_state='refund_pending' and p.payment_state in ('paid','partially_refunded') order by o.updated_at,o.id limit p_limit) x),'[]');
end $$;
create function public.wantiss_general_card_refunded(p_order uuid,p_refund text,p_intent text,p_amount bigint,p_currency text) returns boolean
language plpgsql security definer set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;p wantiss_import_private.general_checkout_parents%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select parent_id into p.id from wantiss_import_private.general_orders where id=p_order and payment_rail='card';
 if not found then raise exception 'GENERAL_REFUND_NOT_FOUND' using errcode='P0002';end if;
 select * into p from wantiss_import_private.general_checkout_parents where id=p.id for update;
 select * into o from wantiss_import_private.general_orders where id=p_order for update;
 if (p.canonical_payment_ref,o.total_minor,o.currency) is distinct from (p_intent,p_amount,upper(p_currency)) or p_refund is null or p_refund !~ '^re_[A-Za-z0-9_]{8,200}$' then raise exception 'GENERAL_REFUND_MISMATCH' using errcode='23514';end if;
 perform wantiss_import_private.general_finish_refund(o.id,p_refund);
 return true;
end $$;
create table wantiss_import_private.general_payout_preferences(
 business_id uuid primary key references public.businesses(id),owner_id uuid not null references auth.users(id),
 method text not null check(method in ('wallet','digital_wallet','bank_transfer','bank_card')),updated_at timestamptz not null default now()
);
create index general_payout_preference_owner on wantiss_import_private.general_payout_preferences(owner_id);
alter table wantiss_import_private.general_payout_preferences enable row level security;
revoke all on wantiss_import_private.general_payout_preferences from public,anon,authenticated,service_role;
create function public.wantiss_general_set_payout_preference(p_business uuid,p_method text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business,auth.uid()) or not exists(select 1 from public.business_members where business_id=p_business and user_id=auth.uid() and role='owner') then raise exception 'GENERAL_OWNER_REQUIRED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 insert into wantiss_import_private.general_payout_preferences(business_id,owner_id,method) values(p_business,auth.uid(),p_method)
 on conflict(business_id) do update set owner_id=excluded.owner_id,method=excluded.method,updated_at=now();
end $$;
create function public.wantiss_general_payout_preference(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) or not exists(select 1 from public.business_members where business_id=p_business and user_id=auth.uid() and role in ('owner','admin')) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return jsonb_build_object('method',(select method from wantiss_import_private.general_payout_preferences where business_id=p_business),
 'wallet_enabled',(select general_settlement_enabled from wantiss_import_private.settings where singleton),
 'digital_wallet_enabled',false,'bank_transfer_enabled',false,'bank_card_enabled',false);
end $$;
create function public.wantiss_general_settle_wallet(p_order uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare o wantiss_import_private.general_orders%rowtype;par wantiss_import_private.general_checkout_parents%rowtype;pref wantiss_import_private.general_payout_preferences%rowtype;tx uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton and general_settlement_enabled for update;
 if not found then raise exception 'GENERAL_SETTLEMENT_DISABLED' using errcode='55000';end if;
 select parent_id into par.id from wantiss_import_private.general_orders where id=p_order;
 if not found then raise exception 'GENERAL_ORDER_NOT_FOUND' using errcode='P0002';end if;
 select * into par from wantiss_import_private.general_checkout_parents where id=par.id for update;
 select * into o from wantiss_import_private.general_orders where id=p_order for update;
 if o.settled_at is not null then return true;end if;
 if o.state<>'delivered' or o.payment_state<>'paid' or par.payment_state not in ('paid','partially_refunded') or o.settle_after is null or o.settle_after>now() or o.currency<>'USD' then raise exception 'GENERAL_SETTLEMENT_NOT_AVAILABLE' using errcode='55000';end if;
 select * into pref from wantiss_import_private.general_payout_preferences where business_id=o.business_id and method='wallet' for update;
 if not found or not exists(select 1 from public.business_members where business_id=o.business_id and user_id=pref.owner_id and role='owner') or not exists(select 1 from public.businesses where id=o.business_id and verification='verified' and payout_ready) or not wantiss_import_private.account_allowed(pref.owner_id) or private.wallet_account_access(pref.owner_id)<>'active' then raise exception 'GENERAL_PAYOUT_DESTINATION_NOT_READY' using errcode='55000';end if;
 tx:=wantiss_import_private.general_wallet_effect(pref.owner_id,o.merchant_net_minor,'credit','general_order_settlement',o.id,jsonb_build_object('business_id',o.business_id,'parent_id',o.parent_id,'order_id',o.id));
 update wantiss_import_private.general_orders set settled_at=now(),settlement_reference=tx::text,settlement_beneficiary=pref.owner_id,updated_at=now() where id=o.id;
 insert into wantiss_import_private.general_order_events(order_id,action) values(o.id,'wallet_settled');
 return true;
end $$;
create function public.wantiss_general_settlement_queue(p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select o.id from wantiss_import_private.general_orders o join wantiss_import_private.general_payout_preferences p on p.business_id=o.business_id and p.method='wallet'
 join wantiss_import_private.general_checkout_parents par on par.id=o.parent_id
 join wantiss_import_private.settings s on s.singleton and s.general_settlement_enabled
 where o.state='delivered' and o.payment_state='paid' and o.settled_at is null and o.settle_after<=now() and o.currency='USD' and par.payment_state in ('paid','partially_refunded') order by o.settle_after,o.id limit p_limit) x),'[]');
end $$;
-- Dispute or unknown external refund: freeze all affected unpaid merchant earnings for manual review.
create function public.wantiss_general_card_disputed(p_parent uuid,p_intent text,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p wantiss_import_private.general_checkout_parents%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into p from wantiss_import_private.general_checkout_parents where id=p_parent and payment_rail='card' and canonical_payment_ref=p_intent for update;
 if not found then raise exception 'GENERAL_CARD_MISMATCH' using errcode='23514';end if;
 update wantiss_import_private.general_checkout_parents set payment_state='disputed',payment_failure=left(coalesce(p_reason,'Card dispute'),250) where id=p.id;
 update wantiss_import_private.general_orders set payment_state='disputed',updated_at=now() where parent_id=p.id and payment_state in ('paid','refund_pending');
 return true;
end $$;
-- Product takedown protects buyer visibility; existing orders retain immutable snapshots and photos.
create function public.wantiss_general_admin_takedown(p_product uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare bid uuid;
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');perform wantiss_import_private.require_reason(p_reason);
 perform 1 from wantiss_import_private.settings where singleton for update;
 select business_id into bid from wantiss_import_private.general_catalogue where id=p_product for update;
 if not found then raise exception 'GENERAL_PRODUCT_NOT_FOUND' using errcode='P0002';end if;
 perform wantiss_import_private.require_other_business(bid);
 update wantiss_import_private.general_catalogue set status='suspended',updated_at=now() where id=p_product;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(auth.uid(),'general_product_takedown','general_product',p_product::text,btrim(p_reason),jsonb_build_object('status','suspended'));
end $$;
create function public.wantiss_general_update_inventory(p_product uuid,p_sku uuid,p_inventory integer) returns void
language plpgsql security definer set search_path='' as $$
declare bid uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select business_id into bid from wantiss_import_private.general_catalogue where id=p_product for update;
 if not found or not wantiss_import_private.general_member(bid,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 update wantiss_import_private.general_catalogue_skus set inventory=p_inventory where id=p_sku and product_id=p_product and p_inventory between reserved and 100000000;
 if not found then raise exception 'GENERAL_INVALID_INVENTORY' using errcode='22023';end if;
end $$;
-- All newly created functions are explicitly denied then granted to the exact caller class.
do $acl$ declare r record;begin
 for r in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='wantiss_import_private' and p.proname in ('general_price','general_wallet_effect','general_order_view','general_mark_parent_paid','general_release_stock','general_finish_refund','general_request_refund'))
 or (n.nspname='public' and p.proname in ('wantiss_general_admin_market_policy','wantiss_general_admin_market_policies','wantiss_general_set_promotion','wantiss_general_disable_promotion','wantiss_general_orders','wantiss_general_admin_orders','wantiss_general_begin_checkout','wantiss_general_order_action','wantiss_general_expire_acceptance','wantiss_general_card_context','wantiss_general_card_bind','wantiss_general_card_paid','wantiss_general_card_cancelled','wantiss_general_card_refund_queue','wantiss_general_card_refunded','wantiss_general_set_payout_preference','wantiss_general_payout_preference','wantiss_general_settle_wallet','wantiss_general_settlement_queue','wantiss_general_card_disputed','wantiss_general_admin_takedown','wantiss_general_update_inventory'))
 loop execute format('revoke all on function %s from public,anon,authenticated,service_role',r.sig);end loop;
end $acl$;
grant execute on function public.wantiss_general_admin_market_policy(uuid,integer,text,integer,integer,boolean,text),public.wantiss_general_admin_market_policies(),public.wantiss_general_set_promotion(uuid,text,text,bigint,timestamptz,timestamptz,text),public.wantiss_general_disable_promotion(uuid,text),public.wantiss_general_orders(uuid,integer,integer),public.wantiss_general_admin_orders(integer,integer),public.wantiss_general_begin_checkout(uuid,jsonb,text,uuid,bigint,text),public.wantiss_general_order_action(uuid,text,text,text),public.wantiss_general_set_payout_preference(uuid,text),public.wantiss_general_payout_preference(uuid),public.wantiss_general_admin_takedown(uuid,text),public.wantiss_general_update_inventory(uuid,uuid,integer) to authenticated;
grant execute on function public.wantiss_general_expire_acceptance(integer),public.wantiss_general_card_context(uuid,uuid),public.wantiss_general_card_bind(uuid,uuid,text),public.wantiss_general_card_paid(uuid,text,bigint,text),public.wantiss_general_card_cancelled(uuid,text),public.wantiss_general_card_refund_queue(integer),public.wantiss_general_card_refunded(uuid,text,text,bigint,text),public.wantiss_general_settle_wallet(uuid),public.wantiss_general_settlement_queue(integer),public.wantiss_general_card_disputed(uuid,text,text) to service_role;
