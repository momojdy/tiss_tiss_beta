-- psql -XAtq in a protected environment. Keep the output outside Git.
begin read only;
select json_agg(t) from (select proname,prosrc,pg_get_function_result(oid) result from pg_proc where pronamespace='public'::regnamespace and proname in ('wantiss_admin_grant_permission','wantiss_admin_revoke_permission','wantiss_has_permission')) t;
commit;
