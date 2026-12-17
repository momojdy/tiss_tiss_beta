begin read only;
with ledger as (
 select version, coalesce(cardinality(statements),0) statement_count
 from supabase_migrations.schema_migrations
), scopes(name) as (values ('public'),('private'),('stayz_private'),('wantiss_discovery_private'))
select jsonb_build_object(
 'ledger',(select jsonb_build_object('versions',count(*),'without_sql',count(*) filter(where statement_count=0),'first',min(version),'latest',max(version),
 'newer_than_dec12',count(*) filter(where version>'20261206160838')) from ledger),
 'new_versions',(select jsonb_agg(version order by version) from ledger where version>'20261206160838'),
 'tables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace join scopes s on s.name=n.nspname where c.relkind in ('r','p')),
 'routines',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace join scopes s on s.name=n.nspname where p.prokind in ('f','p','w')),
 'contracts',(select jsonb_agg(jsonb_build_object('routine',p.proname,'anonymous_execute',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_execute',has_function_privilege('service_role',p.oid,'EXECUTE')) order by p.proname,p.oid)
 from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in (
 'get_my_wallet_activity','get_my_wallet_activity_detail','get_my_wallet_cash_flow','get_wallet_pricing_policy','get_my_wallet_nationality','get_my_wallet_receive_qr','get_my_wallet_notification_badge','get_my_wallet_access_status','reserve_wallet_withdrawal_limit','wallet_card_topup_reserve','wantiss_prepare_goodies_wish_delivery','wantiss_issue_goodies_wish_quote','wantiss_record_wish_fulfillment','wantiss_secure_messages','wantiss_unread_message_counts','dashboard_range','feature_requirements_status','submit_requirement','create_draft','set_draft_stock','publish_listing','set_promotion_status')),
 'gift_quote_visibility',(select jsonb_build_object('rls',c.relrowsecurity,'anon_read',has_table_privilege('anon',c.oid,'SELECT'),'auth_read',has_table_privilege('authenticated',c.oid,'SELECT'),'auth_address_read',has_column_privilege('authenticated',c.oid,'address_payload','SELECT')) from pg_class c where c.oid='public.goodies_delivery_quotes'::regclass),
 'legacy_objects',jsonb_build_object('listings',to_regclass('public.listings') is not null,'promotions',to_regclass('public.promotions') is not null,'ledger',to_regclass('public.wallet_ledger') is not null,'business_documents',exists (select 1 from storage.buckets where id='business-docs'))
) as summary;
commit;
