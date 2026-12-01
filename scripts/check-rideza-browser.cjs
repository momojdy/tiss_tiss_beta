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
 await page.route('**/*',r=>{const u=r.request().url();return u.startsWith(url+'/')||u.startsWith('data:')?r.continue():r.abort()});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.getByTestId('rideza-header').waitFor({timeout:45000});
 await page.evaluate(()=>document.fonts.ready);
 const positions=()=>page.evaluate(()=>{const q=id=>document.querySelector('[data-testid="'+id+'"]');const rect=id=>{const r=q(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};const css=id=>getComputedStyle(q(id));return {header:rect('rideza-header'),menu:rect('rideza-quick-menu'),dock:rect('rideza-bottom-nav'),dockRadius:css('rideza-bottom-nav').borderRadius,dockBackground:css('rideza-bottom-nav').backgroundColor,searchRadius:css('rideza-text-search').borderRadius,rentalRadius:css('rideza-rental-search').borderRadius,overflow:document.documentElement.scrollWidth>innerWidth};});
 const before=await positions();assert.equal(before.overflow,false);assert.equal(before.searchRadius,'7px');assert.equal(before.rentalRadius,'9px');assert.equal(before.dock.height,65);assert.equal(before.dockRadius,'18px');assert.ok(Math.abs(before.dock.width-(width-28))<1);assert.ok(before.dockBackground.includes('0.88'));
 const v={width,before,departments:[]};
 const titleWeight=await page.getByTestId('rideza-header').getByText('Rideza',{exact:true}).evaluate(e=>getComputedStyle(e).fontWeight);assert.equal(titleWeight,'600');v.titleWeight=titleWeight;
 const iconColors=async()=>page.getByTestId('rideza-shortcut-icon').evaluateAll(nodes=>nodes.map(n=>({bg:getComputedStyle(n).backgroundColor,ink:getComputedStyle(n.firstElementChild).color})));
 const verifyUniform=colors=>{assert.ok(colors.length>=4);assert.equal(new Set(colors.map(c=>c.bg)).size,1);assert.equal(new Set(colors.map(c=>c.ink)).size,1);};report.viewports.push(v);
 await page.screenshot({path:path.join(out,'home-'+width+'.png')});
 await page.getByTestId('rideza-scroll').evaluate(e=>e.scrollTop=350);
 await page.waitForFunction(()=>document.querySelector('[data-testid="rideza-scroll"]').scrollTop>=300);
 const after=await positions();v.after=after;assert.ok(after.header.y<before.header.y-250);assert.ok(Math.abs(after.menu.y-before.menu.y)<1);assert.ok(Math.abs(after.dock.y-before.dock.y)<1);
 await page.screenshot({path:path.join(out,'scrolled-'+width+'.png')});
 await page.getByTestId('rideza-scroll').evaluate(e=>e.scrollTop=0);
 await page.getByTestId('rideza-location').click();await page.getByText('Cap-Haïtien',{exact:true}).click();await page.getByTestId('rideza-location').getAttribute('aria-label').then(s=>assert.ok(s.includes('Cap-Haïtien')));
 for(const d of ['for-you','rent','buy','parts','care','moto','electric']){
 await page.getByTestId('rideza-dept-'+d).click();
 const sections=await page.locator('[data-testid^="rideza-section-"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid')));
 assert.ok(sections.length>=5,d);const colors=await iconColors();verifyUniform(colors);assert.equal(colors[0].bg,'rgb(233, 237, 242)');assert.equal(colors[0].ink,'rgb(16, 21, 28)');const categoryColors=await page.getByTestId('rideza-category-icon').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n.firstElementChild).color));assert.ok(categoryColors.every(c=>c===colors[0].ink));v.departments.push({name:d,sections,shortcutColors:colors[0],categoryIconColors:categoryColors});await page.screenshot({path:path.join(out,d+'-'+width+'.png')});
 }
 await page.getByTestId('rideza-tab-my-garage').click();await page.getByText('Your car. Your garage.',{exact:true}).waitFor();await page.screenshot({path:path.join(out,'garage-'+width+'.png')});
 await page.getByTestId('rideza-tab-hub').click();await page.getByText('Rideza Hub',{exact:true}).waitFor();await page.getByText('Saved cars',{exact:true}).waitFor();assert.equal(await page.getByTestId('rideza-tab-me').count(),0);assert.equal(await page.getByText('Your car. Your garage.',{exact:true}).count(),0);await page.screenshot({path:path.join(out,'hub-'+width+'.png')});
 await page.getByTestId('rideza-quick-menu').click();await page.getByText('Cancel',{exact:true}).waitFor();await page.screenshot({path:path.join(out,'menu-'+width+'.png')});await page.getByText('Cancel',{exact:true}).click();
 await page.getByTestId('rideza-quick-menu').click();await page.getByRole('button',{name:'Dark Mode',exact:true}).click();await page.getByTestId('rideza-tab-home').click();await page.getByTestId('rideza-dept-for-you').click();const darkColors=await iconColors();verifyUniform(darkColors);assert.equal(darkColors[0].bg,'rgb(40, 52, 67)');assert.equal(darkColors[0].ink,'rgb(243, 245, 248)');v.darkShortcutColors=darkColors[0];await page.screenshot({path:path.join(out,'dark-home-'+width+'.png')});
 await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();server.closeAllConnections();server.close()});
