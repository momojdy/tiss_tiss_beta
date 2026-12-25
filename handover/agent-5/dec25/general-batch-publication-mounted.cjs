const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence);
const {before, after, business, market, extra, receipt} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const baseline = mode === '--baseline';
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const sampleId = number => '00000000-0000-4000-8000-'+String(number).padStart(12,'0');
const other = {...before,id:sampleId(8341),title:'Synthetic second batch product'};
const third = {...before,id:sampleId(8342),title:'Synthetic third batch product'};
const fourth = {...before,id:sampleId(8343),title:'Synthetic fourth batch product'};
const queue = [before,other,third,fourth];
const secondProduct = sampleId(8351);

async function verify() {
  const server = serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport:{width:450,height:900},serviceWorkers:'block'});
  const errors=[], writes=[], reads=[], unexpected=[];
  const confirmed = new Map();
  let release, admitThird, revoked=false, wrongMarkets=false, attempts=0;
  const delayed = new Promise(resolve=>{release=resolve;});
  const thirdStarted = new Promise(resolve=>{admitThird=resolve;});
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.routeWebSocket('**/*',socket=>socket.close());
  try {
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==backend)return route.abort();
      const reply=json=>route.fulfill({json});
      if(url.pathname===rpc+'wantiss_general_list_drafts'){
        return reply(queue.map(row=>confirmed.get(row.id)??row));
      }
      if(url.pathname==='/functions/v1/wantiss-general-media')return reply({assets:[]});
      if(url.pathname===rpc+'wantiss_general_markets')return reply([
        {id:market,name:'Haiti'}, {id:extra,name:'Dominican Republic'},
      ]);
      if(url.pathname===rpc+'wantiss_general_get_draft'){
        const input=request.postDataJSON();
        reads.push(input);
        assert.equal(input.p_business_id,business);
        const draft=queue.find(value=>value.id===input.p_draft_id);
        assert(draft);
        if(input.p_draft_id===before.id&&wrongMarkets){
          wrongMarkets=false;
          return reply({...after,listing_markets:before.listing_markets});
        }
        return reply(confirmed.get(input.p_draft_id)??draft);
      }
      if(url.pathname===rpc+'wantiss_general_publish_to_markets'){
        const input=request.postDataJSON();
        writes.push(input);
        assert.equal(input.p_business_id,business);
        assert.equal(input.p_revision,before.revision);
        assert.deepEqual([...input.p_market_ids].sort(),[market,extra].sort());
        assert.equal(revoked,false,'Unexpected publication after revocation for '+input.p_draft_id);
        if(input.p_draft_id===before.id){
          attempts++;
          if(attempts===1)return reply(null);
          if(attempts===2){wrongMarkets=true;return reply(receipt);}
          confirmed.set(before.id,after);
          return reply(receipt);
        }
        if(input.p_draft_id===other.id){
          confirmed.set(other.id,{...after,id:other.id,title:other.title,product_id:secondProduct});
          return reply(secondProduct);
        }
        assert.equal(input.p_draft_id,third.id);
        admitThird();
        await delayed;
        return reply(sampleId(8352)).catch(()=>undefined);
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=value=>page.getByText(value,{exact:false});
    const check=name=>page.getByRole('checkbox').filter({hasText:name});
    const publish=count=>button('Publish '+count+' products in 2 countries');
    await page.goto(origin);
    await page.getByRole('button').filter({hasText:'Batch publish'}).click();
    await check(before.title).click();
    if(!baseline)await check(other.title).click();
    await button('Check '+(baseline?1:2)+' selected products').click();
    await check('Dominican Republic').click();
    if(baseline){
      await publish(1).click();
      await label('Published 1 of 1 products.').waitFor();
      assert.equal(reads.length,1);
      console.log('Baseline counted a published listing after an empty receipt and without a listing readback.');
      return;
    }

    await publish(2).click();
    await label('Confirmed publication for 1 of 2 products.').waitFor();
    assert.equal(confirmed.size,1);
    assert.equal(confirmed.get(other.id).product_id,secondProduct);
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-batch-partial.png')});

    await button('Check 1 selected products').click();
    await publish(1).click();
    await label('Confirmed publication for 0 of 1 products.').waitFor();
    assert.equal(confirmed.size,1);
    await button('Check 1 selected products').click();
    await publish(1).click();
    await label('Confirmed publication for 1 of 1 products.').waitFor();
    assert.equal(confirmed.get(before.id).product_id,receipt);
    await check(third.title).click();
    await check(fourth.title).click();
    await button('Check 2 selected products').click();
    await check('Dominican Republic').click();
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_publish_to_markets'));
    await publish(2).click();
    await pending;
    await thirdStarted;
    revoked=true;
    await page.evaluate(()=>globalThis.revokeGeneralMarketFixture());
    await button('Check 2 selected products').waitFor({state:'hidden'});
    const readsBeforeLate=reads.length;
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(reads.length,readsBeforeLate);
    assert.deepEqual(writes.map(row=>row.p_draft_id),[before.id,other.id,before.id,before.id,third.id]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    const result={draft:before.id,product:receipt,business,markets:[market,extra],
      confirmedPartialBatch:true,emptyReceiptDenied:true,wrongMarketsDenied:true,confirmedRetry:true,
      remainingWritesStoppedAfterRoleChange:true};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS exact batch listing and market receipts, partial success, retry and remaining writes stopped after role change');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
