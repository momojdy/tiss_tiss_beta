// Real RN Web components, no authenticated data or backend requests.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();if(f===root)f=path.join(root,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
const report={scope:'isolated original Home composition and actual Following / storefront components on Chromium; no native-device claim',viewports:[],errors:[]};let browser;
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
 const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(s=>spawnSync('which',[s],{encoding:'utf8'})).find(x=>x.status===0)?.stdout.trim();assert.ok(bin,'Chrome binary required');
 browser=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>report.errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url+'/')||r.request().url().startsWith('data:')?r.continue():r.abort());
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const id=name=>page.getByTestId(name),body=id('home-channel-body'),following=id('following-vertical-feed');
  const pictures=async(name)=>{
   await id(name).waitFor({timeout:45000});
   await page.waitForFunction(name=>{const node=document.querySelector('[data-testid="'+name+'"]');return node&&[...node.querySelectorAll('img')].some(img=>img.complete&&img.naturalWidth>0&&img.parentElement.getBoundingClientRect().width>20&&img.parentElement.getBoundingClientRect().height>20);},name,{timeout:20000});
   return id(name).locator('img').evaluateAll(imgs=>imgs.filter(img=>img.complete&&img.naturalWidth>0).length);
  };
  try{
   await body.waitFor({timeout:45000});
   const original=await pictures('home-preview-feed');
   const geometry=await id('home-carousel-stage').boundingBox();assert.ok(geometry.width>width-10&&geometry.height>=240);
   await body.evaluate(el=>{el.scrollTop=350;});await page.waitForTimeout(250);const homeOffset=await body.evaluate(el=>el.scrollTop);
   assert.ok(homeOffset>100,'original Home scroll body is usable');
   for(let cycle=0;cycle<3;cycle++){
    assert.equal(await id('home-channel-following').count(),0);await id('home-channel-favs').tap();await following.waitFor({timeout:15000});await body.waitFor({state:'detached'});
    const rect=await following.boundingBox();assert.ok(rect.width>=width-5&&rect.height>300,'Following must have a usable viewport');
    const photoCount=await pictures('following-post-corner');assert.ok(photoCount>0);
    await id('following-more-corner').tap();await id('following-actions-creator').waitFor();await id('following-actions-creator-close').tap();await id('following-actions-creator').waitFor({state:'detached'});
    if(cycle===0){
     await page.screenshot({path:path.join(out,'following-'+width+'.png')});
     await page.locator('[data-testid^="following-rail-shop-"]').first().tap();await id('preview-storefront-screen').waitFor({timeout:15000});
     await id('preview-store-catalog').evaluate(el=>{el.scrollTop=500;});await id('preview-store-return-top').waitFor();assert.equal(await id('preview-store-return-top').innerText(),'Top');assert.equal(await id('preview-store-position').count(),0);await id('preview-store-return-top').tap();await page.waitForFunction(()=>document.querySelector('[data-testid="preview-store-catalog"]')?.scrollTop<10);
     await id('preview-store-tab-categories').tap();await id('preview-store-categories').waitFor();await id('preview-store-back').tap();await id('preview-storefront-screen').waitFor({state:'detached'});await following.waitFor();
     await following.evaluate(el=>{el.scrollTop=500;});await page.waitForTimeout(300);assert.ok(await following.evaluate(el=>el.scrollTop)>100);
     await id('following-return-top').tap();await page.waitForFunction(()=>document.querySelector('[data-testid="following-vertical-feed"]')?.scrollTop<10);
    }
    await id('home-channel-forYou').tap();await body.waitFor({timeout:15000});await following.waitFor({state:'hidden'});
    const restored=await pictures('home-preview-feed');assert.ok(restored>0);
    await page.waitForFunction(offset=>Math.abs(document.querySelector('[data-testid="home-channel-body"]')?.scrollTop-offset)<20,homeOffset,{timeout:10000});
    const restoredGeometry=await id('home-carousel-stage').boundingBox();assert.ok(Math.abs(restoredGeometry.width-geometry.width)<1&&Math.abs(restoredGeometry.height-geometry.height)<1);
    report.viewports.push({width,cycle:cycle+1,originalImages:original,followingImages:photoCount,restoredImages:restored,homeOffset,followingHeight:rect.height});
   }
   // Validate comments through the real feed and the isolated Home composition.
   await id('home-channel-favs').tap();await following.waitFor();
   await following.evaluate(el=>{el.scrollTop=0;});await page.waitForTimeout(300);
   await id('following-comments-corner').tap();await id('following-comment-sheet').waitFor();
   await id('following-comments-empty').waitFor();assert.match(await id('following-comment-sheet').innerText(),/Comments \(0\)/);
   await page.screenshot({path:path.join(out,'comments-empty-'+width+'.png')});
   await id('following-comment-input').fill('A lovely idea');await id('following-comment-send').tap();
   await id('following-comment-row-local-0').waitFor();
   await id('following-comment-like-local-0').tap();
   await id('following-comment-reply-local-0').tap();await id('following-comment-input').fill('A sample reply');await id('following-comment-send').tap();
   await id('following-comment-row-local-1').waitFor();
   await id('following-comment-sheet-close').tap();await id('following-comment-sheet').waitFor({state:'detached'});
   await id('following-comments-corner').tap();await id('following-comment-row-local-1').waitFor();assert.match(await id('following-comment-sheet').innerText(),/Comments \(2\)/);
   await id('following-comment-sheet-close').tap();await id('following-comment-sheet').waitFor({state:'detached'});
   await following.evaluate(el=>{el.scrollTop=600;});await page.waitForTimeout(350);
   await id('following-comments-seasonal-style').tap();await id('following-comment-row-sample-0').waitFor();
   assert.match(await id('following-comment-sheet').innerText(),/Comments \(9\)/);
   await page.screenshot({path:path.join(out,'comments-populated-'+width+'.png')});
   await id('following-comment-sheet-close').tap();await id('following-comment-sheet').waitFor({state:'detached'});
   await id('fixture-home-dock').tap();await body.waitFor();await following.waitFor({state:'hidden'});
   await page.waitForFunction(offset=>Math.abs(document.querySelector('[data-testid="home-channel-body"]')?.scrollTop-offset)<20,homeOffset,{timeout:10000});
   await id('fixture-home-dock').tap();await page.waitForFunction(()=>document.querySelector('[data-testid="home-channel-body"]')?.scrollTop<10);
   await page.screenshot({path:path.join(out,'home-restored-'+width+'.png')});
   // Exercise real responders in the existing cart, not a separate reorder screen.
   await page.getByRole('button',{name:'Preview cart',exact:true}).tap();
   await id('preview-cart-screen').waitFor();
   await page.getByText('Your cart is empty',{exact:true}).waitFor();
   const examples=page.getByRole('button',{name:'Add example items',exact:true});
   await examples.tap();
   await examples.waitFor({state:'detached'});
   await id('preview-cart-manage').tap();
   const merchants=page.locator('[data-testid^="preview-cart-merchant-"]');
   const keys=locator=>locator.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-testid')));
   const beforeGroups=await keys(merchants);
   assert.ok(beforeGroups.length>=3);
   const firstGroup=merchants.first();
   const items=firstGroup.locator('[data-testid^="preview-cart-item-"]');
   const beforeItems=await keys(items);assert.ok(beforeItems.length>=2);
   const handle=firstGroup.locator('[data-testid^="preview-cart-drag-item-"]').first();
   await handle.scrollIntoViewIfNeeded();await page.waitForTimeout(250);
   const start=await handle.boundingBox(),target=await items.nth(1).boundingBox();
   assert.ok(start&&target);
   await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
   await page.mouse.down();await page.mouse.move(start.x+start.width/2,target.y+target.height*.85,{steps:14});
   const lifted=page.locator('[data-testid^="preview-cart-drag-surface-item-"]');await lifted.waitFor();assert.equal(await lifted.count(),1);await page.screenshot({path:path.join(out,'cart-held-'+width+'.png')});
   await page.mouse.up();await lifted.waitFor({state:'detached'});
   await page.waitForFunction(({group,first})=>document.querySelector('[data-testid="'+group+'"] [data-testid^="preview-cart-item-"]')?.getAttribute('data-testid')!==first,{group:beforeGroups[0],first:beforeItems[0]},{timeout:10000});
   const afterItems=await keys(merchants.first().locator('[data-testid^="preview-cart-item-"]'));
   assert.deepEqual([...afterItems].sort(),[...beforeItems].sort());
   assert.deepEqual(await keys(merchants),beforeGroups);
   assert.equal(await page.getByText('Reorder items',{exact:true}).count(),0);
   await page.screenshot({path:path.join(out,'cart-drag-'+width+'.png')});
   await page.getByRole('button',{name:'Done',exact:true}).tap();
   await id('preview-cart-manage').waitFor();
   assert.deepEqual(await keys(merchants.first().locator('[data-testid^="preview-cart-item-"]')),afterItems);
   report.viewports.push({width,cartDrag:'PASS',beforeItems,afterItems});

  }catch(error){await page.screenshot({path:path.join(out,'failure-'+width+'.png')}).catch(()=>{});throw error;}finally{await page.close();}
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
})().catch(error=>{report.status='FAIL';report.error=String(error.stack||error);console.error(error);process.exitCode=1;}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser?.close();server.closeAllConnections();server.close();});
