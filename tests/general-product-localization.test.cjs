const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const migration=fs.readFileSync('supabase/migrations/20261219130911_wantiss_general_product_localization_search.sql','utf8');
const admin=fs.readFileSync('supabase/migrations/20261219131123_wantiss_general_admin_product_translation_review.sql','utf8');
test('localized product source is fenced and private',()=>{
 assert.match(migration,/primary key\(product_id,locale\)/);assert.match(migration,/enable row level security/);
 assert.match(migration,/row_source.title is distinct from p_source_title/);assert.match(migration,/l.source_description is not distinct from p_source_description/);
 assert.match(migration,/revoke all on function public.wantiss_general_translation_save[^;]+from public,anon,authenticated/);
 assert.match(migration,/grant execute on function public.wantiss_general_translation_save[^;]+to service_role/);
});
test('all three search versions retain market visibility and match localized content',()=>{
 for(const v of [4,5,6]){const body=migration.split('CREATE OR REPLACE FUNCTION wantiss_search_private.market_search_v'+v+'(')[1].split('$function$;')[0];assert.match(body,/catalogue_visible\(c.id,p_market_id,u\)/);assert.match(body,/general_localized_search_rank\(c.id,c.title,c.description,p_query\)>0/);assert.match(body,/union select l.title/);}
 assert.match(migration,/b\.name as merchant_name,coalesce\(localized.title,c.title\)/);
});
test('admin review uses pre-existing moderation access and audit record',()=>{assert.match(admin,/require_admin\('importer.moderation.review','view'\)/);assert.match(admin,/require_admin\('importer.moderation.review','manage'\)/);assert.match(admin,/require_reason\(p_reason\)/);assert.match(admin,/GENERAL_TRANSLATION_CONFLICT/);assert.match(admin,/insert into wantiss_import_private.general_product_localization_events/);});
