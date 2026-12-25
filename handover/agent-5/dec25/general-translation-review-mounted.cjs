const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory,fixture,evidence,mode] = process.argv.slice(2);
assert(directory&&fixture&&evidence);
const baseline=mode==='--baseline';
const {first,second,receipt,author}=JSON.parse(fs.readFileSync(fixture,'utf8'));
const backend='https://ycbirmgppwavorwudlrv.supabase.co';
const rpc='/rest/v1/rpc/';
const stale='This translation form is out of date. Reopen it from the current results.';
const failed='Could not confirm this translation save. Check the refreshed product before trying again.';

async function verify(){
  const server=serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[
    '--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page=await browser.newPage({viewport:{width:430,height:850},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  const writes=[],errors=[],unexpected=[];
  const other='10000000-0000-4000-8000-000000000052';
  let live=first,staff=author,workReads=0,releaseWrite;
  const deferred=new Promise(resolve=>{releaseWrite=resolve;});
  try{
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==backend||!url.pathname.startsWith(rpc))return route.abort();
      const name=url.pathname.slice(rpc.length),data=req.postDataJSON(),reply=json=>route.fulfill({json});
      if(name==='wantiss_general_admin_translation_health'){
        return reply({products:1,complete_products:0,translation_rows:0,required_rows:5,categories:1,complete_categories:1});
      }
      if(name==='wantiss_general_admin_translation_work'){
        ++workReads;
        if(!baseline&&workReads===1)return reply({bad:'wrong-shaped work response'});
        if(staff===other)return reply([]);
        return reply([live]);
      }
      if(name!=='wantiss_general_admin_save_translation'){
        unexpected.push(name);
        return route.abort();
      }
      writes.push(data);
      assert.equal(data.p_product_id,first.id);
      assert.equal(data.p_source_title,first.title);
      assert.equal(data.p_source_description,first.description);
      assert.equal(data.p_locale,'en');
      assert.equal(data.p_title,receipt.title);
      assert.deepEqual(data.p_search_terms,receipt.search_terms);
      if(writes.length===1)return reply(null);
      if(writes.length===2)return reply({...receipt,locale:'fr'});
      if(writes.length===4)await deferred;
      live=second;
      return reply(receipt);
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=value=>page.getByText(value,{exact:true});
    const refresh=button('Refresh');
    const save=button('Save translation');
    const cancel=button('Cancel');
    const success=label('Translation saved');
    const fixtureStaff=async(identity,level)=>{
      staff=identity;
      await page.evaluate(([owner,permission])=>globalThis.setTranslationFixtureStaff(owner,permission),[identity,level]);
    };
    const edit=async(present=false)=>{
      await button('English · '+(present?'Complete':'Missing')).click();
      await page.getByLabel('Title',{exact:true}).fill(receipt.title);
      await page.getByLabel('Description',{exact:true}).fill(receipt.description);
      await page.getByLabel('Search phrases (one per line)',{exact:true}).fill(receipt.search_terms.join('\n'));
      await page.getByLabel('Reason for change',{exact:true}).fill('Synthetic translation review');
    };

    await page.goto(origin);
    await button('+').click();
    if(!baseline){
      await label('Could not load translations.').waitFor();
      assert.equal(await label('No matching products').count(),0);
      await refresh.click();
    }
    await label(first.title).waitFor();
    await button('Original description').click();
    await label('Verified-format garment measurement tables: 1').waitFor();

    await edit();
    await save.click();
    if(baseline){
      await success.waitFor();
      assert.equal(writes.length,1);
      console.log('Baseline reported a translation save after a null receipt');
      return;
    }
    await label(failed).waitFor();
    assert.equal(await success.count(),0);
    await save.click();
    await label(stale).waitFor();
    assert.equal(writes.length,1);
    await cancel.click();

    await edit();
    await save.click();
    await label(failed).waitFor();
    assert.equal(await success.count(),0);
    assert.equal(writes.length,2);
    await cancel.click();

    await edit();
    await fixtureStaff(author,'view');
    await save.click();
    await label(stale).waitFor();
    assert.equal(writes.length,2);
    await fixtureStaff(author,'manage');
    await save.click();
    await label(stale).waitFor();
    assert.equal(writes.length,2);
    await cancel.click();

    await edit();
    await save.click();
    await label(receipt.title).waitFor();
    await success.waitFor();
    assert.equal(writes[2].p_expected_updated_at,null);
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-translation-receipt.png')});
    await success.waitFor({state:'hidden'});

    await edit(true);
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_admin_save_translation'));
    await save.click();
    await pending;
    assert.equal(writes[3].p_expected_updated_at,receipt.updated_at);
    await fixtureStaff(other,'manage');
    const beforeLate=workReads;
    const response=page.waitForResponse(res=>res.url().endsWith('/wantiss_general_admin_save_translation'));
    releaseWrite();
    await response;
    await label(stale).waitFor();
    assert.equal(workReads,beforeLate);
    await cancel.click();
    await button('+').click();
    await label('No matching products').waitFor();
    assert.equal(await success.count(),0);
    assert.equal(await label(receipt.title).count(),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    const result={product:receipt.product_id,locale:receipt.locale,invalidQueueDenied:true,canonicalSizeReview:true,
      unconfirmedReceiptsDenied:true,staleFormPreventedRepeat:true,viewOnlyStaffDenied:true,confirmedReceiptDisplayed:true,
      lateStaffReceiptIsolated:true,exactTimestampRoundTrip:true,commerceWrites:0};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  }finally{
    releaseWrite();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
