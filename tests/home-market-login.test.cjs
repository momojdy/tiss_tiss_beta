// Actual login hook, mocked native location/transport and explicit lifecycle scheduling.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..','src/screens/Main/home/');
const compile=(file,requireStub,timers={})=>{const m={exports:{}};const out=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports','setInterval','clearInterval','setTimeout','clearTimeout',out)(requireStub,m,m.exports,timers.setInterval??setInterval,timers.clearInterval??clearInterval,timers.setTimeout??setTimeout,timers.clearTimeout??clearTimeout);return m.exports;};
const core=compile('MarketSelection.ts',()=>{throw Error('Unexpected dependency')});
const a='5f150001-0000-4000-8000-000000000001',b='5f150001-0000-4000-8000-000000000002';
const ht='5f150001-0000-4000-8000-000000000010',ph='5f150001-0000-4000-8000-000000000011';
const countries=[{marketId:ht,countryCode:'HT',displayName:'Haïti'},{marketId:ph,countryCode:'PH',displayName:'Philippines'}];
const ready={status:'ready',countries};
function harness(){
  const refs=[],states=[],callbacks=[],effects=[],requests=[],preferences=new Map(),writes=[],detections=[];
  let autoReads=false,ri,si,ci,ei,pending,detected='PH',catalogue=ready,readError=false,saveError=false,saveGate,catalogueGate;
  const changed=(x,y)=>!x||x.length!==y.length||x.some((v,i)=>v!==y[i]);
  const react={
    useRef(value){const i=ri++;return refs[i]??(refs[i]={current:value})},
    useState(value){const i=si++;if(!(i in states))states[i]=value;return [states[i],next=>{states[i]=typeof next==='function'?next(states[i]):next}]},
    useCallback(fn,deps){const i=ci++;if(changed(callbacks[i]?.deps,deps))callbacks[i]={fn,deps};return callbacks[i].fn},
    useEffect(fn,deps){const i=ei++;const old=effects[i];if(changed(old?.deps,deps))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})},
  };
  const deadlines=new Map();let deadlineId=0;
  const boundedRead=compile('MarketCatalogue.ts',()=>{throw Error('unexpected')},{setTimeout(fn){const id=++deadlineId;deadlines.set(id,fn);return id},clearTimeout(id){deadlines.delete(id)}}).startMarketRead;
  const transport={
    readMarketCountries:async()=>{if(catalogueGate)await catalogueGate;if(catalogue.status==='error')throw Error('catalogue');return catalogue},
    startMarketRead(read,deliver){
      const controller=new AbortController(),req={read,deliver,controller};deliver({status:'loading'});
      if(autoReads)return boundedRead(read,deliver);
      requests.push(req);
      return ()=>controller.abort();
    },
  };
  const ticks=new Set(), foreground=new Set(),appState={currentState:'active',addEventListener(_event,fn){foreground.add(fn);return {remove(){foreground.delete(fn)}}}};
  const hook=compile('useLoginShoppingMarket.ts',name=>{
    if(name==='react')return react;
    if(name==='react-native')return {AppState:appState};
    if(name==='../../../lib/supabase')return {supabase:{}};
    if(name==='./MarketCatalogue')return transport;
    if(name==='./MarketDeviceCountry')return {detectShoppingCountry:async()=>{detections.push(detected);return detected}};
    if(name==='./MarketPreference')return {
      readPreferredMarket:async(_client,uid,signal)=>{if(readError||signal.aborted)throw Error('read failed');return preferences.get(uid)},
      savePreferredMarket:async(_client,uid,id,signal)=>{writes.push([uid,id]);if(saveGate)await saveGate;if(saveError||signal.aborted)throw Error('write failed');preferences.set(uid,id)},
    };
    if(name==='./MarketSelection')return core;
    throw Error(name);
  },{setInterval(fn){ticks.add(fn);return fn},clearInterval(fn){ticks.delete(fn)}}).useLoginShoppingMarket;
  const render=(owner,buyer=true,uid=a)=>{ri=si=ci=ei=0;pending=[];const value=hook(owner,buyer,uid);pending.forEach(fn=>fn());return value};
  return {expire(){[...deadlines.values()].forEach(fn=>fn())},catalogueGate(value){catalogueGate=value},refresh:async()=>{autoReads=true;for(const fn of ticks)fn();await new Promise(setImmediate);autoReads=false},foreground:async(state='active')=>{autoReads=true;appState.currentState=state;for(const fn of foreground)fn(state);await new Promise(setImmediate);autoReads=false},render,requests,preferences,writes,detections,detect:v=>detected=v,catalogue:v=>catalogue=v,readError:v=>readError=v,saveError:v=>saveError=v,saveGate:v=>saveGate=v,finish:async(index)=>{const req=requests[index];try{const data=await req.read(req.controller.signal);req.deliver(data)}catch{req.deliver({status:'error'})}}};
}
const signal=()=>new AbortController().signal;
test('explicit manual choice persists and wins on next login without physical detection; vendor-only entry does not initialize',async()=>{
  const h=harness();h.render(null,false);h.render('a:0',false);assert.equal(h.requests.length,0);
  h.render('a:0');await h.finish(0);
  let value=h.render('a:0');assert.equal(value.market.marketId,ph);assert.equal(h.writes.length,0);
  await value.confirm(ht,signal());assert.deepEqual(h.writes,[[a,ht]]);
  h.render('a:0',false);assert.equal(h.render('a:0').market.confirmedMarketId,ht);assert.equal(h.requests.length,1);
  h.render(null,false);h.detect('PH');h.render('a:1');await h.finish(1);
  assert.equal(h.render('a:1').market.marketId,ht);assert.equal(h.render('a:1').market.confirmedMarketId,ht);
  assert.equal(h.detections.length,1);
  h.render(null,false);h.detect('FR');h.render('b:0',true,b);await h.finish(2);
  assert.equal(h.render('b:0',true,b).market.marketId,ht);assert.equal(h.render('b:0',true,b).market.confirmedMarketId,undefined);
  await assert.rejects(value.confirm(ph,signal()));assert.deepEqual(h.writes,[[a,ht]]);
});
test('account changes cancel startup and mask stale results before and after effect cleanup',async()=>{
  const h=harness();h.render('a:0');assert.equal(h.render('b:0',true,b).market.status,'loading');
  assert.equal(h.requests[0].controller.signal.aborted,true);await h.finish(0);
  assert.equal(h.render('b:0',true,b).market.status,'loading');await h.finish(1);
  assert.equal(h.render('b:0',true,b).market.scope,'b:0');
});
test('failed preference or catalogue read remains retryable and never becomes absence/default',async()=>{
  const h=harness();h.preferences.set(a,ht);h.readError(true);h.render('a:0');await h.finish(0);
  let v=h.render('a:0');assert.equal(v.market.status,'error');assert.equal(v.market.marketId,undefined);assert.equal(h.detections.length,0);
  await assert.rejects(v.confirm(ph,signal()));assert.equal(h.writes.length,0);
  h.readError(false);v.retry();h.render('a:0');await h.finish(1);
  assert.equal(h.render('a:0').market.marketId,ht);
  const failed=harness();failed.catalogue({status:'error'});failed.render('a:0');await failed.finish(0);
  assert.equal(failed.render('a:0').market.status,'error');assert.equal(failed.render('a:0').market.marketId,undefined);
});
test('a delisted saved choice is retained as intent and requires an explicit listed replacement',async()=>{
  const h=harness();h.preferences.set(a,ph);h.catalogue({status:'ready',countries:[countries[0]]});
  h.render('a:0');await h.finish(0);const v=h.render('a:0');
  assert.equal(v.market.marketId,undefined);assert.equal(v.market.confirmedMarketId,ph);assert.equal(h.detections.length,0);
  await v.confirm(ht,signal());assert.equal(h.render('a:0').market.marketId,ht);
});
test('save failures preserve last effective choice; duplicate, aborted and stale confirmations cannot publish',async()=>{
  const h=harness();h.render('a:0');await h.finish(0);const v=h.render('a:0');
  h.saveError(true);await assert.rejects(v.confirm(ht,signal()));assert.equal(h.render('a:0').market.marketId,ph);
  h.saveError(false);let release;h.saveGate(new Promise(resolve=>release=resolve));
  const controller=new AbortController();const pending=v.confirm(ht,controller.signal);
  await assert.rejects(v.confirm(ph,signal()));assert.equal(h.writes.length,2);
  controller.abort();h.render(null,false);h.render('b:0',true,b);await h.finish(1);
  const nextAccountSave=h.render('b:0',true,b).confirm(ht,signal());
  release();await assert.rejects(pending);await nextAccountSave;assert.equal(h.render('b:0',true,b).market.confirmedMarketId,ht);
  assert.equal(h.preferences.get(a),undefined);
});


