import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Node's built-in TypeScript stripping supports these pure model modules.
import {stripTypeScriptTypes} from 'node:module';
const pure=path=>import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(fs.readFileSync(path,'utf8'),{mode:'strip'})).toString('base64'));
test('localized option appearance preserves canonical combination and SKU identity',async()=>{
 const {buildGeneralVariantGroups,chooseGeneralVariant}=await pure('src/lib/generalVariantOptions.ts');
 const sku={id:'sku-real-id',name:'Black / 42',available:true,stock:3,priceMinor:900,optionValues:{color:'Black',size:'42'},displayOptionValues:{color:'Nwa',size:'42'}};
 const groups=buildGeneralVariantGroups([sku]);
 assert.equal(groups[0].choices[0].id,JSON.stringify(['Black']));
 assert.equal(groups[0].choices[0].label,'Black');
 assert.equal(groups[0].choices[0].displayLabel,'Nwa');
 const chosen=chooseGeneralVariant([sku],groups,{appearance:groups[0].choices[0].id},1,groups[1].choices[0].id);
 assert.equal(chosen.sku.id,sku.id);
});
test('localized product read cannot replace original purchase facts',async()=>{
 const {mergeGeneralLocalizedDisplay}=await pure('src/lib/generalLocalizedDisplay.ts');
 const row={id:'p',business_id:'shop',merchant_name:'Brand',title:'Bag',description:'Bag',price_minor:123,category:'Bags',skus:[{id:'s',name:'Black',price_minor:123,available:true,stock:4,option_values:{color:'Black'}}]};
 const fresh={...row,merchant_name:'Translated brand',title:'Sak',price_minor:999,display_category:'Sak',skus:[{...row.skus[0],stock:0,price_minor:999,display_option_values:{color:'Nwa'}}]};
 const result=mergeGeneralLocalizedDisplay(row,fresh);
 assert.equal(result.title,'Sak');assert.equal(result.merchant_name,'Brand');assert.equal(result.price_minor,123);assert.equal(result.skus[0].stock,4);assert.equal(result.skus[0].id,'s');assert.equal(result.skus[0].option_values.color,'Black');assert.equal(result.skus[0].display_option_values.color,'Nwa');
 assert.equal(mergeGeneralLocalizedDisplay(row,{...fresh,business_id:'wrong'}),row);
});
test('General shopping copy retains exact dynamic text',async()=>{
 const {generalShoppingText}=await pure('src/lib/generalShoppingCopy.ts');
 assert.equal(generalShoppingText('Results for “{query}”','ht',{query:'Pantalon gason'}),'Rezilta pou “Pantalon gason”');
 assert.equal(generalShoppingText('Size','zh-Hans'),'尺码');
 assert.equal(generalShoppingText('Unknown merchant name','fr'),'Unknown merchant name');
});
test('option backend exposes display metadata, never changes canonical SKU choices',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261219134007_wantiss_general_localized_option_display.sql','utf8');
 assert.match(sql,/enable row level security/);
 assert.match(sql,/'option_values',k.option_values,'display_option_values'/);
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,auth.uid\(\)\)/);
 assert.doesNotMatch(sql,/update wantiss_import_private.general_buyer_skus/i);
 const health=fs.readFileSync('supabase/migrations/20261219134203_wantiss_general_admin_option_translation_health.sql','utf8');
 assert.match(health,/require_admin\('importer.moderation.review','view'\)/);
});

test('legacy bag option display preserves source names and restricts scope',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261219134642_wantiss_general_legacy_bag_option_display.sql','utf8');
 assert.match(sql,/p_category in \('Backpacks','Crossbody Bags','Handbags','Shoulder Bags','Tote Bags'\)/);
 assert.match(sql,/general_legacy_bag_sku_localizations enable row level security/);
 assert.doesNotMatch(sql,/update wantiss_import_private.general_buyer_skus/i);
});
