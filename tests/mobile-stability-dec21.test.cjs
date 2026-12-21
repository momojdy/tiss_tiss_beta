const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(path, modules={}){
 const mod={exports:{}};
 new Function('require','module','exports',ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{if(!(name in modules))throw Error(name);return modules[name];},mod,mod.exports);
 return mod.exports;
}
test('place provider normalizes bounded genuine coordinates and removes duplicates; no invented locations',()=>{
 const {normalizeQuery,normalizePlaces}=load('supabase/functions/wantiss-stayz-places/places.ts');
 assert.equal(normalizeQuery('  Cap   Haïtien '),'Cap Haïtien');
 for(const query of ['', 'ab', 'abc\n', 'x'.repeat(121), null])assert.equal(normalizeQuery(query),null);
 const cap={address_line1:'Cap-Haïtien',address_line2:'Nord, Haiti',lat:19.7578,lon:-72.2043,country:'Haiti'};
 assert.deepEqual(normalizePlaces([cap,cap,{...cap,lat:100},{...cap,country:null},{...cap,lon:'-72'}]),[{label:'Cap-Haïtien',sub:'Nord, Haiti',lat:19.7578,lng:-72.2043,country:'Haiti',city:''}]);
});
test('Stayz catalogue queries location bounds before paging and removes properties outside the selected 50km radius',async()=>{
 const calls=[];const dist=load('src/screens/Stayz/stayzDistance.ts');
 const {createSupabaseApi}=load('src/screens/Stayz/stayzSupabaseApi.ts',{'./stayzDistance':dist});
 const row=(id,lat,lng)=>({id,attributes:{lat,lng,modes:['Overnight']}});
 const rows=[row('near',18.6,-72.3),row('far',19.1,-72.3),row('unavailable',18.6,-72.3),row('unknown',null,null)];
 const builder={select(){return this},contains(k,v){calls.push(['contains',k,v]);return this},order(){return this},range(){return this},gte(k,v){calls.push(['gte',k,v]);return this},lte(k,v){calls.push(['lte',k,v]);return this},then(resolve){resolve({data:rows,error:null})}};
 const api=createSupabaseApi({rpc:async()=>({data:['unavailable'],error:null}),from:()=>builder});
 const result=await api.searchListings({mode:'overnight',start:'2026-12-21',end:'2026-12-22',place:{lat:18.59,lng:-72.3,label:'Port-au-Prince'}});
 assert.deepEqual(result.map(p=>p.id),['near']);
 assert.ok(calls.some(v=>v[0]==='gte'&&v[1]==='attributes->lat'));
 assert.ok(calls.some(v=>v[0]==='lte'&&v[1]==='attributes->lng'));
});
test('Browse carries the clicked category into fresh authenticated search and reuses it for pagination',()=>{
 const s=read('src/screens/Main/home/HomeSearchResults.tsx');
 assert.match(s,/browseFocus:\{category,productId:p.id,at:Date.now\(\)\},scrollOffset:0/);
 assert.match(s,/requestFilters=React.useMemo\(\(\)=>focus\?\{\.\.\.filters,category:focus.category\}/);
 assert.match(s,/readMarketSearch\(marketId,requestQuery,controller.signal,rpcMode,requestFilters,0/);
 assert.match(s,/readMarketSearch\(marketId,requestQuery,operation.signal,rpcMode,requestFilters,offset/);
 assert.match(s,/focus\?\[focus.at\]/);
});
test('system back uses visible screen callbacks and pull releases pending manual gesture',()=>{
 const app=read('App.tsx'),pull=read('src/lib/HomePullSurface.tsx');
 assert.match(app,/BackHandler.addEventListener\('hardwareBackPress',\(\)=>hostBack.current\(\)\)/);
 assert.match(app,/props.onBack\?\?props.onExit\?\?props.onExitRequested/);
 assert.match(app,/Sentry.ErrorBoundary/);
 assert.match(pull,/Platform.OS==='android'\?<AndroidPullSurface/);
 assert.match(pull,/<RefreshControl refreshing=\{pull.refreshing\}/);
 assert.match(pull,/\.onTouchesUp\(/);
 assert.match(pull,/\.onFinalize\(/);
 assert.doesNotMatch(pull,/withRepeat|rotate:|turn\.set/);
 assert.match(pull,/colors=\{\['transparent'\]\} progressBackgroundColor="transparent"/);
 assert.match(pull,/pull.refreshing\?<StaticHomeRefreshFeedback/);
});