test('slow successful account reads leave Haïti fallback when no location budget remains',async()=>{
 const original=Date.now;let clock=1000;Date.now=()=>clock;
 try {
  const h=harness();h.render('a:0');clock=10950;await h.finish(0);
  assert.equal(h.render('a:0').market.status,'ready');assert.equal(h.render('a:0').market.marketId,ht);assert.equal(h.detections.length,0);
 } finally {Date.now=original;}
});

test('active sessions reconcile latest saved market, recover reads and refresh on foreground',async()=>{
 const h=harness();h.preferences.set(a,ht);h.render('a:0');await h.finish(0);
 h.preferences.set(a,ph);await h.refresh();assert.equal(h.render('a:0').market.marketId,ph);
 h.readError(true);h.preferences.set(a,ht);await h.refresh();assert.equal(h.render('a:0').market.marketId,ph);
 h.readError(false);await h.foreground();assert.equal(h.render('a:0').market.marketId,ht);
 h.catalogue({status:'ready',countries:[countries[1]]});await h.refresh();assert.equal(h.render('a:0').market.marketId,undefined);assert.equal(h.render('a:0').market.confirmedMarketId,ht);
 h.render(null,false);await h.refresh();assert.equal(h.render(null,false).market.status,'loading');assert.equal(h.writes.length,0);
});


