-- Keep the first observed card capture separate from the mutable webhook clock.
create schema wantiss_journey_private;
revoke all on schema wantiss_journey_private from public, anon, authenticated;
grant usage on schema wantiss_journey_private to authenticated;
create table wantiss_journey_private.member_journey_card_captures (
  order_id uuid primary key references public.goodies_orders(id) on delete cascade,
  captured_at timestamptz not null
);
alter table wantiss_journey_private.member_journey_card_captures enable row level security;
revoke all on wantiss_journey_private.member_journey_card_captures from public, anon, authenticated;

create function wantiss_journey_private.capture_member_journey_card_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.payment_status in ('paid','partially_refunded','refund_pending','disputed','dispute_won','disputed_lost','refunded') then
    return new;
  end if;
  insert into wantiss_journey_private.member_journey_card_captures(order_id, captured_at)
  values (new.id, coalesce(to_timestamp(nullif(new.payment_last_event_created,0)), statement_timestamp()))
  on conflict (order_id) do nothing;
  return new;
end;
$$;
revoke all on function wantiss_journey_private.capture_member_journey_card_payment() from public, anon, authenticated;
create trigger capture_member_journey_card_payment
after insert or update of payment_status on public.goodies_orders
for each row when (new.payment_method = 'card' and new.payment_status = 'paid' and new.payment_provider_ref is not null)
execute function wantiss_journey_private.capture_member_journey_card_payment();

