begin read only;
select proname,pg_get_function_identity_arguments(oid) args,pg_get_function_result(oid) result,encode(sha256(convert_to(prosrc,'UTF8')),'hex') hash,has_function_privilege('authenticated',oid,'execute') signed_in from pg_proc where pronamespace='public'::regnamespace and proname in ('wantiss_has_permission','wantiss_admin_grant_permission','wantiss_admin_revoke_permission');
commit;
