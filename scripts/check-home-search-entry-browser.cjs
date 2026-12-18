const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),serve=require('./serve-census-export.cjs');
const root=fs.realpathSync(process.argv[2]),out=path.resolve(process.argv[3]);fs.mkdirSync(out,{recursive:true});
const server=serve(root);let browser;const report={scope:'Actual HomeSearchEntry component, blocked external traffic, in-memory RPC fixture; not native-device acceptance',viewports:[],errors:[]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const executablePath=process.env.CHROME_BIN??['/usr/bin/google-chrome','/usr/bin/chromium'].find(file=>fs.existsSync(file));
 assert.ok(executablePath,'Set CHROME_BIN to a Chromium or Chrome executable');
 browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,430]){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  p.setDefaultTimeout(12000);p.on('pageerror',e=>report.errors.push(String(e)));
  await p.route('**/*',r=>{const u=r.request().url();return u.startsWith(base+'/')||u.startsWith('data:')?r.continue():r.abort();});
  const button=name=>p.getByRole('button',{name,exact:true});
  const input=p.getByTestId('home-search-entry-input');
  const text=async value=>{await p.getByText(value,{exact:true}).first().waitFor();};
  try{
   await p.goto(base,{waitUntil:'domcontentloaded'});await input.waitFor({timeout:45000});
   await text('Wantiss rankings');await p.getByRole('button',{name:/^Rank 1 ·/}).first().waitFor();
   await p.getByRole('button',{name:/^Discover ·/}).first().waitFor();
   assert.equal(await p.getByRole('button',{name:/voice search|microphone|feedback/i}).count(),0);
   const floating=p.getByTestId('home-search-floating-rankings');const bounds=await floating.boundingBox();assert.ok(bounds&&bounds.width<width*.6&&bounds.y+bounds.height<=844,'compact floating ranking control');
   const rankTile=p.getByTestId('home-search-rank-tile').first();const card=await rankTile.boundingBox();assert.ok(card&&card.width<width/3&&card.height<width/2,'compact photo-first tile');
   const header=await input.boundingBox();assert.ok(header&&header.x>=0&&header.x+header.width<=width+1,'search field not clipped');
   await p.screenshot({path:path.join(out,'search-initial-'+width+'.png')});
   await button('Show more').tap();await text('Everyday clothes');await button('Show less').tap();
   await p.getByRole('button',{name:'Search with a photo',exact:true}).last().tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='photo:photo-fixture');
   assert.equal(await p.getByTestId('home-search-entry-add-photo').count(),0);await button('Search with a photo').first().tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='capture:library');
   await button('Shopping guide Canvas shoes').tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='guide:Canvas shoes');
   await button('Refresh suggestions').tap();await text('Lightweight trainers');
   await button('Hide suggestions').tap();assert.equal(await p.getByText('Lightweight trainers',{exact:true}).count(),0);
   await button('Show suggestions').tap();await text('Lightweight trainers');
   await button('Footwear').tap();await p.getByRole('button',{name:/^Rank 1 · Canvas shoes/}).first().waitFor();
   await button('Best sellers').tap();await text('No verified ranks yet. Explore recent listings below.');
   await p.getByRole('button',{name:/^Discover · Canvas shoes/}).first().waitFor();
   assert.equal(await p.getByRole('button',{name:/^Rank /}).count(),0);
   assert.equal(await p.getByRole('button',{name:/^Discover · Cotton shirt/}).count(),0);
   await button('Newest listings').tap();await p.getByRole('button',{name:/^Rank 1 · Canvas shoes/}).first().waitFor();
   await p.getByRole('button',{name:/^Rank 1 · Canvas shoes/}).first().tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='product:fixture-product-1');
   await button('Hide rankings').tap();assert.equal(await p.getByRole('button',{name:/^Rank 1 ·/}).count(),0);await button('Show rankings').tap();await p.getByRole('button',{name:/^Rank 1 ·/}).first().waitFor();
   await input.fill('Canvas');await button('Canvas shoes 1').waitFor();await p.screenshot({path:path.join(out,'autocomplete-'+width+'.png')});await input.fill('Canvas shoes 7');await button('Canvas shoes 1').waitFor();await input.fill('Canvas');await button('Canvas shoes 1').tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='search:Canvas shoes 1');
   await button('Remove').tap();await floating.waitFor();assert.equal(await p.getByRole('button',{name:/feedback/i}).count(),0);
   await button('Clear history').tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='cleared');await text('Your recent searches will appear here.');
   const after=await input.boundingBox();assert.ok(Math.abs(after.y-header.y)<=2,'search header remains anchored');
   await p.screenshot({path:path.join(out,'search-'+width+'.png')});
   // Mount the real guide and results component, rather than recording onGuide only.
   await p.goto(base+'/?results=1',{waitUntil:'domcontentloaded'});await input.waitFor();
   await button('Shopping guide Canvas shoes').tap();
   const guide=p.getByTestId('wantiss-shopping-guide'),results=p.getByTestId('market-search-grid');
   await guide.waitFor();await p.getByTestId('shopping-guide-example').first().waitFor();await results.waitFor({state:'attached'});
   await button('Read guide').waitFor();const previewBox=await guide.boundingBox();assert.ok(previewBox&&previewBox.height<350,'compact preview');
   await p.screenshot({path:path.join(out,'guide-preview-'+width+'.png')});
   await button('Read guide').tap();await button('Show less').waitFor();await guide.waitFor();
   assert.equal(await guide.locator('div').evaluateAll(nodes=>nodes.some(node=>Number(getComputedStyle(node).fontWeight)>=600&&node.childNodes.length===1&&node.firstChild?.nodeType===3)),false,'guide text uses light weights');
   const expanded=await guide.boundingBox();const all=await button('All').boundingBox();assert.ok(expanded&&all&&all.y>expanded.y,'guide and related row are stacked');
   await p.screenshot({path:path.join(out,'guide-expanded-'+width+'.png')});
   await p.getByTestId('shopping-guide-example').first().tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent?.startsWith('product:'));
   await button('Show less').tap();await button('Read guide').waitFor();await guide.waitFor();
   await button('Read guide').tap();await button('Show less').waitFor();
   await button('Show less').tap();await button('Read guide').waitFor();
   await guide.getByRole('button',{name:'Close',exact:true}).tap();await guide.waitFor({state:'detached'});
   await button('Canvas shoes 3').first().tap();await results.getByRole('button',{name:'Canvas shoes 3',exact:true}).first().waitFor();
   assert.equal(await results.getByRole('button',{name:'Canvas shoes 1',exact:true}).count(),0,'refinement queries the catalogue, not just decorative chips');
   await button('All').tap();await results.getByRole('button',{name:'Canvas shoes 1',exact:true}).first().waitFor();
   await button('Edit search').tap();await input.waitFor();assert.equal(await input.inputValue(),'Canvas shoes');
   await p.getByTestId('home-search-entry-submit').tap();await results.waitFor();
   const firstProduct=results.getByRole('button',{name:'Canvas shoes 1',exact:true}).first();
   const productBounds=await firstProduct.boundingBox();assert.ok(productBounds&&Math.abs(productBounds.width-productBounds.height)<=2,'compact square result photo');
   await p.screenshot({path:path.join(out,'results-'+width+'.png')});
   await button('List view').tap();await p.getByTestId('market-search-list').waitFor();await button('Grid view').tap();await results.waitFor();
   await button('Shops').tap();const shops=p.getByTestId('market-search-list');await shops.waitFor();await shops.getByRole('button',{name:'Canvas shoes 3',exact:true}).waitFor();await button('Visit shop Fixture').tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='shop:fixture-shop');
   await p.screenshot({path:path.join(out,'shops-'+width+'.png')});
   await button('Products').tap();await results.waitFor();await button('Relevance').tap();await button('Newest').tap();await button('Apply').tap();await button('Newest').waitFor();
   await button('More actions').tap();await button('Messages').tap();await p.waitForFunction(()=>document.querySelector('[data-testid="fixture-action"]')?.textContent==='messages');
   report.viewports.push({width,status:'PASS',scenarios:['entry header','photo history','single photo-search icon','shopping guide','refresh/hide suggestions','ranking category and metric','sparse rankings and category-scoped discoveries','product navigation','hide/show board','autocomplete submit','floating-only ranking toggle','clear history','guide preview, expand, collapse, close','real example and related refinement','edit query','compact result photo','grid/list and shop tabs','more actions']});
  }catch(e){report.errors.push(String(e));await p.screenshot({path:path.join(out,'failed-'+width+'.png')}).catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.deepEqual(report.errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();server.closeAllConnections();server.close();});
