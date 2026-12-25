const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory,records,evidence,mode]=process.argv.slice(2);
assert(directory&&records&&evidence);
const baseline=mode==='--baseline';
const {initial,confirmed,business,foreignBusiness,draft,product,blue,red}=JSON.parse(fs.readFileSync(records,'utf8'));
const host='https://ycbirmgppwavorwudlrv.supabase.co';
const rpc='/rest/v1/rpc/';

async function verify(){
  const server=serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page=await browser.newPage({viewport:{width:430,height:870},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const writes=[],reads=[],unexpected=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  let promotions=0,release;
  const deferred=new Promise(resolve=>{release=resolve;});
  try{
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==host||!url.pathname.startsWith(rpc))return route.abort();
      const name=url.pathname.slice(rpc.length),input=request.postDataJSON(),reply=json=>route.fulfill({json});
      if(name==='wantiss_general_promotions'){
        ++promotions;
        assert.equal(input.p_product_id,product);
        return reply([]);
      }
      if(name==='wantiss_general_get_draft'){
        reads.push(input);
        assert.equal(input.p_draft_id,draft);
        if(input.p_business_id===foreignBusiness)return route.fulfill({status:403,json:{message:'Synthetic workspace scope denial'}});
        assert.equal(input.p_business_id,business);
        if(reads.length===1)return reply({...initial,product_id:foreignBusiness});
        return reply(writes.length>=2?confirmed:initial);
      }
      if(name!=='wantiss_general_update_inventory'){
        unexpected.push(name);
        return route.abort();
      }
      writes.push(input);
      assert.deepEqual(input,{p_product:product,p_sku:blue,p_inventory:writes.length===3?7:6});
      if(writes.length===3)await deferred;
      return reply(null);
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=value=>page.getByText(value,{exact:true});
    const firstStock=label('Fixture blue · current stock 8');
    const currentStock=label('Fixture blue · current stock 6');
    const sibling=label('Fixture red · current stock 6');
    const unavailable=label('Could not load product stock.');
    const recover=label('Could not confirm the stock update. Refresh before trying again.');
    const confirmation=label('Stock updated.');
    const refresh=button('Refresh stock');
    const update=()=>button('Update stock').nth(baseline?0:initial.published_skus.findIndex(row=>row.id===blue));
    const input=()=>baseline?page.getByRole('textbox').nth(2):page.getByLabel('Fixture blue stock',{exact:true});

    await page.goto(origin);
    await button('Stock and merchant discounts').click();
    if(!baseline){
      await unavailable.waitFor();
      assert.equal(await update().count(),0);
      await refresh.click();
    }
    await firstStock.waitFor();
    if(!baseline){
      await input().fill('100000001');
      assert.equal(await update().isEnabled(),false);
    }
    await input().fill('6');
    const discountReload=baseline?page.waitForResponse(response=>response.url().endsWith('/wantiss_general_promotions')):null;
    await update().click();
    if(baseline){
      await discountReload;
      assert.equal(await firstStock.count(),1);
      assert.equal(await currentStock.count(),0);
      assert.deepEqual(reads,[]);
      console.log('Baseline sent the authorized stock update and reloaded discounts instead of stock');
      return;
    }
    await recover.waitFor();
    assert.equal(await firstStock.count(),0);
    assert.equal(await confirmation.count(),0);
    await refresh.click();
    await firstStock.waitFor();
    await input().fill('6');
    await update().click();
    await confirmation.waitFor();
    await currentStock.waitFor();
    await sibling.waitFor();
    await label('Revision refreshes 1').waitFor();
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-stock-confirmed.png')});

    await input().fill('7');
    const pending=page.waitForRequest(request=>request.url().endsWith('/wantiss_general_update_inventory'));
    await update().click();
    await pending;
    assert.equal(await button('Create merchant discount').isEnabled(),false);
    await button('Switch inventory workspace').click();
    await label('Synthetic second workspace').waitFor();
    await unavailable.waitFor();
    const before=reads.filter(read=>read.p_business_id===business).length;
    const response=page.waitForResponse(item=>item.url().endsWith('/wantiss_general_update_inventory'));
    release();
    await response;
    assert.equal(reads.filter(read=>read.p_business_id===business).length,before);
    assert.equal(await currentStock.count(),0);
    assert.equal(await sibling.count(),0);
    assert.equal(await confirmation.count(),0);
    assert.equal(promotions,1);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    const result={product,draft,sku:blue,sharedSku:red,confirmedStock:6,initialMismatchedProductDenied:true,
      staleQuantityRequiresRefresh:true,savedBothSkuLabels:true,editorRevisionRefreshed:true,
      foreignWorkspaceDenied:true,lateReadbackDiscarded:true,stockWrites:writes.length,discountWrites:0,checkoutWrites:0};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  }finally{
    release();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
