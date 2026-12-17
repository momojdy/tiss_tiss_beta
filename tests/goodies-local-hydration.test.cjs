const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const file='src/features/Goodies/store.ts',ast=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),99,true),load=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='load').getText(ast);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness({pauseCache=false}={}){
 let finishCatalog,finishCache;const catalog=new Promise(resolve=>{finishCatalog=resolve;}),cache=new Promise(resolve=>{finishCache=resolve;});
 const S={accountId:null,pf:{n:'',ph:''},addr:[],gc:[],cc:'w',as:0,cart:{sid:null,lines:[]},orders:[]},events=[],module={exports:{}};
 const context={module,exports:module.exports,S,WKEY:'profile',KEY:'cart',IT:{},STB:{},placeholderStore:()=>({}),
  supabase:{auth:{getSession:async()=>({data:{session:{user:{id:'current-account'}}}}),getUser:async()=>({data:{user:null}})}},
  switchGoodiesAccount:id=>{S.accountId=id;},ownedCache:(raw,id)=>raw?.ownerId===id?raw.data:null,
  WDEF:()=>({pf:{n:'',ph:''},addr:[],gc:[],cc:'w',as:0}),GDEF:()=>({cart:{sid:null,lines:[]},orders:[]}),
  AsyncStorage:{getItem:async key=>{if(key==='profile')return JSON.stringify({ownerId:'current-account',data:{pf:{n:'Owned profile',ph:'2025550100'}}});if(key==='cart')return pauseCache?cache:JSON.stringify({ownerId:'current-account',data:{cart:{sid:'owned-store',lines:[]}}});return null;}},
  restoreGoodiesAppearance:async()=>{},recoverShoppingSnapshots:()=>events.push('owned-snapshots'),refreshLiveSchedules:()=>{events.push('remote-catalog');return catalog;},refreshGoodiesAccess:async()=>{},refreshUserAddresses:async()=>{},refreshGoodiesContactNumbers:async()=>{},
  applyAccountLanguage:()=>events.push('account-language'),wantissLocale:value=>value,zoneOf:()=>0,defAddr:()=>null,applyZone:()=>{},emit:()=>{}};
 vm.runInNewContext(compile(load+'\nmodule.exports=load;'),context);
 return {S,events,load:module.exports,finishCatalog,finishCache};
}
test('owned local state becomes available before remote profile/catalog loading finishes',async()=>{
 const h=harness();let hydrated=false,finished=false;
 const pending=h.load(()=>{hydrated=true;assert.equal(h.S.accountId,'current-account');assert.equal(h.S.pf.n,'Owned profile');assert.equal(h.S.cart.sid,'owned-store');assert.ok(h.events.includes('owned-snapshots'));}).then(()=>{finished=true;});
 await tick();assert.ok(h.events.includes('account-language'));assert.equal(hydrated,true);assert.equal(finished,false);assert.equal(h.S.catalogLoading,true);
 h.finishCatalog();await pending;assert.equal(finished,true);
});
test('an account change during cache restoration cannot expose old cache or reset the new wallet',async()=>{
 const h=harness({pauseCache:true});let hydrated=false;const pending=h.load(()=>{hydrated=true;});await tick();
 h.S.accountId='different-account';h.S.wallet=42;h.finishCache(JSON.stringify({ownerId:'current-account',data:{cart:{sid:'private-old-store',lines:[]}}}));await pending;
 assert.equal(hydrated,false);assert.notEqual(h.S.cart.sid,'private-old-store');assert.equal(h.S.wallet,42);assert.ok(!h.events.includes('remote-catalog'));
});
test('finishing background refresh does not reset a carousel user back to Home after navigation',async()=>{
 const source=fs.readFileSync('src/features/Goodies/GoodiesApp.tsx','utf8'),app=ts.createSourceFile('GoodiesApp.tsx',source,99,true,ts.ScriptKind.TSX);let effect;
 function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(app)==='useEffect'&&n.arguments[0]?.getText(app).includes('const contentReady = loadContent()'))effect=n.arguments[0].getText(app);ts.forEachChild(n,visit);}visit(app);assert.ok(effect);
 let finish;const remote=new Promise(resolve=>{finish=resolve;}),S={stack:[],orders:[]},resets=[],module={exports:{}};
 const context={module,S,embedded:true,catalogueEntry:false,initialRoute:undefined,discoveryIntent:undefined,Date,AbortController,
  load:async ready=>{ready();await remote;},loadContent:async()=>{},loadBuilders:async()=>{},startGoodiesSync:()=>()=>{},
  reset:route=>{S.stack=[{r:route}];resets.push(route);},setGoodiesLoaded:()=>{},setStartupError:()=>{},setAccountHydrated:()=>{},
  AppState:{addEventListener:()=>({remove(){}})},setInterval:()=>1,clearInterval:()=>{}};
 vm.runInNewContext(compile('module.exports='+effect),context);module.exports();S.stack=[{r:'catlist',p:'groceries'}];finish();await tick();
 assert.equal(S.stack[0].r,'catlist');assert.equal(resets.length,1);
});

