-- Preserve the existing authenticated reads and row policies.
-- Reserve the migration version through Agent 2.
revoke all privileges on table public.checkout_rate_locks, public.exchange_rates, public.stripe_customers
  from public, anon, authenticated;
grant select on table public.checkout_rate_locks, public.exchange_rates, public.stripe_customers
  to authenticated;

do $wallet_grants$
declare
  relation regclass;
begin
  foreach relation in array array[
    'public.checkout_rate_locks'::regclass, 'public.exchange_rates'::regclass,
    'public.stripe_customers'::regclass
  ]
  loop
    if has_any_column_privilege('anon', relation, 'SELECT,INSERT,UPDATE,REFERENCES')
       or has_any_column_privilege('authenticated', relation, 'INSERT,UPDATE,REFERENCES')
       or has_table_privilege('anon', relation, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
       or has_table_privilege('authenticated', relation, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN') then
      raise exception 'Unexpected Wallet access remains on %', relation;
    end if;
  end loop;
end;
$wallet_grants$;
