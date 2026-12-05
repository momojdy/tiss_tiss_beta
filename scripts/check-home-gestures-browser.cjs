// Chromium touch + wheel acceptance using actual Home components in an isolated test host.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();if(f===root)f=path.join(root,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
const report={promoAnchors:[],remounts:[],scope:'Isolated actual React Native Web components; independent search and gesture pages; not installed native-device or live-auth acceptance',viewports:[],errors:[]};let browser;
// Sample actual rendered browser frames during both drag and settlement.
async function checkAnchoredSwipe(page,action,expectedHeight,variant,width){
 const baseline=await page.evaluate(()=>{
  const box=id=>document.querySelector('[data-testid="'+id+'"]').getBoundingClientRect();
  const stage=box('home-carousel-stage'),promo=box('home-promo-banner');
  const samples=[];let active=true;
  function frame(){if(!active)return;const s=box('home-carousel-stage'),b=box('home-promo-banner'),c=box('home-category-carousel');samples.push({stage:s.height,promoY:b.top,relative:b.top-s.top,carousel:c.height});requestAnimationFrame(frame);}
  window.__homeAnchorProbe={stop:()=>{active=false;return samples}};requestAnimationFrame(frame);
  return {stage:stage.height,promoY:promo.top,relative:promo.top-stage.top};
 });
 assert.equal(Math.round(baseline.stage),244);
 await action();await page.waitForTimeout(700);
 const samples=await page.evaluate(()=>window.__homeAnchorProbe.stop());
 assert.ok(samples.length>=8,'animation must have multiple sampled frames');
 const drift=Math.max(...samples.map(s=>Math.abs(s.promoY-baseline.promoY)));
 const relativeDrift=Math.max(...samples.map(s=>Math.abs(s.relative-baseline.relative)));
 const stageDrift=Math.max(...samples.map(s=>Math.abs(s.stage-244)));
 assert.ok(samples.some(s=>s.carousel>90&&s.carousel<242),'sample an intermediate frame');
 assert.ok(drift<=1&&relativeDrift<=1&&stageDrift<=1,variant+' '+width+' banner/stage drift: '+JSON.stringify({drift,relativeDrift,stageDrift}));
 const final=await page.getByTestId('home-category-carousel').evaluate(e=>e.getBoundingClientRect().height);
 assert.equal(Math.round(final),expectedHeight);
 report.promoAnchors.push({variant,width,direction:expectedHeight===244?'expand':'collapse',frames:samples.length,maxBannerDrift:drift,maxRelativeDrift:relativeDrift,maxStageDrift:stageDrift});
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(s=>spawnSync('which',[s],{encoding:'utf8'})).find(x=>x.status===0)?.stdout.trim();assert.ok(bin,'Chrome binary required');
 browser=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,430]){
  const searchPage=await browser.newPage({viewport:{width,height:700},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  searchPage.on('pageerror',e=>report.errors.push(String(e)));
  await searchPage.route('**/*',r=>{const u=r.request().url();return u.startsWith(url+'/')||u.startsWith('data:')?r.continue():r.abort()});
  await searchPage.goto(url+'/?search=1',{waitUntil:'domcontentloaded'});
  await searchPage.getByTestId('gesture-fixture-status').waitFor({timeout:45000});await searchPage.evaluate(()=>document.fonts.ready);
  const input=searchPage.getByTestId('home-search-input'),submit=searchPage.getByTestId('home-search-submit'),unavailable=searchPage.getByTestId('home-search-unavailable');
  await input.waitFor();await submit.waitFor();
  const inputBox=await input.boundingBox(),submitBox=await submit.boundingBox();
  assert.ok(inputBox.width>50&&inputBox.x>=0&&inputBox.x+inputBox.width<=submitBox.x,'search input fits before button at '+width);
  assert.ok(submitBox.x+submitBox.width<=width,'search button stays on screen at '+width);
  await submit.click();await searchPage.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='home-search-input');
  await input.fill('   ');await input.press('Enter');assert.equal(await unavailable.count(),0);
  await searchPage.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='home-search-input');
  await input.fill('café 餐');await input.press('Enter');await unavailable.waitFor();
  assert.equal(await input.inputValue(),'café 餐');await searchPage.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')!=='home-search-input');
  await input.fill('another');await unavailable.waitFor({state:'detached'});await submit.click();await unavailable.waitFor();assert.equal(await input.inputValue(),'another');
  await searchPage.screenshot({path:path.join(out,'search-submitted-'+width+'.png')});
  await input.fill('');await unavailable.waitFor({state:'detached'});await input.blur();
  await searchPage.close();
  const page=await browser.newPage({viewport:{width,height:700},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  page.on('pageerror',e=>report.errors.push(String(e)));await page.route('**/*',r=>{const u=r.request().url();return u.startsWith(url+'/')||u.startsWith('data:')?r.continue():r.abort()});
  await page.goto(url,{waitUntil:'domcontentloaded'});const status=page.getByTestId('gesture-fixture-status'),tabs=page.getByTestId('home-channel-tabs'),body=page.getByTestId('home-channel-body'),carousel=page.getByTestId('home-category-carousel');
  await status.waitFor({timeout:45000});await page.evaluate(()=>document.fonts.ready);
  const session=await page.context().newCDPSession(page);
  const swipe=async(x,y,dx,dy)=>{await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/12,y:y+dy*i/12}]});await page.waitForTimeout(35);}await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  const settle=()=>page.waitForTimeout(700);
  const state=()=>status.textContent(),height=()=>carousel.evaluate(e=>e.getBoundingClientRect().height),top=()=>body.evaluate(e=>e.scrollTop);
  const select=async(id)=>{await page.getByTestId('home-channel-'+id).click();await page.waitForFunction(id=>document.querySelector('[data-testid="gesture-fixture-status"]').textContent.startsWith(id+'|'),id);await settle();};
  assert.equal(await state(),'forYou|false|0');assert.equal(Math.round(await height()),88);
  await page.screenshot({path:path.join(out,'initial-'+width+'.png')});
  const tb=await tabs.boundingBox();await swipe(Math.floor(tb.x+tb.width-20),Math.floor(tb.y+tb.height-20),-Math.min(180,tb.width-45),0);await settle();
  const horizontal=await tabs.evaluate(e=>e.scrollLeft);assert.ok(horizontal>20,'header swipe must actually scroll horizontally at '+width);assert.equal(await state(),'forYou|false|0');assert.equal(Math.round(await height()),88);
  await select('categories');assert.equal(await state(),'categories|false|0');
  const cb=await carousel.boundingBox();await checkAnchoredSwipe(page,()=>swipe(Math.floor(cb.x+cb.width*.75),Math.floor(cb.y+35),-125,0),244,'neutral',width);
  assert.equal(Math.round(await height()),244,'slow horizontal swipe expands category grid');assert.equal(await state(),'categories|false|0');
  await page.screenshot({path:path.join(out,'expanded-'+width+'.png')});
  const expanded=await carousel.boundingBox();await checkAnchoredSwipe(page,()=>swipe(Math.floor(expanded.x+expanded.width*.25),Math.floor(expanded.y+35),125,0),88,'neutral',width);assert.equal(Math.round(await height()),88);assert.equal(await state(),'categories|false|0');
  const vertical=await carousel.boundingBox();await swipe(Math.floor(vertical.x+vertical.width*.5),Math.floor(vertical.y+55),0,-48);await settle();assert.equal(Math.round(await height()),88,'vertical swipe must not expand carousel');assert.equal(await state(),'categories|false|0');
  const bodyBox=await body.boundingBox();await page.mouse.move(bodyBox.x+bodyBox.width*.5,bodyBox.y+bodyBox.height*.75);await page.mouse.wheel(0,280);await settle();const saved=await top();assert.ok(saved>100,'vertical body scroll remains available');
  await select('forYou');assert.ok((await top())<10,'new channel begins at top');await page.mouse.move(bodyBox.x+bodyBox.width*.5,bodyBox.y+bodyBox.height*.75);await page.mouse.wheel(0,140);await settle();const second=await top();assert.ok(second>50);
  await select('categories');assert.ok(Math.abs((await top())-saved)<12,'categories offset restored');
  await select('forYou');assert.ok(Math.abs((await top())-second)<12,'For you offset restored');
  await select('flash');await select('favs');await select('live');assert.equal(await state(),'live|false|0');
  report.viewports.push({width,headerScroll:horizontal,categoryOffset:saved,forYouOffset:second,expandedHeight:244,collapsedHeight:88,searchInputWidth:inputBox.width,searchKeyboardAndButton:'PASS',status:'PASS'});await page.screenshot({path:path.join(out,'final-'+width+'.png')});await page.close();
  const livePage=await browser.newPage({viewport:{width,height:700},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  livePage.on('pageerror',e=>report.errors.push(String(e)));await livePage.route('**/*',r=>{const u=r.request().url();return u.startsWith(url+'/')||u.startsWith('data:')?r.continue():r.abort()});
  await livePage.goto(url+'/?livePromo=1',{waitUntil:'domcontentloaded'});
  await livePage.getByTestId('gesture-fixture-status').waitFor({timeout:45000});await livePage.evaluate(()=>document.fonts.ready);
  const liveSession=await livePage.context().newCDPSession(livePage);
  const liveSwipe=async(dx)=>{const rect=await livePage.getByTestId('home-category-carousel').boundingBox();const x=Math.floor(rect.x+rect.width*(dx<0?.75:.25)),y=Math.floor(rect.y+35);await liveSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await liveSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/12,y}]});await livePage.waitForTimeout(35);}await liveSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  await checkAnchoredSwipe(livePage,()=>liveSwipe(-125),244,'live',width);
  await livePage.screenshot({path:path.join(out,'live-expanded-'+width+'.png')});
  await checkAnchoredSwipe(livePage,()=>liveSwipe(125),88,'live',width);
  await livePage.screenshot({path:path.join(out,'live-collapsed-'+width+'.png')});
  await livePage.close();
  // Real touch/tap transitions unmount the whole Home, as the App host does when opening a feature.
  const remountPage=await browser.newPage({viewport:{width,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  remountPage.on('pageerror',e=>report.errors.push(String(e)));await remountPage.route('**/*',r=>{const u=r.request().url();return u.startsWith(url+'/')||u.startsWith('data:')?r.continue():r.abort()});
  await remountPage.goto(url+'/?remount=1',{waitUntil:'domcontentloaded'});
  const remountSession=await remountPage.context().newCDPSession(remountPage),remountCarousel=remountPage.getByTestId('home-category-carousel');
  for(let cycle=0;cycle<3;cycle++){
   await remountCarousel.waitFor({timeout:45000});await remountPage.evaluate(()=>document.fonts.ready);assert.equal(Math.round(await remountCarousel.evaluate(e=>e.getBoundingClientRect().height)),88);
   const rect=await remountCarousel.boundingBox(),x=Math.floor(rect.x+rect.width*.75),y=Math.floor(rect.y+35);
   assert.ok(await remountPage.evaluate(({x,y})=>document.querySelector('[data-testid="home-category-carousel"]').contains(document.elementFromPoint(x,y)),{x,y}));
   await checkAnchoredSwipe(remountPage,async()=>{await remountSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let k=1;k<=12;k++){await remountSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-125*k/12,y,id:1}]});await remountPage.waitForTimeout(35);}await remountSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});},244,'remount-'+cycle,width);
   assert.equal(await remountPage.getByTestId('gesture-fixture-status').textContent(),'forYou|false|0');
   const name=['Habita','Rideza','Bidz'][cycle];await remountPage.getByRole('button',{name,exact:true}).tap();
   await remountPage.getByTestId('gesture-fixture-back').waitFor();await remountCarousel.waitFor({state:'detached'});
   await remountPage.getByTestId('gesture-fixture-back').tap();await remountCarousel.waitFor();
   assert.equal(Math.round(await remountCarousel.evaluate(e=>e.getBoundingClientRect().height)),88);
   report.remounts.push({width,cycle:cycle+1,feature:name,expandedHeight:244,returnedHeight:88,status:'PASS'});
  }
  await remountPage.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();server.closeAllConnections();server.close();});
