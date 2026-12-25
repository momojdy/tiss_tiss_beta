const assert = require('node:assert/strict');
const {writeFileSync, mkdirSync} = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, evidence, mode] = process.argv.slice(2);
const baseline = mode === '--baseline';
assert(directory && evidence);
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const product = id(30), sku = id(31), stock = 5;
const revision = '2026-12-25T00:00:00.123456+00:00';
const initial = {sku_id:sku,sku_name:'Fixture blue',retail_price_minor:2900,currency:'USD',
  available_units:stock,group_price_minor:null,minimum_buyers:null,group_duration_minutes:null,
  campaign_ends_at:null,planned_units:null,updated_at:null};
const contentKey = 'dictionary.account.vendor.generalgroupbuydraft';
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';

async function run() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport:{width:390,height:850},serviceWorkers:'block',timezoneId:'UTC'});
  page.setDefaultTimeout(15000);
  const writes = [], unexpected = [], errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  let nextRead, currentRow=initial, wrongRead=false, second=false, readCount=0;
  let releaseFinal;
  const final = new Promise(resolve=>{releaseFinal=resolve;});

  try {
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      if (url.origin===origin||['data:','blob:'].includes(url.protocol)) return route.continue();
      if (url.origin!==host) return route.abort();
      if (url.pathname==='/functions/v1/wantiss-public-content') {
        return route.fulfill({json:{assets:[],content:[{content_key:contentKey,locale:'en',
          version:1,payload:{draft_open:'Fixture Group Buy setup',draft_saved:'Fixture confirmed private draft'}}]}});
      }
      if (!url.pathname.startsWith(rpc)) return route.abort();
      const name = url.pathname.slice(rpc.length), input = route.request().postDataJSON();
      assert.equal(input.p_product_id,product);
      if (name==='wantiss_general_group_buy_drafts') {
        ++readCount;
        if (second) return route.fulfill({json:[]});
        const row = wrongRead ? {...currentRow,sku_id:id(32)} : currentRow;
        wrongRead = false;
        return route.fulfill({json:nextRead==='malformed' ? (nextRead=undefined,{rows:[]}) : [row]});
      }
      if (name==='wantiss_general_group_campaign_markets') return route.fulfill({json:[]});
      if (name!=='wantiss_general_save_group_buy_draft') {
        unexpected.push(name);
        return route.abort();
      }
      writes.push(input);
      assert.equal(input.p_sku_id,sku);
      if (writes.length===1) return route.fulfill({json:null});
      if (writes.length===4) await final;
      currentRow = {...initial,updated_at:revision,group_price_minor:input.p_group_price_minor,
        minimum_buyers:input.p_minimum_buyers,group_duration_minutes:input.p_group_duration_minutes,
        campaign_ends_at:input.p_campaign_ends_at,planned_units:input.p_planned_units};
      wrongRead = writes.length===2;
      return route.fulfill({json:{status:'draft',updated_at:revision}});
    });
    const button = name => page.getByRole('button',{name,exact:true});
    const label = name => page.getByText(name,{exact:true});
    const open = baseline ? 'Group Buy setup' : 'Fixture Group Buy setup';
    const saved = baseline ? 'Private draft saved' : 'Fixture confirmed private draft';
    const submit = button('Save Group Buy draft');
    const fields = page.getByRole('textbox');
    await page.goto(origin);
    if (!baseline) {
      nextRead = 'malformed';
      await button(open).click();
      await label('Could not load campaigns.').waitFor();
      await button('Retry').click();
    } else {
      await button(open).click();
    }
    await submit.waitFor();
    for (const [index,value] of ['20.00','2','60','2099-01-01','12:00','4'].entries()) {
      await fields.nth(index).fill(value);
    }
    await submit.click();
    if (baseline) {
      await label(saved).waitFor();
      console.log('Baseline displayed saved after the server returned no receipt');
      assert.equal(writes.length,1);
      return;
    }
    await label('Could not save the Group Buy draft.').waitFor();
    assert.equal(await label(saved).count(),0);
    assert.equal(await submit.isEnabled(),false);
    await button('Retry').click();
    await submit.waitFor();
    for (const [index,value] of ['20.00','2','60','2099-01-01','12:00','4'].entries()) {
      await fields.nth(index).fill(value);
    }
    await submit.click();
    await label('Could not save the Group Buy draft.').waitFor();
    assert.equal(await label(saved).count(),0);
    await button('Retry').click();
    await label(saved).waitFor();
    await fields.nth(0).fill('19.50');
    assert.equal(await label(saved).count(),0);
    await submit.click();
    await label(saved).waitFor();
    assert.equal(writes[2].p_expected_updated_at,revision);
    assert.equal(writes[2].p_group_price_minor,1950);
    await fields.nth(0).fill('19.00');
    const pending = page.waitForRequest(request=>request.url().endsWith('/wantiss_general_save_group_buy_draft'));
    await submit.click();
    await pending;
    second = true;
    await button('Switch merchant fixture').click();
    await label('Second workspace').waitFor();
    await button(open).click();
    await label('Variant unavailable').waitFor();
    const beforeLateReceipt = readCount;
    const lateReceipt = page.waitForResponse(response=>response.url().endsWith('/wantiss_general_save_group_buy_draft'));
    releaseFinal();
    await lateReceipt;
    assert.equal(readCount,beforeLateReceipt);
    assert.equal(await label(saved).count(),0);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'group-buy-other-workspace.png')});
    const result = { product,sku,stock,malformedReadAndRetry:true,invalidReceiptDenied:true,
      mismatchedSkuReadbackDenied:true,authoritativeSaveConfirmed:true,exactRevisionPreserved:true,
      lateWorkspaceReceiptDiscarded:true,checkoutMutations:0 };
    writeFileSync(path.join(evidence,'group-buy-mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  } finally {
    releaseFinal();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
