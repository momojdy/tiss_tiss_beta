// Verify real login hook with mocked native/transport and synchronous hook effects.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..','src/screens/Main/home/');
const compile=(file,requireStub)=>{const m={exports:{}};const out=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',out)(requireStub,m,m.exports);return m.exports;};
const core=compile('MarketSelection.ts',()=>{throw Error('Unexpected dependency')});
const countries=[{marketId:'haiti-id',countryCode:'HT',displayName:'Haïti'},{marketId:'ph-id',countryCode:'PH',displayName:'Philippines'}];
const ready={status:'ready',countries};
const tick=()=>new Promise(setImmediate);
function harness(){
  const refs=[],states=[],callbacks=[],effects=[],requests=[];
  let ri,si,ci,ei,pending;
  const changed=(a,b)=>!a||a.length!==b.length||a.some((v,i)=>v!==b[i]);
  const react={
    useRef(value){const i=ri++;return refs[i]??(refs[i]={current:value})},
    useState(value){const i=si++;if(!(i in states))states[i]=value;return [states[i],next=>{states[i]=next}]},
    useCallback(fn,deps){const i=ci++;if(changed(callbacks[i]?.deps,deps))callbacks[i]={fn,deps};return callbacks[i].fn},
    useEffect(fn,deps){const i=ei++;const old=effects[i];if(changed(old?.deps,deps))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})},
  };
  let detected='PH',catalogue=ready;
  const transport={
    readMarketCountries:async()=>catalogue,
    startMarketRead(read,deliver){const controller=new AbortController();const req={read,deliver,controller};requests.push(req);deliver({status:'loading'});return ()=>controller.abort()},
  };
  const hook=compile('useLoginShoppingMarket.ts',name=>{
    if(name==='react')return react;
    if(name==='../../../lib/supabase')return {supabase:{}};
    if(name==='./MarketCatalogue')return transport;
    if(name==='./MarketDeviceCountry')return {detectShoppingCountry:async()=>detected};
    if(name==='./MarketSelection')return core;
    throw Error(name);
  }).useLoginShoppingMarket;
  const render=(owner,buyer)=>{ri=si=ci=ei=0;pending=[];const value=hook(owner,buyer);pending.forEach(fn=>fn());return value};
  return {render,requests,detect:v=>detected=v,catalogue:v=>catalogue=v,finish:async(index)=>{const req=requests[index];const data=await req.read(req.controller.signal);req.deliver(data);await tick();}};
}
test('automatic login country resolves before opening selector; manual confirmation stays in same login memory',async()=>{
  const h=harness();
  h.render(null,false);h.render('owner-a',false);assert.equal(h.requests.length,0);
  assert.equal(h.render('owner-a',true).market.status,'loading');
  await h.finish(0);
  let current=h.render('owner-a',true);
  assert.deepEqual(current.market,{status:'ready',detectedCountryCode:'PH',marketId:'ph-id'});
  current.confirm('haiti-id');
  current=h.render('owner-a',true);assert.equal(current.market.confirmedMarketId,'haiti-id');
  h.render('owner-a',false);
  assert.equal(h.render('owner-a',true).market.marketId,'haiti-id');assert.equal(h.requests.length,1);
  h.render(null,false);
  h.detect('FR');
  assert.equal(h.render('owner-b',true).market.status,'loading');
  await h.finish(1);
  assert.equal(h.render('owner-b',true).market.marketId,'haiti-id');
  assert.equal(h.render('owner-b',true).market.confirmedMarketId,undefined);
  current.confirm('ph-id');assert.equal(h.render('owner-b',true).market.confirmedMarketId,undefined);
});
test('account change cancels pending startup and never exposes earlier owner result',async()=>{
  const h=harness();
  h.render('owner-a',true);
  h.render('owner-b',true);
  assert.equal(h.requests[0].controller.signal.aborted,true);
  await h.finish(0);
  assert.equal(h.render('owner-b',true).market.status,'loading');
  h.detect(undefined);await h.finish(1);
  assert.equal(h.render('owner-b',true).market.marketId,'haiti-id');
});
test('unavailable catalogue cannot invent an effective market',async()=>{
  const h=harness();h.catalogue({status:'error'});
  h.render('owner-a',true);await h.finish(0);
  assert.equal(h.render('owner-a',true).market.marketId,undefined);
  assert.equal(h.render('owner-a',true).market.status,'ready');
});
