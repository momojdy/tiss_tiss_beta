const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const source=fs.readFileSync('src/auth/goodiesPreviewMode.ts','utf8');
const moduleObj={exports:{}};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:moduleObj,exports:moduleObj.exports,process:{env:{}},Error,AbortController,setTimeout,clearTimeout,fetch:global.fetch});
const {INTERNAL_GOODIES_PREVIEW_MODE,synchronizePreviewMode,createPreviewModeTransport}=moduleObj.exports;
const first='11111111-1111-4111-8111-111111111111',next='22222222-2222-4222-8222-222222222222';
test('ordinary builds opt out by default',()=>assert.equal(INTERNAL_GOODIES_PREVIEW_MODE,false));
test('each host mode requests exact server mode with CAS generation',async()=>{for(const [host,mode] of [['buyer','buyer'],['vendor','business'],['courier','courier']]){const calls=[];const result=await synchronizePreviewMode(async(m,g)=>{calls.push([m,g]);return m===null?{code:'OK',mode:'inactive',generation:first}:{code:'OK',mode,generation:next}},host,()=>true);assert.equal(result,'confirmed');assert.deepEqual(calls,[[null,null],[mode,first]])}});
test('ordinary non-enrolled session never requests mode write',async()=>{let n=0;assert.equal(await synchronizePreviewMode(async()=>{n++;return {code:'NOT_ENROLLED'}},'buyer',()=>true),'not-enrolled');assert.equal(n,1)});
test('malformed, denied, stale, wrong-mode or non-rotated acknowledgements fail closed',async()=>{for(const response of [null,{code:'FORBIDDEN'},{code:'CONTEXT_CHANGED'},{code:'OK',mode:'buyer',generation:first},{code:'OK',mode:'business',generation:next},{code:'OK',mode:'buyer',generation:'bogus'}]){await assert.rejects(synchronizePreviewMode(async m=>m===null?{code:'OK',generation:first}:response,'buyer',()=>true))}});
test('obsolete transition cannot write after read or acknowledge after write',async()=>{let current=true,calls=0;assert.equal(await synchronizePreviewMode(async()=>{calls++;current=false;return {code:'OK',generation:first}},'buyer',()=>current),'obsolete');assert.equal(calls,1);current=true;assert.equal(await synchronizePreviewMode(async m=>{if(m){current=false;return {code:'OK',mode:'buyer',generation:next}}return {code:'OK',generation:first}},'buyer',()=>current),'obsolete')});
test('pinned transport sends only mode and expected generation and rejects wrong origin',async()=>{const url='https://ycbirmgppwavorwudlrv.supabase.co';let seen;const call=createPreviewModeTransport('fixture-token',url,'fixture-public-key',async(u,opts)=>{seen={u,opts};return {ok:true,json:async()=>({code:'OK',mode:'buyer',generation:next})}});assert.equal((await call('buyer',first)).code,'OK');assert.equal(seen.u,url+'/rest/v1/rpc/wantiss_goodies_preview_mode_v1');assert.equal(seen.opts.headers.Authorization,'Bearer fixture-token');assert.deepEqual(JSON.parse(seen.opts.body),{p_mode:'buyer',p_expected:first});assert.throws(()=>createPreviewModeTransport('x','https://example.invalid','y'));const deny=createPreviewModeTransport('x',url,'y',async()=>({ok:false}));await assert.rejects(deny(null,null))});
test('host central mode setter invalidates every path and test build blocks workspace until current acknowledgement',()=>{const app=fs.readFileSync('App.tsx','utf8');assert.equal((app.match(/setAppModeState\(/g)||[]).length,1);assert.match(app,/const setAppMode = \(mode: AppMode\) => \{\s*invalidatePreviewMode\(\);\s*setAppModeState\(mode\)/);assert.match(app,/if \(previewModeAck\?\.version !== previewModeVersion\) return <AppLoading\/>;/);assert.match(app,/previewModeQueue\.current = previewModeQueue\.current\.catch/);assert.match(app,/version === previewModeSequence\.current/);assert.match(app,/createPreviewModeTransport\(session\.access_token/);assert.match(app,/check\.data\.session\?\.access_token !== session\.access_token/)});

test('session proof is pinned to origin and bearer, sends challenge only and fails closed',async()=>{
 const {provePreviewSession}=moduleObj.exports;
 let calls=0;
 await provePreviewSession(first,'fixture-token','https://ycbirmgppwavorwudlrv.supabase.co','fixture-public-key',async(u,o)=>{
  calls++;assert.equal(u,'https://ycbirmgppwavorwudlrv.supabase.co/rest/v1/rpc/wantiss_goodies_preview_proof_v1');
  assert.equal(o.headers.Authorization,'Bearer fixture-token');assert.deepEqual(JSON.parse(o.body),{p_challenge:first});return {ok:true,json:async()=>({code:'VERIFIED'})};
 });
 assert.equal(calls,1);
 for(const v of [{ok:false},{ok:true,json:async()=>({code:'UNAVAILABLE'})}])await assert.rejects(provePreviewSession(first,'x','https://ycbirmgppwavorwudlrv.supabase.co','y',async()=>v));
 await assert.rejects(provePreviewSession('not-a-uuid','x','https://ycbirmgppwavorwudlrv.supabase.co','y',async()=>{throw Error('unexpected network')}));
 await assert.rejects(provePreviewSession(first,'x','https://example.invalid','y'));
});
