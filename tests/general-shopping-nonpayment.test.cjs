const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const transpile=p=>{const m={exports:{}};new Function('require','module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(name=>{if(name==='./generalQuantityPricing'&&p==='src/lib/generalPurchaseReview.ts')return transpile('src/lib/generalQuantityPricing.ts');throw Error('Unexpected test dependency '+name);},m,m.exports);return m.exports;};
const {selectedGeneralReviewItems,generalReviewPaymentEnabled}=transpile('src/lib/generalOrderReview.ts');
const off={catalogue_enabled:true,checkout_enabled:false,wallet_enabled:false,card_enabled:false};
const on={...off,checkout_enabled:true,wallet_enabled:true};
const regular={sku_id:'a',selected:true,available:true,checkout_eligible:true};
const pilot={...regular,sku_id:'b',checkout_eligible:false};
test('selected available pilot and normal lines remain visible while payment is off',()=>{
 assert.deepEqual(selectedGeneralReviewItems([regular,pilot,{...regular,selected:false},{...pilot,available:false}]),[regular,pilot]);
 assert.equal(generalReviewPaymentEnabled(off,[regular,pilot]),false);
});
test('only permitted real lines and configured rails can enter payment authorization',()=>{
 assert.equal(generalReviewPaymentEnabled(on,[regular]),true);
 assert.equal(generalReviewPaymentEnabled(on,[regular,pilot]),false);
 assert.equal(generalReviewPaymentEnabled(on,[regular],{shared_stock:true}),false);
 assert.equal(generalReviewPaymentEnabled({...on,wallet_enabled:false},[regular]),false);
 assert.equal(generalReviewPaymentEnabled(on,[]),false);
 assert.equal(generalReviewPaymentEnabled(on,[{...regular,available:false}]),false);
});
test('non-payment order review has an independent route and no payment callback',()=>{
 const host=read('src/screens/Main/home/GeneralShopping.tsx'),checkout=read('src/screens/Main/home/GeneralCheckoutWorkspace.tsx');
 assert.match(host,/const showCheckout=\(\)=>\{invalidate\(\);push\(\{kind:'checkout'\}\);\}/);
 const direct=host.slice(host.indexOf('const continuePurchase='),host.indexOf('const messageShop='));
 assert.doesNotMatch(direct,/checkout_enabled|beginGeneralCheckout|quoteGeneralCart/);
 assert.match(direct,/push\(\{kind:'checkout',direct:\{product,selection,review\}\}\)/);
 assert.match(checkout,/if\(!p.paymentEnabled\)return;if\(p.quote&&payment\)/);
 assert.match(checkout,/disabled=\{!p.paymentEnabled\|\|disabled/);
});
test('image queries are authorized, bounded, ordered, and include index progress',()=>{
 const edge=read('supabase/functions/wantiss-general-visual-search/index.ts');
 const worker=read('supabase/functions/wantiss-general-visual-index/index.ts');
 const sql=read('supabase/migrations/20261218085636_wantiss_general_visual_index_and_query.sql');
 const client=read('src/lib/generalCommerce.ts');
 assert.ok(edge.indexOf('wantiss_general_visual_upload_permit')<edge.indexOf('jpegFingerprint(bytes,true)'));
 assert.match(edge,/getUser\(bearer.slice\(7\)\)/);
 assert.match(worker,/wantiss_general_visual_claim/);
 assert.match(sql,/for update of m skip locked/);
 assert.match(sql,/c.status='published'/);
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,p_actor\)/);
 assert.match(sql,/jsonb_agg\(product_id order by distance,product_id\)/);
 assert.match(sql,/index_pending/);
 assert.match(client,/ids.flatMap\(id=>byId.has\(id\)/);
});
test('address-based fulfillment reads only own address, excludes nonmarket pickups, never posts an order',()=>{
 const sql=read('supabase/migrations/20261218085753_wantiss_general_fulfillment_preview.sql');
 assert.match(sql,/id=p_address_id and user_id=u/);
 assert.match(sql,/and a.department=lower\(btrim\(addr.department\)\) and a.city=lower\(btrim\(addr.city\)\) and a.enabled/);
 assert.match(sql,/country_matches\(pr.country_code,b.country\)/);
 assert.doesNotMatch(sql,/general_begin_checkout|general_wallet_effect|insert into wantiss_import_private.general_orders/i);
});

test('80 concrete SKUs become ten appearance choices and eight sizes, never an Options dump',()=>{
 const {buildGeneralVariantGroups,readVariantDraft,chooseGeneralVariant}=transpile('src/lib/generalVariantOptions.ts');
 const skus=[];
 for(const design of ['Cross','Headphones','Motorcycle','Scooter','Swing'])for(const color of ['Black','White'])for(const size of ['S','M','L','XL','2XL','3XL','4XL','5XL']){
  skus.push({id:design+color+size,name:[design,color,size].join(' · '),available:true,stock:8,priceMinor:1345,optionValues:{design,color,size}});
 }
 const groups=buildGeneralVariantGroups(skus);
 assert.deepEqual(groups.map(g=>[g.label,g.choices.length]),[['Design / Color',10],['Size',8]]);
 const draft=readVariantDraft(groups,{sku:'CrossBlackS'});
 const next=chooseGeneralVariant(skus,groups,draft,0,groups[0].choices.find(c=>c.label==='Headphones – White').id);
 assert.equal(next.sku.id,'HeadphonesWhiteS');
 assert.doesNotMatch(read('src/screens/Main/home/GeneralProductPresentation.tsx'),/label:'Options',value:product\.skus\.map/);
});
test('real multiple selections use exact SKU, stock, and per-variant prices',()=>{
 const {addGeneralSelection,canAddGeneralSelection,generalReviewRows}=transpile('src/lib/generalPurchaseReview.ts');
 const variants=[{id:'a',name:'White S',stock:3,available:true,priceMinor:1300},{id:'b',name:'Black M',stock:9,available:true,priceMinor:1800}];
 const selection={options:{sku:'a','variant:appearance':'white'},quantity:2,mediaIndex:0};
 const rows=addGeneralSelection([],selection,variants);
 assert.equal(canAddGeneralSelection(rows,selection,variants),false);
 const next=addGeneralSelection(rows,{...selection,options:{sku:'b'},quantity:3},variants);
 const result=generalReviewRows({id:'p',business_id:'shop',merchant_name:'Highshop',title:'Shirt',currency:'USD',skus:variants.map(v=>({...v,price_minor:v.priceMinor}))},next);
 assert.equal(result.length,2);assert.equal(result.reduce((sum,row)=>sum+row.quantity*row.price_minor,0),8000);
 assert.equal(generalReviewRows({skus:[]},next).length,0);
});
test('live buy sheet exposes review controls without demo quote or payment side effects',()=>{
 const sheet=read('src/screens/Main/home/discovery/PreviewPurchasePreparation.tsx'),host=read('src/screens/Main/home/GeneralShopping.tsx');
 assert.match(sheet,/const cartOnly=intent==='cart'/);
 assert.match(sheet,/catalogue\?0:Math\.round\(shipping\.fee\*100\)/);
 assert.match(sheet,/catalogue\.save\(selectedRef\.current,review\)/);
 assert.match(host,/direct\.review\.addons\.length>0/);
 assert.match(sheet,/disabled=\{!!catalogue\}/);
});
