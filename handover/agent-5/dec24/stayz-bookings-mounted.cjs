const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, fixturePath, evidence] = process.argv.slice(2);
assert(directory && fixturePath && evidence, 'Pass the merchant web export, isolated booking fixture and evidence directory');
const {business, foreignBusiness, property, first, second, booking} = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const storageLocale=process.env.WANTISS_STAYZ_BOOKING_STORAGE_LOCALE;
const languageLabels={fr:'Français','zh-CN':'简体中文'};
const publishedFile=process.env.WANTISS_STAYZ_BOOKING_COPY_READBACK;
const published=publishedFile?JSON.parse(fs.readFileSync(publishedFile,'utf8')):[];
const payload=storageLocale?published.find(row=>row.locale===storageLocale)?.payload:{};
assert(payload,'Supply the isolated CMS readback for the requested locale');
const copy=(key,fallback)=>payload[key]??fallback;


async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page = await browser.newPage({viewport: {width: 390, height: 840}, timezoneId: 'UTC', serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  if(storageLocale){
    const user={id:'00000000-0000-4000-8000-000000000812',aud:'authenticated',role:'authenticated'};
    await page.addInitScript(({user})=>{
      localStorage.setItem('sb-ycbirmgppwavorwudlrv-auth-token',JSON.stringify({
        access_token:'synthetic-booking-session',refresh_token:'synthetic-booking-refresh',
        expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user,
      }));
    },{user});
  }
  const pageReads = [], detailReads = [], unexpected = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  let release, held = false;
  const deferred = new Promise(resolve => { release = resolve; });
  let releaseFirstPage, releaseFirstDetail;
  const firstPagePending = new Promise(resolve => { releaseFirstPage = resolve; });
  const firstDetailPending = new Promise(resolve => { releaseFirstDetail = resolve; });
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend) return route.abort();
      if(url.pathname==='/functions/v1/wantiss-public-content'){
        const locale=request.postDataJSON().locale;
        return route.fulfill({json:{assets:[],content:published.filter(row=>row.locale===locale)}});
      }
      if(url.pathname==='/rest/v1/user_settings'&&request.method()==='GET'&&storageLocale){
        return route.fulfill({json:{language:languageLabels[storageLocale]}});
      }
      if (!url.pathname.startsWith(rpc)) {
        unexpected.push(url.pathname);
        return route.abort();
      }
      const routine = url.pathname.slice(rpc.length), args = request.postDataJSON();
      const reply = json => route.fulfill({json});
      if (routine === 'stayz_merchant_booking_page') {
        pageReads.push(args);
        if (args.p_business === foreignBusiness) return reply([]);
        assert.equal(args.p_business, business);
        if (pageReads.length === 1) {
          await firstPagePending;
          return reply({malformed: true});
        }
        if (held) {
          await deferred;
          return reply(first).catch(() => undefined);
        }
        if (args.p_cursor === null) {
          assert.equal(args.p_before, null);
          return reply(first);
        }
        assert.equal(args.p_before, first[49].created_at);
        assert.equal(args.p_cursor, first[49].id);
        return reply(second);
      }
      if (routine === 'stayz_merchant_booking') {
        detailReads.push(args);
        assert.deepEqual(args,{p_business: business,p_id: booking.id});
        if (detailReads.length === 1) {
          await firstDetailPending;
          return reply({...booking, id: first[1].id});
        }
        if (detailReads.length === 2) return reply({...booking, listingId: foreignBusiness});
        return reply(booking);
      }
      unexpected.push(routine);
      return route.abort();
    });

    const button = name => page.getByRole('button', {name, exact: true});
    const label = text => page.getByText(text, {exact: true});
    const pageError = label(copy('listUnavailable','Could not load Stayz bookings.'));
    const detailError = label(copy('detailUnavailable','Could not load this booking.'));
    const openLabel=copy('openDetail','View booking');
    const allOpenButtons=page.getByRole('button',{name:new RegExp('^'+openLabel+' ·')});
    await page.goto(origin);
    if(storageLocale)await label(copy('heading','Stayz bookings')).waitFor();
    await page.getByLabel(copy('listLoading','Loading Stayz bookings'),{exact:true}).waitFor();
    releaseFirstPage();
    await pageError.waitFor();
    assert.equal(await label(copy('emptyPage','No bookings on this page.')).count(), 0);
    await button('Retry').click();
    const open = button(openLabel + ' · ' + booking.id);
    await open.click();
    assert.equal(await allOpenButtons.count(), 49);
    await page.getByLabel(copy('detailLoading','Loading booking details'),{exact:true}).waitFor();
    releaseFirstDetail();
    await detailError.waitFor();
    const wrongProperty = page.waitForResponse(response => response.url().endsWith(rpc + 'stayz_merchant_booking'));
    await button('Retry').click();
    await wrongProperty;
    await detailError.waitFor();
    assert.equal(await label(copy('detailHeading','Booking details')).count(), 0);
    await button('Retry').click();
    await label(copy('property','Property')+' · '+property.id).waitFor();
    await label(copy('total','Booking total')+' · $99.50').scrollIntoViewIfNeeded();
    await page.screenshot({path: path.join(evidence, 'stayz-merchant-booking.png')});
    assert.equal(await label('Synthetic note').count(), 0);

    await button(copy('next','Next bookings')).click();
    await button(openLabel + ' · ' + second[0].id).waitFor();
    assert.equal(await allOpenButtons.count(), 2);
    assert.equal(await label(copy('detailHeading','Booking details')).count(), 0);
    assert.equal(await button(copy('next','Next bookings')).count(), 0);
    await button(copy('previous','Previous bookings')).click();
    await open.waitFor();

    held = true;
    const oldPage = page.waitForRequest(request => request.url().endsWith(rpc + 'stayz_merchant_booking_page'));
    await button(copy('refresh','Refresh bookings')).click();
    await oldPage;
    await button('Switch Stayz fixture workspace').click();
    await label(copy('emptyPage','No bookings on this page.')).waitFor();
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(await open.count(), 0);
    assert.equal(await label(booking.title).count(), 0);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    const result = {bookingId: booking.id, propertyId: property.id, malformedPageShowsRetry: true,
      wrongBookingAndPropertyHidden: true, exactBookingDetail: true, recordCount: 52, rawCursorPreserved: true,
      staleWorkspaceResultIgnored: true, legacyReads: 0, mutationCalls: 0,
      loadingLabelsVerified:true,
      ...(storageLocale?{publishedLocale:storageLocale,heading:payload.heading,amountDisplayed:'$99.50'}:{})};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    releaseFirstPage();
    releaseFirstDetail();
    release();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

fs.mkdirSync(evidence, {recursive: true});
verify().catch(error => {console.error(error);process.exitCode=1;});
