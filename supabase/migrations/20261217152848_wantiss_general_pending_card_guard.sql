-- Prevent a buyer restarting checkout with a second operation key while a card parent remains unpaid.
-- The parent must first be reconciled with Stripe, never silently discarded.
create unique index general_one_unresolved_card_per_market on wantiss_import_private.general_checkout_parents(customer_id,market_id)
 where payment_rail='card' and payment_state='unpaid' and cancelled_at is null;

create or replace function public.wantiss_general_begin_checkout(p_market_id uuid,p_groups jsonb,p_rail text,p_operation_key uuid,p_expected_total bigint,p_expected_currency text) returns jsonb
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
 if exists(select 1 from wantiss_import_private.general_checkout_parents where customer_id=auth.uid() and market_id=p_market_id and payment_rail='card' and payment_state='unpaid' and cancelled_at is null) then raise exception 'GENERAL_RESUME_PENDING_CARD' using errcode='55000';end if;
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
