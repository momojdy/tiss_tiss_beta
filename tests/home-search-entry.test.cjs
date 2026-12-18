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
test('rankings are authenticated and market-visible, based only on real evidence and genuine newest fallback',()=>{
 assert.match(sql,/catalogue_visible\(c.id,p_market_id,u\)/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(sql,/r.state='approved'/);assert.match(sql,/count\(\*\) filter\(where orders>=2\)/);assert.match(sql,/else 'newest' end metric/);assert.match(sql,/public.wantiss_general_product_cards/);assert.match(sql,/revoke all on function .* from public,anon,authenticated,service_role/);assert.doesNotMatch(sql,/insert into|update wantiss_import_private\.settings/i);
});
test('entry wires every requested action with no speech UI and preserves product return',()=>{
 for(const name of ['onClearHistory','onRemoveText','onRemovePhoto','onGuide','onCapture','onPhoto','onProduct','onShop','onSearch','onBack'])assert.match(entry,new RegExp('props\\.'+name));
 assert.doesNotMatch(entry,/sendSearchFeedback|feedback/i);assert.match(entry,/onEndReached=\{loadMore\}/);assert.match(entry,/toggle\('board'\)/);assert.match(entry,/refreshSuggestions/);assert.doesNotMatch(entry,/microphone|voice search|speech recognition/i);
 assert.match(home,/onOpen=\{preview.enabled\?undefined:\(\)=>openSearchEntry\(\)\}/);assert.match(home,/onRootClose=\{returnFromSearchProduct\}/);assert.match(home,/onEditSearch=\{/);
});

test('shop rankings count delivered paid sales and use one representative per merchant',()=>{const sql=read('supabase/migrations/20261218163305_wantiss_general_search_shop_rankings.sql');assert.match(sql,/sum\(units\) over\(partition by business_id\)/);assert.match(sql,/where representative=1/);assert.match(sql,/o.payment_state='paid' and o.state='delivered'/);assert.match(entry,/props.onShop\(item.product\)/);assert.match(home,/searchProduct\(product,'shop'\)/);});


test('sparse rankings fill from the real newest endpoint in the same market/category with no fabricated ranks or duplicates',async()=>{
 const calls=[],products=Array.from({length:40},(_,i)=>({id:'product-'+i})),ranked=products[0];
 const api=load({rpc:(name,p)=>{calls.push(p);const newest=p.p_metric==='newest',source=newest?products:[ranked],entries=source.slice(p.p_offset,p.p_offset+p.p_limit).map((product,i)=>({rank:p.p_offset+i+1,product}));
  return {abortSignal:async()=>({data:{basis:newest?'newest':'most_saved',entries,tabs:[],suggestions:[],has_more:source.length>p.p_offset+p.p_limit,has_more_suggestions:false}})};}});
 const signal=new AbortController().signal,first=await api.readSearchBoardPage('market','bags','popular',null,signal);
 assert.equal(first.basis,'most_saved');assert.equal(first.entries.length,18);assert.equal(first.entries[0].rank,1);
 assert.ok(first.entries.slice(1).every(e=>e.rank===null));assert.equal(new Set(first.entries.map(e=>e.product.id)).size,18);
 assert.ok(calls.every(p=>p.p_market_id==='market'&&p.p_department_id==='bags'));assert.deepEqual(calls.map(p=>p.p_metric),['popular','newest','newest']);
 const second=await api.readSearchBoardPage('market','bags','popular',first.next,signal,first.entries.map(e=>e.product.id));
 assert.ok(second.entries.every(e=>e.rank===null&&!first.entries.some(r=>r.product.id===e.product.id)));assert.equal(second.basis,'most_saved');assert.equal(calls.at(-1).p_metric,'newest');
});
test('each evidence-based board can show real discoveries without changing its basis; newest never duplicates requests',async()=>{
 const products=Array.from({length:22},(_,i)=>({id:'p'+i}));const calls=[];
 const api=load({rpc:(_name,p)=>{calls.push(p);const source=p.p_metric==='newest'?products:[];return {abortSignal:async()=>({data:{basis:p.p_metric,entries:source.slice(p.p_offset,p.p_offset+p.p_limit).map((product,i)=>({rank:p.p_offset+i+1,product})),tabs:[],suggestions:[],has_more:source.length>p.p_offset+p.p_limit,has_more_suggestions:false}})};}});
 const signal=new AbortController().signal;
 for(const metric of ['best_selling','most_saved','top_rated','repeat_purchases','top_shops']){
  const page=await api.readSearchBoardPage('m','shoes',metric,null,signal);
  assert.equal(page.basis,metric);assert.equal(page.entries.length,18);assert.ok(page.entries.every(e=>e.rank===null));
 }
 calls.length=0;const newest=await api.readSearchBoardPage('m','shoes','newest',null,signal);
 assert.equal(calls.length,1);assert.equal(newest.entries[0].rank,1);assert.equal(newest.next.recentOffset,null);
});
test('empty departments stay empty rather than importing products from another category',async()=>{
 const calls=[];const api=load({rpc:(_name,p)=>{calls.push(p);return {abortSignal:async()=>({data:{basis:p.p_metric,entries:[],tabs:[],suggestions:[],has_more:false,has_more_suggestions:false}})};}});
 const page=await api.readSearchBoardPage('m','empty','best_selling',null,new AbortController().signal);
 assert.deepEqual(page.entries,[]);assert.equal(page.next,null);assert.ok(calls.every(p=>p.p_department_id==='empty'));
});
