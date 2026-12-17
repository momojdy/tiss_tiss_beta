-- Candidate requires Agent 2 migration reservation. Retains the existing function ACL.
create or replace function public.wantiss_buy_goodies_wish(p_quote uuid)
returns table(order_code text,total numeric,status text)
language plpgsql security definer set search_path = '' as $$
declare buyer uuid:=auth.uid(); wish private.goodies_wishes%rowtype; q private.goodies_wish_quotes%rowtype;
  delivery public.goodies_delivery_quotes%rowtype; destination record; placed record; total_amount numeric; checked_at timestamptz;
begin
  if buyer is null or not private.goodies_customer_can_access() then raise exception 'Goodies access is required' using errcode='42501';end if;
  select * into q from private.goodies_wish_quotes where id=p_quote and buyer_id=buyer for update;
  if not found then raise exception 'This gift quote is unavailable' using errcode='22023';end if;
  return query select existing.order_code,existing.total,existing.status from private.goodies_wish_orders link
    join public.goodies_orders existing on existing.id=link.order_id where link.quote_id=q.id;
  if found then return;end if;
  select * into wish from private.goodies_wishes where id=q.wish_id for update;
  if not found or q.expires_at <= clock_timestamp() or private.goodies_wish_grant_until(wish,clock_timestamp()) is null then
    raise exception 'Refresh the gift quote before paying' using errcode='22023';
  end if;
  select * into delivery from public.goodies_delivery_quotes d where d.id=q.delivery_quote_id and d.customer_id=buyer
    and d.store_id=wish.store_id and d.consumed_at is null for update;
  if not found then raise exception 'The delivery details changed. Refresh the gift quote' using errcode='22023';end if;

  -- The delivery quote lock can wait after the initial wish and payment quote checks.
  checked_at:=clock_timestamp();
  if q.expires_at<=checked_at or delivery.expires_at<=checked_at
      or private.goodies_wish_grant_until(wish,checked_at) is null then
    raise exception 'Refresh the gift quote before paying' using errcode='22023';
  end if;
  select * into destination from private.goodies_wish_destination(buyer,wish.id);
  if not found or round(destination.price,2)<>q.subtotal then
    raise exception 'This wish changed. Refresh the gift quote' using errcode='22023';
  end if;
  if delivery.address_payload is distinct from destination.address then
    raise exception 'The delivery details changed. Refresh the gift quote' using errcode='22023';
  end if;

  total_amount:=q.subtotal+q.delivery_fee+q.service_fee;
  select * into placed from public.place_goodies_order_with_payment_once(
    'wish-gift:'||q.wallet_key::text,'wallet',destination.store_id,'delivery',null,
    delivery.address_payload||jsonb_build_object('delivery_quote_id',delivery.id),destination.phone,
    jsonb_build_array(jsonb_build_object('id',wish.product_id,'n',destination.name,'q',1,'p',q.subtotal,'options',
      case when destination.category in ('restaurants','bakery','beverages') then '{"size":"regular"}'::jsonb else '{}'::jsonb end)),
    q.subtotal,q.delivery_fee,q.service_fee,0,0,total_amount,null,null
  );
  if placed.id is null then raise exception 'Unable to place this gift order';end if;
  insert into private.goodies_wish_orders(wish_id,quote_id,order_id,buyer_id,recipient_id)
    values(wish.id,q.id,placed.id,buyer,wish.owner_id);
  update public.goodies_delivery_quotes set consumed_at=now() where id=delivery.id and consumed_at is null;
  return query select placed.order_code,total_amount,placed.status;
end;$$;
