-- Protected local test input only. Redirect psql -XAtq output outside Git.
begin read only;
select json_agg(t) from (select proname,prosrc from pg_proc where pronamespace='public'::regnamespace
 and proname in ('stayz_admin_property_decision','stayz_merchant_property','is_business_member')) t;
commit;