-- Each adapter reads its own verified checkout source. Generic wallet activity,
-- loading the wallet and peer transfers do not enter the purchase totals.
create function wantiss_journey_private.member_journey_finance()
returns table (
  feature text, currency text, total_saved numeric, year_savings numeric,
  month_spend numeric, dates_incomplete boolean
)
language sql stable security definer set search_path = '' as $$
  with caller as (select auth.uid() as id),
  my_goodies as (
    select o.id
    from caller join public.goodies_orders o on o.customer_id = caller.id
    union
    select r.order_id from caller
    join public.help_pay_contributions c on c.contributor_id = caller.id
    join public.help_pay_requests r on r.id = c.request_id
    where r.service = 'goodies' and r.order_id is not null
  ),
  goodies as (
    select o.*, s.scheduled_order_timezone as zone,
      c.captured_at as card_paid_at, t.paid_at as wallet_paid_at,
      exists (
        select 1 from public.help_pay_requests r where r.order_id = o.id and r.service = 'goodies'
      ) as shared_bill,
      coalesce(nullif(o.payment_last_event_created,0) > 0
        and to_timestamp(o.payment_last_event_created) >= o.created_at, false) as valid_event_time,
      case when o.status in ('cancelled','declined','expired') then 0 else greatest(o.discount,0) end as savings,
      greatest(o.total - coalesce(o.payment_refunded_amount,0),0) as net_total
    from my_goodies m
    join public.goodies_orders o on o.id = m.id
    left join wantiss_journey_private.member_journey_card_captures c on c.order_id = o.id
    left join lateral (
      select gs.scheduled_order_timezone from public.goodies_store_schedules gs
      where gs.store_id = o.store_id and gs.business_id = o.business_id
      order by gs.updated_at desc, gs.id limit 1
    ) s on true
    left join lateral (
      select min(t.created_at) as paid_at from public.wallet_transactions t
      where t.user_id = o.customer_id and t.reference_id = o.id::text
        and lower(t.feature_name) = 'goodies'
        and t.activity_type in ('goodies_order_payment','purchase')
        and t.direction = 'debit' and t.status = 'completed'
        and coalesce(t.wallet_amount,t.amount) = o.total
    ) t on o.payment_method = 'wallet'
    where o.total >= 0
  ),
  goodies_direct as (
    select 'Goodies'::text as feature, 'USD'::text as currency, g.zone,
      case g.payment_method
        when 'wallet' then coalesce(g.wallet_paid_at,g.created_at)
        when 'cash' then coalesce(g.delivered_at,g.customer_confirmed_at)
        else g.card_paid_at end as paid_at,
      g.created_at,
      case when g.payment_method = 'card' and g.valid_event_time
        then to_timestamp(g.payment_last_event_created) end as latest_possible_payment,
      g.savings as saved, g.net_total as spend
    from goodies g join caller on caller.id = g.customer_id
    where not g.shared_bill and (
      (g.payment_method = 'wallet'
        and g.payment_status in ('paid','partially_refunded','refund_pending')
        and (g.wallet_paid_at is not null or g.total = 0))
      or (g.payment_method = 'card' and g.payment_provider_ref is not null
        and g.payment_status in ('paid','partially_refunded','refund_pending','dispute_won'))
      or (g.payment_method = 'cash' and g.status = 'completed'
        and g.delivery_dispute_status is distinct from 'open'
        and coalesce(g.delivered_at,g.customer_confirmed_at) is not null)
    ) and (g.net_total > 0 or g.total = 0)
  ),
  goodies_shared as (
    select 'Goodies'::text, r.currency, g.zone, g.created_at, g.created_at, null::timestamptz,
      g.savings * c.amount_cents / nullif(r.total_cents,0),
      g.net_total * c.amount_cents / nullif(r.total_cents,0)
    from caller
    join public.help_pay_contributions c on c.contributor_id = caller.id
    join public.help_pay_requests r on r.id = c.request_id and r.service = 'goodies'
    join goodies g on g.id = r.order_id
    where r.currency = 'USD' and r.total_cents > 0 and c.amount_cents > 0
      and c.status in ('paid','refund_pending') and g.net_total > 0
      and g.payment_status in ('paid','partially_refunded','refund_pending')
  ),
  stayz_payments as (
    select r.id, r.currency, r.metadata->>'timeZone' as zone, r.status, r.discount,
      min(t.created_at) filter (where t.activity_type = 'stayz_booking' and t.direction = 'debit') over (partition by r.id) as booked_at,
      t.created_at, t.direction, t.activity_type, t.amount,
      sum(t.amount) filter (where t.direction = 'debit') over (partition by r.id) as gross,
      sum(t.amount) filter (where t.direction = 'credit') over (partition by r.id) as credits
    from caller join public.stayz_reservations r on r.user_id = caller.id
    join public.wallet_transactions t on t.user_id = caller.id and t.reference_id = r.id::text
    where t.feature_name = 'stayz' and t.status = 'completed' and t.amount > 0
      and t.activity_type in ('stayz_booking','stayz_change','stayz_extension','stayz_refund')
  ),
  stayz as (
    select 'Stayz'::text, s.currency, s.zone, s.created_at, s.created_at, null::timestamptz,
      case when s.activity_type = 'stayz_booking' and s.status not in ('pending','cancelled')
        then greatest(s.discount,0) else 0 end,
      s.amount * greatest(s.gross - coalesce(s.credits,0),0) / s.gross
    from stayz_payments s
    where s.direction = 'debit' and s.booked_at is not null and s.gross > coalesce(s.credits,0)
  ),
  konsoliss as (
    select 'Konsoliss'::text, 'USD'::text,
      case upper(q.country) when 'HT' then 'America/Port-au-Prince'
        when 'DO' then 'America/Santo_Domingo' end,
      o.paid_at, o.paid_at, null::timestamptz, 0::numeric,
      greatest(o.paid_cents - coalesce(refunds.cents,0),0)::numeric / 100
    from caller
    join public.konsoliss_booking_orders o on o.customer_id = caller.id
    join public.konsoliss_booking_quotes q on q.id = o.quote_id
    left join lateral (
      select sum(abs(e.amount_cents::numeric)) as cents
      from public.konsoliss_booking_financial_events e
      where e.order_id = o.id and e.category = 'refund' and e.provider_charge_id is not null
    ) refunds on true
    where o.paid_at is not null and nullif(btrim(o.verified_payment_reference),'') is not null and o.paid_cents > 0
  ),
  purchases as (
    select * from goodies_direct
    union all select * from goodies_shared
    union all select * from stayz
    union all select * from konsoliss
  ),
  local_dates as (
    select p.*,
      statement_timestamp() at time zone coalesce(z.name,'UTC') as local_now,
      p.paid_at at time zone coalesce(z.name,'UTC') as local_paid,
      p.created_at at time zone coalesce(z.name,'UTC') as local_created,
      p.latest_possible_payment at time zone coalesce(z.name,'UTC') as local_latest
    from purchases p left join pg_catalog.pg_timezone_names z on z.name = p.zone
    where p.currency ~ '^[A-Z]{3}$' and (p.saved > 0 or p.spend > 0)
  )
  select p.feature, p.currency, round(sum(p.saved),2),
    round(coalesce(sum(p.saved) filter (where
      date_trunc('year',p.local_paid) = date_trunc('year',p.local_now) or
      (p.local_paid is null and p.local_created <= p.local_latest and p.local_latest <= p.local_now
       and date_trunc('year',p.local_created) = date_trunc('year',p.local_now))),0),2),
    round(coalesce(sum(p.spend) filter (where
      date_trunc('month',p.local_paid) = date_trunc('month',p.local_now) or
      (p.local_paid is null and p.local_created <= p.local_latest and p.local_latest <= p.local_now
       and date_trunc('month',p.local_created) = date_trunc('month',p.local_now))),0),2),
    bool_or(p.local_paid is null and (
      (p.saved > 0 and coalesce(p.local_latest,p.local_now) >= date_trunc('year',p.local_now)
       and (p.local_latest is null or p.local_created < date_trunc('year',p.local_now))) or
      (p.spend > 0 and coalesce(p.local_latest,p.local_now) >= date_trunc('month',p.local_now)
       and (p.local_latest is null or p.local_created < date_trunc('month',p.local_now)))
    ))
  from local_dates p
  group by p.feature,p.currency
  order by p.currency,p.feature;
$$;
revoke all on function wantiss_journey_private.member_journey_finance() from public, anon, authenticated;
grant execute on function wantiss_journey_private.member_journey_finance() to authenticated;

create function public.wantiss_my_journey_finance()
returns table (
  feature text, currency text, total_saved numeric, year_savings numeric,
  month_spend numeric, dates_incomplete boolean
)
language sql stable security invoker set search_path = '' as $$
  select * from wantiss_journey_private.member_journey_finance();
$$;
revoke all on function public.wantiss_my_journey_finance() from public, anon, authenticated;
grant execute on function public.wantiss_my_journey_finance() to authenticated;
