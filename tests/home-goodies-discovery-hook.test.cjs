const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.join(__dirname,'../src/lib'),market='30000000-0000-4000-8000-000000000001',other='30000000-0000-4000-8000-000000000002';
const tick=()=>new Promise(setImmediate);
function harness(){
 let clock=Date.now(),index=0,queued=[],owner='buyer-fixture',marketId=market,enabled=true,nextId=0;const slots=[],effects=[],timers=new Map(),listeners=new Set(),calls=[],opens=[];
 const DateClock=class extends Date{static now(){return clock}};
 const react={useState(value){const i=index++;if(!slots[i])slots[i]={value:typeof value==='function'?value():value};return[slots[i].value,n=>slots[i].value=typeof n==='function'?n(slots[i].value):n]},useRef(value){const i=index++;return slots[i]??(slots[i]={current:value})},useEffect(fn,deps){const i=index++,old=effects[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))queued.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})}};
 react.useLayoutEffect=react.useEffect;
 const app={currentState:'active',addEventListener(_,fn){listeners.add(fn);return{remove:()=>listeners.delete(fn)}}};
 const request=(kind,signal,m)=>new Promise((resolve,reject)=>calls.push({kind,signal,m,resolve,reject}));
 const failure=(code='TEMPORARY_FAILURE',retryable=true)=>({code,retryable,requestId:'fixture'});
 const transport={readGoodiesContext:(_rpc,m,signal)=>request('context',signal,m),readGoodiesPage:(_rpc,ctx,signal)=>request('page',signal,ctx.marketId),mergeGoodiesPage:(old,n)=>({...n,entries:[...old.entries,...n.entries]}),makeGoodiesIntent:entry=>({entryId:entry.entryId}),discoveryFailure:failure};
 const modules=new Map(),req=name=>{
  if(name==='react')return react;if(name==='react-native')return {AppState:app};if(name==='./goodiesDiscoveryRpc')return {goodiesDiscoveryRpc:()=>{}};if(name==='./homeGoodiesDiscovery')return transport;
  if(name==='./homeChannelContract')return {parseChannelError:e=>e?.code?e:null,pendingChannel:channel=>({channel,status:'pending'})};
  if(name.startsWith('./'))return load(name.slice(2));
  throw Error(name);
 };
 function load(name){if(modules.has(name))return modules.get(name);const m={exports:{}};const js=ts.transpileModule(fs.readFileSync(path.join(base,name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports','Date','performance','setTimeout','clearTimeout',js)(req,m,m.exports,DateClock,{now:()=>clock},(fn,ms)=>{const id=++nextId;timers.set(id,{at:clock+ms,fn});return id},id=>timers.delete(id));modules.set(name,m.exports);return m.exports}
 const hook=load('useGoodiesDiscovery').useGoodiesDiscovery,render=()=>{index=0;queued=[];const result=hook(owner,marketId,enabled,x=>opens.push(x));queued.forEach(fn=>fn());return result};
 const entry={entryId:'fixture-item'};
 const page=()=>({contextRevision:'a'.repeat(64),generation:'fixture',serverTime:new Date(clock).toISOString(),validUntil:new Date(clock+5000).toISOString(),entries:[entry],nextCursor:null,hasMore:false,coverage:'partial'});
 const context=m=>({marketId:m,contextRevision:'a'.repeat(64)});
 return {render,calls,opens,entry,page,context,market:m=>marketId=m,owner:o=>owner=o,background:()=>{app.currentState='background';listeners.forEach(fn=>fn('background'))},advance(ms){clock+=ms;for(const [id,t] of [...timers])if(t.at<=clock&&timers.has(id)){timers.delete(id);t.fn()}},unmount:()=>effects.forEach(e=>e?.cleanup?.())};
}
test('6.1 buyer context timeout releases a non-cooperative request and allows retry',async()=>{
 const h=harness();h.render();assert.equal(h.calls.length,1);h.advance(10001);let state=h.render();assert.equal(state.resource.status,'errorEmpty');assert.equal(state.retryBlocked,false);assert.equal(h.calls[0].signal.aborted,true);
 state.retry();h.render();assert.equal(h.calls.length,2);h.calls[0].resolve(h.context(market));await tick();assert.equal(h.calls.length,2); // late context cannot start an aborted follow-on read
 assert.equal(h.render().resource.status,'initialLoading');
 h.calls[1].resolve(h.context(market));await tick();h.calls[2].resolve(h.page());await tick();state=h.render();assert.equal(state.resource.status,'partial');await state.open(h.entry);assert.equal(h.opens.length,1);h.unmount();
});
test('6.1 buyer feed timeout ignores late successful and failed responses after the deadline',async()=>{
 for(const reject of [false,true]){const h=harness();h.render();h.calls[0].resolve(h.context(market));await tick();assert.equal(h.calls[1].kind,'page');h.advance(10001);const result=h.render();assert.equal(result.resource.status,'errorEmpty');assert.equal(result.retryBlocked,false);assert.equal(h.calls[1].signal.aborted,true);
 if(reject)h.calls[1].reject({code:'FORBIDDEN',retryable:false});else h.calls[1].resolve(h.page());await tick();assert.equal(h.render().resource.error.code,'TEMPORARY_FAILURE');await h.render().open(h.entry);assert.equal(h.opens.length,0);h.unmount();}
});
test('6.1 scope or background change aborts old requests without late timeout overriding new state',async()=>{
 for(const change of [h=>h.market(other),h=>h.owner('different-owner'),h=>h.background()]){const h=harness();h.render();h.calls[0].resolve(h.context(market));await tick();change(h);h.render();assert.equal(h.calls[1].signal.aborted,true);h.calls[1].resolve(h.page());await tick();assert.equal('page' in h.render().resource,false);h.unmount();}
});
test('6.1 successful buyer page never opens after its monotonic expiry',async()=>{
 const h=harness();h.render();h.calls[0].resolve(h.context(market));await tick();h.calls[1].resolve(h.page());await tick();let state=h.render();assert.equal(state.resource.status,'partial');await state.open(h.entry);assert.equal(h.opens.length,1);h.advance(5001);state=h.render();assert.equal('page' in state.resource,false);await state.open(h.entry);assert.equal(h.opens.length,1);h.unmount();
});
