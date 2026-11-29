// Isolated fixture-only React Native Web rendering; not device acceptance or a pixel diff.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),{spawnSync}=require('node:child_process');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403).end();return;}if(f===root)f=path.join(root,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
let browser;const report={scope:'React Native Web fixture, not installed-device or pixel-diff acceptance',viewports:[],errors:[]};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(s=>spawnSync('which',[s],{encoding:'utf8'})).find(x=>x.status===0)?.stdout.trim();assert.ok(bin,'Chrome binary required');
 browser=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,375,390,430]){
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,colorScheme:'light'});
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.route('**/*',route=>{const u=route.request().url();return u.startsWith(url+'/')||u.startsWith('data:')||u.startsWith('https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/')?route.continue():route.abort()});
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.getByTestId('services-hero').waitFor({timeout:45000});
  await page.evaluate(()=>document.fonts.ready);
  const v=await page.evaluate(()=>{const q=s=>document.querySelector('[data-testid="'+s+'"]');const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,hero:rect(q('services-hero')),search:rect(q('services-search')),searchRadius:getComputedStyle(q('services-search')).borderRadius,location:rect(q('services-location')),categoryCount:q('services-section-categories').querySelectorAll('svg').length,requestVisible:!!q('services-section-requests'),microVisible:!!q('services-section-micro'),trustCount:document.querySelectorAll('[aria-label*="sample verification"]').length}});report.viewports.push(v);
  assert.equal(v.overflow,false);assert.equal(v.searchRadius,'12px');assert.equal(v.requestVisible,false);assert.equal(v.microVisible,false);assert.ok(v.trustCount>=5);
  await page.screenshot({path:path.join(out,'home-'+width+'.png')});
  await page.getByTestId('services-location').click();await page.getByText('Service location',{exact:true}).waitFor();await page.getByText('Cap-Haïtien, Haiti',{exact:true}).click();await page.getByText('Apply location',{exact:true}).click();await page.getByTestId('services-location').getByText('Cap-Haïtien, Haiti',{exact:true}).waitFor();
  await page.getByTestId('services-location').click();await page.getByText('Pétion-Ville, Haiti',{exact:true}).click();await page.getByText('Apply location',{exact:true}).click();
  await page.getByLabel('Identity verified — sample verification').first().click();await page.getByText(/Illustrative badge only/).waitFor();await page.screenshot({path:path.join(out,'trust-'+width+'.png')});await page.getByText('Close',{exact:true}).click();
  await page.getByTestId('services-tab-messages').click();await page.getByText('Services conversations',{exact:true}).waitFor();
  await page.getByTestId('services-tab-hub').click();await page.getByText('Preview controls',{exact:true}).click();await page.getByText('provider',{exact:true}).click();await page.getByText('approved',{exact:true}).click();await page.getByText('Close',{exact:true}).click();await page.getByTestId('services-tab-home').click();
  await page.getByTestId('services-section-requests').waitFor();await page.getByTestId('services-section-micro').waitFor();
  await page.getByTestId('services-section-jobs').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'provider-jobs-'+width+'.png')});
  await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();server.closeAllConnections();server.close()});
