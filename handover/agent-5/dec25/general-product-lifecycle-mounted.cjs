const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence);
const fixture = JSON.parse(fs.readFileSync(recordFile,'utf8'));
const {editableDraft,submitted,approved,returned,resubmitted,secondApproval,published,withdrawn,reopened,republished,business,market,media,listingId}=fixture;
const baseline=mode==='--baseline';
const backend='https://ycbirmgppwavorwudlrv.supabase.co';
const rpc='/rest/v1/rpc/';

async function verify(){
  const server = serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page=await browser.newPage({viewport:{width:450,height:900},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[],writes=[],reads=[],unexpected=[];
  const counts={};
  let current=editableDraft,revoked=false,holdWithdrawal=false,release,admitWithdrawal;
  const held=new Promise(resolve=>{release=resolve;});
  const withdrawalStarted=new Promise(resolve=>{admitWithdrawal=resolve;});
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try{
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==backend)return route.abort();
      const reply=json=>route.fulfill({json});
      const view=()=>({...current,requires_specific_category:false,merchant_direct_publication:false});
      if(url.pathname===rpc+'wantiss_general_list_drafts'){
        return reply([{id:current.id,title:current.title,revision:current.revision,status:current.status,platform:null,job_id:null}]);
      }
      if(url.pathname==='/functions/v1/wantiss-general-media')return reply({assets:[{id:media,url:null,width:100,height:100}]});
      if(url.pathname===rpc+'wantiss_general_categories')return reply([]);
      if(url.pathname===rpc+'wantiss_general_markets')return reply([{id:market,name:'Haiti',country_code:'HT'}]);
      if(url.pathname===rpc+'wantiss_general_get_draft'){
        const args=request.postDataJSON();
        reads.push(args);
        assert.deepEqual(args,{p_business_id:business,p_draft_id:editableDraft.id});
        if(revoked)return route.fulfill({status:403,json:{message:'Synthetic role denial'}});
        return reply(view());
      }
      const action=url.pathname.slice(rpc.length).replace(/^wantiss_general_/,'');
      if(['submit_product','reopen_approved','publish','withdraw','reopen_published'].includes(action)){
        const args=request.postDataJSON();
        writes.push({action,args});
        assert.deepEqual(args,action==='withdraw'?{p_business_id:business,p_product_id:listingId}
          :{p_business_id:business,p_draft_id:editableDraft.id,p_revision:current.revision});
        counts[action]=(counts[action]||0)+1;
        if(action==='submit_product'){
          if(counts[action]===1)return reply({...editableDraft,id:market,status:'submitted'});
          current=counts[action]===2?submitted:resubmitted;
          return reply(view());
        }
        if(action==='reopen_approved'){
          current=returned;
          return reply(current.revision);
        }
        if(action==='publish'){
          if(counts[action]===1)return reply(listingId);
          current=published;
          return reply(listingId);
        }
        if(action==='reopen_published'){
          current=reopened;
          return reply(current.revision);
        }
        if(holdWithdrawal){
          admitWithdrawal();
          await held;
          return reply(true).catch(()=>undefined);
        }
        if(counts[action]===1)return reply(false);
        current=withdrawn;
        return reply(true);
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=value=>page.getByText(value,{exact:true});
    const submit=button('Submit saved product for review');
    const publish=button('Publish General product');
    const withdraw=button('Withdraw product');
    const reload=button('Reload listing status');
    async function openReview(){
      await page.getByRole('button').filter({hasText:editableDraft.title}).click();
      await button('Review listing').click();
    }
    async function staffReadback(draft){
      await button('Back to products').first().click();
      current=draft;
      await openReview();
    }

    await page.goto(origin);
    await openReview();
    await submit.click();
    if(baseline){
      await submit.waitFor();
      assert.equal(await reload.count(),0);
      await page.waitForLoadState('networkidle');
      assert.equal(reads.length,2);
      assert.equal(writes.length,1);
      console.log('Baseline accepted a mismatched submission receipt and left the stale submit action available.');
      return;
    }

    await reload.waitFor();
    assert.equal(await submit.count(),0);
    await reload.click();
    await submit.click();
    await label('Product submitted for review.').waitFor();
    assert.equal(await submit.count(),0);
    await staffReadback(approved);
    await button('Return to draft').click();
    await label('Product returned to draft.').waitFor();
    await submit.click();
    await label('Product submitted for review.').waitFor();
    await staffReadback(secondApproval);

    await publish.click();
    await reload.waitFor();
    assert.equal(await label('Product published.').count(),0);
    await reload.click();
    await publish.click();
    await label('Product published.').waitFor();
    await withdraw.waitFor();
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-product-published.png')});

    await withdraw.click();
    await reload.waitFor();
    assert.equal(await withdraw.count(),0);
    await reload.click();
    await withdraw.click();
    await label('Product withdrawn.').waitFor();
    await button('Edit and republish product').click();
    await label('Product reopened for editing.').waitFor();

    await staffReadback(republished);
    holdWithdrawal=true;
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_withdraw'));
    await withdraw.click();
    await pending;
    await withdrawalStarted;
    revoked=true;
    await page.evaluate(()=>globalThis.revokeGeneralMarketFixture());
    await label('Could not load this product draft.').waitFor();
    const readsBeforeLate=reads.length;
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(reads.length,readsBeforeLate);
    assert.equal(await label('Product withdrawn.').count(),0);
    assert.equal(await withdraw.count(),0);
    assert.deepEqual(writes.map(write=>write.action),[
      'submit_product','submit_product','reopen_approved','submit_product','publish','publish','withdraw','withdraw','reopen_published','withdraw',
    ]);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    const result={draft:editableDraft.id,product:listingId,business,verifiedPublication:published.revision,
      verifiedWithdrawal:withdrawn.revision,verifiedReopen:reopened.revision,wrongSubmissionDenied:true,
      stalePublicationDenied:true,failedWithdrawalDenied:true,lateReceiptIgnored:true};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS exact submit, return to draft, publish, withdraw and reopen readback with revoked-role isolation');
  }finally{
    release();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
