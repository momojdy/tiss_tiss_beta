/* Actual exported customer UI + real local Auth/PostgREST. No hosted request is allowed. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {createHash}=require('node:crypto');
const rejectBrowserTunnel=require('./reject-browser-tunnel.cjs');
const assert=require('node:assert/strict'),{spawn,spawnSync}=require('node:child_process');
module.exports=async({exportRoot,actors,base,anonKey,pg,scenario,report,redact,output,discovery})=>{
 const root=fs.realpathSync(exportRoot),state=fs.mkdtempSync(path.join(os.tmpdir(),'goodies-ui-'));fs.chmodSync(state,0o700);
 assert.ok(fs.existsSync(path.join(root,'index.html')),'Customer export must exist');
 assert.equal(new URL(base).hostname,'127.0.0.1','UI checks require the self-created local backend');
 const productionOrigin='https://ycbirmgppwavorwudlrv.supabase.co';
 const evidence=report.browser={classification:'NOT VERIFIED',scope:'Real exported web customer UI against synthetic local APIs; not installed/native acceptance',blockedExternalRequests:0,localBackendRequests:0,uncaughtErrors:[],failedBackendRequests:[],browserErrors:[],screens:[]};
 const walletGroup=process.env.WANTISS_BROWSER_CENSUS==='wallet-group',requests=[];
 if(discovery) evidence.discoveryFixture={scope:'Synthetic discovery RPC replies after local Auth. The product catalogue and market tables are real isolated services.',requests:discovery.requests};
 let server,denyProxy,browser,connection,sessionId,origin,savedCountGate;const pending=new Map();let sequence=0;
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 function cdp(method,params={},sid=sessionId){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('Browser operation timed out: '+method));},20000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});connection.send(JSON.stringify({id,method,params,...(sid?{sessionId:sid}:{})}));});}
 const evaluate=async(expression)=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error('Browser evaluation failed');return r.result?.value;};
 const text=()=>evaluate('document.body.innerText');
 const wait=async(predicate,message)=>{for(let i=0;i<100;i++){assert.equal(evidence.uncaughtErrors.length,0,'Uncaught browser error: '+evidence.uncaughtErrors.join(';'));if(await predicate())return;await delay(200);}throw Error(message+'; visible text: '+String(await text()).slice(-3000));};
 // Resolve and hit-test the real visible control after React updates and native-web modal animation.
 const selector=id=>'[data-testid='+JSON.stringify(id)+']';
 const visible=sel=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.closest('[aria-hidden="true"]'))return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&s.visibility!=='hidden'&&s.display!=='none';})()`);
 const scopeText=sel=>evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText||''`);
 const present=sel=>evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)}))`);
 async function press(label,scope='body'){
  let point=null,previous=null,stable=0;
  await wait(async()=>{
   point=await evaluate(`(()=>{const root=document.querySelector(${JSON.stringify(scope)});if(!root)return null;const label=${JSON.stringify(label)};const candidates=[...root.querySelectorAll('button,[role=button],[role=tab],[tabindex="0"],[data-testid]')].filter(e=>e.getAttribute('data-testid')===label||e.getAttribute('aria-label')===label||((e.matches('button,[role=button],[role=tab],[tabindex="0"]'))&&(e.innerText?.trim()===label||[...e.querySelectorAll('*')].some(c=>!c.children.length&&c.textContent?.trim()===label))));const rank=e=>e.getAttribute('data-testid')===label?0:e.getAttribute('aria-label')===label?1:2;candidates.sort((a,b)=>rank(a)-rank(b)||(a.innerText?.length||0)-(b.innerText?.length||0));for(const e of candidates){if(e.closest('[aria-hidden="true"]')||e.getAttribute('aria-disabled')==='true'||e.disabled)continue;let r=e.getBoundingClientRect();if(!r.width||!r.height)continue;let x=r.x+r.width/2,y=r.y+r.height/2;if(x<0||x>=innerWidth||y<0||y>=innerHeight){e.scrollIntoView({block:'center',inline:'center',behavior:'instant'});r=e.getBoundingClientRect();x=r.x+r.width/2;y=r.y+r.height/2;}if(x<0||x>=innerWidth||y<0||y>=innerHeight)continue;const hit=document.elementFromPoint(x,y);if(hit&&(hit===e||e.contains(hit)))return {x,y};}return null;})()`);
   if(!point){previous=null;stable=0;return false;}
   stable=previous&&Math.abs(previous.x-point.x)<1&&Math.abs(previous.y-point.y)<1?stable+1:0;
   previous=point;return stable>=2;
  },'Visible hittable control not found: '+label+' in '+scope).catch(async error=>{const diagnostic=await evaluate(`(()=>{const root=document.querySelector(${JSON.stringify(scope)});const label=${JSON.stringify(label)};const e=[...(root?.querySelectorAll('[data-testid],[aria-label]')||[])].find(n=>n.getAttribute('data-testid')===label||n.getAttribute('aria-label')===label);if(!e)return {missing:true};const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;const hit=document.elementFromPoint(x,y);const identify=n=>n?{tag:n.tagName,testID:n.closest('[data-testid]')?.getAttribute('data-testid')||null,role:n.getAttribute('role'),pointerEvents:getComputedStyle(n).pointerEvents,zIndex:getComputedStyle(n).zIndex}:null;return {rect:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:{width:innerWidth,height:innerHeight},hidden:!!e.closest('[aria-hidden="true"]'),target:identify(e),hit:identify(hit)};})()`);throw Error('pointer diagnostic: '+JSON.stringify(diagnostic)+'; '+error.message);});
  await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});await delay(50);await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 async function fill(sel,value){
  await wait(()=>visible(sel),'Input did not become visible: '+sel);
  await wait(()=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(hit!==e&&!e.contains(hit))return false;e.focus();return document.activeElement===e;})()`),'Input not focusable: '+sel);
  const selectAll={key:'a',code:'KeyA',modifiers:2,windowsVirtualKeyCode:65};
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',...selectAll});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',...selectAll});
  await cdp('Input.insertText',{text:value});
  await wait(()=>evaluate(`document.querySelector(${JSON.stringify(sel)})?.value===${JSON.stringify(value)}`),'Input did not retain typed value: '+sel);
 }

 try{
  server=http.createServer((req,res)=>{let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}if(file===root)file=path.join(root,'index.html');if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'};res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  // Also block uncaptured popups/workers at the browser's network boundary.
  denyProxy=http.createServer((_req,res)=>{evidence.blockedExternalRequests++;res.writeHead(403).end();});
  denyProxy.on('connect',(_req,socket)=>{evidence.blockedExternalRequests++;rejectBrowserTunnel(socket);});
  await new Promise(r=>denyProxy.listen(0,'127.0.0.1',r));
  const binary=process.env.GOODIES_BROWSER_BIN||['google-chrome','chromium','chromium-browser'].map(name=>spawnSync('which',[name],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();assert.ok(binary,'Chrome/Chromium is required');
  const browserEnv={...process.env};for(const k of Object.keys(browserEnv))if(/TOKEN|SECRET|PASSWORD|DATABASE_URL|SERVICE_ROLE/.test(k))delete browserEnv[k];
  browser=spawn(binary,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--proxy-server=http://127.0.0.1:'+denyProxy.address().port,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+path.join(state,'profile'),'about:blank'],{env:browserEnv,stdio:['ignore','ignore','pipe'],detached:true});
  let stderr='';browser.stderr.on('data',c=>stderr=(stderr+c).slice(-4096));
  let ws;const portFile=path.join(state,'profile','DevToolsActivePort');
  for(let i=0;i<300&&!ws;i++){
   assert.equal(browser.exitCode,null,'Browser exited before exposing its controller');
   if(fs.existsSync(portFile)){const [port,endpoint]=fs.readFileSync(portFile,'utf8').trim().split('\n');if(/^\d+$/.test(port)&&/^\/devtools\/browser\/[a-z0-9-]+$/i.test(endpoint||''))ws='ws://127.0.0.1:'+port+endpoint;}
   ws??=stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[a-z0-9-]+)/i)?.[1];if(!ws)await delay(100);
  }assert.ok(ws,'Browser local controller unavailable ('+browser.exitCode+'/'+browser.signalCode+'): '+stderr.slice(-1200));
  connection=new WebSocket(ws);await new Promise((resolve,reject)=>{connection.addEventListener('open',resolve,{once:true});connection.addEventListener('error',()=>reject(Error('Browser connection failed')),{once:true});});
  connection.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}return;}
   if(m.method==='Runtime.exceptionThrown')evidence.uncaughtErrors.push((m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).slice(0,500));
   if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')evidence.browserErrors.push(redact(m.params.args.map(a=>a.value??a.description??'').join(' ')).slice(0,700));
   if(m.method==='Fetch.requestPaused')void(async()=>{
    const p=m.params,u=new URL(p.request.url);
    if(u.origin===origin){await cdp('Fetch.continueRequest',{requestId:p.requestId},m.sessionId);return;}
    if(u.origin!==productionOrigin){evidence.blockedExternalRequests++;await cdp('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'},m.sessionId);return;}
    if(savedCountGate&&p.request.method==='HEAD'&&u.pathname==='/rest/v1/stayz_saved'){
     savedCountGate.requested=true;
     await savedCountGate.release;
    }
    // Fulfil from real local services. Never continue this request to production.
    evidence.localBackendRequests++;const headers={...p.request.headers,apikey:anonKey};delete headers.Host;delete headers.host;
    for(const key of Object.keys(headers))if(key.toLowerCase()==='authorization'&&headers[key].startsWith('Bearer sb_publishable_'))headers[key]='Bearer '+anonKey;
    let response;
    if(p.request.method==='OPTIONS')response=new Response(null,{status:204});
    else if(walletGroup&&u.pathname.startsWith('/rest/v1/')&&!['GET','HEAD'].includes(p.request.method))response=new Response(null,{status:405});
    else response=await discovery?.respond({url:u,method:p.request.method,headers,body:p.request.postData})??await fetch(base+u.pathname+u.search,{method:p.request.method,headers,...(['GET','HEAD'].includes(p.request.method)?{}:{body:p.request.postData}),redirect:'error',signal:AbortSignal.timeout(15000)});
    if(walletGroup)requests.push({method:p.request.method,path:u.pathname,status:response.status});
    if(response.status>=400)evidence.failedBackendRequests.push({method:p.request.method,path:u.pathname,status:response.status});
    const bytes=Buffer.from(await response.arrayBuffer()),responseHeaders=[...response.headers].filter(([k])=>!['content-encoding','content-length','access-control-allow-origin','access-control-allow-headers','access-control-allow-methods'].includes(k)).map(([name,value])=>({name,value}));
    if(p.request.method==='OPTIONS')responseHeaders.push({name:'access-control-allow-methods',value:'GET, HEAD, POST, PATCH, OPTIONS'});
    responseHeaders.push({name:'access-control-allow-origin',value:origin},{name:'access-control-allow-headers',value:'authorization,apikey,content-type,x-client-info,x-supabase-api-version,prefer,range,accept-profile,content-profile'});
    if(!response.headers.has('access-control-expose-headers'))responseHeaders.push({name:'access-control-expose-headers',value:'content-range'});
    await cdp('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:response.status,responseHeaders,body:bytes.toString('base64')},m.sessionId);
   })().catch(error=>{evidence.browserErrors.push(redact('Local request transport: '+error.message).slice(0,500));void cdp('Fetch.failRequest',{requestId:m.params.requestId,errorReason:'Failed'},m.sessionId).catch(()=>{});});
  });
  const target=await cdp('Target.createTarget',{url:'about:blank'},null);sessionId=(await cdp('Target.attachToTarget',{targetId:target.targetId,flatten:true},null)).sessionId;
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['wss://*','ws://ycbirmgppwavorwudlrv.supabase.co/*']});await cdp('Fetch.enable',{patterns:[{urlPattern:'*'}]});await cdp('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:1,mobile:true});
  // Match the isolated gesture acceptance environment: a mobile touch device from first page load.
  // Do not toggle device emulation between route transitions; RN Web responder state must see one consistent input modality.
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  if(walletGroup)await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const signInVisible=()=>visible('input[type=password]');
  async function signIn(actor){
   await wait(signInVisible,'Sign-in page did not mount');
   await fill('input[placeholder="Email"]',actor.email);
   await fill('input[type=password]',actor.password);
   await press('Sign in');
  }
  await cdp('Page.navigate',{url:origin});
  if(walletGroup){
   evidence.scope='Isolated Wallet group Expo entry using the app UI and signed-in synthetic Wallet and exchange rates';
   await require('./goodies-browser-wallet-group.cjs')({actors,pg,scenario,signIn,press,selector,visible,present,scopeText,evaluate,wait,captureEntry,evidence,requests});
   evidence.classification='PASS';
   return;
  }
  await scenario('Buyer-only account cannot enter Business Space through the exported sign-in form',async()=>{
   await wait(signInVisible,'Sign-in page did not mount');
   await press('B&P 2P');
   // This mode denial revokes every session for the account. Use a separate buyer
   // so the database recovery check can reuse the original checkout session.
   await signIn(actors.buyerModeDenied);
   await wait(async()=>(await text()).includes('This Wantiss account is not registered in B&P 2P mode yet.'),'Business mode did not deny the Buyer-only account');
   assert.ok(await signInVisible());
   const deniedSession=await actors.buyerModeDenied.sdk.auth.getUser();
   assert.equal(deniedSession.error?.name,'AuthSessionMissingError');
   const checkoutSession=await actors.customer.sdk.auth.getUser();
   assert.equal(checkoutSession.error,null);
   assert.equal(checkoutSession.data.user.id,actors.customer.id);
   await press('Buyer');
  });
  await scenario('Approved Goodies courier enters the courier screen and signs out through real local Auth',async()=>{
   await signIn(actors.otherCourier);
   await wait(async()=>{
    const body=await text();
    return body.includes('Goodies Courier')&&body.includes('My deliveries');
   },'Courier account did not reach the courier screen');
   if(report.courierBrowserFixture){
    await wait(async()=>(await text()).includes('No active delivery offers'),'An unrelated courier did not reach the empty assignment state');
    assert.ok(!(await text()).includes(report.courierBrowserFixture.orderCode));
    await captureEntry('Courier foreign empty');
   }
   await press('Sign out');
   await wait(signInVisible,'Courier sign-out did not return to sign-in');
   assert.ok(!(await text()).includes('My deliveries'));
   const courier=actors.otherCourier;
   const revoked=await courier.sdk.auth.getUser();
   assert.equal(revoked.error?.name,'AuthSessionMissingError','Sign-out must revoke the other session for this test courier');
   // Restore the independent SDK session that the later database recovery check uses.
   const restored=await courier.sdk.auth.signInWithPassword({email:courier.email,password:courier.password});
   assert.equal(restored.error,null);
   assert.equal(restored.data.user.id,courier.id);
   evidence.screens.push({name:'Goodies Courier',classification:'PASS',verified:['approved courier dispatch','delivery shell','sign out and session revocation']});
  });
  if(report.courierBrowserFixture)await scenario('The assigned courier accepts, picks up and completes the same delivery through the exported UI',async()=>{
   const {orderId,orderCode}=report.courierBrowserFixture;
   const courier=actors.courier;
   await signIn(courier);
   await wait(async()=>{
    const body=await text();
    return body.includes(orderCode)&&body.includes('Delivery offer')&&body.includes('Synthetic local address');
   },'The assigned delivery did not render with its correct address');
   await captureEntry('Courier owned offer');
   await press('Accept delivery');
   await wait(async()=>(await text()).includes('Delivery accepted'),'The accepted delivery state did not render');
   const assignmentStatus=()=>pg(`select status from public.goodies_delivery_assignments where order_id='${orderId}'`);
   assert.equal(assignmentStatus(),'accepted');
   await captureEntry('Courier accepted');
   await press('Sign out');
   assert.equal(await signInVisible(),false);
   assert.equal(assignmentStatus(),'accepted');
   await press('Picked up order');
   await wait(async()=>(await text()).includes('Mark delivered'),'The picked-up delivery state did not render');
   assert.equal(assignmentStatus(),'picked_up');
   await captureEntry('Courier picked up');
   await press('Mark delivered');
   await wait(async()=>(await text()).includes('No active delivery offers'),'Completion did not return to the empty list');
   assert.equal(assignmentStatus(),'delivered');
   assert.equal(pg(`select status from public.goodies_orders where id='${orderId}'`),'completed');
   await captureEntry('Courier completed');
   await press('Sign out');
   await wait(signInVisible,'The completed courier could not return to sign-in');
   const restored=await courier.sdk.auth.signInWithPassword({email:courier.email,password:courier.password});
   assert.equal(restored.error,null);
   assert.equal(restored.data.user.id,courier.id);
   evidence.screens.push({name:'Goodies Courier assignments',classification:'PASS',verified:['foreign assignment hidden','owned offer','accepted','picked up','delivered','completed order read-back','sign-out return']});
  });
  await scenario('Real exported customer login authenticates through the isolated local backend',async()=>{
   await signIn(actors.customer);
   await wait(async()=>!(await signInVisible()),'Customer login did not complete');
   assert.ok(evidence.localBackendRequests>0);
  });
  // V3 routes to the original screens. Exercise the actual authenticated export; fixture flag must be absent.
  const carouselHeight=()=>evaluate('document.querySelector(\'[data-testid="home-category-carousel"]\')?.getBoundingClientRect().height||0');
  async function settleCarousel(expanded){
   await wait(async()=>await carouselHeight()>0,'Main carousel not ready');
   const target=expanded?244:88,sel=selector('home-category-carousel'),diagnostics=[];
   for(let attempt=0;attempt<3;attempt++){
    if(Math.abs(await carouselHeight()-target)<2)return;
    // Return the actual scrollable Home body to its visible first row, never set the animated value.
    await evaluate(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})`);
    let point=null;
    await wait(async()=>{
     point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.closest('[aria-hidden="true"]'))return null;const r=e.getBoundingClientRect(),dx=${expanded?-125:125};for(const yOffset of [35,42,26]){const x=Math.floor(r.x+r.width*(dx<0?.75:.25)),y=Math.floor(r.y+yOffset),hit=document.elementFromPoint(x,y);if(x+dx>0&&x+dx<innerWidth&&y>0&&y<innerHeight&&hit&&e.contains(hit))return{x,y,dx,rect:{x:r.x,y:r.y,width:r.width,height:r.height},hit:hit.closest('[aria-label]')?.getAttribute('aria-label')||hit.tagName};}return null;})()`);
     return !!point;
    },'Carousel first row is not hittable');
    await delay(100);
    const initial=await carouselHeight();
    // Record touch delivery and measured animation progress in this isolated browser only.
    await evaluate(`(()=>{window.__phase4TouchTrace=[];const e=document.querySelector(${JSON.stringify(sel)});window.__phase4TouchCleanup?.();const trace=ev=>{if(window.__phase4TouchTrace.length<40)window.__phase4TouchTrace.push({type:ev.type,target:ev.target?.closest?.('[data-testid]')?.getAttribute('data-testid')||null,touches:ev.touches?.length,height:Math.round(e.getBoundingClientRect().height)});};const types=['touchstart','touchmove','touchend','touchcancel'];for(const type of types)document.addEventListener(type,trace,{capture:true,passive:true});window.__phase4TouchCleanup=()=>{for(const type of types)document.removeEventListener(type,trace,true);};})()`);
    const samples=[];
    await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y,id:1}]});
    for(let k=1;k<=12;k++){await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x+point.dx*k/12,y:point.y,id:1}]});await delay(35);if(k===4||k===8||k===12)samples.push(await carouselHeight());}
    await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(750);
    diagnostics.push({attempt:attempt+1,initial,point,samples,final:await carouselHeight(),events:await evaluate('(()=>{const events=window.__phase4TouchTrace||[];window.__phase4TouchCleanup?.();return events;})()')});
    if(Math.abs(await carouselHeight()-target)<2){(evidence.carousel??=[]).push({target,attempts:diagnostics});return;}
   }
   throw Error('Carousel did not settle to '+target+'; measured touch evidence: '+JSON.stringify(diagnostics));
  }
  const sourceState=(body,scope)=>wait(async()=>{const t=await scopeText(scope);return t.includes(body)||t.includes('You’re offline')||t.includes('Could not check connection')||t.includes('Couldn’t load');},'Explicit source state did not appear in '+scope);
  const opened=sel=>wait(()=>visible(sel),'Expected visible screen or panel: '+sel);
  const closed=sel=>wait(async()=>!(await visible(sel)),'Screen or panel did not close: '+sel);
  const activityHeader=selector('activity-compact-header');
  const selectedActivityTab=tab=>opened(selector(`activity-${tab}-tab`)+'[aria-selected="true"]');
  async function captureEntry(name){
   if(!output)return;
   fs.mkdirSync(output,{recursive:true,mode:0o700});
   const file=name.toLowerCase().replace(/[^a-z]+/g,'-')+'-entry.png';
   const {data}=await cdp('Page.captureScreenshot',{format:'png'});
   const png=Buffer.from(data,'base64');
   fs.writeFileSync(path.join(output,file),png,{mode:0o600});
   (evidence.captures??=[]).push({file,sha256:createHash('sha256').update(png).digest('hex')});
  }
  if (process.env.WANTISS_BROWSER_CENSUS === 'wallet-qr') {
   evidence.scope = 'Selected Buyer and Wallet QR browser cases against the real local backend';
   await press('Me');
   await verifyBuyerQr();
   evidence.classification='PASS';
   return;
  }
  const detailCheck = process.env.WANTISS_BROWSER_CENSUS === 'wallet-activity-detail';
  if (detailCheck || process.env.WANTISS_BROWSER_CENSUS === 'wallet-activity') {
   evidence.scope = 'Current Buyer Wallet activity and retry against real Auth and PostgREST';
   await verifyBuyerWalletActivity();
   if (detailCheck) await require('./wallet-activity-detail-local-browser.cjs')({ actors, pg, scenario, evidence, wait, text, press, captureEntry });
   evidence.classification='PASS';
   return;
  }
  await scenario('Buyer Prezo opens Waitlist, Orders and policies through the existing routes',async()=>{
   const carousel=selector('home-category-carousel');
   const help='input[placeholder="Search help topics"]';
   await settleCarousel(true);
   await press('Prezo',carousel);
   await press('Waitlist');
   await wait(async()=>(await text()).includes('No waitlist entries'),'Prezo did not open its Waitlist destination');
   await press('Orders');
   await wait(async()=>(await text()).includes('No orders yet'),'Prezo did not open its distinct Orders destination');
   await press('Profile');
   await wait(async()=>(await text()).includes('Profile unavailable'),'Prezo did not show its unavailable profile state');
   evidence.prezoProfileScroll=await evaluate(`(()=>{
    const control=document.querySelector('[aria-label="Help and policies"]');
    if(!control)return null;
    const before=control.getBoundingClientRect().top;
    control.scrollIntoView({block:'center',behavior:'instant'});
    return {before,after:control.getBoundingClientRect().top};
   })()`);
   await press('Help and policies');
   await opened(help);
   await press('Terms and policies');
   await wait(async()=>(await text()).includes('Policy text isn’t available yet'),'Prezo did not open its policy destination');
   await captureEntry('Prezo policy unavailable');
   await press('Go back');
   await opened(help);
   await press('Go back');
   await wait(async()=>(await text()).includes('Profile unavailable'),'Prezo Help did not return to Profile');
   await press('Home');
   await press('Exit Prezo');
   await opened(carousel);
   evidence.screens.push({name:'Prezo tabs and policy',classification:'PASS',verified:['distinct Waitlist and Orders renderers','truthful unavailable profile and policy states','Policy to Help to Profile return','return to Buyer Home']});
  });
  await scenario('Buyer Glowz opens its dock destinations and restores the booking and profile origins',async()=>{
   const carousel=selector('home-category-carousel');
   const search='input[placeholder="Service, salon or area"]';
   const completed='[aria-label="Booking GLZ-4702, Completed"]';
   await settleCarousel(true);
   await press('Glowz',carousel);
   await press('Explore');
   await fill(search,'wp02 no matching service');
   await wait(async()=>(await text()).includes('Nothing matches yet'),'Glowz Explore did not display the empty search state');
   await press('Clear filters');
   await wait(async()=>(await text()).includes('Maison Kulay Salon')&&!(await text()).includes('Nothing matches yet'),'Glowz did not restore the sample catalogue');
   await press('Back');
   await press('Bookings');
   await opened('[aria-label="Booking GLZ-4821, Confirmed"]');
   await press('Completed');
   await opened(completed);
   await press('Booking GLZ-4702, Completed');
   await wait(async()=>{
    const content=await text();
    return content.includes('Booking GLZ-4702')&&content.includes('Hydrating facial')&&content.includes('No payment taken');
   },'Glowz did not open the completed sample with its no-payment receipt');
   await captureEntry('Glowz completed demo booking');
   await press('Back');
   await opened(completed);
   await press('Favorites');
   await wait(async()=>(await text()).includes('Professionals')&&(await text()).includes('Maison Kulay Salon'),'Glowz did not open its saved sample providers');
   await press('Profile');
   const demoProfile=()=>evaluate("[...document.querySelectorAll('[role=heading]')].some(element=>element.textContent==='Maya Reyes'&&!element.closest('[aria-hidden=\"true\"]'))");
   await wait(async()=>await demoProfile()&&(await text()).includes('Reset local data'),'Glowz did not show its local profile');
   await press('Notifications');
   await wait(async()=>(await text()).includes('Booking confirmed'),'Glowz did not open the demo notifications');
   await press('Back');
   await wait(demoProfile,'Glowz Notifications did not return to Profile');
   await press('Back');
   await press('Back to Wantiss Home');
   await opened(carousel);
   evidence.screens.push({name:'Glowz dock and local records',classification:'PASS',verified:['Explore empty and clear states','completed booking and return','saved providers','demo Profile and Notifications return','return to Buyer Home']});
  });
  await scenario('Buyer Saved keeps collection controls in place when the Stayz count arrives',async()=>{
   const carousel=selector('home-category-carousel');
   const stayz='[aria-label="Open Stayz"]';
   const order=()=>evaluate(`Array.from(document.querySelectorAll('[aria-label]')).map(element=>element.getAttribute('aria-label')).filter(label=>['Open Flyz','Open Gatherz','Open Frenzies','Open Stayz'].includes(label))`);
   pg(`create table public.stayz_saved(user_id uuid,listing_id uuid);
       alter table public.stayz_saved enable row level security;
       grant select on public.stayz_saved to authenticated;
       create policy local_stayz_saved_account on public.stayz_saved for select to authenticated using (user_id=auth.uid());
       notify pgrst,'reload schema';`);
   let releaseCount;
   const gate={requested:false,release:new Promise(resolve=>{releaseCount=resolve;})};
   savedCountGate=gate;
   try{
    await settleCarousel(false);
    await press('Goodies',carousel);
    await press('Open Goodies quick menu');
    await press('Saved');
    await wait(()=>gate.requested,'The account-owned Stayz count was not requested');
    await opened(stayz);
    const before=await order();
    assert.deepEqual(before,['Open Flyz','Open Gatherz','Open Frenzies','Open Stayz']);
    releaseCount();
    await wait(async()=>(await scopeText(stayz)).includes('0 saved'),'The isolated count did not render zero');
    const after=await order();
    evidence.savedCollectionOrder={before,after};
    assert.deepEqual(after,before,'The saved count must not move the feature controls');
    await captureEntry('Buyer Saved stable feature controls');
    await press('Back');
    await wait(async()=>(await text()).includes('Groceries'),'Saved did not return to Goodies Home');
    await press('Back');
    await opened(carousel);
   }finally{
    releaseCount();
    savedCountGate=undefined;
    pg(`drop table public.stayz_saved; notify pgrst,'reload schema';`);
   }
  });
  for(const [id,name,expanded,body] of [
   ['services','Services',false,'Live services, requests and job applications are not available yet.'],
   ['habita','Habita',true,'Live property listings, map results and visit requests are not available yet.'],
   ['rideza','Rideza',true,'Live vehicles, parts, rentals and bookings are not available yet.'],
   ['bidz','Bidz',true,'Live auctions, bidding, purchases and auction timers are not available yet.']
  ])await scenario('Real exported customer '+name+' original homepage, fixture-free source state and safe back',async()=>{
   await settleCarousel(expanded);await press(name,selector('home-category-carousel'));
   const root=selector(id+'-home-root'),panel=selector(id+'-panel'),input=selector(id+'-search-input');
   await opened(root);await sourceState(body,root);
   assert.equal(await present(selector('frenzies-demo-challenge-banner')),false,name+' must not be covered by the global demo banner');
   const before=await scopeText(root);assert.doesNotMatch(before,/Design preview|Development preview|Sample provider|Jean M\. Pierre|Toyota RAV4|Fictional auctions/i);
   await opened(selector(id+'-bottom-nav'));
   if(id==='services'||id==='rideza'){
    await press(id==='services'?'services-search':'rideza-text-search',root);
    await opened(panel);await fill(input,'test');await sourceState(body,panel);
    await press(id+'-panel-close',panel);await closed(panel);
   }else{
    await fill(input,'test');await sourceState(body,id==='habita'?selector('habita-data-state'):root);
    if(id==='bidz'){await wait(async()=>(await scopeText(root)).includes('Search results'),'Bidz search did not enter Browse');await press('bidz-back',root);await wait(()=>evaluate(`document.querySelector(${JSON.stringify(input)})?.value===''`),'Bidz search did not reset to Home');await opened(root);}
   }
   await press(id+'-quick-menu',root);
   await press(id+'-menu-business');
   await opened(panel);await wait(async()=>(await scopeText(panel)).includes('Business Space'),name+' business action did not open its own notice');await sourceState(body,panel);
   assert.ok(await present(root),name+' vendor action must not leave the original feature');
   await press(id==='habita'?'Close':id+'-panel-close',panel);await closed(panel);
   await press(id+'-back',root);await wait(async()=>!(await present(root))&&await carouselHeight()>0,name+' did not return to Home');
   evidence.screens.push({name:name+' original homepage',classification:'PASS',verified:['original route','unavailable source','typed search','business action denied','back']});
  });
  await settleCarousel(false);
  await scenario('Buyer Home opens the actual Stayz guest route and restores Home on return',async()=>{
   await press('Stays',selector('home-category-carousel'));
   await wait(async()=>(await text()).includes('Find your kind of stay'),'Stayz did not open its guest Home');
   await captureEntry('Stayz');
   await press('Back');
   await wait(async()=>await carouselHeight()>0&&!(await text()).includes('Find your kind of stay'),'Stayz did not return to the Buyer Home');
   evidence.screens.push({name:'Stayz guest entry',classification:'PASS',verified:['Home feature registry gate','Stayz guest Home','return to Buyer Home']});
  });
  for (const [feature, expanded, heading, back] of [
   ['Flyz', true, 'Search flights', 'Back to Wantiss'],
   ['Woulib', false, 'Woulib', 'Back to Wantiss'],
   ['Konsoliss', false, 'CBM Calculator', 'Back'],
   ['Arts & Lits', true, 'Artrium', 'Back to Wantiss'],
   ['Gatherz', true, 'gatherz.', 'Back'],
   ['Glowz', true, 'glowz.', 'Back to Wantiss Home'],
   ['Prezo', true, 'Group buying', 'Exit Prezo'],
   ['Frenzies', true, 'Frenzies', 'Go back'],
  ]) await scenario('Buyer Home opens '+feature+' and the accessible Back action restores Home', async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(expanded);
   await press(feature,carousel);
   await closed(carousel);
   await wait(async()=>(await text()).includes(heading),feature+' destination did not appear');
   assert.equal(await present(selector('frenzies-demo-challenge-banner')),false,feature+' must not show a development-only challenge banner');
   await captureEntry(feature);
   await press(back);
   await opened(carousel);
   evidence.screens.push({name:feature+' entry',classification:'PASS',verified:['Home feature registry gate','feature Home','accessible return to Buyer Home']});
  });
  await scenario('Buyer Woulib Find and Offer restore the existing feature Home',async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(false);
   await press('Woulib',carousel);
   await press('Share a ride');
   await wait(async()=>(await text()).includes('Where to?'),'Woulib search did not show destination selection');
   await press('Airport');
   await wait(async()=>(await text()).includes('Choose a ride')&&(await text()).includes('Airport'),'Woulib did not carry the selected destination into the vehicle list');
   await captureEntry('Woulib vehicle selection');
   await press('Back');
   await wait(async()=>(await text()).includes('Where to?'),'Vehicle selection did not return to destinations');
   await press('Back');
   await wait(async()=>(await text()).includes('Offer a Ride'),'Destination selection did not return to Woulib Home');
   await press('Offer a Ride');
   await wait(async()=>(await text()).includes('Share your trip and let others book a seat.'),'Offer form did not open');
   await press('Current location');
   await wait(async()=>(await text()).includes('Pickup and destination must be different.'),'Offer form did not reject equal endpoints');
   assert.ok(await evaluate(`Array.from(document.querySelectorAll('[aria-disabled="true"]')).some(button=>button.innerText.includes('Publish ride'))`));
   await captureEntry('Woulib offer invalid endpoints');
   await press('Back');
   await wait(async()=>(await text()).includes('Offer a Ride'),'Offer form did not return to Woulib Home');
   await press('Back to Wantiss');
   await opened(carousel);
   evidence.screens.push({name:'Woulib Find and Offer',classification:'PASS',verified:['destination selection','vehicle selection','invalid offer disabled','return through Woulib Home']});
  });
  await scenario('Buyer Gatherz opens the same demo pass from Tickets and its group',async()=>{
   const carousel=selector('home-category-carousel');
   const pass='VIP ticket for Rooftop Jazz Night. Exclusive';
   const credential='GZ-VIP-A1';
   await settleCarousel(true);
   await press('Gatherz',carousel);
   await press('My Tickets');
   await press(pass);
   await wait(async()=>(await text()).includes(credential),'Gatherz did not open the selected demo ticket');
   await press('Show entry QR code');
   await wait(async()=>(await text()).includes('Close QR'),'Gatherz did not render the entry QR');
   await press('Close scan mode');
   await press('Order');
   await wait(async()=>(await text()).includes('Group Tickets')&&(await text()).includes('Admission reference: a1'),'Gatherz did not show the matching ticket group');
   await press('View pass');
   await wait(async()=>(await text()).includes(credential),'The group did not reopen the selected pass');
   await captureEntry('Gatherz demo ticket details');
   await press('Back');
   await wait(async()=>(await text()).includes('Group Tickets'),'Gatherz pass did not return to its group');
   await fill('input[placeholder="Attendee name"]','Census attendee');
   await press('Save attendee');
   await wait(async()=>(await text()).includes('Holder: Census attendee'),'The demo account did not save the attendee');
   await press('Back');
   await wait(async()=>(await text()).includes(credential),'Gatherz group did not return to its pass');
   await press('Back');
   await wait(async()=>(await text()).includes('Upcoming · 4')&&!(await text()).includes('Ticket Details'),'Gatherz pass did not return to My Tickets');
   await press('Demo');
   await press('Jamie');
   await press('My Tickets');
   await press(pass);
   await press('Order');
   await wait(async()=>(await text()).includes('Group Tickets')&&(await text()).includes('Holder: Not assigned'),'The second demo account did not show its own fixture state');
   assert.ok(!(await text()).includes('Census attendee'));
   await press('Back');
   await press('Back');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Gatherz demo pass',classification:'PASS',verified:['Tickets entry','entry QR display and close','group pass entry','both back paths','independent demo account state']});
  });
  await scenario('Buyer Gatherz restores the Past tickets tab after opening a pass',async()=>{
   const carousel=selector('home-category-carousel');
   const pass='General ticket for Block Party Reunion. Checked in';
   await settleCarousel(true);
   await press('Gatherz',carousel);
   await press('My Tickets');
   await press('Past · 1');
   await press(pass);
   await wait(async()=>(await text()).includes('GZ-GEN-A5'),'Gatherz did not open the past ticket');
   await press('Back');
   await wait(async()=>(await text()).includes('Block Party Reunion')&&!(await text()).includes('Ticket Details'),'Back did not restore the Past ticket list');
   await press(pass);
   await wait(async()=>(await text()).includes('GZ-GEN-A5'),'The restored past ticket did not reopen');
   await press('Back');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Gatherz Past ticket state',classification:'PASS',verified:['Past detail','return to the same tab','reopen the restored ticket']});
  });
  for(const [feature,expanded,root,menu,back] of [
   ['Services',false,'services-home-root','services-quick-menu','services-back'],
   ['Habita',true,'habita-home-root','habita-quick-menu','habita-back'],
   ['Rideza',true,'rideza-home-root','rideza-quick-menu','rideza-back'],
   ['Bidz',true,'bidz-home-root','bidz-quick-menu','bidz-back'],
   ['Arts & Lits',true,'arts-lits-home-scroll','arts-lits-floating-quick-menu','Back to Wantiss'],
  ])await scenario('Buyer '+feature+' Help and Feedback share the form and restore their feature',async()=>{
   const carousel=selector('home-category-carousel');
   const subject='input[placeholder="What do you need help with?"]';
   await settleCarousel(expanded);
   await press(feature,carousel);
   await opened(selector(root));
   for(const [entry,expected] of [['Help Center',feature+' — '],['Feedback',feature+' feedback']]){
    await press(menu);
    await press(entry);
    await opened(subject);
    assert.equal(await evaluate(`document.querySelector(${JSON.stringify(subject)}).value`),expected);
    await press('Back');
    await opened(selector(root));
    await closed(subject);
   }
   await press(back);
   await opened(carousel);
   evidence.screens.push({name:feature+' support aliases',classification:'PASS',verified:['Help subject','Feedback subject','both returns to existing feature','return to Buyer Home']});
  });
  await scenario('Konsoliss Sourcing+ opens a support entry and returns to Konsoliss',async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(false);
   await press('Konsoliss',carousel);
   await wait(async()=>(await text()).includes('CBM Calculator'),'Konsoliss destination did not appear');
   await press('Sourcing+');
   await wait(async()=>(await text()).includes('A support ticket does not place an order or charge your account.'),'Expected the Sourcing+ support entry');
   await captureEntry('Konsoliss sourcing support');
   await press('Back');
   await wait(async()=>!(await text()).includes('Sourcing request')&&(await text()).includes('CBM Calculator'),'Sourcing+ did not return to Konsoliss');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Konsoliss Sourcing+ support',classification:'PASS',verified:['Sourcing+ support entry','no order or charge copy','return to Konsoliss and Buyer Home']});
  });
  for (const [feature, expanded] of [['Globiz', false], ['Streamz', true], ['Top Up', true], ['Deals', true], ['Lutz', true]]) {
   await scenario('Buyer Home explains '+feature+' is unavailable and keeps the user on Home', async()=>{
    const carousel=selector('home-category-carousel');
    const notice=selector('home-feature-shortcut-notice');
    await settleCarousel(expanded);
    await press(feature,carousel);
    await opened(notice);
    const copy=await scopeText(notice);
    assert.ok(copy.includes(feature));
    assert.ok(copy.includes('This feature is unavailable right now.'));
    await press('home-feature-shortcut-close',notice);
    await closed(notice);
    await opened(carousel);
    evidence.screens.push({name:feature+' unavailable entry',classification:'PASS',verified:['unavailable notice','notice dismissal','Buyer Home retained']});
   });
  }
  await settleCarousel(false);
  await scenario('Buyer Home opens Goodies and its Back action restores Home', async()=>{
   const carousel=selector('home-category-carousel');
   await press('Goodies',carousel);
   await closed(carousel);
   await wait(async()=>(await text()).includes('Groceries')&&(await text()).includes('Drugstore'),'Goodies did not open');
   await captureEntry('Goodies');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Goodies home',classification:'PASS',verified:['Home feature registry gate','Goodies Home','return to Buyer Home']});
  });
  await scenario('Restricted Buyer opens their existing Goodies orders and returns to Wantiss Home', async()=>{
   const carousel=selector('home-category-carousel');
   const notice=selector('goodies-shortcut-notice');
   const {customer,otherCustomer,superAdmin}=actors;
   const reason='Synthetic WP-02 history route';
   pg(`insert into public.wantiss_admin_account_restrictions(target_user_id, kind, scope, reason, starts_at, ends_at, created_by)
       values ('${customer.id}', 'Suspension', 'GoodiesCustomer', '${reason}', now() - interval '1 minute', now() + interval '1 hour', '${superAdmin.id}')`);
   try{
    const access=await customer.sdk.rpc('get_my_goodies_access_status');
    assert.equal(access.error,null);
    assert.equal(access.data[0].status,'suspended');
    const pickup=report.confirmedOrderIds.pickup;
    const order=await customer.sdk.from('goodies_orders').select('order_code').eq('id',pickup).single();
    assert.equal(order.error,null);
    const foreign=await otherCustomer.sdk.from('goodies_orders').select('id').eq('id',pickup);
    assert.equal(foreign.error,null);
    assert.deepEqual(foreign.data,[]);
    await settleCarousel(false);
    await press('Goodies',carousel);
    await opened(notice);
    await wait(async()=>(await scopeText(notice)).includes('Your existing orders remain available.'),'Expected the restricted Goodies history notice');
    await press('goodies-shortcut-history',notice);
    await closed(carousel);
    await wait(async()=>(await text()).includes('Your orders'),'Goodies history did not open');
    await press('Past');
    await wait(async()=>(await text()).includes(order.data.order_code),'The restricted Buyer could not see their completed order');
    await captureEntry('Goodies order history');
    await press('Back');
    await opened(carousel);
    evidence.screens.push({name:'Restricted Goodies history',classification:'PASS',verified:['restricted entry notice','completed order under real ownership policy','return to Buyer Home']});
   }finally{
    pg(`delete from public.wantiss_admin_account_restrictions where target_user_id='${customer.id}' and reason='${reason}'`);
   }
  });
  if(discovery){
   const carousel=selector('home-category-carousel');
   for(const surface of ['For you','Search']) await scenario(surface+' resolves a Goodies fixture to the original catalogue product',async()=>{
    if(surface==='For you') await press('For you');
    else{
     await fill(selector('home-search-input'),discovery.query);
     await press('home-search-submit');
    }
    await press(discovery.card);
    await closed(carousel);
    await wait(async()=>(await text()).includes('Synthetic test product'),'Original product details did not load from the isolated catalogue');
    assert.ok(discovery.requests.includes(surface==='Search'?'wantiss_goodies_search_route_v1':'wantiss_goodies_discovery_route_v1'));
    await captureEntry('Goodies '+surface+' product');
    await press('Back');
    await wait(async()=>(await text()).includes('Groceries'),'Product Back did not restore Goodies Home');
    await press('Back');
    await opened(carousel);
    evidence.screens.push({name:surface+' Goodies fixture',classification:'PASS',verified:['fixture discovery result and revalidation','real isolated catalogue product','return through Goodies Home']});
   });
   await scenario('For you resolves the Goodies merchant fixture to the original store',async()=>{
    await press('For you');
    await press(discovery.merchantCard);
    await closed(carousel);
    await wait(()=>visible('[aria-label="Share store"]'),'Original store and its controls did not load');
    await captureEntry('Goodies For you store');
    await press('Back');
    await wait(async()=>(await text()).includes('Groceries'),'Store Back did not restore Goodies Home');
    await press('Back');
    await opened(carousel);
    evidence.screens.push({name:'Goodies merchant fixture',classification:'PASS',verified:['merchant card','original store','return through Goodies Home']});
   });
   await scenario('Goodies rejects a discovery card when fresh route validation denies it',async()=>{
    await press('For you');
    discovery.rejectProduct();
    await press(discovery.card);
    await closed(carousel);
    await wait(async()=>(await text()).includes('This product is unavailable.'),'Expected the stale result notice');
    assert.ok(!(await text()).includes('Synthetic test product'));
    await press('Back');
    await opened(carousel);
    evidence.screens.push({name:'Goodies rejected discovery route',classification:'PASS',verified:['fresh resolution denial','product details stay closed','return to Buyer Home']});
   });
  }
  await scenario('Buyer My Activity opens an owned Goodies alert and returns to Notifications',async()=>{
   const {customer,otherCustomer}=actors;
   const title='Synthetic Buyer order notification';
   const foreignTitle='Synthetic foreign order notification';
   pg(`alter table public.notifications enable row level security;
       grant select, update on public.notifications to authenticated;
       create policy local_notification_read_own on public.notifications for select to authenticated using (user_id = auth.uid());
       create policy local_notification_update_own on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
       insert into public.notifications(user_id,title,read,feature_name,notification_type,destination) values
         ('${customer.id}', '${title}', false, 'goodies', 'general', 'goodies/orders'),
         ('${otherCustomer.id}', '${foreignTitle}', false, 'goodies', 'general', 'goodies/orders');`);
   const target=await customer.sdk.from('notifications').select('id,read,vendor_id').eq('title',title).single();
   assert.equal(target.error,null);
   assert.ok(target.data.vendor_id,'Exercise legacy generated vendor_id on a buyer alert');
   assert.equal(target.data.read,false);
   const foreign=await otherCustomer.sdk.from('notifications').select('id').eq('title',title);
   assert.equal(foreign.error,null);
   assert.deepEqual(foreign.data,[]);
   const carousel=selector('home-category-carousel');
   await press('Messages');
   await closed(carousel);
   await opened(activityHeader);
   await selectedActivityTab('messages');
   await press('activity-notifications-tab');
   await selectedActivityTab('notifications');
   await wait(async()=>(await text()).includes(title),'Expected the owned notification in My Activity');
   assert.ok(!(await text()).includes(foreignTitle));
   await press(title);
   await wait(async()=>(await text()).includes('Your orders'),'Order notification did not open Goodies Order History');
   await press('Back');
   await selectedActivityTab('notifications');
   await wait(async()=>(await text()).includes(title),'Order History did not restore the originating notification');
   const readBack=await customer.sdk.from('notifications').select('read').eq('id',target.data.id).single();
   assert.equal(readBack.error,null);
   assert.equal(readBack.data.read,true);
   await captureEntry('Buyer notification return');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Buyer notification return',classification:'PASS',verified:['owned alert only','read status persisted','Order History','originating Notifications tab restored']});
  });
  await scenario('Saved Goodies shortcuts return to the Buyer collection and its source feature',async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(false);
   await press('Goodies',carousel);
   await closed(carousel);
   await press('Open Goodies quick menu');
   await press('Saved');
   await wait(async()=>(await text()).includes('YOUR COLLECTION'),'Saved did not open from the Goodies menu');
   for(const [control,heading] of [['Favorite stores','Your favorites'],['Saved food & drinks','Your favorites'],['Saved offers','Coupons and offers']]){
    await press(control);
    await wait(async()=>(await text()).includes(heading),'Original Goodies destination did not open for '+control);
    await press('Back');
    await wait(async()=>(await text()).includes('YOUR COLLECTION'),control+' did not return to Saved');
   }
   await captureEntry('Buyer Saved return');
   await press('Back');
   await wait(async()=>(await text()).includes('Groceries'),'Saved did not restore Goodies Home');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Buyer Saved return',classification:'PASS',verified:['Goodies menu to Buyer Saved','stores, items and offers','return to collection and source']});
  });
  await scenario('Goodies standalone Notifications restores its origin after Order History',async()=>{
   const carousel=selector('home-category-carousel');
   const title='Synthetic Buyer order notification';
   await settleCarousel(false);
   await press('Goodies',carousel);
   await closed(carousel);
   await press('Open Goodies quick menu');
   await press('Notifications');
   await wait(async()=>(await text()).includes(title)&&!(await visible(activityHeader)),'Standalone Notifications did not open from Goodies');
   await press(title);
   await wait(async()=>(await text()).includes('Your orders'),'Standalone notification did not open Order History');
   await press('Back');
   await wait(async()=>(await text()).includes(title)&&!(await visible(activityHeader)),'History did not restore standalone Notifications');
   await captureEntry('Buyer standalone notifications');
   await press('Back');
   await wait(async()=>(await text()).includes('Groceries'),'Standalone Notifications did not return to Goodies');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Buyer standalone Notifications',classification:'PASS',verified:['Goodies entry','Order History','standalone Notifications and Goodies return']});
  });
  await scenario('Buyer notification opens only its conversation and restores the originating tab',async()=>{
   const {customer,otherCustomer,vendor}=actors;
   const ownedTitle='Synthetic Buyer conversation';
   const foreignTitle='Synthetic foreign conversation';
   const noticeTitle='Synthetic conversation notification';
   const body='Synthetic Buyer message from the isolated test';
   const owned=pg(`insert into public.conversations(title, participant_ids, feature)
     values ('${ownedTitle}', array['${customer.id}'::uuid,'${vendor.id}'::uuid], 'general') returning id`);
   const foreign=pg(`insert into public.conversations(title, participant_ids, feature)
     values ('${foreignTitle}', array['${otherCustomer.id}'::uuid,'${vendor.id}'::uuid], 'general') returning id`);
   // The local Goodies fixture predates the quote fields. Use the production v2
   // wrapper verbatim over an isolated, RLS-scoped legacy read fixture.
   const quoteMigration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261221151725_wantiss_message_quotes_recall_service_satisfaction.sql'),'utf8');
   const secureV2=quoteMigration.match(/create function public\.wantiss_secure_messages_v2\([\s\S]*?grant execute on function public\.wantiss_secure_messages_v2\(uuid\) to authenticated;/)?.[0];
   assert.ok(secureV2,'Production history wrapper is required');
   pg(`alter table public.conversations enable row level security;
       alter table public.messages enable row level security;
       grant select on public.conversations, public.messages to authenticated;
       create policy local_census_conversation_member on public.conversations for select to authenticated using (auth.uid() = any(participant_ids));
       create policy local_census_message_member on public.messages for select to authenticated using (exists (select 1 from public.conversations c where c.id = conversation_id));
       create function public.wantiss_secure_messages(p_conversation_id uuid) returns setof public.messages
       language sql stable security invoker set search_path = '' as $fn$
       select * from public.messages where conversation_id = p_conversation_id order by created_at
       $fn$;
       revoke execute on function public.wantiss_secure_messages(uuid) from public, anon;
       grant execute on function public.wantiss_secure_messages(uuid) to authenticated;
       alter table public.messages add column reply_to_id uuid,add column recalled_at timestamptz;
       ${secureV2}
       insert into public.messages(conversation_id,sender_id,body,read_at) values
         ('${owned}','${vendor.id}','${body}',now()), ('${foreign}','${vendor.id}','Synthetic foreign message',now());
       insert into public.notifications(user_id,title,read,feature_name,notification_type,destination,metadata) values
         ('${customer.id}','${noticeTitle}',true,'general','general','messages',jsonb_build_object('conversation_id','${owned}'));
       notify pgrst,'reload schema';`);
   let messages;
   for(let attempt=0;attempt<40;attempt++){
    messages=await customer.sdk.rpc('wantiss_secure_messages_v2',{p_conversation_id:owned});
    if(!messages.error)break;
    await delay(100);
   }
   assert.equal(messages.error,null);
   assert.deepEqual(messages.data.map(item=>item.body),[body]);
   const foreignMessages=await otherCustomer.sdk.rpc('wantiss_secure_messages_v2',{p_conversation_id:owned});
   assert.equal(foreignMessages.error,null);
   assert.deepEqual(foreignMessages.data,[]);
   await press('Messages');
   await opened(activityHeader);
   await selectedActivityTab('messages');
   await wait(async()=>(await text()).includes(ownedTitle),'Owned conversation row did not load');
   assert.ok(!(await text()).includes(foreignTitle));
   await press('activity-notifications-tab');
   await selectedActivityTab('notifications');
   await press(noticeTitle);
   await wait(async()=>(await text()).includes(body)&&!(await text()).includes('Synthetic foreign message'),'The notification did not open its conversation');
   await captureEntry('Buyer conversation notification');
   await press('Go back');
   await wait(async()=>(await text()).includes(ownedTitle)&&!(await visible(activityHeader)),'Conversation did not return to the standalone Messages list');
   await press('Back');
   await selectedActivityTab('notifications');
   await wait(async()=>(await text()).includes(noticeTitle),'Messages did not restore the originating notification');
   await press('Back');
   await opened(selector('home-category-carousel'));
   evidence.screens.push({name:'Buyer notification conversation',classification:'PASS',verified:['own conversation body','foreign membership denied','Messages list and originating tab return']});
  });
  await scenario('Buyer Saved opens the Stayz Saved tab and returns to the collection',async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(false);
   await press('Goodies',carousel);
   await closed(carousel);
   await press('Open Goodies quick menu');
   await press('Saved');
   await wait(async()=>(await text()).includes('YOUR COLLECTION'),'Saved did not open from the Goodies menu');
   await press('Open Stayz');
   await wait(async()=>(await text()).includes('Nothing saved yet')&&(await text()).includes('Find a stay'),'Stayz did not open its Saved tab');
   await captureEntry('Stayz Saved collection');
   await press('Back');
   await wait(async()=>(await text()).includes('YOUR COLLECTION'),'Stayz Saved did not return to the Buyer collection');
   await press('Back');
   await wait(async()=>(await text()).includes('Groceries'),'The Buyer collection did not restore Goodies Home');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Stayz Saved collection',classification:'PASS',verified:['Buyer Saved entry','original Stayz Saved tab','return to collection and source']});
  });
  await scenario('Buyer Saved opens Gatherz Favorites and returns to the collection',async()=>{
   const carousel=selector('home-category-carousel');
   await settleCarousel(false);
   await press('Goodies',carousel);
   await closed(carousel);
   await press('Open Goodies quick menu');
   await press('Saved');
   await wait(async()=>(await text()).includes('YOUR COLLECTION'),'Saved did not open from the Goodies menu');
   await press('Open Gatherz');
   await wait(async()=>(await text()).includes('No saved events')&&(await text()).includes('Organizers (0)'),'Gatherz did not open Favorites');
   await captureEntry('Gatherz Favorites collection');
   await press('Back');
   await wait(async()=>(await text()).includes('YOUR COLLECTION'),'Gatherz Favorites did not return to the Buyer collection');
   await press('Back');
   await wait(async()=>(await text()).includes('Groceries'),'The Buyer collection did not restore Goodies Home');
   await press('Back');
   await opened(carousel);
   evidence.screens.push({name:'Gatherz Favorites collection',classification:'PASS',verified:['Buyer Saved entry','original Gatherz Favorites','return to collection and source']});
  });
  await verifyBuyerWalletActivity();
  async function verifyBuyerWalletActivity() {
   const {customer,otherCustomer}=actors;
   const signature='public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text)';
   const migration=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8');
   await scenario('Buyer Wallet recent activity paginates its real ledger and returns to Me',async()=>{
    pg(`create schema if not exists private;
        create table public.wallet_points_transactions (
          id uuid primary key, user_id uuid not null, source_feature text, transaction_type text,
          direction text, points_amount integer, status text, title text, subtitle text,
          reference_id text, metadata jsonb, created_at timestamptz not null
        );
        alter table public.wallet_points_transactions enable row level security;
        insert into public.wallet_transactions(user_id,description,amount,wallet_amount,wallet_currency,activity_type,direction,created_at)
        select '${customer.id}','Wallet census transfer '||n,9.93,9.93,'USD','wallet_transfer','credit',now()-(8-n)*interval '1 millisecond'
        from generate_series(1,8) as n;`);
    pg(migration('20261216121925_wallet_activity_read_filters.sql'));
    pg(migration('20261217071220_wp05_wallet_activity_cursor.sql'));
    pg(`revoke all on function public.get_my_wallet_activity(text,integer,integer) from public, anon;
        grant execute on function public.get_my_wallet_activity(text,integer,integer) to authenticated;
        notify pgrst,'reload schema';`);
    const pageArgs={p_expected_owner:customer.id,p_filter:'transfers'};
    let ledger;
    for(let attempt=0;attempt<40;attempt++){
     ledger=await customer.sdk.rpc('get_my_wallet_activity_page',pageArgs);
     if(!ledger.error)break;
     await delay(100);
    }
    assert.equal(ledger.error,null);
    assert.equal(ledger.data.length,7);
    assert.equal(ledger.data[0].title,'Wallet census transfer 8');
    assert.equal(Number(ledger.data[0].money_amount),9.93);
    const foreign=await otherCustomer.sdk.rpc('get_my_wallet_activity_page',pageArgs);
    assert.equal(foreign.error?.code,'42501');
    const otherPage=await otherCustomer.sdk.rpc('get_my_wallet_activity_page',{...pageArgs,p_expected_owner:otherCustomer.id});
    assert.equal(otherPage.error,null);
    assert.ok(!otherPage.data.some(row=>row.title.startsWith('Wallet census transfer')));
    await press('Me');
    await press('Wallet');
    await wait(async()=>(await text()).includes('Recent Activity'),'Wallet did not open from Me');
    await press('See all');
    await wait(async()=>{const content=await text();return content.includes('Recent wallet activity')&&content.includes('Wallet census transfer 8')&&content.includes('+9.93 USD');},'Wallet activity did not display the expected owned amount');
    await press('Points');
    await wait(async()=>(await text()).includes('No recent activity'),'Points filter did not render empty');
    await press('Transfers');
    await wait(async()=>(await text()).includes('Wallet census transfer 8'),'Transfers filter did not restore the ledger row');
    assert.ok(!(await text()).includes('Wallet census transfer 1'));
    pg(`insert into public.wallet_transactions(user_id,description,amount,wallet_amount,wallet_currency,activity_type,direction)
        values('${customer.id}','Wallet census newer transfer',11,11,'USD','wallet_transfer','credit')`);
    await press('Load more');
    await wait(async()=>(await text()).includes('Wallet census transfer 1'),'Wallet cursor lost the oldest transfer');
    assert.ok(!(await text()).includes('Wallet census newer transfer'));
    assert.equal((await text()).match(/Wallet census transfer 8/g)?.length,1);
    await captureEntry('Buyer Wallet activity');
    await press('Back');
    await wait(async()=>(await text()).includes('Recent Activity')&&!(await text()).includes('Recent wallet activity'),'Wallet activity did not return to Wallet Home');
    await press('Back');
    await wait(async()=>(await text()).includes('Wallet')&&(await text()).includes('Settings'),'Wallet Home did not return to Me');
    evidence.screens.push({name:'Buyer Wallet activity',classification:'PASS',verified:['exact owned amount','foreign owner denied','Transfers and empty Points','stable cursor after newer insert','return to Wallet and Me']});
   });
   await scenario('Buyer Wallet distinguishes a ledger error from empty activity and retries',async()=>{
    pg(`revoke execute on function ${signature} from authenticated`);
    try{
     await press('Wallet');
     await press('See all');
     await wait(async()=>(await text()).includes('Wallet activity could not load.'),'Wallet did not distinguish a read failure from an empty ledger');
     assert.ok(!(await text()).includes('No recent activity'));
     await captureEntry('Buyer Wallet activity read error');
    }finally{
     pg(`grant execute on function ${signature} to authenticated`);
    }
    await press('Try again');
    await wait(async()=>(await text()).includes('Wallet census newer transfer'),'Wallet retry did not display the restored ledger');
    await press('Back');
    await press('Back');
    await wait(async()=>(await text()).includes('Wallet')&&(await text()).includes('Settings'),'Wallet Home did not return to Me after retry');
    evidence.screens.push({name:'Buyer Wallet activity retry',classification:'PASS',verified:['local ledger permission failure','distinct error state','successful retry after permission restored','return to Me']});
   });
   await scenario('Wallet quick-menu activity returns to Wallet after a Points visit',async()=>{
    await press('Wallet');
    await press('Use points');
    await press('View points activity');
    await wait(async()=>(await text()).includes('No recent activity'),'Points visit did not select the empty Points filter');
    await press('Back');
    await wait(async()=>(await text()).includes('View points activity'),'Points activity did not return to Rewards');
    await press('Back');
    await press('wallet-quick-menu');
    await press('preview-chat-quick-activity',selector('wallet-quick-menu-sheet'));
    await wait(async()=>(await text()).includes('Wallet census newer transfer'),'Wallet quick menu reused the Points visit instead of opening all activity');
    await press('Back');
    await wait(async()=>(await text()).includes('Recent Activity')&&!(await text()).includes('View points activity'),'Wallet quick-menu activity did not return to Wallet Home');
    await press('Back');
    evidence.screens.push({name:'Wallet activity origins',classification:'PASS',verified:['Rewards starts on Points','Points activity returns to Rewards','Wallet quick menu starts on All','Wallet quick menu returns to Wallet Home']});
   });
  }
  async function verifyBuyerQr() {
   await scenario('Buyer Wantiss ID issues a QR and returns to Me',async()=>{
    const {customer,otherCustomer}=actors;
    require('./local-qr-test-schema.cjs')(pg,{buyerAndWallet:true});
    const args={p_qr_type:'buyer_identity',p_business_id:null};
    let prior;
    for(let attempt=0;attempt<40;attempt++){
     prior=await customer.sdk.rpc('issue_qr_identity',args);
     if(!prior.error)break;
     await delay(100);
    }
    assert.equal(prior.error,null);
    assert.ok(/^[a-f0-9]{64}$/.test(prior.data.token),'QR issuance returned a valid token');
    assert.equal(pg(`select count(*) from public.qr_identity_records where id='${prior.data.id}' and owner_user_id='${customer.id}' and token_hash='${createHash('sha256').update(prior.data.token).digest('hex')}'`),'1');
    const shared=await otherCustomer.sdk.rpc('resolve_qr_identity',{p_token:prior.data.token});
    assert.equal(shared.error,null);
    assert.equal(shared.data.destination,'buyer-profile');
    assert.deepEqual(Object.keys(shared.data).sort(),['destination','display_name','qr_type','valid','wantiss_number']);
    const anonymous=await fetch(`${base}/rest/v1/rpc/issue_qr_identity`,{
     method:'POST',headers:{apikey:anonKey,authorization:`Bearer ${anonKey}`,'content-type':'application/json'},body:JSON.stringify(args),
    });
    assert.equal(anonymous.ok,false,'Unauthenticated callers must be denied issuance');
    await press('My Wantiss ID');
    await wait(async()=>(await text()).includes('Scan this QR code to add me on Wantiss')&&await visible('svg[width="210"][height="210"]'),'Wantiss ID did not display a QR');
    assert.equal(pg(`select count(*) from public.qr_identity_records where qr_type='buyer_identity' and owner_user_id='${customer.id}' and status='active' and id<>'${prior.data.id}'`),'1');
    const old=await otherCustomer.sdk.rpc('resolve_qr_identity',{p_token:prior.data.token});
    assert.equal(old.error,null);
    assert.deepEqual(old.data,{valid:false});
    await press('Back');
    await wait(async()=>(await text()).includes('Wallet')&&(await text()).includes('Settings'),'Wantiss ID did not return to Me');
    evidence.screens.push({name:'Buyer Wantiss ID',classification:'PASS',verified:['authenticated issuance','hash-only storage','restricted public projection','anonymous issuance denied','previous QR revoked','existing QR render','return to Me']});
   });
   await scenario('Buyer Wallet receiving QR returns to the Settings surface that opened it',async()=>{
    const settingsQr='[aria-label="Expand wallet receiving QR"]';
    const owner=actors.customer;
    const {data: wallet, error}=await owner.sdk.from('wallets').select('id').eq('user_id',owner.id).single();
    assert.equal(error,null);
    assert.match(wallet.id,/^[a-f0-9-]{36}$/i);
    const foreign=await actors.otherCustomer.sdk.from('wallets').select('id').eq('id',wallet.id);
    assert.equal(foreign.error,null);
    assert.deepEqual(foreign.data,[]);
    const qrArguments={p_wallet_id:wallet.id};
    const denied=await actors.otherCustomer.sdk.rpc('get_my_wallet_receive_qr',qrArguments);
    assert.equal(denied.error?.code,'42501');
    const first=await owner.sdk.rpc('get_my_wallet_receive_qr',qrArguments);
    assert.equal(first.error,null);
    assert.match(first.data.token,/^[a-f0-9]{64}$/i);
    const ledgerCount=()=>pg(`select count(*) from public.wallet_transactions where user_id='${owner.id}'`);
    const before=ledgerCount();
    await press('Wallet');
    await press('Account');
    await opened(`${settingsQr} svg`);
    await press('Expand wallet receiving QR');
    await press('Open Wallet QR');
    await wait(async()=>(await text()).includes('My Wallet QR')&&await visible('svg[width="206"][height="206"]'),'Wallet account did not open its receiving QR');
    await press('Back');
    await opened(settingsQr);
    await captureEntry('Wallet QR returns to settings');
    await press('Back');
    await wait(async()=>(await text()).includes('Recent Activity'),'Wallet Settings did not return to Wallet');
    await press('Back');
    await opened('[aria-label="My Wantiss ID"]');
    const after=await owner.sdk.rpc('get_my_wallet_receive_qr',qrArguments);
    assert.equal(after.error,null);
    assert.equal(after.data.token===first.data.token,true,'The receiving credential changed after navigation');
    assert.equal(ledgerCount(),before);
    evidence.screens.push({name:'Wallet receiving QR Settings return',classification:'PASS',verified:['receiving QR opened from the Wallet Settings sheet','Back restores Wallet Settings','Wallet returns to Me']});
   });
  }
  await verifyBuyerQr();
  evidence.classification='PASS';
 }catch(error){evidence.classification='FAIL';console.error(redact(JSON.stringify({failedBackendRequests:evidence.failedBackendRequests,browserErrors:evidence.browserErrors.slice(-12)})));throw error;}finally{
  if(connection?.readyState===WebSocket.OPEN)await Promise.race([cdp('Browser.close',{},null).catch(()=>{}),delay(1500)]);for(const p of pending.values())p.reject(Error('Browser acceptance ended'));pending.clear();connection?.close();
  if(browser?.pid){try{process.kill(-browser.pid,'SIGTERM');}catch{}await delay(200);try{process.kill(-browser.pid,'SIGKILL');}catch{}}
  for(const listener of [server,denyProxy])if(listener){listener.closeAllConnections();await new Promise(r=>listener.close(r));}fs.rmSync(state,{recursive:true,force:true,maxRetries:10,retryDelay:100});
 }
};
