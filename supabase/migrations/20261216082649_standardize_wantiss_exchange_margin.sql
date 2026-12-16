-- Set the same market-to-Wantiss multiplier for new quotes from all producers.
-- Serialize with the existing USD/HTG publisher before replacing live quotes.
update private.goodies_fx_refresh_config set wantiss_multiplier = 1.0077 where singleton;

alter table private.goodies_fx_refresh_config
  add constraint goodies_fx_refresh_standard_margin
  check (wantiss_multiplier is null or wantiss_multiplier = 1.0077);

create function private.apply_wantiss_exchange_margin()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.from_currency is distinct from new.to_currency and new.market_rate > 0
    and new.market_rate::text not in ('NaN', 'Infinity', '-Infinity') then
    new.wantiss_rate := round(new.market_rate * 1.0077, 10);
  end if;
  return new;
end;
$$;
revoke all on function private.apply_wantiss_exchange_margin() from public, anon, authenticated;
create trigger apply_wantiss_exchange_margin
  before insert or update of from_currency, to_currency, market_rate, wantiss_rate on public.exchange_rates
  for each row execute function private.apply_wantiss_exchange_margin();

-- Keep the previous rates and identifiers for historical lookups.
with retired as (
  update public.exchange_rates set is_active = false
  where is_active and (expires_at is null or expires_at > now())
    and from_currency is distinct from to_currency and market_rate > 0
    and market_rate::text not in ('NaN', 'Infinity', '-Infinity')
    and wantiss_rate is distinct from round(market_rate * 1.0077, 10)
  returning id, from_currency, to_currency, market_rate, created_at, expires_at
), replacement as (
  insert into public.exchange_rates(from_currency, to_currency, market_rate, wantiss_rate, created_at, expires_at, is_active)
    select from_currency, to_currency, market_rate, round(market_rate * 1.0077, 10), created_at, expires_at, true
    from retired
    returning id, from_currency, to_currency, market_rate, created_at, expires_at
)
update private.goodies_fx_refresh_config as cfg
set last_rate_id = replacement.id
from retired join replacement
  on replacement.from_currency = retired.from_currency
  and replacement.to_currency = retired.to_currency
  and replacement.market_rate = retired.market_rate
  and replacement.created_at is not distinct from retired.created_at
  and replacement.expires_at is not distinct from retired.expires_at
where cfg.last_rate_id = retired.id;

-- The existing scheduled worker publishes these display quotes from the same
-- reference provider as USD/HTG, under its existing service-only authority.
create function public.wantiss_publish_wallet_reference_quote(
  p_currency text, p_quote_date date, p_market_rate numeric
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_existing public.exchange_rates%rowtype;
  v_expiry timestamptz;
  v_market numeric;
begin
  if p_currency is null or p_currency not in ('CAD', 'DOP', 'PHP')
      or p_quote_date is null or p_market_rate is null or p_market_rate <= 0 or p_market_rate > 1000000000
      or p_market_rate::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Invalid Wallet reference quote' using errcode = '22023';
  end if;
  if not exists (select 1 from private.goodies_fx_refresh_config where singleton and enabled) then
    raise exception 'Exchange rate refresh is unavailable' using errcode = '55000';
  end if;
  v_expiry := (p_quote_date::timestamp + interval '4 days') at time zone 'UTC';
  if p_quote_date > (now() at time zone 'UTC')::date or v_expiry <= now() then
    raise exception 'Wallet reference quote is stale' using errcode = '22023';
  end if;
  v_market := round(p_market_rate, 10);
  if v_market <= 0 then
    raise exception 'Invalid Wallet reference quote' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('wantiss:wallet-reference:USD:' || p_currency, 0));
  select * into v_existing from public.exchange_rates
  where from_currency = 'USD' and to_currency = p_currency and is_active and expires_at > now()
  order by created_at desc, id desc limit 1;
  if found then
    if v_existing.expires_at > v_expiry
      or (v_existing.expires_at = v_expiry and v_existing.market_rate = v_market
        and v_existing.wantiss_rate = round(v_market * 1.0077, 10)) then
      return 'unchanged';
    end if;
    if v_existing.market_rate > 0 and v_existing.market_rate::text not in ('NaN', 'Infinity', '-Infinity')
      and (v_market < v_existing.market_rate * 0.8 or v_market > v_existing.market_rate * 1.2) then
      raise exception 'Wallet reference quote requires financial review' using errcode = '22023';
    end if;
  end if;

  insert into public.exchange_rates(from_currency, to_currency, market_rate, wantiss_rate, expires_at, is_active)
  values ('USD', p_currency, v_market, round(v_market * 1.0077, 10), v_expiry, true);
  return 'updated';
end;
$$;
revoke all on function public.wantiss_publish_wallet_reference_quote(text, date, numeric) from public, anon, authenticated;
grant execute on function public.wantiss_publish_wallet_reference_quote(text, date, numeric) to service_role;
