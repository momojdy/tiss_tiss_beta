/* Runs the repository's real public CMS handler with local-only permissions.
 * The wrapper changes only its listener address. No response or database operation is mocked.
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{pathToFileURL}=require('node:url');
module.exports=async function({denoBin,state,env,base,serviceKey}){
 assert.equal(new URL(base).hostname,'127.0.0.1');
 const root=path.resolve(__dirname,'..'),wrapper=path.join(state,'cms-listener.ts'),source=path.join(root,'supabase/functions/wantiss-public-content/index.ts');
 fs.writeFileSync(wrapper,`const serve=Deno.serve;\n(Deno as any).serve=(handler:any)=>serve({hostname:'127.0.0.1',port:0,onListen:address=>console.log('GOODIES_LOCAL_EDGE_PORT:'+address.port)},handler);\nawait import(${JSON.stringify(pathToFileURL(source).href)});\n`,{mode:0o600});
 const log=fs.openSync(path.join(state,'cms-runtime.log'),'w',0o600);
 let child;
 try {
  // The npm Deno launcher forks the real binary and shares its stdout.
  // Use a private process group so shutdown also reaches the Deno child.
  child=spawn(denoBin,['run','--cached-only','--allow-read','--allow-env','--allow-net=127.0.0.1','--config',path.join(root,'supabase/functions/deno.json'),wrapper],{cwd:root,env:{...env,SUPABASE_URL:base,SUPABASE_SERVICE_ROLE_KEY:serviceKey},stdio:['ignore','pipe',log],detached:true});
 } finally {
  fs.closeSync(log);
 }
 let closed=false,stopping;
 const drained=new Promise(resolve=>child.once('close',()=>{closed=true;resolve(true);}));
 const waitForClose=()=>{
  let timer;
  return Promise.race([drained,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),2000);})])
   .finally(()=>clearTimeout(timer));
 };
 const signal=signalName=>{
  if(!child.pid)return;
  try{process.kill(-child.pid,signalName);}catch(error){if(error.code!=='ESRCH')throw error;}
 };
 const stop=()=>stopping??=(async()=>{
  if(closed)return;
  signal('SIGTERM');
  if(await waitForClose())return;
  signal('SIGKILL');
  assert.ok(await waitForClose(),'Local CMS runtime did not close its streams after shutdown.');
 })();

 let timer,onOutput,output='';
 try {
  const port=await new Promise((resolve,reject)=>{
   onOutput=data=>{
    output=(output+data).slice(-4096);
    const match=output.match(/GOODIES_LOCAL_EDGE_PORT:(\d+)/);
    if(match)resolve(Number(match[1]));
   };
   timer=setTimeout(()=>reject(Error('Local CMS runtime did not start; inspect its private runtime log.')),30000);
   child.stdout.on('data',onOutput);
   child.once('error',reject);
   child.once('exit',code=>reject(Error('Local CMS runtime exited during startup ('+code+').')));
  });
  return {stop,port};
 } catch(error) {
  await stop();
  throw error;
 } finally {
  clearTimeout(timer);
  child.stdout.off('data',onOutput);
  child.stdout.resume();
 }
};
