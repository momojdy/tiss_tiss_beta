-- Real coupon quotation, atomic reservation and redemption.
-- Platform discounts are bounded by available General commission; no unfunded marketing budget is created.
-- Existing non-coupon checkout stays unchanged. The coupon gate defaults off.
alter table wantiss_import_private.settings add column general_voucher_checkout_enabled boolean not null default false;
alter table wantiss_import_private.general_voucher_drafts drop constraint general_voucher_drafts_state_check;
alter table wantiss_import_private.general_voucher_drafts add constraint general_voucher_drafts_state_check check(state in ('draft','active','archived'));
drop index wantiss_import_private.general_voucher_merchant_code;
drop index wantiss_import_private.general_voucher_platform_code;
create unique index general_voucher_merchant_code on wantiss_import_private.general_voucher_drafts(business_id,market_id,currency,code) where funding='merchant' and state in ('draft','active');
create unique index general_voucher_platform_code on wantiss_import_private.general_voucher_drafts(market_id,currency,code) where funding='wantiss' and state in ('draft','active');
create table wantiss_import_private.general_voucher_redemptions(
 voucher_id uuid not null references wantiss_import_private.general_voucher_drafts(id),
 parent_id uuid not null references wantiss_import_private.general_checkout_parents(id),
 buyer_id uuid not null references auth.users(id),
 discount_minor bigint not null check(discount_minor>0),
 created_at timestamptz not null default now(),
 primary key(voucher_id,parent_id)
);
create index general_voucher_redemptions_buyer on wantiss_import_private.general_voucher_redemptions(voucher_id,buyer_id,parent_id);
create index general_voucher_redemptions_parent on wantiss_import_private.general_voucher_redemptions(parent_id);
alter table wantiss_import_private.general_voucher_redemptions enable row level security;
revoke all on wantiss_import_private.general_voucher_redemptions from public,anon,authenticated,service_role;
alter table wantiss_import_private.general_order_lines add column merchant_coupon_minor bigint not null default 0 check(merchant_coupon_minor>=0),
 add column platform_coupon_minor bigint not null default 0 check(platform_coupon_minor>=0),
 add constraint general_line_coupon_bound check(merchant_coupon_minor+platform_coupon_minor<=unit_price_minor*quantity);
alter table wantiss_import_private.general_orders add column merchant_coupon_minor bigint not null default 0 check(merchant_coupon_minor>=0),
 add column platform_coupon_minor bigint not null default 0 check(platform_coupon_minor>=0);
-- Preserve the existing order visibility contract while exposing immutable coupon breakdowns.
create or replace function wantiss_import_private.general_order_view(o wantiss_import_private.general_orders,p_merchant boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',o.id,'parent_id',o.parent_id,'business_id',o.business_id,'merchant_name',(select name from public.businesses where id=o.business_id),
 'state',o.state,'payment_state',o.payment_state,'currency',o.currency,'payment_rail',o.payment_rail,'subtotal_minor',o.subtotal_minor,'shipping_minor',o.shipping_minor,'tax_minor',o.tax_minor,'total_minor',o.total_minor,'merchant_discount_minor',o.merchant_discount_minor,'wantiss_discount_minor',o.wantiss_discount_minor,'merchant_coupon_minor',o.merchant_coupon_minor,'platform_coupon_minor',o.platform_coupon_minor,
 'fulfillment_method',o.fulfillment_method,'address',o.address_snapshot,'acceptance_deadline',o.acceptance_deadline,'delivered_at',o.delivered_at,'settle_after',o.settle_after,'settled_at',o.settled_at,'fulfillment_reference',o.fulfillment_reference,'return_reason',o.return_reason,'decision_reason',o.decision_reason,'created_at',o.created_at,
 'items',coalesce((select jsonb_agg(jsonb_build_object('sku_id',l.sku_id,'title',l.product_title,'sku_name',l.sku_name,'quantity',l.quantity,'unit_price_minor',l.unit_price_minor,'merchant_coupon_minor',l.merchant_coupon_minor,'platform_coupon_minor',l.platform_coupon_minor,'line_total_minor',l.unit_price_minor*l.quantity-l.merchant_coupon_minor-l.platform_coupon_minor) order by l.sku_id) from wantiss_import_private.general_order_lines l where l.order_id=o.id),'[]'))
 ||case when p_merchant then jsonb_build_object('commission_minor',o.commission_minor,'merchant_net_minor',o.merchant_net_minor) else '{}'::jsonb end
