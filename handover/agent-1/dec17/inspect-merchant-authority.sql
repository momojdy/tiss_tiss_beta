begin read only;
with named(scope,object) as (values
 ('legacy_requirements','feature_requirements_status'),('legacy_requirements','submit_requirement'),
 ('legacy_listings','create_draft'),('legacy_listings','set_draft_stock'),('legacy_listings','publish_listing'),
 ('legacy_promotions','set_promotion_status'),('legacy_finance','dashboard_range'),
 ('business_application','wantiss_admin_review_business_application'),
 ('business_application','wantiss_admin_set_application_document_status'),
 ('business_application','submit_business_application_document'),
 ('admin_authority','wantiss_admin_dashboard_snapshot'),
 ('stayz_workspace','wantiss_stayz_review_decision_v1'),
 ('goodies_products','goodies_vendor_save_product'),('goodies_products','goodies_vendor_set_product_availability'),
 ('goodies_products','goodies_admin_review_product'),('goodies_promotions','goodies_vendor_promotions'),
 ('goodies_promotions','goodies_admin_save_promotion'),('goodies_finance','goodies_vendor_dashboard_range'),
 ('goodies_finance','goodies_vendor_settlement_ledger'),
 ('stayz_core','stayz_merchant_property'),('stayz_core','stayz_save_property'),
 ('stayz_core','stayz_admin_property_decision'),
 ('stayz_workspace','wantiss_stayz_vendor_workspace_v1'),('stayz_workspace','wantiss_stayz_vendor_save_v1')
)
select jsonb_build_object(
 'routines',(select jsonb_agg(jsonb_build_object('scope',x.scope,'routine',x.object,'present',exists (
    select 1 from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=x.object
 )) order by x.scope,x.object) from named x),
 'relations',jsonb_build_object('listings',to_regclass('public.listings') is not null,'promotions',to_regclass('public.promotions') is not null,'wallet_ledger',to_regclass('public.wallet_ledger') is not null,'business_activity',to_regclass('public.business_activity') is not null,'settings_support_requests',to_regclass('public.settings_support_requests') is not null),
 'buckets',jsonb_build_object('business-docs',exists(select 1 from storage.buckets where id='business-docs'),'business-application-documents',exists(select 1 from storage.buckets where id='business-application-documents' and not public))
) as result;
commit;
