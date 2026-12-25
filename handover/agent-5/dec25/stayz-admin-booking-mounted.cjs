const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence);
const {booking, first, second} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const baseline = mode === '--baseline';
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/stayz_admin_booking_page';
const privateMarker = 'Synthetic internal request details';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve=>server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport:{width:480,height:900},locale:'en-US',timezoneId:'UTC',serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[], scopes=[], unexpected=[];
  let release, activeStaff=813;
  const delayed = new Promise(resolve=>{release=resolve;});
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket('**/*',socket=>socket.close());
  try {
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin || ['data:','blob:'].includes(url.protocol)) return route.continue();
      if(url.origin!==host || url.pathname!==rpc){
        unexpected.push(request.method()+' '+url.pathname);
        return route.abort();
      }
      const scope=request.postDataJSON();
      scopes.push(scope);
      if(activeStaff!==813)return route.fulfill({json:[]});
      if(scopes.length===1)return route.fulfill({json:[booking,{...booking,title:'Duplicate booking'}]});
      if(scopes.length===5)await delayed;
      const cursor=first[49];
      if(scope.p_before!==null){
        assert.deepEqual(scope,{p_before:cursor.created_at,p_cursor:cursor.id});
        return route.fulfill({json:second});
      }
      assert.deepEqual(scope,{p_before:null,p_cursor:null});
      return route.fulfill({json:first.map(row=>({...row,special:privateMarker}))}).catch(()=>undefined);
    });

    const button=name=>page.getByRole('button',{name,exact:true});
    const label=value=>page.getByText(value,{exact:true});
    const refresh=button('Refresh bookings');
    const row=page.getByRole('button').filter({hasText:booking.title});
    const unavailable=label('Could not load Stayz bookings. Refresh to try again.');
    const empty=label('No Stayz bookings on this page.');
    await page.goto(origin);
    if(baseline){
      await label('Workspace scope').waitFor();
      assert.equal(await refresh.count(),0);
      assert.equal(scopes.length,0);
      console.log('Baseline used the generic Bookings module and never requested the Stayz staff booking page.');
      return;
    }

    await unavailable.waitFor();
    assert.equal(await empty.count(),0);
    assert.equal(await row.count(),0);
    await refresh.click();
    await row.click();
    await label('Booking · '+booking.id).waitFor();
    await label('Property · '+booking.listing_id).waitFor();
    await label('Workspace · '+booking.business_id).waitFor();
    await label('Total · USD 99.50').waitFor();
    const windowLabel=await page.evaluate(({start_at,end_at})=>
      new Date(start_at).toLocaleString()+' – '+new Date(end_at).toLocaleString(),booking);
    await label(windowLabel).waitFor();
    assert.equal(await label(privateMarker).count(),0);
    assert.equal(await label('Orders today').count(),0);
    fs.mkdirSync(evidence,{recursive:true});
    await page.screenshot({path:path.join(evidence,'stayz-admin-booking.png')});

    await button('Next bookings').click();
    await page.getByText('Synthetic foreign property',{exact:true}).waitFor();
    assert.equal(await row.count(),0);
    assert.equal(await label('Total · USD 99.50').count(),0);
    await button('Previous bookings').click();
    await row.waitFor();
    assert.equal(await label('Total · USD 99.50').count(),0);
    assert.deepEqual(scopes.slice(0,4),[
      {p_before:null,p_cursor:null},{p_before:null,p_cursor:null},
      {p_before:first[49].created_at,p_cursor:first[49].id},{p_before:null,p_cursor:null},
    ]);

    const pending=page.waitForRequest(request=>request.url().endsWith(rpc));
    await refresh.click();
    await pending;
    activeStaff=830;
    await page.evaluate(()=>globalThis.setStayzBookingStaff(830,true));
    await empty.waitFor();
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(await row.count(),0);
    assert.equal(await label('Total · USD 99.50').count(),0);

    const readsBeforeRevoking=scopes.length;
    await page.evaluate(()=>globalThis.setStayzBookingStaff(830,false));
    await label('Ecosystem access is required to view Stayz bookings.').waitFor();
    assert.equal(scopes.length,readsBeforeRevoking);
    assert.equal(await refresh.count(),0);
    assert.equal(await empty.count(),0);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    const result={booking:booking.id,property:booking.listing_id,business:booking.business_id,status:booking.status,
      total:booking.total,currency:booking.currency,title:booking.title,start:booking.start_at,end:booking.end_at,
      cursor:scopes[2],staffScopeChanged:true,revokedGrantHidden:true,privateFieldsHidden:true,writes:0};
    fs.writeFileSync(path.join(evidence,'mounted.json'),JSON.stringify(result,null,2)+'\n');
    console.log('PASS exact Stayz Admin booking, sanitized fields, raw cursor, retry, account change and revoked grant');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
