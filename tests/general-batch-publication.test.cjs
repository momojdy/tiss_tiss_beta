const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const sql=fs.readFileSync('supabase/migrations/20261218154533_wantiss_general_batch_publish_markets.sql','utf8');
const ui=fs.readFileSync('src/screens/businessSpace/GeneralProductsWorkspace.tsx','utf8');
test('batch publication remains tenant-scoped, revision checked and authenticated only',()=>{
 assert.match(sql,/general_member\(p_business_id,auth.uid\(\)\)/);
 assert.match(sql,/where id=p_draft_id and business_id=p_business_id for update/);
 assert.match(sql,/d\.revision is distinct from p_revision/);
 assert.match(sql,/revoke all on function public\.wantiss_general_publish_to_markets.*from public,anon,authenticated,service_role/);
 assert.match(sql,/grant execute on function public\.wantiss_general_publish_to_markets.*to authenticated/);
 assert.match(sql,/catalogue_publication_allowed\(p_business_id,x.id,d.id,auth.uid\(\)\)/);
});
test('one canonical publication is followed by exact market assignment in the same transaction',()=>{
 assert.match(sql,/d\.market_id=any\(p_market_ids\)/);
 assert.match(sql,/array_agg\(distinct x order by x\)/);
 assert.match(sql,/extras=current_extras/);
 assert.ok(sql.indexOf('pid:=public.wantiss_general_publish(')<sql.indexOf('perform public.wantiss_general_set_listing_markets('));
 assert.doesNotMatch(sql,/insert into wantiss_import_private.general_catalogue|update wantiss_import_private.settings/i);
 assert.doesNotMatch(sql,/exception when/);
});
test('vendor selects products across pages, reviews selected countries, confirms and handles per-product failures',()=>{
 assert.match(ui,/BulkDraftCountries key=\{app.userId\+b\}/);
 assert.match(ui,/Select this page/);
 assert.match(ui,/checked\[item.id\]\.revision,p_market_ids:picks/);
 assert.match(ui,/Alert.alert\('Publish selected products\?'/);
 assert.match(ui,/Published '\+\(ready.length-retry.length\)/);
 assert.match(ui,/d\.status!=='approved'&&!d.merchant_direct_publication/);
 assert.match(ui,/supplierPreviewUrl\(x\?\.image_url\)/);
});
