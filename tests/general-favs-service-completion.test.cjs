const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const sql=read('supabase/migrations/20261219034753_wantiss_general_favs_service_completion.sql');
test('service profiles use merchant authorization, private RLS and validated schedules',()=>{
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on wantiss_import_private\.general_shop_service_profiles from public,anon,authenticated,service_role/);
 assert.match(sql,/general_member\(p_business_id,u\).*member_allowed\(p_business_id,u,false\)/);
 assert.match(sql,/pg_catalog\.pg_timezone_names/);
 assert.match(sql,/temporarily_closed/);
 assert.match(sql,/yesterday->>'open'/);
 assert.match(sql,/grant execute on function public\.wantiss_general_shop_service_settings.*to authenticated/);
 assert.match(read('src/screens/businessSpace/GeneralFulfillmentSettings.tsx'),/GeneralShopServiceSettings/);
});
test('Flash uses paid delivered local evidence and never a merchant-only claim',()=>{
 assert.match(sql,/count\(distinct o\.customer_id\)>=3 and bool_and/);
 assert.match(sql,/o\.delivered_at>=now\(\)-interval '30 days'/);
 assert.match(sql,/o\.state='delivered' and o\.payment_state='paid' and o\.fulfillment_method='delivery'/);
 assert.match(sql,/when 'delivery' then r\.available and r\.fast_verified/);
 assert.match(sql,/r\.fast_delivery_minutes is not null/);
 assert.match(read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx'),/r\.fast_delivery_minutes!=null&&r\.service_status==='open'/);
});
test('merchant vouchers reuse server pricing, authorization and operation scope',()=>{
 const commerce=read('src/lib/generalCommerce.ts'),host=read('src/screens/Main/home/GeneralShopping.tsx');
 for(const rpc of ['wantiss_general_available_vouchers','wantiss_general_quote_vouchers','wantiss_general_begin_voucher_checkout']) assert.ok(commerce.includes(rpc));
 assert.match(host,/pending\.vouchers\?await beginGeneralVoucherCheckout/);
 assert.match(host,/quotedVouchers\.current=vouchers/);
 assert.match(host,/vouchers\?\[vouchers\]:\[\]/);
 assert.match(sql,/checkout_enabled and general_voucher_checkout_enabled/);
 assert.match(sql,/v\.funding='merchant' and v\.state='active'/);
 assert.match(sql,/cp\.cancelled_at is null\)<v\.per_buyer_limit/);
});
test('Favs keeps existing real media layouts, WalletPoints and factual sales',()=>{
 const feed=read('src/screens/Main/home/GeneralFollowingFeed.tsx');
 assert.match(feed,/<WalletPoints strict\/>/);
 assert.match(feed,/readGeneralVouchers\(/);
 for(const layout of ['portrait','mosaic2','mosaic3','prices']) assert.ok(sql.includes("'"+layout+"'"));
 assert.match(sql,/sum\(l\.quantity\).*o\.state='delivered' and o\.payment_state='paid'/);
 assert.match(read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx'),/next\.shops\.filter\(row=>!row\.followed_at\)\.slice\(0,4\)/);
 assert.doesNotMatch(sql,/insert into wantiss_import_private\.settings/);
});
