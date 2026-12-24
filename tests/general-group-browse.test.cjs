const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),ts=require('typescript'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
const transpile=(p,stub)=>{const m={exports:{}};new Function('module','exports','require',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports,stub);return m.exports;};
const sql=read('supabase/migrations/20261224145933_wantiss_general_group_browse_without_checkout.sql');
const readClient=read('src/lib/generalGroupBuy.ts'),shopper=read('src/screens/Main/home/GeneralGroupBuyOffers.tsx'),merchant=read('src/screens/businessSpace/GeneralGroupCampaignMarkets.tsx');
test('group browse is a scoped, authenticated read, independent of payment switches',()=>{
 assert.match(sql,/general_engagement_visible\(u,p_market_id,p_product_id\)/);
 assert.match(sql,/general_member\(b,u\)/);
 assert.match(sql,/p\.status='published'/);
 assert.match(sql,/k\.inventory-k\.reserved>=c\.minimum_buyers/);
 assert.match(sql,/s\.state='forming' and s\.deadline>now\(\)/);
 assert.equal((sql.match(/stable security definer set search_path=''/g)||[]).length,2);
 assert.equal((sql.match(/from public,anon,authenticated,service_role/g)||[]).length,2);
 assert.equal((sql.match(/to authenticated;/g)||[]).length,2);
 assert.doesNotMatch(sql,/\b(insert into|update wantiss_import_private|delete from|general_wallet_effect|general_join_group\(|general_quote_group\()\b/i);
});
test('buyer surface uses only scoped read and permanently disables starting/joining while checkout is off',()=>{
 assert.match(readClient,/rpc\('wantiss_general_group_browse'/);
 assert.match(shopper,/accessibilityState=\{\{disabled:true\}\}/);
 assert.doesNotMatch(shopper,/onPress=.*(?:Join|Start group)|wallet_effect|join_group|quote_group/);
 assert.match(shopper,/owner\?\?/);
 assert.match(shopper,/clearInterval\(refresh\)/);
 assert.match(shopper,/controller.abort\(\)/);
});
test('merchant may publish/end actual saved campaigns and checks the server receipt',()=>{
 assert.match(merchant,/wantiss_general_publish_group_campaign/);
 assert.match(merchant,/wantiss_general_end_group_campaign/);
 assert.match(merchant,/confirmed\?\.active_campaign_id!==result/);
 assert.match(merchant,/confirmed\?\.active_campaign_id===ended/);
 assert.match(merchant,/availableUnits>=minimumBuyers/);
 assert.doesNotMatch(merchant,/join_group|quote_group|begin_checkout/);
});
test('group countdown uses a real cutoff and never shows negative time',()=>{
 const {groupDeadline,groupCountdown}=transpile('src/lib/generalGroupBuy.ts',()=>({}));
 assert.equal(groupDeadline({campaign_ends_at:'2026-12-31T00:00:00Z',deadline:'2026-12-30T00:00:00Z'}),Date.parse('2026-12-30T00:00:00Z'));
 assert.equal(groupCountdown(3661000,0),'01:01:01');
 assert.equal(groupCountdown(0,100),'00:00:00');
});
test('new group interface labels are directly localized in all five locales',()=>{
 const {groupBuyCopy}=transpile('src/lib/generalGroupBuyCopy.ts',()=>({}));
 for(const key of ['Join','Start group','Checkout disabled','Campaign published','Retry','Group price']){
  assert.equal(groupBuyCopy('en',key),key);
  const translations=['fr','ht','es','zh-Hans'].map(locale=>groupBuyCopy(locale,key));
  assert.ok(translations.every(value=>value&&value!==key));
  assert.equal(new Set(translations).size,4);
 }
});
test('only approved reversible source changes touch pre-existing shopper and merchant surfaces',()=>{
 const manifest=JSON.parse(read('docs/homepage/WTX_DEC24_GENERAL_GROUP_BROWSE.json'));
 const sha=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 for(const [path,row] of Object.entries(manifest.files)){
  let bytes=fs.readFileSync(path);assert.equal(sha(bytes),row.after);
  for(const [offset,length,prior] of [...row.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(prior),bytes.subarray(offset+length)]);
  assert.equal(sha(bytes),row.before);
 }
});
