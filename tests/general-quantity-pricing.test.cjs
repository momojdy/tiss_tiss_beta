const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const helper=()=>import(pathToFileURL(path.join(root,'src/lib/generalQuantityPricing.ts')).href);
test('quantity pricing matches exact supplier threshold boundaries for mixed SKU lines',async()=>{
 const {generalQuantityUnitPrice:price,generalQuantityMinimum:min,generalQuantityRange:range}=await helper();
 const tiers=[{minimum_quantity:1,unit_price_minor:320},{minimum_quantity:8,unit_price_minor:300},{minimum_quantity:200,unit_price_minor:280}];
 assert.equal(price(tiers,4+3,320),320);assert.equal(price(tiers,4+4,320),300);
 assert.equal(price(tiers,199,320),300);assert.equal(price(tiers,200,320),280);
 assert.equal(range(tiers,0),'1–7');assert.equal(range(tiers,2),'200+');
 const minimum=[{minimum_quantity:2,unit_price_minor:350},{minimum_quantity:100,unit_price_minor:330}];
 assert.equal(min(minimum),2);assert.equal(price(minimum,1,350),null);
 assert.equal(price(minimum,2,350),350);assert.equal(price(minimum,100,350),330);
 assert.equal(price([],1,1000),1000);
});
test('buyer quantity labels cover supported app languages',async()=>{
 const {generalQuantityCopy:copy}=await helper();
 for(const locale of ['en','fr','ht','es','zh-Hans'])assert.ok(copy(locale).mix.length>0);
 assert.notEqual(copy('fr').title,copy('en').title);
});
test('merchant auth and checkout gate are kept in the canonical migration',()=>{
 const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261225123000_wantiss_general_quantity_price_tiers.sql'),'utf8');
 assert.match(sql,/when 'set_quantity_price_tiers' then/);
 assert.match(sql,/general_member\(p_business_id,auth.uid\(\)\)/);
 assert.match(sql,/GENERAL_CHECKOUT_DISABLED/);assert.match(sql,/GENERAL_MINIMUM_ORDER_QUANTITY/);
 assert.match(sql,/peer.selected/);assert.match(sql,/ps.product_id=c.id/);
 assert.doesNotMatch(sql,/update wantiss_import_private.settings set checkout_enabled/i);
});

test('merchant-selected scope and independent minimum resolve correctly',async()=>{
 const {generalQuantityScopeCount:count,generalQuantityShortfalls:shortfalls,generalQuantityMinimum:min,generalQuantityCopy:copy}=await helper();
 const rows=[{options:{sku:'pink66'},quantity:4},{options:{sku:'blue80'},quantity:4}];
 assert.equal(count(rows,'product'),8);assert.equal(count(rows,'sku','pink66'),4);
 assert.equal(shortfalls(rows,8,'product').length,0);assert.equal(shortfalls(rows,8,'sku').length,2);
 assert.equal(shortfalls([{options:{sku:'pink66'},quantity:8}],8,'sku').length,0);
 assert.equal(min([],8),8);assert.equal(min([],undefined),1);
 for(const locale of ['en','fr','ht','es','zh-Hans'])assert.notEqual(copy(locale,'sku').minimum,copy(locale,'product').minimum);
});
test('MOQ scope preserves authorization and server checkout safeguards',()=>{
 const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261226091500_wantiss_general_quantity_scope.sql'),'utf8');
 assert.match(sql,/general_quantity_scope_count/);assert.match(sql,/quantity_minimum_order/);
 assert.match(sql,/general_member\(p_business_id,auth.uid\(\)\)/);
 assert.match(sql,/GENERAL_MINIMUM_ORDER_QUANTITY/);assert.match(sql,/GENERAL_CHECKOUT_DISABLED/);
 assert.doesNotMatch(sql,/update wantiss_import_private.settings set checkout_enabled/i);
});
test('wholesale quantity preview uses authoritative server scope and passes exact selections without payment',()=>{
 const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261225182002_wantiss_general_quantity_preview.sql'),'utf8');
 assert.match(sql,/catalogue_visible\(p_product_id,p_market_id,actor\)/);
 assert.match(sql,/general_quantity_scope_count\(c.quantity_price_scope,total_qty,qty\)/);
 assert.match(sql,/general_quantity_unit_price\(c.quantity_price_tiers,scope_qty,k.price_minor\)/);
 assert.match(sql,/sku=any\(ids\)/);
 assert.match(sql,/inventory_pool_id/);
 assert.match(sql,/grant execute .* to authenticated/);
 assert.doesNotMatch(sql,/\b(?:insert into|update wantiss_import_private|delete from)\b/i);
 const sheet=fs.readFileSync(path.join(root,'src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx'),'utf8');
 assert.match(sheet,/useGeneralQuantityPreview\(catalogue\?\.marketId,product.id,allSelections/);
 assert.match(sheet,/quoteReady/);
 assert.match(sheet,/liveQuote.quote\?\.subtotal_minor/);
});
