const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence);
const {queuedReview, media, reviewReceipt} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const baseline = mode === '--baseline';
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64');
const photo = backend+'/storage/v1/object/sign/review/synthetic.png';
const laterReview = {...queuedReview,id:'00000000-0000-4000-8000-000000008012',title:'Synthetic second submitted product'};
const audit = 'Synthetic exact review audit';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page=await browser.newPage({viewport:{width:480,height:920},serviceWorkers:'block'});
  const errors=[], writes=[], photoReads=[], unexpected=[];
  let queue=[queuedReview], reads=0, activeStaff=1, release;
  const held=new Promise(resolve=>{release=resolve;});
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try {
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==backend)return route.abort();
      const reply=json=>route.fulfill({json});
      if(url.pathname===rpc+'wantiss_general_admin_review_queue'){
        reads++;
        assert.deepEqual(request.postDataJSON(),{p_offset:0,p_limit:25});
        if(!baseline&&reads===1)return reply([{...queuedReview,skus:null}]);
        return reply(activeStaff===1?queue:[]);
      }
      if(url.pathname==='/functions/v1/wantiss-general-media'){
        const input=request.postDataJSON();
        assert.deepEqual(input,{action:'review',review_id:queuedReview.id});
        photoReads.push(input.review_id);
        const asset={id:media,url:photo};
        return reply({assets:photoReads.length===1?[asset,asset]:[asset]});
      }
      if(url.href===photo)return route.fulfill({body:png,contentType:'image/png'});
      if(url.pathname===rpc+'wantiss_general_admin_decide'){
        const input=request.postDataJSON();
        writes.push(input);
        assert.equal(input.p_reason,audit);
        if(baseline)return reply(null);
        if(writes.length<=3){
          assert.deepEqual(input,{p_review_id:queuedReview.id,p_decision:'approved',p_reason:audit});
          if(writes.length===1)return reply({status:'rejected'});
          if(writes.length===3)queue=[];
          return reply(reviewReceipt);
        }
        assert.deepEqual(input,{p_review_id:laterReview.id,p_decision:'rejected',p_reason:audit});
        await held;
        return reply({status:'rejected'});
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });

    const button=value=>page.getByRole('button',{name:value,exact:true});
    const label=value=>page.getByText(value,{exact:true});
    const approve=button('Approve product');
    const confirm=button('Confirm decision');
    const saved=label('Product review saved');
    const stale=label('This review page or your access changed. Close the form and reopen the current product.');
    const uncertain=label('Could not confirm the product decision. Close the form and check the refreshed queue before trying again.');
    async function openDecision(action){
      await button(action).click();
      await page.getByLabel('Reason (audit log)',{exact:true}).fill(audit);
    }
    async function staff(id,access){
      activeStaff=id;
      await page.evaluate(([id,access])=>globalThis.setProductReviewStaff(id,access),[id,access]);
    }

    await page.goto(origin);
    if(!baseline){
      await label('Product reviews could not be loaded. Refresh to retry.').waitFor();
      assert.equal(await approve.count(),0);
      await button('Retry').click();
    }
    await label(queuedReview.title).waitFor();
    if(baseline){
      await openDecision('Reject product');
      await confirm.click();
      await saved.waitFor();
      assert.equal(writes.length,1);
      console.log('Baseline reported a saved product decision after receiving no moderation receipt.');
      return;
    }

    assert.equal(await approve.isEnabled(),false);
    await button('Load private photos').click();
    await label('Could not load private review photos. Try again.').waitFor();
    assert.equal(await approve.isEnabled(),false);
    await button('Load private photos').click();
    for(let failure=0;failure<2;failure++){
      if(failure===1)await button('Load private photos').click();
      await openDecision('Approve product');
      await confirm.click();
      await uncertain.waitFor();
      assert.equal(await saved.count(),0);
      await confirm.click();
      await stale.waitFor();
      assert.equal(writes.length,failure+1);
      await button('Cancel').click();
    }
    await button('Load private photos').click();
    await openDecision('Approve product');
    await confirm.click();
    await saved.waitFor();
    await label('No records match this view.').waitFor();
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-product-review-confirmed.png')});

    queue=[laterReview];
    await button('Refresh').click();
    await openDecision('Reject product');
    await staff(1,'view');
    await confirm.click();
    await stale.waitFor();
    assert.equal(writes.length,3);
    await button('Cancel').click();
    await staff(1,'manage');
    await openDecision('Reject product');
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_admin_decide'));
    await confirm.click();
    await pending;
    await staff(2,'manage');
    await label('No records match this view.').waitFor();
    const before=reads;
    release();
    await stale.waitFor();
    assert.equal(reads,before);
    assert.equal(await label(laterReview.title).count(),0);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    const result={review:queuedReview.id,draft:queuedReview.draft_id,media,
      wrongStatusDenied:true,queueReadbackRequired:true,approvalConfirmed:true,revokedFormDenied:true,
      lateReceiptIgnored:true,malformedQueueDenied:true,duplicateMediaDenied:true,receivedPhotos:photoReads.length};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS exact product review approval and queue readback, bad receipts, private photo recovery, revoked and replaced staff');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
