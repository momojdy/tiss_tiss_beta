const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const uid='5f150001-0000-4000-8000-000000000001',id='5f150001-0000-4000-8000-000000000010';
const source=fs.readFileSync(path.join(__dirname,'../src/screens/Main/home/MarketPreference.ts'),'utf8');
const mod={exports:{}},timers=new Map();let timerId=0;
new Function('module','exports','setTimeout','clearTimeout',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports,fn=>{const key=++timerId;timers.set(key,fn);return key},key=>timers.delete(key));
const {readPreferredMarket:read,savePreferredMarket:save}=mod.exports;
const tick=()=>new Promise(setImmediate),signal=()=>new AbortController().signal;
function client(result={data:{market_id:id},error:null}){
 const calls=[];const query={};for(const key of ['select','eq','abortSignal','upsert'])query[key]=(...args)=>{calls.push([key,...args]);return query};
 for(const key of ['single','maybeSingle'])query[key]=()=>{calls.push([key]);return Promise.resolve(result)};
 return {calls,from:table=>{calls.push(['from',table]);return query}};
}
test('read is account filtered, bounded and distinguishes no row from malformed/error',async()=>{
 const c=client();assert.equal(await read(c,uid,signal()),id);assert.deepEqual(c.calls.slice(0,3),[['from','wantiss_shopping_preferences'],['select','market_id'],['eq','user_id',uid]]);
 assert.equal(c.calls.find(x=>x[0]==='abortSignal')[1].aborted,false);
 assert.equal(await read(client({data:null,error:null}),uid,signal()),undefined);
 for(const result of [{data:null,error:{message:'private server detail'}},{data:{market_id:'bad'},error:null},{data:undefined,error:null}])await assert.rejects(read(client(result),uid,signal()),/could not be confirmed/);
 assert.equal(timers.size,0);
});
test('write uses only explicit owner/market and requires acknowledged readback',async()=>{
 const c=client();await save(c,uid,id,signal());assert.deepEqual(c.calls[1],['upsert',{user_id:uid,market_id:id},{onConflict:'user_id'}]);
 assert.ok(c.calls.some(x=>x[0]==='select'&&x[1]==='market_id'));assert.equal(c.calls.at(-1)[0],'single');
 for(const result of [{data:null,error:null},{data:{market_id:uid},error:null},{data:null,error:{code:'42501'}}])await assert.rejects(save(client(result),uid,id,signal()));
});
test('malformed owners/IDs and cancelled operations cannot start transport',async()=>{
 const c=client(),controller=new AbortController();controller.abort();
 await assert.rejects(read(c,'not-an-account',signal()));await assert.rejects(save(c,uid,'unknown',signal()));await assert.rejects(save(c,uid,id,controller.signal));await tick();
 assert.equal(c.calls.length,0);assert.equal(timers.size,0);
});
test('abort or timeout rejects even a transport that never settles; late responses cannot acknowledge success',async()=>{
 for(const cancel of ['abort','timeout']){
   let resolve;const pendingResponse=new Promise(r=>resolve=r),c=client(pendingResponse),controller=new AbortController();
   const pending=save(c,uid,id,controller.signal);await tick();
   const requestSignal=c.calls.find(x=>x[0]==='abortSignal')[1];
   if(cancel==='abort')controller.abort();else [...timers.values()].forEach(fn=>fn());
   await assert.rejects(pending);assert.equal(requestSignal.aborted,true);
   resolve({data:{market_id:id},error:null});await tick();assert.equal(timers.size,0);
 }
});
test('preference schema is paired, isolated from account region/vendor data and has no anonymous or destructive grants',()=>{
 const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261204192250_wantiss_customer_shopping_preference.sql'),'utf8');
 assert.match(sql,/enable row level security/);assert.match(sql,/for update to authenticated using[\s\S]*with check/);
 assert.match(sql,/auth\.uid\(\)\) = user_id/);assert.match(sql,/m\.is_listed/);assert.doesNotMatch(sql,/security definer|grant all|grant delete|grant truncate|update public\.user_settings/i);
});
