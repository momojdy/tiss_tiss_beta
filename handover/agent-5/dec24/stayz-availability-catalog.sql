-- Read-only availability provenance. Store full body output privately for the native fixture.
select p.proname as routine,
       pg_catalog.pg_get_function_identity_arguments(p.oid) as signature,
       p.prosrc as body
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('stayz_busy_hours', 'stayz_unavailable_dates', 'stayz_unavailable_listings')
order by p.proname, signature;