test('6.1 actual Goodies startup waits for catalogue, resolves original source route and fails closed on withdrawal or unmount',async()=>{
 const source=fs.readFileSync('src/features/Goodies/GoodiesApp.tsx','utf8'),app=ts.createSourceFile('GoodiesApp.tsx',source,99,true,ts.ScriptKind.TSX);let effect;
 function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(app)==='useEffect'&&n.arguments[0]?.getText(app).includes('const contentReady = loadContent()'))effect=n.arguments[0].getText(app);ts.forEachChild(n,visit);}visit(app);assert.ok(effect);
 for(const kind of ['product','merchant'])for(const outcome of ['valid','withdrawn','catalogError','unmount']){
  let finish,resolveRoute;const remote=new Promise(resolve=>{finish=resolve;}),route=new Promise(resolve=>{resolveRoute=resolve;});
  const S={stack:[],orders:[],accountId:'buyer',catalogError:''},resets=[],calls=[],module={exports:{}};
  const intent={kind,sourceId:'fixture-source',contextRevision:'fixture-context',marketId:'fixture-market',sourceRevision:'fixture-revision'};
  const context={module,S,embedded:true,catalogueEntry:true,initialRoute:undefined,discoveryIntent:intent,Date,AbortController,setTimeout,clearTimeout,
   load:async ready=>{ready();await remote;},loadContent:async()=>{},loadBuilders:async()=>{},startGoodiesSync:()=>()=>{},
   resolveGoodiesDestination:async(_rpc,request,signal)=>{assert.equal(request,intent);calls.push(['resolve',signal]);return route;},goodiesDiscoveryRpc:()=>{},
   STB:{'original-store':{live:true}},require:name=>{assert.equal(name,'./store');return {IT:{'fixture-source':{s:'original-store',oos:false}}};},
   A:{openProduct:id=>calls.push(['product',id])},push:(name,id)=>calls.push([name,id]),reset:routeName=>{S.stack=[{r:routeName}];resets.push(routeName);},
   toast:msg=>calls.push(['toast',msg]),label:(_key,fallback)=>fallback,setGoodiesLoaded:loaded=>calls.push(['loaded',loaded]),setStartupError:()=>{},setAccountHydrated:()=>{},
   AppState:{addEventListener:()=>({remove(){}})},setInterval:()=>1,clearInterval:()=>{}};
  vm.runInNewContext(compile('module.exports='+effect),context);const cleanup=module.exports();
  await tick();assert.equal(calls.some(c=>c[0]==='resolve'),false,'must wait for original catalogue');
  if(outcome==='catalogError')S.catalogError='failed';finish();await tick();
  if(outcome==='catalogError'){assert.equal(calls.some(c=>c[0]==='resolve'),false);assert.ok(calls.some(c=>c[0]==='toast'));cleanup();continue;}
  assert.ok(calls.some(c=>c[0]==='resolve'));if(outcome==='withdrawn')context.STB['original-store'].live=false;
  if(outcome==='unmount'){cleanup();assert.equal(calls.find(c=>c[0]==='resolve')[1].aborted,true);}
  resolveRoute({kind,sourceId:'fixture-source',storeId:'original-store'});await tick();
  const opened=calls.filter(c=>c[0]==='product'||c[0]==='store');
  if(outcome==='valid')assert.deepEqual(opened,[[kind==='product'?'product':'store',kind==='product'?'fixture-source':'original-store']]);else assert.equal(opened.length,0);
  if(outcome==='withdrawn')assert.ok(calls.some(c=>c[0]==='toast'));
  if(outcome!=='unmount')cleanup();
 }
});
