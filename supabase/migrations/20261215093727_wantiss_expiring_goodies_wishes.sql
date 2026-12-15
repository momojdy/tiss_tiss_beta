-- Existing wishes have no reliable creation time. Keep them for the owner to renew.
alter table private.goodies_wishes
  add column expires_at timestamptz not null default now();
alter table private.goodies_wishes
  alter column expires_at set default (clock_timestamp() + interval '30 minutes');

-- Old unredeemed quotes were issued without a wish deadline.
update private.goodies_wish_quotes
set expires_at = now()
where expires_at > now()
  and not exists (select 1 from private.goodies_wish_orders o where o.quote_id = goodies_wish_quotes.id);

-- The whole delivery estimate must fit in the current opening window.
create function private.goodies_wish_order_deadline(p_store text, p_at timestamptz)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare
  schedule record;
  zone text;
  local_day date;
  window_day date;
  hours jsonb;
  opens time;
  closes time;
  cutoff timestamptz;
  latest timestamptz;
  day_names text[] := array['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
begin
  select s.hours,s.scheduled_order_timezone,s.eta_max into schedule
  from public.goodies_store_schedules s where s.store_id = p_store and s.is_live;
  if not found or schedule.eta_max is null or schedule.eta_max <= 0 then return null; end if;
  zone := coalesce(nullif(btrim(schedule.scheduled_order_timezone),''),'UTC');
  if not public.goodies_hours_allow_order(schedule.hours,zone,p_at) then return null; end if;
  local_day := (p_at at time zone zone)::date;

  for day_offset in -1..0 loop
    window_day := local_day + day_offset;
    hours := schedule.hours -> day_names[extract(dow from window_day)::integer + 1];
    if jsonb_typeof(hours) = 'object' and coalesce(hours->>'closed','false') <> 'true'
      and coalesce(hours->>'open','') ~ '^([0-9]|[01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
      and coalesce(hours->>'close','') ~ '^([0-9]|[01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then
      opens := (hours->>'open')::time;
      closes := (hours->>'close')::time;
      cutoff := (((window_day + case when opens >= closes then 1 else 0 end) + closes) at time zone zone)
        - make_interval(mins => schedule.eta_max);
      if ((window_day + opens) at time zone zone) <= p_at and p_at < cutoff then
        latest := greatest(latest, cutoff);
      end if;
    end if;
  end loop;
  return latest;
end;
$$;
revoke all on function private.goodies_wish_order_deadline(text,timestamptz) from public,anon,authenticated,service_role;

create function private.goodies_wish_grant_until(p_wish private.goodies_wishes, p_at timestamptz default now())
returns timestamptz language sql stable set search_path = '' as $$
  select least(p_wish.expires_at, deadline.value)
  from (select private.goodies_wish_order_deadline(p_wish.store_id,p_at) as value) deadline
  where p_wish.expires_at > p_at and deadline.value > p_at;
$$;
revoke all on function private.goodies_wish_grant_until(private.goodies_wishes,timestamptz) from public,anon,authenticated,service_role;

create function private.goodies_wish_has_order(p_wish uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.goodies_wish_orders o
    where o.wish_id = p_wish and o.recognition_status in ('pending','delivered','disputed')
  );
$$;
revoke all on function private.goodies_wish_has_order(uuid) from public,anon,authenticated,service_role;

create function private.goodies_wish_address_ready(p_address uuid, p_owner uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.user_addresses a where a.id = p_address and a.user_id = p_owner
      and nullif(btrim(a.street_address),'') is not null and nullif(btrim(a.city),'') is not null
      and nullif(btrim(a.country),'') is not null and nullif(btrim(a.phone_number),'') is not null
  );
$$;
revoke all on function private.goodies_wish_address_ready(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.wantiss_goodies_wish_catalog(p_search text default '')
returns table(product_id uuid, store_id text, name text, photo_url text, price numeric)
language sql stable security definer set search_path = '' as $$
  select p.product_id,p.store_id,p.name,p.photo_url,p.price
  from private.goodies_wish_product(null,null) p
  where auth.uid() is not null and private.goodies_customer_can_access()
    and strpos(lower(p.name),lower(left(coalesce(p_search,''),80))) > 0
    and private.goodies_wish_order_deadline(p.store_id,now()) is not null
  order by p.name,p.product_id,p.store_id limit 30;
$$;

create or replace function public.wantiss_save_goodies_wish(p_product uuid,p_store text,p_address uuid,p_shared boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  item uuid;
begin
  if viewer is null or not private.goodies_customer_can_access() then
    raise exception 'Goodies access is required' using errcode='42501';
  end if;
  if not private.goodies_wish_address_ready(p_address,viewer) then
    raise exception 'Choose one of your complete delivery addresses' using errcode='22023';
  end if;
  if not exists(select 1 from private.goodies_wish_product(p_product,p_store)) then
    raise exception 'This product is no longer available for gifting' using errcode='22023';
  end if;
  if not exists(select 1 from private.goodies_wishes w where w.owner_id = viewer and w.product_id = p_product and w.store_id = p_store)
    and private.goodies_wish_order_deadline(p_store,now()) is null then
    raise exception 'There is not enough delivery time before the store closes' using errcode='22023';
  end if;
  insert into private.goodies_wishes(owner_id,product_id,store_id,address_id,shared)
  values(viewer,p_product,p_store,p_address,p_shared)
  on conflict (owner_id,product_id,store_id) do update set address_id=excluded.address_id,shared=excluded.shared
  returning id into item;
  return item;
end;
$$;

create function public.wantiss_renew_goodies_wish(p_wish uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  wish private.goodies_wishes%rowtype;
  renewed_at timestamptz;
begin
  if viewer is null or not private.goodies_customer_can_access() then
    raise exception 'Goodies access is required' using errcode='42501';
  end if;
  select * into wish from private.goodies_wishes where id = p_wish and owner_id = viewer for update;
  renewed_at := clock_timestamp();
  if wish.id is null or wish.expires_at > renewed_at or private.goodies_wish_has_order(p_wish) then
    raise exception 'This wish cannot be added again' using errcode='22023';
  end if;
  if not private.goodies_wish_address_ready(wish.address_id,viewer) then
    raise exception 'Choose one of your complete delivery addresses' using errcode='22023';
  end if;
  if not exists(select 1 from private.goodies_wish_product(wish.product_id,wish.store_id)) then
    raise exception 'This product is no longer available for gifting' using errcode='22023';
  end if;
  if private.goodies_wish_order_deadline(wish.store_id,renewed_at) is null then
    raise exception 'There is not enough delivery time before the store closes' using errcode='22023';
  end if;
  update private.goodies_wishes set expires_at = renewed_at + interval '30 minutes' where id = p_wish;
  return p_wish;
end;
$$;

-- Keep the API entry points. Extend the read projections with server deadlines.
drop function public.wantiss_read_goodies_wishes(uuid);
create function public.wantiss_read_goodies_wishes(p_owner uuid)
returns table(id uuid,product_id uuid,store_id text,name text,photo_url text,price numeric,shared boolean,address_id uuid,
  expires_at timestamptz, has_active_gift boolean)
language sql stable security definer set search_path = '' as $$
  select w.id,w.product_id,w.store_id,p.name,p.photo_url,p.price,w.shared,case when auth.uid() = w.owner_id then w.address_id end,
    case when auth.uid() = w.owner_id then w.expires_at else gate.deadline end, gate.has_order
  from private.goodies_wishes w join public.goodies_products p on p.id = w.product_id
  cross join lateral (select private.goodies_wish_grant_until(w) as deadline, private.goodies_wish_has_order(w.id) as has_order) gate
  where w.owner_id = p_owner and private.goodies_wish_can_view(auth.uid(),w.owner_id,w.shared)
    and (auth.uid() = p_owner or private.goodies_customer_can_access() and gate.deadline is not null and not gate.has_order
      and exists(select 1 from private.goodies_wish_product(w.product_id,w.store_id)))
  order by p.name,w.id limit 100;
$$;

drop function public.wantiss_discover_goodies_wishes();
create function public.wantiss_discover_goodies_wishes()
returns table(id uuid,name text,photo_url text,price numeric,owner_name text,expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.id,p.name,p.photo_url,p.price,coalesce(nullif(btrim(profile.profile_nickname),''),'Wantiss member'),gate.deadline
  from private.goodies_wishes w
  join lateral private.goodies_wish_product(w.product_id,w.store_id) p on true
  cross join lateral (select private.goodies_wish_grant_until(w) as deadline) gate
  left join public.profiles profile on profile.id = w.owner_id
  where auth.uid() is not null and private.goodies_customer_can_access()
    and w.shared and w.owner_id <> auth.uid() and gate.deadline is not null
    and private.goodies_wish_can_view(auth.uid(),w.owner_id,w.shared)
    and not private.goodies_wish_has_order(w.id)
    and not exists(select 1 from public.business_members m where m.user_id = auth.uid() and m.business_id = p.business_id)
  order by row_number() over (partition by w.owner_id order by w.id),w.id
  limit 8;
$$;

revoke all on function public.wantiss_read_goodies_wishes(uuid), public.wantiss_discover_goodies_wishes(),
  public.wantiss_renew_goodies_wish(uuid) from public,anon,authenticated;
grant execute on function public.wantiss_read_goodies_wishes(uuid), public.wantiss_discover_goodies_wishes(),
  public.wantiss_renew_goodies_wish(uuid) to authenticated;

-- Preparation and purchase already use this destination check. Quotes also end at the earlier deadline.
create or replace function private.goodies_wish_destination(p_buyer uuid,p_wish uuid)
returns table(store_id text,address jsonb,phone text,price numeric,category text,name text)
language sql stable set search_path = '' as $$
  select w.store_id,jsonb_strip_nulls(jsonb_build_object(
   't',a.street_address,'apt',a.apartment,'inst',a.delivery_notes,'city',a.city,
   'department',a.department,'country',a.country,'latitude',a.latitude,'longitude',a.longitude,
   'l',a.recipient_name,'postal_code',a.postal_code
  )),a.phone_number,p.price,p.category,p.name
  from private.goodies_wishes w join public.user_addresses a on a.id=w.address_id and a.user_id=w.owner_id
  join lateral private.goodies_wish_product(w.product_id,w.store_id) p on true
  where private.goodies_wish_grant_until(w) is not null and w.id=p_wish and p_buyer<>w.owner_id and private.goodies_wish_can_view(p_buyer,w.owner_id,w.shared)
    and not exists(select 1 from public.business_members bm where bm.user_id=p_buyer and bm.business_id=p.business_id)
    and not private.goodies_wish_has_order(w.id);
$$;
create or replace function public.wantiss_issue_goodies_wish_quote(p_buyer uuid,p_wish uuid,p_delivery_quote uuid)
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
      coalesce(nullif(config.fees->>'svc','')::numeric,0),least(q.expires_at,gate.deadline)
    from private.goodies_wish_destination(p_buyer,p_wish) d
    join public.goodies_delivery_quotes q on q.id=p_delivery_quote and q.customer_id=p_buyer
      and q.store_id=d.store_id and q.address_payload=d.address and q.expires_at>now() and q.consumed_at is null
    join private.goodies_wishes wish on wish.id=p_wish
    cross join lateral (select private.goodies_wish_grant_until(wish) as deadline) gate
    left join config on true
    where gate.deadline is not null
    returning w.*
  )
  select s.id,s.subtotal,s.delivery_fee,s.service_fee,s.subtotal+s.delivery_fee+s.service_fee,s.expires_at from stored s;
$$;


-- Recheck wall-clock time after locking the quote and wish, preserving completed retries.
create or replace function public.wantiss_buy_goodies_wish(p_quote uuid)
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
  if not found or q.expires_at <= clock_timestamp() or private.goodies_wish_grant_until(wish,clock_timestamp()) is null then
    raise exception 'Refresh the gift quote before paying' using errcode='22023';
  end if;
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
