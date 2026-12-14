-- Goodies wish purchases reuse server pricing, wallet charging and fulfillment.
create table private.goodies_wishes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.goodies_products(id) on delete cascade,
  store_id text not null,
  address_id uuid not null references public.user_addresses(id) on delete cascade,
  shared boolean not null default false,
  unique (owner_id, product_id, store_id)
);
create index goodies_wishes_owner on private.goodies_wishes(owner_id);

create table private.goodies_wish_quotes (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references private.goodies_wishes(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  wallet_key uuid not null default gen_random_uuid(),
  delivery_quote_id uuid not null unique,
  subtotal numeric(12,2) not null,
  delivery_fee numeric(12,2) not null,
  service_fee numeric(12,2) not null,
  expires_at timestamptz not null
);

create table private.goodies_wish_orders (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null,
  quote_id uuid not null unique,
  order_id uuid not null unique references public.goodies_orders(id),
  buyer_id uuid not null,
  recipient_id uuid not null,
  event_version bigint not null default 0,
  recognition_status text not null default 'pending',
  recipient_confirmed_at timestamptz,
  check (buyer_id <> recipient_id)
);
create unique index goodies_wishes_one_active_order
  on private.goodies_wish_orders(wish_id)
  where recognition_status in ('pending','delivered','disputed');
create index goodies_wish_orders_buyer on private.goodies_wish_orders(buyer_id);
create index goodies_wish_orders_recipient on private.goodies_wish_orders(recipient_id);

alter table private.goodies_wishes enable row level security;
alter table private.goodies_wish_quotes enable row level security;
alter table private.goodies_wish_orders enable row level security;
revoke all on private.goodies_wishes, private.goodies_wish_quotes, private.goodies_wish_orders
  from public, anon, authenticated, service_role;

create function private.goodies_wish_product(p_product uuid, p_store text)
returns table(product_id uuid, store_id text, business_id uuid, name text, photo_url text, price numeric, category text)
language sql stable set search_path = '' as $$
  select p.id,s.store_id,p.business_id,p.name,p.photo_url,p.price,s.category
  from public.goodies_products p join public.goodies_store_schedules s on s.business_id=p.business_id
  join public.businesses b on b.id=p.business_id
  where (p_product is null or p.id=p_product) and (p_store is null or s.store_id=p_store)
    and p.is_available and p.review_status='approved' and p.stock>0 and p.price>0
    and p.price>=s.min_order and p.restriction='none'
    and not (concat_ws(' ',p.name,p.description) ~* '(alcohol|alcool|liquor|rhum|clairin|barbancourt|whisk|vodka|tequila|cognac|brandy|\mbeer|bi[èe]re|\mwine|champagne|cocktail)')
    and b.is_live and s.is_live and private.goodies_store_accepts_orders(b.id)
    and exists(select 1 from unnest(s.delivery_modes) mode where lower(mode)='delivery');
$$;
revoke all on function private.goodies_wish_product(uuid,text) from public, anon, authenticated;

create function private.goodies_wish_can_view(p_viewer uuid, p_owner uuid, p_shared boolean)
returns boolean language sql stable set search_path = '' as $$
  select p_viewer is not null and (p_viewer=p_owner or p_shared) and not exists (
    select 1 from public.user_friendships f where f.status='blocked' and
      ((f.requester_id=p_viewer and f.recipient_id=p_owner) or (f.recipient_id=p_viewer and f.requester_id=p_owner))
  );
$$;
revoke all on function private.goodies_wish_can_view(uuid,uuid,boolean) from public, anon, authenticated;

create function public.wantiss_goodies_wish_catalog(p_search text default '')
returns table(product_id uuid, store_id text, name text, photo_url text, price numeric)
language sql stable security definer set search_path = '' as $$
  select p.product_id,p.store_id,p.name,p.photo_url,p.price
  from private.goodies_wish_product(null,null) p
  where auth.uid() is not null and private.goodies_customer_can_access()
    and strpos(lower(p.name),lower(left(coalesce(p_search,''),80)))>0
  order by p.name,p.product_id,p.store_id limit 30;
$$;

create function public.wantiss_read_goodies_wishes(p_owner uuid)
returns table(id uuid,product_id uuid,store_id text,name text,photo_url text,price numeric,shared boolean,address_id uuid)
language sql stable security definer set search_path = '' as $$
  select w.id,w.product_id,w.store_id,p.name,p.photo_url,p.price,w.shared,case when auth.uid()=w.owner_id then w.address_id end
  from private.goodies_wishes w join public.goodies_products p on p.id=w.product_id
  where w.owner_id=p_owner and private.goodies_wish_can_view(auth.uid(),w.owner_id,w.shared)
    and (auth.uid()=p_owner or private.goodies_customer_can_access() and
      exists(select 1 from private.goodies_wish_product(w.product_id,w.store_id)) and
      not exists(select 1 from private.goodies_wish_orders o where o.wish_id=w.id and o.recognition_status in ('pending','delivered','disputed')))
  order by p.name,w.id limit 100;
$$;

create function public.wantiss_save_goodies_wish(p_product uuid,p_store text,p_address uuid,p_shared boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare viewer uuid:=auth.uid(); item uuid;
begin
  if viewer is null or not private.goodies_customer_can_access() then
    raise exception 'Goodies access is required' using errcode='42501';
  end if;
  if not exists(select 1 from public.user_addresses a where a.id=p_address and a.user_id=viewer
    and nullif(btrim(a.street_address),'') is not null and nullif(btrim(a.city),'') is not null
    and nullif(btrim(a.country),'') is not null and nullif(btrim(a.phone_number),'') is not null) then
    raise exception 'Choose one of your complete delivery addresses' using errcode='22023';
  end if;
  if not exists(select 1 from private.goodies_wish_product(p_product,p_store)) then
    raise exception 'This product is no longer available for gifting' using errcode='22023';
  end if;
  insert into private.goodies_wishes(owner_id,product_id,store_id,address_id,shared)
  values(viewer,p_product,p_store,p_address,p_shared)
  on conflict (owner_id,product_id,store_id) do update set address_id=excluded.address_id,shared=excluded.shared
  returning id into item;
  return item;
end;$$;

create function public.wantiss_unshare_goodies_wish(p_wish uuid)
returns void language sql security definer set search_path = '' as $$
  update private.goodies_wishes set shared=false where id=p_wish and owner_id=auth.uid();
$$;

-- The address projection is only available to the authenticated quote worker.
create function private.goodies_wish_destination(p_buyer uuid,p_wish uuid)
returns table(store_id text,address jsonb,phone text,price numeric,category text,name text)
language sql stable set search_path = '' as $$
  select w.store_id,jsonb_strip_nulls(jsonb_build_object(
   't',a.street_address,'apt',a.apartment,'inst',a.delivery_notes,'city',a.city,
   'department',a.department,'country',a.country,'latitude',a.latitude,'longitude',a.longitude,
   'l',a.recipient_name,'postal_code',a.postal_code
  )),a.phone_number,p.price,p.category,p.name
  from private.goodies_wishes w join public.user_addresses a on a.id=w.address_id and a.user_id=w.owner_id
  join lateral private.goodies_wish_product(w.product_id,w.store_id) p on true
  where w.id=p_wish and p_buyer<>w.owner_id and private.goodies_wish_can_view(p_buyer,w.owner_id,w.shared)
    and not exists(select 1 from public.business_members bm where bm.user_id=p_buyer and bm.business_id=p.business_id)
    and not exists(select 1 from private.goodies_wish_orders o where o.wish_id=w.id and o.recognition_status in ('pending','delivered','disputed'));
$$;
revoke all on function private.goodies_wish_destination(uuid,uuid) from public, anon, authenticated;

create function public.wantiss_prepare_goodies_wish_delivery(p_buyer uuid,p_wish uuid)
returns table(store_id text,address jsonb)
language sql stable security definer set search_path = '' as $$
  select d.store_id,d.address from private.goodies_wish_destination(p_buyer,p_wish) d;
$$;

create function public.wantiss_issue_goodies_wish_quote(p_buyer uuid,p_wish uuid,p_delivery_quote uuid)
returns table(quote_id uuid,subtotal numeric,delivery_fee numeric,service_fee numeric,total numeric,expires_at timestamptz)
language sql security definer set search_path = '' as $$
  with config as (
    select c.payload->'fees' as fees from public.wantiss_cms_content c
    where c.content_key in ('goodies.content','goodies') and c.status='published'
    order by case when c.content_key='goodies.content' then 0 else 1 end,
      case when c.locale='en' then 0 else 1 end,c.published_at desc nulls last,c.version desc limit 1
  ), stored as (
    insert into private.goodies_wish_quotes as w(wish_id,buyer_id,delivery_quote_id,subtotal,delivery_fee,service_fee,expires_at)
    select p_wish,p_buyer,q.id,round(d.price,2),
      case when coalesce((config.fees->>'first')::boolean,false) and not exists
          (select 1 from public.goodies_orders o where o.customer_id=p_buyer and o.order_type='delivery') then 0 else q.fee end,
      coalesce(nullif(config.fees->>'svc','')::numeric,0),q.expires_at
    from private.goodies_wish_destination(p_buyer,p_wish) d
    join public.goodies_delivery_quotes q on q.id=p_delivery_quote and q.customer_id=p_buyer
      and q.store_id=d.store_id and q.address_payload=d.address and q.expires_at>now() and q.consumed_at is null
    left join config on true
    returning w.*
  )
  select s.id,s.subtotal,s.delivery_fee,s.service_fee,s.subtotal+s.delivery_fee+s.service_fee,s.expires_at from stored s;
$$;

-- Existing Goodies fulfillment retains access. The purchaser gets only gift status and totals.
create function private.goodies_wish_order_buyer(p_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.goodies_wish_orders o where o.order_id=p_order and o.buyer_id=auth.uid());
$$;
revoke all on function private.goodies_wish_order_buyer(uuid) from public, anon, authenticated;
grant execute on function private.goodies_wish_order_buyer(uuid) to authenticated;

create policy goodies_wish_buyer_delivery_privacy on public.goodies_orders
  as restrictive for select to authenticated using (not private.goodies_wish_order_buyer(id));

create policy goodies_wish_buyer_proof_privacy on storage.objects
  as restrictive for select to authenticated using (
    case when bucket_id='goodies-delivery-proofs' and
      split_part(name,'/',2) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then not private.goodies_wish_order_buyer(split_part(name,'/',2)::uuid)
    else true end
  );

create function public.wantiss_buy_goodies_wish(p_quote uuid)
returns table(order_code text,total numeric,status text)
language plpgsql security definer set search_path = '' as $$
declare buyer uuid:=auth.uid(); wish private.goodies_wishes%rowtype; q private.goodies_wish_quotes%rowtype;
  delivery public.goodies_delivery_quotes%rowtype; destination record; placed record; total_amount numeric;
begin
  if buyer is null or not private.goodies_customer_can_access() then raise exception 'Goodies access is required' using errcode='42501';end if;
  select * into q from private.goodies_wish_quotes where id=p_quote and buyer_id=buyer for update;
  if not found then raise exception 'This gift quote is unavailable' using errcode='22023';end if;
  return query select existing.order_code,existing.total,existing.status from private.goodies_wish_orders link
    join public.goodies_orders existing on existing.id=link.order_id where link.quote_id=q.id;
  if found then return;end if;
  select * into wish from private.goodies_wishes where id=q.wish_id for update;
  if not found or q.expires_at<=now() then raise exception 'Refresh the gift quote before paying' using errcode='22023';end if;
  select * into destination from private.goodies_wish_destination(buyer,wish.id);
  if not found or round(destination.price,2)<>q.subtotal then raise exception 'This wish changed. Refresh the gift quote' using errcode='22023';end if;
  select * into delivery from public.goodies_delivery_quotes d where d.id=q.delivery_quote_id and d.customer_id=buyer
    and d.store_id=destination.store_id and d.address_payload=destination.address and d.expires_at>now() and d.consumed_at is null for update;
  if not found then raise exception 'The delivery details changed. Refresh the gift quote' using errcode='22023';end if;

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

create function private.sync_goodies_wish_recognition(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare gift private.goodies_wish_orders%rowtype; o public.goodies_orders%rowtype; next_status text;
begin
  select * into gift from private.goodies_wish_orders where order_id=p_order for update;
  if not found then return;end if;
  select * into o from public.goodies_orders where id=p_order;
  next_status:=case
    when o.payment_status='refunded' or coalesce(o.payment_refunded_amount,0)>0 then 'refunded'
    when o.status in ('cancelled','declined','expired') or o.payment_status='failed' then 'cancelled'
    when coalesce(o.delivery_dispute_status,'') in ('open','pending','disputed')
      or coalesce(o.payment_dispute_status,'') in ('open','pending','needs_response','under_review','warning_needs_response','warning_under_review','lost') then 'disputed'
    when o.status='completed' and o.payment_status='paid' and o.delivered_at is not null and (
      (not coalesce(o.self_delivery,false) and exists(select 1 from public.goodies_delivery_assignments a
        where a.order_id=o.id and a.courier_id=o.courier_id and a.business_id=o.business_id
          and a.courier_id<>gift.buyer_id and a.status='delivered' and a.delivered_at is not null))
      or (coalesce(o.self_delivery,false) and o.vendor_delivered_at is not null
        and nullif(o.delivery_proof_url,'') is not null and gift.recipient_confirmed_at is not null)
    ) then 'delivered'
    else 'pending'
  end;
  if next_status=gift.recognition_status then return;end if;
  update private.goodies_wish_orders set event_version=event_version+1,recognition_status=next_status where id=gift.id;
  perform private.record_wish_fulfillment(gift.id,gift.buyer_id,gift.recipient_id,gift.event_version+1,next_status,
    case when next_status='delivered' then o.delivered_at end,
    case when next_status='delivered' then 'goodies:'||o.id::text end);
  if next_status='delivered' then
    -- Use the product name captured by Goodies at checkout, even if the listing has changed.
    update private.wantiss_wish_fulfillments
      set product_title=left(nullif(btrim(o.items->0->>'n'),''),160)
      where gift_id=gift.id and product_title is null;
  end if;
end;$$;
revoke all on function private.sync_goodies_wish_recognition(uuid) from public, anon, authenticated;

create function private.on_goodies_wish_order_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_goodies_wish_recognition(new.id);
  return new;
end;$$;
revoke all on function private.on_goodies_wish_order_changed() from public, anon, authenticated;
create trigger goodies_wish_recognition_changed
after update of status,payment_status,payment_refunded_amount,delivery_dispute_status,payment_dispute_status,delivered_at
on public.goodies_orders for each row execute function private.on_goodies_wish_order_changed();

create function private.enforce_goodies_wish_participant_roles()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.courier_id is distinct from new.courier_id and new.courier_id is not null and
    exists(select 1 from private.goodies_wish_orders g
    where g.order_id=new.id and g.buyer_id=new.courier_id) then
    raise exception 'The gift buyer cannot deliver this gift' using errcode='42501';
  end if;
  if new.customer_confirmed_at is distinct from old.customer_confirmed_at and
    private.goodies_wish_order_buyer(new.id) then
    raise exception 'Only the gift recipient can confirm receipt' using errcode='42501';
  end if;
  return new;
end;$$;
revoke all on function private.enforce_goodies_wish_participant_roles() from public, anon, authenticated;
create trigger goodies_wish_participant_guard before update of courier_id,customer_confirmed_at on public.goodies_orders
for each row execute function private.enforce_goodies_wish_participant_roles();

create function public.wantiss_goodies_wish_activity()
returns table(id uuid,order_code text,name text,total numeric,status text,recognition_status text,can_confirm boolean,recipient boolean)
language sql stable security definer set search_path = '' as $$
  select g.id,o.order_code,coalesce(o.items->0->>'n',o.items->0->>'name','Goodies'),o.total,o.status,g.recognition_status,
    g.recipient_id=auth.uid() and g.recipient_confirmed_at is null and coalesce(o.self_delivery,false)
      and o.vendor_delivered_at is not null and nullif(o.delivery_proof_url,'') is not null
      and o.payment_status='paid' and o.status in ('picked_up','completed') and g.recognition_status='pending',
    g.recipient_id=auth.uid()
  from private.goodies_wish_orders g join public.goodies_orders o on o.id=g.order_id
  where auth.uid() in (g.buyer_id,g.recipient_id)
  order by o.created_at desc limit 50;
$$;

create function public.wantiss_confirm_goodies_wish_receipt(p_gift uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare order_ref uuid;
begin
  select g.order_id into order_ref from private.goodies_wish_orders g where g.id=p_gift and g.recipient_id=auth.uid();
  if not found then raise exception 'Only the gift recipient can confirm receipt' using errcode='42501';end if;
  perform 1 from public.goodies_orders o where o.id=order_ref and o.payment_status='paid'
    and o.status in ('picked_up','completed') and o.self_delivery
    and coalesce(o.delivery_dispute_status,'')<>'open'
    and o.vendor_delivered_at is not null and nullif(o.delivery_proof_url,'') is not null for update;
  if not found then raise exception 'This gift is not ready for confirmation' using errcode='22023';end if;
  update private.goodies_wish_orders set recipient_confirmed_at=coalesce(recipient_confirmed_at,now()) where id=p_gift;
  update public.goodies_orders set status='completed',delivered_at=now(),customer_confirmed_at=now(),updated_at=now()
    where id=order_ref and status='picked_up';
  perform private.sync_goodies_wish_recognition(order_ref);
end;$$;

revoke all on function public.wantiss_goodies_wish_catalog(text),public.wantiss_read_goodies_wishes(uuid),
  public.wantiss_save_goodies_wish(uuid,text,uuid,boolean),public.wantiss_unshare_goodies_wish(uuid),
  public.wantiss_buy_goodies_wish(uuid),public.wantiss_goodies_wish_activity(),
  public.wantiss_confirm_goodies_wish_receipt(uuid) from public, anon, authenticated;
grant execute on function public.wantiss_goodies_wish_catalog(text),public.wantiss_read_goodies_wishes(uuid),
  public.wantiss_save_goodies_wish(uuid,text,uuid,boolean),public.wantiss_unshare_goodies_wish(uuid),
  public.wantiss_buy_goodies_wish(uuid),public.wantiss_goodies_wish_activity(),
  public.wantiss_confirm_goodies_wish_receipt(uuid) to authenticated;
revoke all on function public.wantiss_prepare_goodies_wish_delivery(uuid,uuid),
  public.wantiss_issue_goodies_wish_quote(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.wantiss_prepare_goodies_wish_delivery(uuid,uuid),
  public.wantiss_issue_goodies_wish_quote(uuid,uuid,uuid) to service_role;