$$;
create function public.wantiss_general_activate_voucher(p_id uuid,p_reason text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();v wantiss_import_private.general_voucher_drafts%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into v from wantiss_import_private.general_voucher_drafts where id=p_id for update;
 if not found then raise exception 'GENERAL_VOUCHER_UNAVAILABLE';end if;
 if v.funding='wantiss' then perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 elsif not coalesce(wantiss_import_private.general_member(v.business_id,u),false) then raise exception 'GENERAL_VOUCHER_PERMISSION_REQUIRED' using errcode='42501';end if;
 if v.state='active' then return true;end if;
 if v.state<>'draft' or v.ends_at<=now() then raise exception 'GENERAL_VOUCHER_UNAVAILABLE';end if;
 update wantiss_import_private.general_voucher_drafts set state='active' where id=v.id;
 if v.funding='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(u,'general_voucher_activated','general_voucher',v.id::text,btrim(p_reason),jsonb_build_object('state','active'));end if;
 return true;
end $$;
create or replace function public.wantiss_general_archive_voucher_draft(p_id uuid,p_reason text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();d wantiss_import_private.general_voucher_drafts%rowtype;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_voucher_drafts where id=p_id for update;
 if not found then raise exception 'GENERAL_VOUCHER_UNAVAILABLE';end if;
 if d.funding='wantiss' then perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 elsif not coalesce(wantiss_import_private.general_member(d.business_id,u),false) then raise exception 'GENERAL_VOUCHER_PERMISSION_REQUIRED' using errcode='42501';end if;
 if d.state='archived' then return true;end if;
 update wantiss_import_private.general_voucher_drafts set state='archived' where id=p_id;
 if d.funding='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(u,'general_voucher_archived','general_voucher',p_id::text,btrim(p_reason),jsonb_build_object('state','archived'));end if;
 return true;
end $$;

-- Compute an exact minor-unit voucher amount, bounded by net product value and funding.
create function wantiss_import_private.general_voucher_amount(p_type text,p_value bigint,p_max bigint,p_min bigint,p_subtotal bigint,p_funding_max bigint) returns bigint
language plpgsql immutable set search_path='' as $$
declare result bigint;
begin
 if p_type is null or p_type not in ('percent','fixed') or p_value is null or p_value<=0 or p_min is null or p_min<0 or p_subtotal is null or p_subtotal<=0 or p_funding_max is null or p_funding_max<0 then raise exception 'GENERAL_VOUCHER_INVALID';end if;
 if p_subtotal<p_min then raise exception 'GENERAL_VOUCHER_MINIMUM';end if;
 if p_type='percent' then
  if p_value>10000 or p_max is null or p_max<=0 then raise exception 'GENERAL_VOUCHER_INVALID';end if;
  result:=least(p_max,round(p_subtotal::numeric*p_value/10000)::bigint);
 else result:=p_value;end if;
 result:=least(result,p_subtotal-1,p_funding_max);
 if result<=0 then raise exception 'GENERAL_VOUCHER_NO_VALUE';end if;
 return result;
end $$;
revoke all on function wantiss_import_private.general_voucher_amount(text,bigint,bigint,bigint,bigint,bigint) from public,anon,authenticated,service_role;

create function wantiss_import_private.general_resolve_voucher(p_market uuid,p_currency text,p_business uuid,p_code text,p_buyer uuid) returns wantiss_import_private.general_voucher_drafts
language plpgsql stable set search_path='' as $$
declare v wantiss_import_private.general_voucher_drafts%rowtype;n integer;buyer_count integer;
begin
 if p_code is null or upper(btrim(p_code)) !~ '^[A-Z0-9_-]{3,32}$' then raise exception 'GENERAL_VOUCHER_INVALID';end if;
 select * into v from wantiss_import_private.general_voucher_drafts where market_id=p_market and currency=p_currency and business_id is not distinct from p_business and code=upper(btrim(p_code)) and state='active' and starts_at<=now() and ends_at>now();
 if not found then raise exception 'GENERAL_VOUCHER_UNAVAILABLE';end if;
 -- A cancelled unpaid checkout releases its slot. Paid orders count until explicit refund policy is chosen.
 select count(*),count(*) filter(where r.buyer_id=p_buyer) into n,buyer_count
 from wantiss_import_private.general_voucher_redemptions r join wantiss_import_private.general_checkout_parents p on p.id=r.parent_id where r.voucher_id=v.id and p.cancelled_at is null;
 if n>=v.redemption_limit or buyer_count>=v.per_buyer_limit then raise exception 'GENERAL_VOUCHER_LIMIT';end if;
 return v;
end $$;
revoke all on function wantiss_import_private.general_resolve_voucher(uuid,text,uuid,text,uuid) from public,anon,authenticated,service_role;

create function wantiss_import_private.general_voucher_cart(p_market_id uuid,p_groups jsonb,p_choices jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); base jsonb; g jsonb;c jsonb; out_child jsonb; children jsonb:='[]'; final_children jsonb:='[]'; item jsonb; items jsonb; voucher wantiss_import_private.general_voucher_drafts%rowtype; platform wantiss_import_private.general_voucher_drafts%rowtype; bids uuid[]:='{}'; vkey text; bid uuid; merchant_code text; curr text; policy wantiss_import_private.general_market_order_policy%rowtype; merchant_minor bigint; platform_minor bigint:=0; share_minor bigint; net_before_platform bigint; total_eligible bigint:=0; room bigint; room_total bigint:=0; room_prefix bigint:=0; allocated bigint:=0; item_net bigint; item_prefix bigint; item_after_merchant bigint; merchant_alloc bigint; platform_alloc bigint; prev_merchant bigint; prev_platform bigint; gross bigint; tax bigint; sub bigint:=0;shipping bigint:=0;total_tax bigint:=0; coupon_merchant bigint:=0; coupon_platform bigint:=0;
begin
 if not exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_voucher_checkout_enabled) then raise exception 'GENERAL_VOUCHER_CHECKOUT_DISABLED';end if;
 if p_choices is null or jsonb_typeof(p_choices)<>'object' or p_choices-'merchant'-'platform'<>'{}' or (p_choices?'merchant' and jsonb_typeof(p_choices->'merchant')<>'object') or (p_choices?'platform' and jsonb_typeof(p_choices->'platform')<>'string') or octet_length(p_choices::text)>4000 then raise exception 'GENERAL_VOUCHER_CHOICES_INVALID';end if;
 base:=public.wantiss_general_cart_quote(p_market_id,p_groups);
 curr:=base->>'currency';
 select * into policy from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready;
 if not found then raise exception 'GENERAL_CHECKOUT_DISABLED';end if;
 -- Run the existing child quote with the same input to obtain internal commission values.
 for g in select value from jsonb_array_elements(p_groups) order by value->>'business_id' loop
  bid:=(g->>'business_id')::uuid;bids:=array_append(bids,bid);
  c:=wantiss_import_private.general_child_quote(p_market_id,bid,g->'items',g->>'fulfillment_method',(g->>'address_id')::uuid);
  merchant_minor:=0;voucher.id:=null;
  merchant_code:=p_choices->'merchant'->>bid::text;
  if merchant_code is not null then
   voucher:=wantiss_import_private.general_resolve_voucher(p_market_id,curr,bid,merchant_code,u);
   merchant_minor:=wantiss_import_private.general_voucher_amount(voucher.discount_type,voucher.discount_value,voucher.maximum_discount_minor,voucher.minimum_subtotal_minor,(c->>'subtotal_minor')::bigint,(c->>'subtotal_minor')::bigint-1);
  end if;
  net_before_platform:=(c->>'subtotal_minor')::bigint-merchant_minor;
  gross:=round((net_before_platform+(c->>'wantiss_discount_minor')::bigint)::numeric*(c->>'commission_bps')::integer/10000)::bigint;
  -- Never let a new merchant coupon turn an existing Wantiss promo into negative commission.
  if gross<(c->>'wantiss_discount_minor')::bigint then raise exception 'GENERAL_VOUCHER_INCOMPATIBLE_PROMOTION';end if;
  room:=least(net_before_platform-1,gross-(c->>'wantiss_discount_minor')::bigint);
  room_total:=room_total+room;total_eligible:=total_eligible+net_before_platform;
  children:=children||jsonb_build_array(c||jsonb_build_object('voucher_id',voucher.id,'merchant_coupon_minor',merchant_minor,'pre_platform_minor',net_before_platform,'room_minor',room,'commission_gross_minor',gross));
 end loop;
 for vkey in select jsonb_object_keys(coalesce(p_choices->'merchant','{}')) loop
  if not vkey::uuid=any(bids) then raise exception 'GENERAL_VOUCHER_MERCHANT_NOT_IN_CART';end if;
 end loop;
 if p_choices?'platform' then
  platform:=wantiss_import_private.general_resolve_voucher(p_market_id,curr,null,p_choices->>'platform',u);
  platform_minor:=wantiss_import_private.general_voucher_amount(platform.discount_type,platform.discount_value,platform.maximum_discount_minor,platform.minimum_subtotal_minor,total_eligible,room_total);
 end if;
 -- Deterministic allocation by available commission, bounded for every merchant child.
 for c in select value from jsonb_array_elements(children) loop
  merchant_minor:=(c->>'merchant_coupon_minor')::bigint;net_before_platform:=(c->>'pre_platform_minor')::bigint;
  room_prefix:=room_prefix+(c->>'room_minor')::bigint;
  share_minor:=case when room_total=0 then 0 else floor(platform_minor::numeric*room_prefix/room_total)::bigint-allocated end;
  allocated:=allocated+share_minor;
  items:='[]';item_prefix:=0;prev_merchant:=0;prev_platform:=0;
  -- Allocate to lines in SKU order. Unit prices retain the regular automatic promotion; coupon amounts are separately immutable.
  for item in select value from jsonb_array_elements(c->'items') order by value->>'sku_id' loop
   item_net:=(item->>'unit_price_minor')::bigint*(item->>'quantity')::integer;
   item_prefix:=item_prefix+item_net;
   merchant_alloc:=floor(merchant_minor::numeric*item_prefix/(c->>'subtotal_minor')::bigint)::bigint-prev_merchant;
   prev_merchant:=prev_merchant+merchant_alloc;
   item_after_merchant:=item_prefix-prev_merchant;
   platform_alloc:=floor(share_minor::numeric*item_after_merchant/net_before_platform)::bigint-prev_platform;
   prev_platform:=prev_platform+platform_alloc;
   if merchant_alloc<0 or platform_alloc<0 or merchant_alloc+platform_alloc>item_net then raise exception 'GENERAL_VOUCHER_ALLOCATION_INVALID';end if;
   items:=items||jsonb_build_array(item||jsonb_build_object('merchant_coupon_minor',merchant_alloc,'platform_coupon_minor',platform_alloc,'line_total_minor',item_net-merchant_alloc-platform_alloc));
  end loop;
  if prev_merchant<>merchant_minor or prev_platform<>share_minor then raise exception 'GENERAL_VOUCHER_ALLOCATION_INVALID';end if;
  gross:=(c->>'commission_gross_minor')::bigint;
  tax:=round((net_before_platform-share_minor+case when policy.tax_base='products_and_shipping' then (c->>'shipping_minor')::bigint else 0 end)::numeric*policy.tax_bps/10000)::bigint;
  out_child:=(c-'pre_platform_minor'-'room_minor')||jsonb_build_object('subtotal_minor',net_before_platform-share_minor,'tax_minor',tax,'total_minor',net_before_platform-share_minor+tax+(c->>'shipping_minor')::bigint,'merchant_discount_minor',(c->>'merchant_discount_minor')::bigint+merchant_minor,'wantiss_discount_minor',(c->>'wantiss_discount_minor')::bigint+share_minor,'commission_minor',gross-(c->>'wantiss_discount_minor')::bigint-share_minor,'merchant_net_minor',net_before_platform-gross+(c->>'wantiss_discount_minor')::bigint+(c->>'shipping_minor')::bigint,'platform_coupon_minor',share_minor,'items',items);
  sub:=sub+(out_child->>'subtotal_minor')::bigint;shipping:=shipping+(out_child->>'shipping_minor')::bigint;total_tax:=total_tax+tax;coupon_merchant:=coupon_merchant+merchant_minor;coupon_platform:=coupon_platform+share_minor;
  final_children:=final_children||jsonb_build_array(out_child);
 end loop;
 if coupon_platform<>platform_minor or coupon_merchant+coupon_platform<=0 then raise exception 'GENERAL_VOUCHER_ALLOCATION_INVALID';end if;
 return base||jsonb_build_object('subtotal_minor',sub,'shipping_minor',shipping,'tax_minor',total_tax,'total_minor',sub+shipping+total_tax,'merchants',final_children,'merchant_coupon_minor',coupon_merchant,'platform_coupon_minor',coupon_platform,'platform_voucher_id',platform.id);
end $$;
revoke all on function wantiss_import_private.general_voucher_cart(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.wantiss_general_quote_vouchers(p_market_id uuid,p_groups jsonb,p_choices jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q jsonb:=wantiss_import_private.general_voucher_cart(p_market_id,p_groups,p_choices);
begin
 return (q-'platform_voucher_id')||jsonb_build_object('merchants',(select jsonb_agg(c-'commission_minor'-'commission_gross_minor'-'merchant_net_minor'-'commission_bps'-'voucher_id') from jsonb_array_elements(q->'merchants') c));
end $$;

create function public.wantiss_general_begin_voucher_checkout(p_market_id uuid,p_groups jsonb,p_rail text,p_operation_key uuid,p_expected_total bigint,p_expected_currency text,p_choices jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s wantiss_import_private.settings%rowtype; par wantiss_import_private.general_checkout_parents%rowtype; policy wantiss_import_private.general_market_order_policy%rowtype; q jsonb; child jsonb; g jsonb; item jsonb; oid uuid; tx uuid; snap jsonb; addr public.user_addresses%rowtype; fingerprint text; bid uuid;
begin
 if not wantiss_import_private.account_allowed(auth.uid()) or p_operation_key is null or p_rail is null or p_rail not in ('wallet','card') or p_expected_total is null or p_expected_total<=0 or p_expected_currency is null then raise exception 'GENERAL_INVALID_CHECKOUT' using errcode='22023';end if;
 fingerprint:=md5(jsonb_build_object('market',p_market_id,'groups',p_groups,'rail',p_rail,'total',p_expected_total,'currency',p_expected_currency,'coupons',p_choices)::text);
 select * into s from wantiss_import_private.settings where singleton for update;
 select * into par from wantiss_import_private.general_checkout_parents where customer_id=auth.uid() and operation_key=p_operation_key for update;
 if found then
  if par.request_hash is distinct from fingerprint then raise exception 'GENERAL_CHECKOUT_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',par.id,'payment_state',par.payment_state,'total_minor',par.total_minor,'currency',par.currency,'payment_rail',par.payment_rail,'cancelled',par.cancelled_at is not null);
 end if;
 if exists(select 1 from wantiss_import_private.general_checkout_parents where customer_id=auth.uid() and market_id=p_market_id and payment_rail='card' and payment_state='unpaid' and cancelled_at is null) then raise exception 'GENERAL_RESUME_PENDING_CARD' using errcode='55000';end if;
 if not s.checkout_enabled or not s.catalogue_enabled or (p_rail='wallet' and (not s.general_wallet_enabled or p_expected_currency<>'USD')) or (p_rail='card' and (not s.general_card_enabled or p_expected_currency<>'USD')) then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000';end if;
 q:=wantiss_import_private.general_voucher_cart(p_market_id,p_groups,p_choices);
 if q->>'currency'<>p_expected_currency or (q->>'total_minor')::bigint<>p_expected_total then raise exception 'GENERAL_QUOTE_CHANGED' using errcode='40001';end if;
 select * into policy from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready for share;
 if not found then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000';end if;
 -- All General catalogue/discount/checkout writers acquire settings first; sorted SKU locks also prevent concurrent oversell.
 perform 1 from wantiss_import_private.general_catalogue_skus k where k.id in (select (j->>'sku_id')::uuid from jsonb_array_elements(q->'merchants') c cross join lateral jsonb_array_elements(c->'items') j) order by k.id for update;
 insert into wantiss_import_private.general_checkout_parents(customer_id,market_id,operation_key,currency,payment_rail,total_minor,request_hash,payment_expires_at)
 values(auth.uid(),p_market_id,p_operation_key,p_expected_currency,p_rail,p_expected_total,fingerprint,now()+interval '15 minutes') returning * into par;
 for g in select value from jsonb_array_elements(p_groups) loop
  bid:=(g->>'business_id')::uuid;
  select x into child from jsonb_array_elements(q->'merchants') x where (x->>'business_id')::uuid=bid;
  if child->>'fulfillment_method'='delivery' then
   select * into addr from public.user_addresses where id=(g->>'address_id')::uuid and user_id=auth.uid() for share;
   if not found then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501';end if;
   snap:=jsonb_build_object('recipient_name',addr.recipient_name,'phone_number',addr.phone_number,'country',addr.country,'department',addr.department,'city',addr.city,'street_address',addr.street_address);
  else snap:=child->'pickup';end if;
  insert into wantiss_import_private.general_orders(customer_id,business_id,market_id,parent_id,operation_key,currency,payment_rail,subtotal_minor,shipping_minor,tax_minor,commission_bps,commission_minor,commission_gross_minor,merchant_discount_minor,wantiss_discount_minor,address_snapshot,fulfillment_method,return_window_days,acceptance_window_minutes,merchant_coupon_minor,platform_coupon_minor)
  values(auth.uid(),bid,p_market_id,par.id,gen_random_uuid(),p_expected_currency,p_rail,(child->>'subtotal_minor')::bigint,(child->>'shipping_minor')::bigint,(child->>'tax_minor')::bigint,(child->>'commission_bps')::integer,(child->>'commission_minor')::bigint,(child->>'commission_gross_minor')::bigint,(child->>'merchant_discount_minor')::bigint,(child->>'wantiss_discount_minor')::bigint,snap,child->>'fulfillment_method',policy.return_window_days,policy.acceptance_window_minutes,(child->>'merchant_coupon_minor')::bigint,(child->>'platform_coupon_minor')::bigint) returning id into oid;
  if (child->>'merchant_coupon_minor')::bigint>0 then insert into wantiss_import_private.general_voucher_redemptions(voucher_id,parent_id,buyer_id,discount_minor) values((child->>'voucher_id')::uuid,par.id,auth.uid(),(child->>'merchant_coupon_minor')::bigint);end if;
  for item in select value from jsonb_array_elements(child->'items') loop
   update wantiss_import_private.general_catalogue_skus set reserved=reserved+(item->>'quantity')::integer where id=(item->>'sku_id')::uuid and inventory-reserved>=(item->>'quantity')::integer;
   if not found then raise exception 'GENERAL_STOCK_CHANGED' using errcode='40001';end if;
   insert into wantiss_import_private.general_order_lines(order_id,sku_id,product_title,sku_name,quantity,unit_price_minor,regular_unit_price_minor,merchant_discount_minor,wantiss_discount_minor,promotion_id,merchant_coupon_minor,platform_coupon_minor)
   values(oid,(item->>'sku_id')::uuid,item->>'title',item->>'sku_name',(item->>'quantity')::integer,(item->>'unit_price_minor')::bigint,(item->>'regular_unit_price_minor')::bigint,(item->>'merchant_discount_minor')::bigint,(item->>'wantiss_discount_minor')::bigint,(item->>'promotion_id')::uuid,(item->>'merchant_coupon_minor')::bigint,(item->>'platform_coupon_minor')::bigint);
  end loop;
  insert into wantiss_import_private.general_order_events(order_id,actor,action) values(oid,auth.uid(),'reserved');
 end loop;
 if (q->>'platform_coupon_minor')::bigint>0 then insert into wantiss_import_private.general_voucher_redemptions(voucher_id,parent_id,buyer_id,discount_minor) values((q->>'platform_voucher_id')::uuid,par.id,auth.uid(),(q->>'platform_coupon_minor')::bigint);end if;
 if (select sum(total_minor) from wantiss_import_private.general_orders where parent_id=par.id)<>par.total_minor then raise exception 'GENERAL_QUOTE_CHANGED' using errcode='40001';end if;
 if p_rail='wallet' then
  tx:=wantiss_import_private.general_wallet_effect(auth.uid(),par.total_minor,'debit','general_order_payment',par.id,jsonb_build_object('parent_id',par.id));
  perform wantiss_import_private.general_mark_parent_paid(par.id,tx::text);
  par.payment_state:='paid';
 end if;
 return jsonb_build_object('id',par.id,'payment_state',par.payment_state,'total_minor',par.total_minor,'currency',par.currency,'payment_rail',par.payment_rail,'cancelled',false);
end $$;

revoke all on function public.wantiss_general_activate_voucher(uuid,text),public.wantiss_general_quote_vouchers(uuid,jsonb,jsonb),public.wantiss_general_begin_voucher_checkout(uuid,jsonb,text,uuid,bigint,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_activate_voucher(uuid,text),public.wantiss_general_quote_vouchers(uuid,jsonb,jsonb),public.wantiss_general_begin_voucher_checkout(uuid,jsonb,text,uuid,bigint,text,jsonb) to authenticated;

-- Published campaigns are discoverable; draft and archive codes are never returned.
-- The authoritative quote still enforces threshold, funding, limits and stock.
create function public.wantiss_general_available_vouchers(p_market_id uuid,p_business_id uuid,p_currency text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if not exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_voucher_checkout_enabled) or not exists(select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready) then return '[]'::jsonb;end if;
 if p_business_id is not null and not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=p_business_id and c.currency=p_currency and wantiss_import_private.catalogue_visible(c.id,p_market_id)) then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select v.id,v.code,v.discount_type,v.discount_value,v.minimum_subtotal_minor,v.maximum_discount_minor,v.ends_at
 from wantiss_import_private.general_voucher_drafts v where v.market_id=p_market_id and v.currency=p_currency and v.business_id is not distinct from p_business_id and v.state='active' and v.starts_at<=now() and v.ends_at>now()
  and (select count(*) from wantiss_import_private.general_voucher_redemptions r join wantiss_import_private.general_checkout_parents p on p.id=r.parent_id where r.voucher_id=v.id and p.cancelled_at is null)<v.redemption_limit
  and (select count(*) from wantiss_import_private.general_voucher_redemptions r join wantiss_import_private.general_checkout_parents p on p.id=r.parent_id where r.voucher_id=v.id and r.buyer_id=u and p.cancelled_at is null)<v.per_buyer_limit
 order by v.ends_at,v.id limit 30)x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_available_vouchers(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_available_vouchers(uuid,uuid,text) to authenticated;
