const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const {editableDraft,market,media,business}=require('../evidence/dec25-general-product-lifecycle/lifecycle-fixture.json');
const [control,fixed,out]=process.argv.slice(2);
const rows=Array.from({length:170},(_,i)=>({id:'00000000-0000-4000-8000-'+String(5000+i).padStart(12,'0'),source_sku_id:'S'+i,name:'Option '+i,price_minor:2000+i,stock:i}));
async function run(browser,mode,kind){
 const server=serve(mode==='control'?control:fixed);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:450,height:910},serviceWorkers:'block'});
 page.setDefaultTimeout(5000);
 let draft={...editableDraft,sku_rows:rows,requires_specific_category:false,quantity_price_scope:'product',quantity_minimum_order:1,quantity_price_tiers:[]};
 let writes=0,reads=0;
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.routeWebSocket('**/*',s=>s.close());
 try{
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   const reply=json=>route.fulfill({json});
   if(url.pathname.endsWith('/wantiss-general-media'))return reply({assets:[{id:media,url:null,width:100,height:100}]});
   const action=url.pathname.split('/wantiss_general_')[1];
   if(action==='list_drafts')return reply([draft]);
   if(action==='categories')return reply([]);
   if(action==='markets')return reply([{id:market,name:'Haiti',country_code:'HT'}]);
   if(!['get_draft','save_product','set_quantity_pricing'].includes(action))return route.abort();
   const args=req.postDataJSON();
   assert.equal(args.p_business_id,business);assert.equal(args.p_draft_id,draft.id);
   if(action==='get_draft'){reads++;return reply(draft);}
   writes++;assert.equal(args.p_revision,draft.revision);
   draft={...draft,revision:draft.revision+1,status:'draft'};
   if(action==='save_product'){
    assert.deepEqual(args.p_skus,rows);
    const receipt=structuredClone(draft);
    if(kind==='short')draft.sku_rows=rows.slice(0,150);
    if(kind==='price')receipt.sku_rows[169].price_minor++;
    if(kind==='valid')draft.sku_rows=rows.slice().reverse();
    return reply(receipt);
   }
   draft={...draft,quantity_price_tiers:args.p_tiers};
   return reply({draft_id:draft.id,status:'draft',revision:draft.revision,quantity_price_tiers:args.p_tiers,
    quantity_minimum_order:1,quantity_price_scope:kind==='scope'?'sku':'product'});
  });
  const btn=name=>page.getByRole('button',{name,exact:true});
  await page.goto(origin);
  await page.getByRole('button').filter({hasText:draft.title}).click();
  const tiers=['scope','tiers'].includes(kind);
  if(tiers){
   await page.getByText('Pricing & stock',{exact:true}).click();
   await btn('+ Add tier').click();await btn('Save quantity pricing').click();
  }else await btn('Save draft').click();
  const failed=mode==='fixed'&&!['valid','tiers'].includes(kind);
  if(failed){
   await page.getByText(/Could not confirm all saved/).waitFor();
   assert.equal(await btn('Save draft').count(),0);
   assert(!(await page.locator('body').innerText()).includes('Quantity prices saved.'));
  }else if(tiers)await page.getByText('Quantity prices saved.',{exact:true}).waitFor();
  else {
   await page.waitForFunction(()=>document.body.innerText.includes('Variants (150)')||document.body.innerText.includes('Variants (170)'));
   if(kind==='short')await page.getByText('Variants (150)',{exact:true}).waitFor();
   else await page.waitForFunction(()=>!document.querySelector('[role="progressbar"]'));
  }
  assert.equal(reads,2);assert.equal(writes,1);assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(out,mode+'-'+kind+'.png')});
  console.log(mode,kind,failed?'withheld confirmation and hid actions':tiers?'showed quantity confirmation':'displayed '+draft.sku_rows.length+' variants','one write and one fresh read');
 }catch(e){console.error(mode,kind,(await page.locator('body').innerText()).slice(-350));throw e;}
 finally{await page.close();await new Promise(r=>server.close(r));}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 try{for(const kind of ['short','scope'])await run(browser,'control',kind);
 for(const kind of ['short','price','scope','valid','tiers'])await run(browser,'fixed',kind);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
