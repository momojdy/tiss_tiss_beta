const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence);
const {before, after, removed, business, market, alternateMarket, sku} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const baseline = mode === '--baseline';
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page=await browser.newPage({viewport:{width:450,height:900},serviceWorkers:'block'});
  const errors=[], unexpected=[], reads=[], writes=[];
  let current=before, revoked=false, staleOnce=false, release;
  const delayed=new Promise(resolve=>{release=resolve;});
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try {
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==backend)return route.abort();
      const reply=json=>route.fulfill({json});
      if(url.pathname===rpc+'wantiss_general_list_drafts'){
        assert.equal(request.postDataJSON().p_business_id,business);
        return reply([{id:before.id,title:before.title,revision:before.revision,status:'published',platform:null,job_id:null}]);
      }
      if(url.pathname==='/functions/v1/wantiss-general-media')return reply({assets:[]});
      if(url.pathname===rpc+'wantiss_general_categories')return reply([]);
      if(url.pathname===rpc+'wantiss_general_markets')return reply([
        {id:market,name:'Haiti',country_code:'HT'}, {id:alternateMarket,name:'Canada',country_code:'CA'},
      ]);
      if(url.pathname===rpc+'wantiss_general_get_draft'){
        const input=request.postDataJSON();
        reads.push(input);
        assert.deepEqual(input,{p_business_id:business,p_draft_id:before.id});
        if(revoked)return route.fulfill({status:403,json:{message:'Synthetic membership denial'}});
        if(!baseline&&reads.length===1)return reply({...before,id:alternateMarket});
        if(staleOnce){
          staleOnce=false;
          return reply({...before,revision:after.revision});
        }
        return reply(current);
      }
      if(url.pathname===rpc+'wantiss_general_set_listing_markets'){
        const input=request.postDataJSON();
        writes.push(input);
        assert.deepEqual(input,{
          p_business_id:business,p_draft_id:before.id,p_revision:current.revision,
          p_market_ids:writes.length===4?[]:[alternateMarket],
        });
        if(writes.length===1)return reply(null);
        if(writes.length===2){staleOnce=true;return reply(after.revision);}
        if(writes.length===3){current=after;return reply(after.revision);}
        if(writes.length===4){current=removed;return reply(removed.revision);}
        await delayed;
        return reply(removed.revision+1).catch(()=>undefined);
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=name=>page.getByText(name,{exact:true});
    const canada=page.getByRole('checkbox').filter({hasText:'Canada'});
    const haiti=page.getByRole('checkbox').filter({hasText:'Haiti'});
    const saved=label('Selling markets saved.');
    const save=button('Save selling markets');
    const recover=button('Reload saved markets');
    const unavailable=label('Could not load this product draft.');
    await page.goto(origin);
    await page.getByRole('button').filter({hasText:before.title}).click();
    if(!baseline){
      await unavailable.waitFor();
      assert.equal(await canada.count(),0);
      await button('Retry').click();
    }
    await canada.click();
    await save.click();
    if(baseline){
      await saved.waitFor();
      assert.equal(writes.length,1);
      console.log('Baseline showed Selling markets saved after an empty receipt and unchanged draft.');
      return;
    }

    for(let attempt=0;attempt<2;attempt++){
      await recover.waitFor();
      assert.equal(await saved.count(),0);
      assert.equal(await save.count(),0);
      assert.equal(await canada.isEnabled(),false);
      await recover.click();
      await canada.click();
      await save.click();
    }
    await saved.waitFor();
    assert.equal(await canada.getAttribute('aria-checked'),'true');
    assert.equal(await haiti.getAttribute('aria-checked'),'true');
    await label('Primary').waitFor();
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-market-save-confirmed.png')});

    await canada.click();
    await save.click();
    await canada.waitFor();
    await page.locator('[role=checkbox][aria-checked=false]').filter({hasText:'Canada'}).waitFor();
    await save.waitFor({state:'hidden'});
    assert.equal(await haiti.getAttribute('aria-checked'),'true');

    await canada.click();
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_set_listing_markets'));
    await save.click();
    await pending;
    revoked=true;
    await page.evaluate(()=>globalThis.revokeGeneralMarketFixture());
    await unavailable.waitFor();
    const readsBeforeLate=reads.length;
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(reads.length,readsBeforeLate);
    assert.equal(await saved.count(),0);
    assert.equal(await canada.count(),0);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    const result={draft:before.id,product:before.product_id,business,sku,primaryMarket:market,alternateMarket,
      confirmedRevision:after.revision,removedRevision:removed.revision,wrongDraftRejected:true,missingReceiptDenied:true,
      staleMarketsDenied:true,latestMarketsConfirmed:true,lateReceiptIgnoredAfterRoleChange:true,writes:writes.length};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS exact listing and markets, missing receipt, stale market readback, add/remove and revoked role');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
