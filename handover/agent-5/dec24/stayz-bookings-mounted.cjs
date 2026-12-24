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

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page = await browser.newPage({viewport: {width: 390, height: 840}, timezoneId: 'UTC', serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const pageReads = [], detailReads = [], unexpected = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  let release, held = false;
  const deferred = new Promise(resolve => { release = resolve; });
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend) return route.abort();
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
        if (pageReads.length === 1) return reply({malformed: true});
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
        if (detailReads.length === 1) return reply({...booking, id: first[1].id});
        if (detailReads.length === 2) return reply({...booking, listingId: foreignBusiness});
        return reply(booking);
      }
      unexpected.push(routine);
      return route.abort();
    });

    const button = name => page.getByRole('button', {name, exact: true});
    const label = text => page.getByText(text, {exact: true});
    const pageError = label('Could not load Stayz bookings.');
    const detailError = label('Could not load this booking.');
    await page.goto(origin);
    await pageError.waitFor();
    assert.equal(await label('No bookings on this page.').count(), 0);
    await button('Retry').click();
    const open = button('View booking · ' + booking.id);
    await open.click();
    assert.equal(await page.getByRole('button', {name: /^View booking ·/}).count(), 49);
    await detailError.waitFor();
    const wrongProperty = page.waitForResponse(response => response.url().endsWith(rpc + 'stayz_merchant_booking'));
    await button('Retry').click();
    await wrongProperty;
    await detailError.waitFor();
    assert.equal(await label('Booking details').count(), 0);
    await button('Retry').click();
    await label('Property · ' + property.id).waitFor();
    await label('Booking total · $99.50').scrollIntoViewIfNeeded();
    await page.screenshot({path: path.join(evidence, 'stayz-merchant-booking.png')});
    assert.equal(await label('Synthetic note').count(), 0);

    await button('Next bookings').click();
    await button('View booking · ' + second[0].id).waitFor();
    assert.equal(await page.getByRole('button', {name: /^View booking ·/}).count(), 2);
    assert.equal(await label('Booking details').count(), 0);
    assert.equal(await button('Next bookings').count(), 0);
    await button('Previous bookings').click();
    await open.waitFor();

    held = true;
    const oldPage = page.waitForRequest(request => request.url().endsWith(rpc + 'stayz_merchant_booking_page'));
    await button('Refresh bookings').click();
    await oldPage;
    await button('Switch Stayz fixture workspace').click();
    await label('No bookings on this page.').waitFor();
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(await open.count(), 0);
    assert.equal(await label(booking.title).count(), 0);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    const result = {bookingId: booking.id, propertyId: property.id, malformedPageShowsRetry: true,
      wrongBookingAndPropertyHidden: true, exactBookingDetail: true, recordCount: 52, rawCursorPreserved: true,
      staleWorkspaceResultIgnored: true, legacyReads: 0, mutationCalls: 0};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    release();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

fs.mkdirSync(evidence, {recursive: true});
verify().catch(error => {console.error(error);process.exitCode=1;});