test('background polling is suspended and a foreground event retries failed startup',async()=>{
 const h=harness();h.preferences.set(a,ht);h.render('a:0');await h.finish(0);
 await h.foreground('background');h.preferences.set(a,ph);await h.refresh();assert.equal(h.render('a:0').market.marketId,ht);
 await h.foreground();assert.equal(h.render('a:0').market.marketId,ph);h.render(null,false);
 const failed=harness();failed.readError(true);failed.render('a:0');await failed.finish(0);assert.equal(failed.render('a:0').market.status,'error');
 failed.readError(false);await failed.foreground();failed.render('a:0');await failed.finish(1);assert.equal(failed.render('a:0').market.status,'ready');failed.render(null,false);
});


test('a stalled synchronization read releases its slot at the deadline and cannot overwrite recovery',async()=>{
 const h=harness();h.preferences.set(a,ht);h.render('a:0');await h.finish(0);
 let release;h.catalogueGate(new Promise(resolve=>release=resolve));await h.refresh();h.expire();await new Promise(setImmediate);
 assert.equal(h.render('a:0').market.marketId,ht);
 h.catalogueGate(undefined);h.preferences.set(a,ph);await h.foreground();assert.equal(h.render('a:0').market.marketId,ph);
 release();await new Promise(setImmediate);assert.equal(h.render('a:0').market.marketId,ph);h.render(null,false);
});
