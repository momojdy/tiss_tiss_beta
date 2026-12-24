-- Read-only catalog query. Save raw output privately for the disposable PostgreSQL replay.
select n.nspname as schema,
       p.proname as routine,
       pg_catalog.pg_get_function_identity_arguments(p.oid) as signature,
       p.prosrc as body
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where (n.nspname = 'public' and p.proname in (
  'is_business_member', 'stayz_merchant_booking_page', 'stayz_merchant_booking', 'stayz_admin_booking_page', 'stayz_booking'
)) or (n.nspname = 'stayz_private' and p.proname in ('booking_json', 'merchant_booking_json'))
order by n.nspname, p.proname, signature;
