const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const compile=p=>ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const p={exports:{}};new Function('module','exports',compile('src/lib/goodiesShortcutPolicy.ts'))(p,p.exports);
const hook=compile('src/lib/useGoodiesShortcut.ts');
const registry={exports:{}};new Function('module','exports',compile('src/lib/featureEntryRegistry.ts'))(registry,registry.exports);
const baseline=()=>({v:1,policy:'legacy_compatibility',new_release:false,market_grant:false,entries:Object.entries(registry.exports.FEATURE_ENTRY_BASELINE).map(([feature,entry])=>({feature,entry}))});
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function fixture({owner='buyer',scope='buyer:1',offline=false,hasOpen=true}={}){
 let state='idle',opened=0,calls=0,controller,cleanup,deps,session={user:{id:'buyer'},access_token:'token'},seq=0,reply=deferred(),policy=baseline();
 const timers=new Map(), ref={current:null};
 const react={useState:()=>[state,v=>state=v],useRef:()=>ref,useLayoutEffect:(fn,next)=>{if(!deps||deps.some((d,i)=>d!==next[i])){cleanup?.();deps=next;cleanup=fn();}}};
 const supabase={auth:{getSession:async()=>({data:{session},error:null})},rpc:name=>{if(name===registry.exports.FEATURE_ENTRY_RPC)return {abortSignal:async()=>({data:policy,error:null})};assert.equal(name,'get_my_goodies_access_status');calls++;return {abortSignal:signal=>{controller=signal;return reply.promise;}}}};
 const m={exports:{}};new Function('require','module','exports','setTimeout','clearTimeout',hook)(n=>n==='react'?react:n==='./supabase'?{supabase}:n==='./goodiesShortcutPolicy'?p.exports:n==='./featureEntryRegistry'?registry.exports:undefined,m,m.exports,fn=>{timers.set(++seq,fn);return seq;},id=>timers.delete(id));
 let props=[owner,scope,offline,hasOpen?()=>opened++:undefined];
 let current=m.exports.useGoodiesShortcut(...props);
 const flush=async()=>{for(let i=0;i<14;i++)await Promise.resolve();};
 return {get state(){return state},get opened(){return opened},get calls(){return calls},get signal(){return controller},get timers(){return timers.size},
  press:()=>current.press(),close:()=>current.close(),unmount:()=>cleanup?.(),timeout:()=>[...timers.values()].forEach(fn=>fn()),resolve:(status='active')=>reply.resolve({data:[{status}],error:null}),fail:()=>reply.resolve({data:null,error:{message:'network'}}),flush,
  setPolicy:v=>{policy=v;},newRequest:()=>{reply=deferred();},changeSession:s=>{session=s;},render:(nextOwner,nextScope,nextOffline=false)=>{props=[nextOwner,nextScope,nextOffline,props[3]];current=m.exports.useGoodiesShortcut(...props);}};
}
test('4.1 valid shortcut opens once despite double tap; no market dependency',async()=>{const f=fixture(),a=f.press(),b=f.press();await f.flush();assert.equal(f.calls,1);assert.equal(f.state,'loading');f.resolve();await Promise.all([a,b]);assert.equal(f.opened,1);assert.equal(f.state,'idle');assert.equal(f.timers,0);});
test('4.1 restriction, transport failure, and retry do not open',async()=>{const f=fixture();let a=f.press();await f.flush();f.resolve('suspended');await a;assert.equal(f.state,'restricted');assert.equal(f.opened,0);f.newRequest();a=f.press();await f.flush();f.fail();await a;assert.equal(f.state,'error');f.newRequest();a=f.press();await f.flush();f.resolve();await a;assert.equal(f.opened,1);});
test('4.1 missing host/owner and offline show feedback without RPC',async()=>{for(const [options,state] of [[{owner:''},'unavailable'],[{hasOpen:false},'unavailable'],[{offline:true},'error']]){const f=fixture(options);await f.press();assert.equal(f.state,state);assert.equal(f.calls,0);assert.equal(f.opened,0);}});
test('4.1 deadline aborts transport and returns retry state',async()=>{const f=fixture(),a=f.press();await f.flush();f.timeout();await a;assert.equal(f.signal.aborted,true);assert.equal(f.state,'error');assert.equal(f.opened,0);assert.equal(f.timers,0);f.resolve();await f.flush();assert.equal(f.opened,0);});
test('4.1 dismissal, owner change and unmount revoke pending navigation',async()=>{for(const cancel of [f=>f.close(),f=>f.render('other','other:2'),f=>f.unmount()]){const f=fixture(),a=f.press();await f.flush();cancel(f);assert.equal(f.signal.aborted,true);f.resolve();await a;assert.equal(f.opened,0);assert.equal(f.timers,0);}});
test('4.1 session replacement between RPC and navigation fails closed',async()=>{const f=fixture(),a=f.press();await f.flush();f.changeSession({user:{id:'buyer'},access_token:'different'});f.resolve();await a;assert.equal(f.state,'error');assert.equal(f.opened,0);});

test('4.24 denied or malformed registry never reaches Goodies source access RPC',async()=>{for(const policy of [null,{...baseline(),new_release:true},{...baseline(),entries:baseline().entries.map(r=>r.feature==='goodies'?{...r,entry:'unavailable'}:r)}]){const f=fixture();f.setPolicy(policy);await f.press();assert.equal(f.state,'error');assert.equal(f.calls,0);assert.equal(f.opened,0);}});
