const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, copyFile, evidence, locale] = process.argv.slice(2);
assert(directory && recordFile && copyFile && evidence);
const languages = {fr:'Français', 'zh-CN':'简体中文', es:'Español'};
assert(languages[locale]);
const {order, accepted, shipped, business} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const published = JSON.parse(fs.readFileSync(copyFile, 'utf8'));
const key = 'dictionary.account.vendor.generalmerchantorders';
const payload = Object.fromEntries(Object.entries(published.find(row=>row.locale===locale && row.content_key===key).payload)
  .map(([field,value])=>[field,locale==='es'?value.replace(/ · CMS$/,''):value]));
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const planted = 'Synthetic order field from the CMS payload';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport: {width: 440, height: 880}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const scopes = [], writes = [], errors = [], unexpected = [], contentReads = [], preferences = [];
  const user = {id:'00000000-0000-4000-8000-000000001701',aud:'authenticated',role:'authenticated'};
  await page.addInitScript(({user})=>{
    localStorage.setItem('sb-ycbirmgppwavorwudlrv-auth-token',JSON.stringify({
      access_token:'synthetic-order-session',refresh_token:'synthetic-order-refresh',
      expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user,
    }));
  },{user});
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());

  let releaseFirstRead, current = order;
  const firstPagePending = new Promise(resolve => { releaseFirstRead = resolve; });
  const siblings = Array.from({length:29}, (_, index)=>({
    ...shipped,
    id:'00000000-0000-4000-8000-'+String(2200+index).padStart(12,'0'),
    state:'delivered',
  }));
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if(url.origin===origin || ['data:','blob:'].includes(url.protocol)) return route.continue();
      if(url.origin!==backend) return route.abort();
      const reply = json => route.fulfill({json});
      if(url.pathname==='/functions/v1/wantiss-public-content') {
        const language = request.postDataJSON().locale;
        contentReads.push(language);
        const content = published.filter(row=>row.locale===language && !(locale==='es' && language==='es'))
          .map(row=>({...row,payload:{...row.payload,orderId:planted,totalMinor:planted,merchantCanRefund:planted}}));
        return reply({assets:[],content});
      }
      if(url.pathname==='/rest/v1/user_settings' && request.method()==='GET') {
        preferences.push(url.searchParams.get('user_id'));
        return reply({language:languages[locale]});
      }
      if(url.pathname===rpc+'wantiss_general_payout_preference') return reply(null);
      if(url.pathname===rpc+'wantiss_general_orders') {
        const args = request.postDataJSON();
        assert.equal(args.p_business_id,business);
        assert.equal(args.p_limit,30);
        scopes.push(args.p_offset);
        if(scopes.length===1) {
          await firstPagePending;
          return reply({malformed:true});
        }
        if(args.p_offset===30) return reply([]);
        assert.equal(args.p_offset,0);
        return reply([current,...siblings]);
      }
      if(url.pathname===rpc+'wantiss_general_order_action') {
        const args = request.postDataJSON();
        assert.equal(args.p_order_id,order.id);
        writes.push(args.p_action);
        if(writes.length===1) return reply(null);
        current = args.p_action==='accept' ? accepted : shipped;
        return reply(current);
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });
    const label = value => page.getByText(value, {exact:true});
    const button = value => page.getByRole('button', {name:value,exact:true});
    await page.goto(origin);
    await page.getByLabel(payload.listLoading,{exact:true}).waitFor();
    releaseFirstRead();
    await label(payload.listUnavailable).waitFor();
    await button(payload.refresh).click();
    await label(order.id).waitFor();
    await page.getByText(/55\.25.*Merchant proceeds/).first().waitFor();
    await label('2 × Fixture jacket · Blue').first().waitFor();
    await button(payload.next).click();
    await label(payload.emptyPage).waitFor();
    await button(payload.previous).click();
    await label(order.id).waitFor();
    await button('Accept order').click();
    await label(payload.updateUnconfirmed).waitFor();
    assert.equal(await label(order.id).count(),0);
    await button(payload.refresh).click();
    await button('Accept order').click();
    await label(payload.updateConfirmed).waitFor();
    await page.getByLabel('Tracking or handoff reference',{exact:true}).fill(shipped.fulfillment_reference);
    await button('Mark dispatched / ready for pickup').click();
    await label(payload.waitingForReceipt).waitFor();
    await label(payload.updateConfirmed).waitFor();
    assert.equal(await label(planted).count(),0);
    assert.deepEqual(writes,['accept','accept','ship']);
    assert.deepEqual(scopes,[0,0,30,0,0,0,0]);
    assert(contentReads.includes('en') && contentReads.includes(locale));
    if(locale==='zh-CN') assert(contentReads.includes('zh-Hans'));
    assert(preferences.length && preferences.every(value=>value==='eq.'+user.id));
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'general-order-copy.png')});
    const result = {locale,cmsPublished:locale!=='es',verifiedFields:Object.keys(payload),
      order:order.id,sku:order.items[0].sku_id,business,totalMinor:order.total_minor,
      pagingOffsets:scopes,appliedActions:writes,accountPreferenceWrites:0,unexpectedRequests:unexpected.length};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS all nine order presentation fields, existing operational order and account language');
  } finally {
    releaseFirstRead();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
