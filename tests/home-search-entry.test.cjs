const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const sql=read('supabase/migrations/20261218162223_wantiss_general_search_entry_discovery.sql');
const entry=read('src/screens/Main/home/HomeSearchEntry.tsx'),home=read('src/screens/Main/mainHomeScreen.tsx'),capture=read('src/screens/Main/home/HomeSearchCapture.tsx');
function load(fake){
 const m={exports:{}};
 new Function('require','module','exports',ts.transpileModule(read('src/lib/homeSearchEntry.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{
  if(id==='./homeSearch')return {validHomeSearchQuery:q=>q.trim().length>0&&Array.from(q).length<=96&&!/[\x00-\x1f]/.test(q)&&new Set(q.trim().toLowerCase().split(/\s+/)).size<=8};
  if(id==='./supabase')return {supabase:fake};
  if(id==='react'||id==='@react-native-async-storage/async-storage')return {};
  assert.fail(id);
 },m,m.exports);return m.exports;
}
test('suggestions deduplicate case-insensitively and never exceed the shared query boundary',()=>{
 const {searchTerms}=load({});assert.deepEqual(searchTerms([' Shoes ','shoes','',null,'one two three four five six seven eight nine']),['Shoes','one two three four five six seven eight']);
 assert.equal(Array.from(searchTerms(['a'.repeat(200)])[0]).length,96);
});
test('actual rank basis is mandatory; malformed payloads fail closed',async()=>{
 let args;const api=load({rpc:(name,p)=>{assert.equal(name,'wantiss_general_search_entry_discovery');args=p;return {abortSignal:async()=>({data:{basis:'newest',entries:[],tabs:[],suggestions:['Shoes','Shoes'],has_more:false,has_more_suggestions:false}})};}});
 const data=await api.readSearchDiscovery('market',null,'popular',0,0,new AbortController().signal);assert.deepEqual(data.suggestions,['Shoes']);assert.equal(data.basis,'newest');assert.equal(args.p_limit,18);
 const invalid=load({rpc:()=>({abortSignal:async()=>({data:{basis:'fake',entries:[],tabs:[],suggestions:[]}})})});
 await assert.rejects(()=>invalid.readSearchDiscovery('market',null,'popular',0,0,new AbortController().signal));
});
test('private photo history accepts only bounded JPEG payloads, with no backend history upload',()=>{
 const {validSearchPhoto}=load({});assert.ok(validSearchPhoto({id:'a',at:1,jpeg:'/9j/AA=='}));assert.equal(validSearchPhoto({id:'a',at:1,jpeg:'/9j/'+ 'A'.repeat(340001)}),false);assert.equal(validSearchPhoto({id:'a',at:1,jpeg:'https://unsafe.invalid'}),false);
 assert.match(capture,/findGeneralPhoto\(marketId,initialPhoto\)/);assert.match(home,/onRememberPhoto=\{photoHistory.remember\}/);
});
test('search feedback uses existing account-owned support tickets and recovers ambiguous insert',async()=>{
 let saved;
 const api=load({auth:{getUser:async()=>({data:{user:{id:'owner',email:'example@invalid'}}})},from:name=>{assert.equal(name,'settings_support_requests');return {insert:payload=>{saved=payload;return {select:()=>({single:async()=>({error:Error('connection')})})}},select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:{ticket_code:'SUP-1'}})})})})}}});
 assert.equal(await api.sendSearchFeedback('owner','op','Search discovery','Actual comment'),'SUP-1');assert.equal(saved.user_id,'owner');assert.equal(saved.id,'op');assert.match(saved.subject,/^\[Search\]/);await assert.rejects(()=>api.sendSearchFeedback('other','op','Search','No permission'));
});
test('rankings are authenticated and market-visible, based only on real evidence and genuine newest fallback',()=>{
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(sql,/r.state='approved'/);assert.match(sql,/count\(\*\) filter\(where orders>=2\)/);assert.match(sql,/else 'newest' end metric/);assert.match(sql,/public.wantiss_general_product_cards/);assert.match(sql,/revoke all on function .* from public,anon,authenticated,service_role/);assert.doesNotMatch(sql,/insert into|update wantiss_import_private\.settings/i);
});
test('entry wires every requested action with no speech UI and preserves product return',()=>{
 for(const name of ['onClearHistory','onRemoveText','onRemovePhoto','onGuide','onCapture','onPhoto','onProduct','onShop','onSearch','onBack'])assert.match(entry,new RegExp('props\\.'+name));
 assert.match(entry,/sendSearchFeedback/);assert.match(entry,/onEndReached=\{loadMore\}/);assert.match(entry,/toggle\('board'\)/);assert.match(entry,/refreshSuggestions/);assert.doesNotMatch(entry,/microphone|voice search|speech recognition/i);
 assert.match(home,/onOpen=\{preview.enabled\?undefined:\(\)=>openSearchEntry\(\)\}/);assert.match(home,/onRootClose=\{returnFromSearchProduct\}/);assert.match(home,/onEditSearch=\{/);
});

test('shop rankings count delivered paid sales and use one representative per merchant',()=>{const sql=read('supabase/migrations/20261218163305_wantiss_general_search_shop_rankings.sql');assert.match(sql,/sum\(units\) over\(partition by business_id\)/);assert.match(sql,/where representative=1/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(entry,/props.onShop\(item.product\)/);assert.match(home,/searchProduct\(product,'shop'\)/);});
