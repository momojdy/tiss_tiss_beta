begin read only;
select (select count(*) from supabase_migrations.schema_migrations where version in ('20261217071220','20261217134401','20261217134402','20261217143801','20261217143802')) exact_versions,
(select count(*) from supabase_migrations.schema_migrations where array_to_string(statements,' ') ~* 'get_my_wallet_activity_page|money_request_quotes|wantiss_admin_money_request_reviews|wantiss_unread_message_counts\s*\(\s*p_expected_owner|wantiss_send_inbox_cursor_refresh') ledger_markers,
(select count(*) from pg_proc p join pg_namespace n on p.pronamespace=n.oid where nspname in ('public','private') and (proname in ('get_my_wallet_activity_page','preview_money_request_quote','pay_money_request_with_quote','reserve_money_request_checkout','record_money_request_capture','wantiss_admin_money_request_reviews','wantiss_send_inbox_cursor_refresh') or (proname='wantiss_unread_message_counts' and pronargs=1))) staged_signatures,
(select count(*) from pg_proc p join pg_namespace n on p.pronamespace=n.oid where nspname='public' and proname in ('get_my_wallet_activity','get_my_wallet_activity_detail') or (nspname='public' and proname='wantiss_unread_message_counts' and pronargs=0)) legacy_signatures,
(select count(*) from pg_class c join pg_namespace n on relnamespace=n.oid where relkind in ('r','p') and nspname ~ '^(public|private|.*_private)$' and not relrowsecurity) rls_off,
(select count(*) from pg_class c join pg_namespace n on relnamespace=n.oid where relkind in ('r','p') and nspname ~ '^(public|private|.*_private)$' and not exists(select from pg_policy where polrelid=c.oid)) no_policy,
(select count(*) from pg_proc p where pronamespace='public'::regnamespace and prosecdef and has_function_privilege('anon',p.oid,'execute')) anon_definers,
(select count(*) from pg_proc p where pronamespace='public'::regnamespace and prosecdef and has_function_privilege('authenticated',p.oid,'execute')) authenticated_definers,
(select array_agg(extname) from pg_extension where extnamespace='public'::regnamespace) public_extensions,
(select count(*) from pg_proc p where pronamespace='public'::regnamespace and proname in ('feature_requirements_status','submit_requirement','create_draft','set_draft_stock','publish_listing','set_promotion_status')) legacy_merchant,exists(select from storage.buckets where id='business-docs') legacy_bucket;
commit;
