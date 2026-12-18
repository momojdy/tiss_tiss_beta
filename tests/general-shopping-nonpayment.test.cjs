const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const transpile=p=>{const m={exports:{}};new Function('module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports);return m.exports;};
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
 assert.match(direct,/push\(\{kind:'checkout',direct:\{product,selection\}\}\)/);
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
