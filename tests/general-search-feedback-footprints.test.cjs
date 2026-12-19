const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
const {restoreLiveSpeed}=require('./restore-main-appearance.cjs');
function load(path,modules={}){
 const out={exports:{}};
 new Function('require','module','exports',ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText)(name=>{if(!(name in modules))throw Error(name);return modules[name];},out,out.exports);
 return out.exports;
}
const session='00000000-0000-4000-8000-000000000001';
const empty={products:[],suggestions:[],categories:[],colors:[],has_more:false};
test('tracked first page retains server session, next page stays on that session; legacy calls still use v5',async()=>{
 const calls=[],api=load('src/lib/marketSearch.ts',{'./homeSearch':{validHomeSearchQuery:q=>!!q},'./homeSearchEntry':{searchTerms:x=>x},'./supabase':{supabase:{rpc:(name,args)=>({abortSignal:async()=>{calls.push([name,args]);return {data:{...empty,...(name.endsWith('v6')?{search_session_id:session}:{})},error:null};}})}}});
 const signal=new AbortController().signal;
 const first=await api.readMarketSearch('market','bag',signal,'products',api.DEFAULT_MARKET_FILTERS,0,{});
 assert.equal(first.sessionId,session);assert.equal(calls[0][0],'wantiss_market_search_v6');assert.equal(calls[0][1].p_session_id,null);
 await api.readMarketSearch('market','bag',signal,'products',api.DEFAULT_MARKET_FILTERS,24,{sessionId:session});
 assert.equal(calls[1][1].p_session_id,session);assert.equal(calls[1][1].p_offset,24);
 await api.readMarketSearch('market','bag',signal);
 assert.equal(calls[2][0],'wantiss_market_search_v5');assert.equal('p_session_id'in calls[2][1],false);
});
test('failed learning first page falls back to legacy results, never switches a paginated snapshot',async()=>{
 const calls=[],api=load('src/lib/marketSearch.ts',{'./homeSearch':{validHomeSearchQuery:()=>true},'./homeSearchEntry':{searchTerms:x=>x},'./supabase':{supabase:{rpc:(name,args)=>({abortSignal:async()=>{calls.push(name);return name.endsWith('v6')?{error:Error('SEARCH_SESSION_UNAVAILABLE'),data:null}:{data:empty,error:null};}})}}});
 const signal=new AbortController().signal;
 const first=await api.readMarketSearch('market','bag',signal,'products',api.DEFAULT_MARKET_FILTERS,0,{});
 assert.equal(first.sessionId,undefined);assert.deepEqual(calls,['wantiss_market_search_v6','wantiss_market_search_v5']);
 await assert.rejects(api.readMarketSearch('market','bag',signal,'products',api.DEFAULT_MARKET_FILTERS,24,{sessionId:session}),/SEARCH_SESSION_UNAVAILABLE/);
 assert.equal(calls.length,3);
});
test('only genuinely visible cards qualify; sticky header and zero-size views are excluded',()=>{
 const {visibleSearchCard}=load('src/screens/Main/home/useSearchExposure.ts',{react:{},'react-native':{},'../../../lib/searchRecommendation':{}});
 const viewport={x:0,y:0,w:300,h:500},card={x:10,y:40,w:100,h:100};
 assert.equal(visibleSearchCard(card,viewport),true);
 assert.equal(visibleSearchCard(card,viewport,{x:0,y:0,w:300,h:100}),false);
 assert.equal(visibleSearchCard({...card,y:470},viewport),false);
 assert.equal(visibleSearchCard({...card,w:0},viewport),false);
});
test('learning contract scopes events, freezes eligibility/order, preserves explicit sorts and protects rollout',()=>{
 const sql=read('supabase/migrations/20261219072612_wantiss_search_feedback_learning.sql');
 assert.match(sql,/x\.id=s and x\.buyer_id=u and x\.market_id=m/);
 assert.match(sql,/p_session_id and x\.buyer_id=u and x\.market_id=p_market_id/);
 assert.match(sql,/ranked_ids=\(select ordered from snapshot\)/);
 assert.match(sql,/on conflict\(session_id,product_id\) do nothing/);
 assert.match(sql,/enable row level security/g);assert.match(sql,/values\(true,25\)/);
 for(const sort of ['sales','newest','price_asc','price_desc'])assert.ok(sql.includes("p_sort='"+sort+"'"));
 assert.match(sql,/delete from wantiss_search_private\.search_sessions where buyer_id=u and market_id=m/);
 assert.match(sql,/rating smallint not null check\(rating between 1 and 5\)/);
});
test('Footprints navigation stays account and market scoped and uses real catalogue cards',()=>{
 const row=read('src/components/me/MeQuickLinksRow.tsx'),me=read('src/screens/Main/mainMeScreen.tsx'),home=read('src/screens/Main/mainHomeScreen.tsx'),shop=read('src/screens/Main/home/GeneralShopping.tsx'),foot=read('src/screens/Main/home/GeneralFootprints.tsx'),icon=read('src/components/me/MeActionIcon.tsx');
 assert.match(row,/icon: 'footprints' as const, label: 'Footprints'/);
 assert.match(icon,/strokeWidth=\{name==='footprints'\?\.8:ME_ACTION_STROKE\}/);
 assert.match(me,/<MeQuickLinksRow onPressBrowsingHistory=\{onPressBrowsingHistory\}/);
 assert.match(home,/openGeneral\(\{kind:'footprints'\}\)/);
 assert.match(home,/showingMe&&meFootprintScope===searchScope/);
 assert.match(shop,/route.kind==='footprints'\?<GeneralFootprints/);
 assert.match(shop,/rememberSearchProduct\(ownerId,marketId,route.product.id\)/);
 assert.match(foot,/readFootprints\(ownerId,marketId\)/);
 assert.match(foot,/readGeneralProductCards\(marketId,ids,controller.signal\)/);
 assert.match(foot,/removeFootprints\(ownerId,marketId,kind,ids\)/);
});
test('approved source changes are reversible, preserving protected appearance outside this change',()=>{
 const manifest=JSON.parse(read('docs/homepage/WTX_DEC19_SEARCH_FEEDBACK_FOOTPRINTS.json'));
 const workspace=JSON.parse(read('docs/homepage/WTX_DEC19_FOOTPRINTS_WORKSPACE.json'));
 const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 for(const [file,record] of Object.entries(manifest.files)){
  let bytes=Buffer.from(restoreLiveSpeed(file,read(file)));const change=workspace.files[file];
  if(change){assert.equal(blob(bytes),change.after,file);for(const [offset,length,prior] of [...change.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(prior),bytes.subarray(offset+length)]);assert.equal(blob(bytes),change.before,file);}
  assert.equal(blob(bytes),record.after,file);
  for(const [offset,length,prior] of [...record.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(prior),bytes.subarray(offset+length)]);
  assert.equal(blob(bytes),record.before,file);
 }
});
