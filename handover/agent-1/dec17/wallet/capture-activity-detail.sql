begin read only;
select coalesce(jsonb_agg(jsonb_build_object(
  'definition',pg_get_functiondef(p.oid),
  'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),
  'anonymous',has_function_privilege('anon',p.oid,'EXECUTE')
)),'[]'::jsonb)
from pg_proc p where p.oid=to_regprocedure('public.get_my_wallet_activity_detail(text,uuid)');
commit;
