// Chromium touch + wheel acceptance using actual Home components in an isolated test host.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();if(f===root)f=path.join(root,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
const report={scope:'Isolated actual React Native Web components; not installed native-device or live-auth acceptance',viewports:[],errors:[]};let browser;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(s=>spawnSync('which',[s],{encoding:'utf8'})).find(x=>x.status===0)?.stdout.trim();assert.ok(bin,'Chrome binary required');
 browser=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,430]){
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
  const cb=await carousel.boundingBox();await swipe(Math.floor(cb.x+cb.width*.75),Math.floor(cb.y+35),-125,0);await settle();
  assert.equal(Math.round(await height()),244,'slow horizontal swipe expands category grid');assert.equal(await state(),'categories|false|0');
  await page.screenshot({path:path.join(out,'expanded-'+width+'.png')});
  const expanded=await carousel.boundingBox();await swipe(Math.floor(expanded.x+expanded.width*.25),Math.floor(expanded.y+35),125,0);await settle();assert.equal(Math.round(await height()),88);assert.equal(await state(),'categories|false|0');
  const vertical=await carousel.boundingBox();await swipe(Math.floor(vertical.x+vertical.width*.5),Math.floor(vertical.y+55),0,-48);await settle();assert.equal(Math.round(await height()),88,'vertical swipe must not expand carousel');assert.equal(await state(),'categories|false|0');
  const bodyBox=await body.boundingBox();await page.mouse.move(bodyBox.x+bodyBox.width*.5,bodyBox.y+bodyBox.height*.75);await page.mouse.wheel(0,280);await settle();const saved=await top();assert.ok(saved>100,'vertical body scroll remains available');
  await select('forYou');assert.ok((await top())<10,'new channel begins at top');await page.mouse.move(bodyBox.x+bodyBox.width*.5,bodyBox.y+bodyBox.height*.75);await page.mouse.wheel(0,140);await settle();const second=await top();assert.ok(second>50);
  await select('categories');assert.ok(Math.abs((await top())-saved)<12,'categories offset restored');
  await select('forYou');assert.ok(Math.abs((await top())-second)<12,'For you offset restored');
  await select('flash');await select('favs');await select('live');assert.equal(await state(),'live|false|0');
  report.viewports.push({width,headerScroll:horizontal,categoryOffset:saved,forYouOffset:second,expandedHeight:244,collapsedHeight:88,status:'PASS'});await page.screenshot({path:path.join(out,'final-'+width+'.png')});await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();server.closeAllConnections();server.close();});
