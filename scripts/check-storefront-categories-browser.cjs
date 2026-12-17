const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();if(f===root)f=path.join(root,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
let browser;
const report={viewports:[],errors:[]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(s=>spawnSync('which',[s],{encoding:'utf8'})).find(x=>x.status===0)?.stdout.trim();assert.ok(bin,'Chrome binary required');
 browser=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.route('**/*',r=>r.request().url().startsWith(url+'/')||r.request().url().startsWith('data:')?r.continue():r.abort());
  await page.goto(url,{waitUntil:'domcontentloaded'});
  try{
   await page.getByTestId('preview-storefront-screen').waitFor({timeout:45000});
   await page.getByTestId('preview-store-tab-categories').tap();
   const products=page.getByTestId('preview-store-category-products');
   const tabs=page.getByTestId('preview-store-inner-tabs');
   await products.waitFor();
   assert.equal(await page.getByTestId('preview-store-expanded-identity').count(),0);
   const top=(await tabs.boundingBox()).y;
   const measure=()=>products.evaluate(e=>({y:e.scrollTop,max:Math.max(0,e.scrollHeight-e.clientHeight),height:e.clientHeight,bottom:e.getBoundingClientRect().bottom}));
   const categories=['Audio','Cameras','Wearables','Desk accessories'];
   for(const name of [...categories,...categories.slice().reverse()]){
    const rail=page.getByTestId('preview-store-category-'+name),section=page.getByTestId('preview-store-section-'+name);
    await rail.tap();
    console.log('Category tap',width,name,await rail.getAttribute('aria-pressed'),await measure());
    await page.waitForFunction(({name})=>document.querySelector('[data-testid="preview-store-category-'+name+'"]')?.getAttribute('aria-pressed')==='true',{name});
    await page.waitForFunction(({name})=>{
      const list=document.querySelector('[data-testid="preview-store-category-products"]'),section=document.querySelector('[data-testid="preview-store-section-'+name+'"]');
      if(!list||!section)return false;
      const a=list.getBoundingClientRect(),b=section.getBoundingClientRect();
      return b.top<a.bottom&&b.bottom>a.top;
    },{name});
    await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-testid^="preview-store-category-"][aria-pressed="true"]').count(),1,'only one selected category');
    assert.equal(await rail.evaluate(el=>getComputedStyle(el).borderLeftColor)=== 'rgba(0, 0, 0, 0)',false,'selected rail should have a visible accent');
    assert.ok(Math.abs((await tabs.boundingBox()).y-top)<=1,'header and tab geometry changed on '+name);
    assert.equal(await page.getByTestId('preview-store-expanded-identity').count(),0);
   }
   await page.getByTestId('preview-store-category-Desk accessories').tap();await page.waitForTimeout(400);
   const metrics=await measure(),last=await page.getByTestId('preview-store-section-Desk accessories').boundingBox();
   assert.ok(metrics.max-metrics.y<=2,'last category stops at natural content end');
   assert.ok(metrics.bottom-(last.y+last.height)<=95,'no artificial viewport-sized blank tail');
   await page.screenshot({path:path.join(out,'categories-last-'+width+'.png')});
   await page.getByTestId('preview-store-category-Audio').tap();await page.waitForTimeout(300);
   await products.evaluate(e=>{e.scrollTop=e.scrollHeight;});
   await page.waitForFunction(()=>document.querySelector('[data-testid="preview-store-category-Desk accessories"]')?.getAttribute('aria-pressed')==='true');
   assert.ok(Math.abs((await tabs.boundingBox()).y-top)<=1,'manual scroll must preserve header');
   const product=page.getByTestId('preview-store-section-Desk accessories').locator('[data-testid^="preview-store-product-"]').first();
   await product.tap();await page.getByTestId('fixture-selected-product').waitFor();
   await page.getByTestId('fixture-product-back').tap();
   assert.equal(await page.getByTestId('preview-store-expanded-identity').count(),0);
   assert.ok(Math.abs((await tabs.boundingBox()).y-top)<=1,'child-route return must preserve header');
   await page.getByTestId('preview-store-dock-message').tap();
   await page.getByTestId('fixture-selected-product').waitFor();
   assert.match(await page.getByTestId('fixture-selected-product').innerText(),/^message:preview-seller-/,'shop chat must receive merchant ID');
   await page.getByTestId('fixture-product-back').tap();
   await page.getByTestId('preview-store-dock-arrivals').tap();
   const arrivals=page.getByTestId('preview-store-arrivals');
   await arrivals.waitFor();
   await arrivals.locator('[data-testid^="preview-store-action-"]').first().tap();
   await page.getByTestId('preview-store-detail-sheet').waitFor();
   await page.getByRole('button',{name:'Increase quantity',exact:true}).tap();
   await page.screenshot({path:path.join(out,'arrival-options-'+width+'.png')});
   await page.getByTestId('preview-store-quick-add').tap();
   await page.getByTestId('fixture-selected-product').waitFor();
   assert.match(await page.getByTestId('fixture-selected-product').innerText(),/^cart:preview-.*:2$/);
   await page.getByTestId('fixture-product-back').tap();
   assert.equal(await page.getByTestId('preview-store-detail-sheet').count(),0);
   const menu=page.getByTestId('preview-store-menu');
   for(const [choice,expected,recover] of [['Loading','preview-store-loading','Load products'],['Empty catalogue','preview-store-state-empty','View products'],['Unable to load','preview-store-state-error','Try again'],['Offline','preview-store-state-offline','Try again']]){
    await menu.tap();
    await page.getByRole('button',{name:'Display options',exact:true}).tap();
    await page.getByRole('button',{name:choice,exact:true}).tap();
    await page.getByTestId(expected).waitFor();
    await page.screenshot({path:path.join(out,expected+'-'+width+'.png')});
    await page.getByRole('button',{name:recover,exact:true}).tap();
    assert.equal(await page.getByTestId(expected).count(),0);
   }
   await menu.tap();
   await page.getByRole('button',{name:'My Wantiss',exact:true}).tap();
   await page.getByRole('button',{name:'My orders',exact:true}).tap();
   await page.getByText('No orders',{exact:true}).waitFor();
   await page.getByText('Ordering is unavailable.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Close My orders',exact:true}).tap();
   report.viewports.push({width,metrics,status:'PASS',scenarios:['category rail and header','message routing','arrival quick add','four preview states','account and orders']});
  }catch(e){console.error('DOM diagnostics',width,await page.locator('[data-testid^="preview-store-category-"]').evaluateAll(elements=>elements.map(el=>({id:el.getAttribute('data-testid'),pressed:el.getAttribute('aria-pressed'),selected:el.getAttribute('aria-selected'),rect:el.getBoundingClientRect().toJSON(),border:getComputedStyle(el).borderLeftColor}))).catch(()=>[]));await page.screenshot({path:path.join(out,'failure-'+width+'.png')});throw e;}
  finally{await page.close();}
 }
 assert.deepEqual(report.errors,[]);
})().catch(e=>{report.failure=String(e);console.error(e);process.exitCode=1;}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser?.close();server.close();});
