const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory,records,evidence,mode] = process.argv.slice(2);
assert(directory&&records&&evidence);
const {initial,receipt,reviewed}=JSON.parse(fs.readFileSync(records,'utf8'));
const baseline=mode==='--baseline';

async function run(){
  const server=serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const host='https://ycbirmgppwavorwudlrv.supabase.co';
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page=await browser.newPage({viewport:{width:425,height:880},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const writes=[],errors=[];
  let quoteReads=0,activeStaff=1903,releaseLast,quote=initial;
  const held=new Promise(resolve=>{releaseLast=resolve;});
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try{
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==host)return route.abort();
      if(url.pathname==='/rest/v1/konsoliss_booking_quotes'){
        ++quoteReads;
        if(!baseline&&quoteReads===1)return route.fulfill({status:403,json:{message:'Synthetic read unavailable'}});
        if(activeStaff!==1903)return route.fulfill({json:[]});
        return route.fulfill({json:[quote]});
      }
      if(url.pathname==='/rest/v1/rpc/konsoliss_admin_quote_action'){
        const args=request.postDataJSON();
        assert.equal(args.p_id,initial.id);
        assert.equal(args.p_action,'review');
        writes.push(args);
        if(writes.length===1)return route.fulfill({json:null});
        if(writes.length===3)await held;
        quote=reviewed;
        return route.fulfill({json:receipt});
      }
      if(url.pathname.startsWith('/rest/v1/konsoliss_')&&request.method()==='GET')return route.fulfill({json:[]});
      return route.abort();
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    const note=page.getByPlaceholder('Why this action is justified');
    const summary='Request review recorded and audited. Live payment remains disabled.';
    const unavailable='Could not load booking operations. Check your Super Admin access and connection.';
    const unconfirmed='Could not confirm the quote update. Check the refreshed request before trying again.';
    const empty='No quote requests have been submitted.';
    const decide=async()=>{
      await button('Open review').click();
      await note.fill('Synthetic staff audit note');
      await button('In review').click();
    };

    await page.goto(origin);
    if(!baseline){
      await page.getByText(unavailable,{exact:true}).waitFor();
      assert.equal(await page.getByText(empty,{exact:true}).count(),0);
      await button('Retry booking operations').click();
    }
    await decide();
    if(baseline){
      await page.getByText(summary,{exact:true}).waitFor();
      assert.equal(writes.length,1);
      console.log('Baseline displayed quote review success for a missing receipt');
      return;
    }
    await page.getByText(unconfirmed,{exact:true}).waitFor();
    assert.equal(await page.getByText(summary,{exact:true}).count(),0);
    await decide();
    await page.getByText(summary,{exact:true}).waitFor();
    await page.getByText(new RegExp('in_review.*'+initial.id.slice(0,8))).waitFor();
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'konsoliss-quote-reviewed.png')});
    const pending=page.waitForRequest(request=>request.url().endsWith('/konsoliss_admin_quote_action'));
    await decide();
    await pending;
    activeStaff=1904;
    await page.evaluate(()=>globalThis.setKonsolissStaff(1904,'super_admin'));
    await page.getByText(empty,{exact:true}).waitFor();
    const readBeforeLate=quoteReads;
    const oldResponse=page.waitForResponse(response=>response.url().endsWith('/konsoliss_admin_quote_action'));
    releaseLast();
    await oldResponse;
    assert.equal(quoteReads,readBeforeLate);
    assert.equal(await page.getByText(summary,{exact:true}).count(),0);
    assert.equal(await button('Open review').count(),0);
    await page.evaluate(()=>globalThis.setKonsolissStaff(1904,'staff'));
    await page.getByText(empty,{exact:true}).waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    const result={quote:initial.id,exactVersion:receipt.quote_version,noFalseEmptyOnReadError:true,
      uncertainReceiptDenied:true,matchedReceiptConfirmed:true,otherStaffIsolated:true,revokedViewHidden:true,
      successfulApprovalInBrowser:false,checkoutMutations:0};
    fs.writeFileSync(path.join(evidence,'konsoliss-mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  }finally{
    releaseLast();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
