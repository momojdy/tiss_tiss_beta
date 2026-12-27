/* Renders the exact embedded offline CBM document in desktop Chrome at mobile viewport sizes. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict'),{spawn,spawnSync}=require('node:child_process');
const args=process.argv.slice(2),value=flag=>args[args.indexOf(flag)+1];

const state=fs.mkdtempSync(path.join(os.tmpdir(),'konsoliss-cbm-browser-'));fs.chmodSync(state,0o700);
const report={classification:'NOT VERIFIED',scope:'Actual mobile-sized embedded HTML; not native iOS/Android WebView acceptance.',externalPageRequestsAllowed:false,externalRequestsBlocked:0,uncaughtErrors:[]};
let server,browser,connection,url,browserStderr='';
const pending=new Map();let sequence=0;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function cdp(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('Browser protocol timeout: '+method));},15000);pending.set(id,{resolve:result=>{clearTimeout(timer);resolve(result);},reject:error=>{clearTimeout(timer);reject(error);}});connection.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});}
async function main(){
 const {registerHooks}=require('node:module'),{pathToFileURL}=require('node:url');
 registerHooks({resolve(specifier,context,nextResolve){try{return nextResolve(specifier,context)}catch(error){if(specifier.startsWith('.')&&!specifier.endsWith('.ts'))return nextResolve(specifier+'.ts',context);throw error;}}});
 const base=path.resolve(__dirname,'../src/screens/Konsoliss');
 const {calculatorDocument}=await import(pathToFileURL(path.join(base,'cbm/document.ts')).href);
 const {konsolissLocaleDefaults}=await import(pathToFileURL(path.join(base,'cms/catalog.ts')).href);
 const light={bg:'#FFFBD4',tx:'#2B1210',mu:'#7a5a52',ac:'#A90E02',tint:'rgba(169,14,2,.1)',card:'#fff',bd:'rgba(169,14,2,.12)',gr:'#1E8E3E',inp:'#fff9c2'};
 const dark={bg:'#17100F',tx:'#FFFBD4',mu:'#BDB08C',ac:'#FF5B4A',tint:'rgba(255,251,212,.09)',card:'#241a18',bd:'rgba(255,251,212,.1)',gr:'#5FD38A',inp:'#241a18'};
 const pages={'/dark':calculatorDocument(dark,konsolissLocaleDefaults('en'),'en'),'/light':calculatorDocument(light,konsolissLocaleDefaults('fr'),'fr')};
 server=http.createServer((req,res)=>{const page=pages[req.url];res.writeHead(page?200:404,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(page||'');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));url='http://127.0.0.1:'+server.address().port;
 const origin=new URL(url).origin;
 const binary=process.env.KONSOLISS_BROWSER_BIN||['google-chrome','chromium','chromium-browser'].map(name=>spawnSync('which',[name],{encoding:'utf8'})).find(result=>result.status===0)?.stdout.trim();
 assert.ok(binary&&fs.existsSync(binary),'Install or select an existing Chrome/Chromium binary.');
 const browserEnv={...process.env};for(const key of ['EXPO_TOKEN','EAS_ACCESS_TOKEN','GITHUB_TOKEN','GH_TOKEN','SUPABASE_ACCESS_TOKEN','SUPABASE_DB_PASSWORD','SUPABASE_SERVICE_ROLE_KEY','DATABASE_URL','STRIPE_SECRET_KEY','STRIPE_TEST_SECRET_KEY','STRIPE_WEBHOOK_SECRET'])delete browserEnv[key];
 browser=spawn(binary,['--headless=new','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-sync','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+path.join(state,'profile'),'about:blank'],{env:browserEnv,stdio:['ignore','ignore','pipe'],detached:true});
 browser.stderr.on('data',chunk=>{browserStderr=(browserStderr+chunk.toString()).slice(-8192);});
 browser.on('error',error=>{report.browserError=error.code||'Launch failed';});
 const portFile=path.join(state,'profile','DevToolsActivePort');
 let endpointUrl;
 for(let attempt=0;attempt<300&&!endpointUrl;attempt++){
  assert.ok(browser.exitCode===null&&browser.signalCode===null&&!report.browserError,'The selected browser could not start ('+(browser.signalCode??browser.exitCode??report.browserError)+').');
  if(fs.existsSync(portFile)){
   const [port,endpoint]=fs.readFileSync(portFile,'utf8').trim().split('\n');
   if(/^\d+$/.test(port)&&/^\/devtools\/browser\/[a-z0-9-]+$/i.test(endpoint||''))endpointUrl='ws://127.0.0.1:'+port+endpoint;
  }
  // Chrome also reports its bound CDP socket on stderr. Some runner wrappers do
  // not retain DevToolsActivePort; accept only the explicitly bound loopback URL.
  endpointUrl??=browserStderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[a-z0-9-]+)/i)?.[1];
  if(!endpointUrl)await delay(100);
 }
 assert.ok(endpointUrl,'The browser did not expose its local test endpoint.');
 connection=new WebSocket(endpointUrl);
 await new Promise((resolve,reject)=>{connection.addEventListener('open',resolve,{once:true});connection.addEventListener('error',()=>reject(Error('Could not connect to the local browser.')),{once:true});});
 connection.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id){const request=pending.get(message.id);if(request){pending.delete(message.id);message.error?request.reject(Error(message.error.message)):request.resolve(message.result);}return;}
  if(message.method==='Runtime.exceptionThrown')report.uncaughtErrors.push((message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text||'Uncaught browser error').slice(0,500));
  if(message.method==='Fetch.requestPaused'){
   const request=message.params;let local=false;try{local=new URL(request.request.url).origin===origin;}catch{}
   if(!local)report.externalRequestsBlocked++;
   void cdp(local?'Fetch.continueRequest':'Fetch.failRequest',{requestId:request.requestId,...(!local?{errorReason:'BlockedByClient'}:{})},message.sessionId).catch(()=>{});
  }
 });
 const {targetId}=await cdp('Target.createTarget',{url:'about:blank'}),{sessionId}=await cdp('Target.attachToTarget',{targetId,flatten:true});
 await cdp('Runtime.enable',{},sessionId);await cdp('Page.enable',{},sessionId);await cdp('Network.enable',{},sessionId);
 await cdp('Network.setBlockedURLs',{urls:['wss://*']},sessionId);
 await cdp('Fetch.enable',{patterns:[{urlPattern:'http://*'},{urlPattern:'https://*'}]},sessionId);

 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"window.__messages=[];window.ReactNativeWebView={postMessage:m=>window.__messages.push(m)};"},sessionId);
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const wait=async(expression,label)=>{for(let n=0;n<180;n++){assert.equal(report.uncaughtErrors.length,0,report.uncaughtErrors.join('\n'));if(await evaluate(expression))return;await delay(150);}throw Error('Timed out: '+label);};
 const click=async selector=>{await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing control');el.scrollIntoView({block:'nearest',inline:'nearest'});el.click();})()`);};
 const read=id=>evaluate(`document.getElementById(${JSON.stringify(id)}).textContent`);
 const open=async(route,width,height)=>{await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true},sessionId);await cdp('Page.navigate',{url:url+route},sessionId);await wait("window.__messages?.includes('ready')&&location.pathname==="+JSON.stringify(route),'ready '+route);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'horizontal overflow');assert.equal(await evaluate('document.querySelector("#view").getBoundingClientRect().height>100'),true);};
 await open('/dark',390,745);
 await wait("Number(document.querySelector('#placed').textContent)>0",'automatic loading animation');
 assert.equal(await read('shipmentCount'),'0 items');
 const originalStage=await evaluate("JSON.stringify(document.querySelector('#view').getBoundingClientRect())");
 await click('#addToggle');await wait("!document.querySelector('#adder').hidden",'catalog');
 await click('#cats [data-k="All"]');
 assert.equal(await evaluate("document.querySelectorAll('#catalog [data-pid]').length"),173);
 await evaluate("document.querySelector('#q').value='leather handbag';document.querySelector('#q').dispatchEvent(new Event('input',{bubbles:true}));true");
 await click('#catalog [data-pid="handbag"]');
 await wait("document.querySelector('#placed').textContent==='1 of 1'",'first handbag');
 await click('#list .step > button:nth-of-type(2)');
 await wait("document.querySelector('#advice button')&&!document.querySelector('#advice button').disabled",'fit recommendation');
 await click('#advice button');
 await wait("document.querySelector('#placed').textContent==='2 of 2'",'recommended CBM');
 for(const id of ['front','side','top','v3d','zin','zout','explode','human','replay'])await click('#'+id);
 assert.equal(await evaluate("!document.querySelector('#humanlabel').hidden"),true);
 assert.equal(await read('explode'),'Packed view');
 await evaluate("document.querySelector('#lower').scrollTop=document.querySelector('#lower').scrollHeight;true");
 assert.equal(await evaluate("JSON.stringify(document.querySelector('#view').getBoundingClientRect())"),originalStage,'stage moved while lower content scrolled');
 await click('#closePreview');await wait("window.__messages.includes('close')",'native bridge close');
 await open('/light',320,600);
 assert.equal(await read('shipmentCount'),konsolissLocaleDefaults('fr')['calc.shipmentMany'].replace('{count}','0'));
 assert.equal(await read('humanlabel'),konsolissLocaleDefaults('fr')['calc.humanReference']);
 assert.equal(report.externalRequestsBlocked,0,'Calculator attempted external network access');
 assert.equal(report.uncaughtErrors.length,0,report.uncaughtErrors.join('\n'));
 report.classification='PASS';report.catalogProducts=173;report.mobileViewports=['390x745 dark','320x600 light'];console.log('PASS: real embedded CBM document, 173 products, offline, mixed demo, fit recommendation, view controls, sticky stage, French CMS copy.');
}
async function cleanup(){
 if(connection?.readyState===WebSocket.OPEN)await Promise.race([cdp('Browser.close').catch(()=>{}),delay(1500)]);
 for(const request of pending.values())request.reject(Error('Browser check ended.'));pending.clear();
 if(connection)connection.close();
 if(browser?.pid){
  const stopGroup=signal=>{try{process.kill(-browser.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}};
  stopGroup('SIGTERM');
  if(browser.exitCode===null)await Promise.race([new Promise(resolve=>browser.once('exit',resolve)),delay(3000)]);
  stopGroup('SIGKILL');
 }
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 fs.rmSync(state,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
main().catch(error=>{report.classification='FAIL';report.error=String(error.message).slice(0,1200);if(browser){report.browserExitCode=browser.exitCode;report.browserExitSignal=browser.signalCode;report.browserStartupDiagnostic=browserStderr.slice(-4000);}console.error(report.error);process.exitCode=1;}).finally(async()=>{try{await cleanup();}catch(error){report.classification='FAIL';report.cleanupError=String(error.message).slice(0,500);console.error(report.cleanupError);process.exitCode=1;}if(args.includes('--report'))fs.writeFileSync(value('--report'),JSON.stringify(report,null,2)+'\n');});

