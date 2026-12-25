const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory,fixturePath,evidence,surface = 'stayz'] = process.argv.slice(2);
assert(directory&&fixturePath&&evidence);
const rows = JSON.parse(fs.readFileSync(fixturePath,'utf8'));
const screens = {
  seller: {suffix:'generalproductquestions',title:'General seller questions',count:17},
  supplier: {suffix:'generalimportjobs',title:'General supplier import jobs',count:21},
  operator: {suffix:'operatorworkspace',title:'Glowz and Gatherz operator workspace',count:23},
  stayz: {suffix:'stayzmerchantbookings',title:'Stayz merchant bookings',count:16},
  general: {suffix:'generalmerchantorders',title:'General merchant orders',count:9},
};
const screen = screens[surface];
assert(screen);
const contentKey = 'dictionary.account.vendor.'+screen.suffix;
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';

async function verify(){
  const server=serve(directory);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[
    '--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page=await browser.newPage({viewport:{width:430,height:860},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const reads=[],unexpected=[],pageErrors=[];
  page.on('pageerror',err=>pageErrors.push(err.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try{
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==host)return route.abort();
      if(request.method()==='GET'&&url.pathname==='/rest/v1/wantiss_cms_content'){
        const field=name=>url.searchParams.get(name)?.replace(/^eq\./,'');
        const key=field('content_key'),locale=field('locale'),status=field('status');
        reads.push({key,locale,status});
        const row=status==='published'&&rows.find(value=>value.locale===locale&&value.content_key===key);
        return route.fulfill({json:row?{...row,id:'00000000-0000-4000-8000-000000800031'}:null});
      }
      unexpected.push({method:request.method(),path:url.pathname});
      return route.abort();
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.goto(origin);
    await button('Screen').click();
    await button(screen.title).click();
    fs.mkdirSync(evidence,{recursive:true});
    for(const [appLocale,storedLocale] of [['fr','fr'],['zh-Hans','zh-CN']]){
      await button('Language').click();
      await button(appLocale).click();
      const {payload}=rows.find(row=>row.locale===storedLocale&&row.content_key===contentKey);
      if(screen.count>20&&appLocale==='fr')await button('Show more fields').click();
      for(const value of Object.values(payload))await page.getByText(value,{exact:true}).waitFor({state:'attached'});
      assert.equal(await page.getByRole('button',{name:'Edit text',exact:true}).count(),screen.count);
      assert.equal(await button('Publish screen draft').count(),0);
      await page.getByText(Object.values(payload)[0],{exact:true}).scrollIntoViewIfNeeded();
      await page.screenshot({path:path.join(evidence,surface+'-account-studio-'+storedLocale+'.png')});
    }
    assert(reads.some(row=>row.key===contentKey&&row.locale==='zh-CN'&&row.status==='published'));
    assert(reads.some(row=>row.key===contentKey&&row.locale==='zh-Hans'&&row.status==='published'));
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(pageErrors,[]);
    const result={key:contentKey,fields:screen.count,readbackLocales:['fr','zh-CN'],legacyChineseFallbackQueried:true,
      editorControls:true,publishControlsForEditor:false,mutationCalls:0};
    fs.writeFileSync(path.join(evidence,'mounted-admin.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  }finally{
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
