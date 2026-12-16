-- The Wallet quote worker publishes USD-market references into these currencies.
alter table public.exchange_rates
  drop constraint exchange_rates_to_currency_check,
  add constraint exchange_rates_to_currency_check
    check (to_currency in ('USD', 'HTG', 'DOP', 'PHP', 'CAD'));
