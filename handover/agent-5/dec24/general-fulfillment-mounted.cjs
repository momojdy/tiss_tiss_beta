const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [baseline, candidate, output] = process.argv.slice(2);
assert(baseline && candidate && output, 'Provide both web exports and an evidence directory');
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const first = id(10), second = id(11), market = id(12);
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const managed = process.env.WANTISS_GENERAL_FULFILLMENT_MANAGED_COPY === '1';
const presentation = {
  copy_fulfillment_loading: 'Fixture loading delivery and pickup',
  copy_fulfillment_reload: 'Fixture reload delivery and pickup',
  copy_fulfillment_markets_error: 'Fixture market list unavailable',
  copy_fulfillment_unconfirmed: 'Fixture unable to confirm fulfillment change',
  copy_fulfillment_saved: 'Fixture fulfillment confirmed',
  copy_shop_loading: 'Fixture loading availability',
  copy_shop_read_error: 'Fixture shop availability unavailable',
  copy_shop_unconfirmed: 'Fixture unable to confirm availability change',
  copy_shop_saved: 'Fixture shop availability confirmed',
};

async function verify(directory, patched) {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport: {width: 390, height: 880}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const errors = [], writes = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  let releaseOld, releaseSettings, releaseService, sendWrongReadback = false, failService = true;
  const heldSettings = new Promise(resolve => { releaseSettings = resolve; });
  const heldService = new Promise(resolve => { releaseService = resolve; });
  let marketReads = 0, settingsReads = 0, serviceReads = 0;
  const showManaged = managed && patched;
  const copy = (field, local) => showManaged ? presentation[field] : local;
  const waitOld = new Promise(resolve => { releaseOld = resolve; });
  let area = {market_id: market, currency: 'USD', department: 'ouest', city: 'delmas', fee_minor: 725, enabled: false};
  let pickup = true, service = {time_zone: 'UTC', hours: {1: {open: '09:00', close: '17:00'}},
    closed_until: null, fast_delivery_minutes: null, status: 'open'};

  try {
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== host) return route.abort();
      if (showManaged && url.pathname === '/functions/v1/wantiss-public-content') {
        return route.fulfill({json: {assets: [], content: [{content_key: 'dictionary.account.vendor.generalfulfillment',
          locale: 'en', version: 1, payload: presentation}]}});
      }
      if (!url.pathname.startsWith(rpc)) return route.abort();
      const routine = url.pathname.slice(rpc.length), args = req.postDataJSON();
      const answer = data => route.fulfill({json: data});
      const unavailable = () => route.fulfill({status: 503, json: {message: 'Synthetic read failure'}});
      if (routine === 'wantiss_general_markets') {
        if (showManaged && ++marketReads === 1) {
          await heldSettings;
          return unavailable();
        }
        return answer([{id: market, name: 'Fixture Haiti'}]);
      }
      if (routine === 'wantiss_general_fulfillment_settings') {
        if (args.p_business_id === second) return answer({areas: [], pickup: [], wantiss_collection_enabled: false});
        assert.equal(args.p_business_id, first);
        if (showManaged && ++settingsReads === 1) {
          await heldSettings;
          return unavailable();
        }
        const data = {areas: [area], pickup: [{market_id: market, enabled: pickup}], wantiss_collection_enabled: false};
        if (sendWrongReadback) {
          sendWrongReadback = false;
          area = {...area, enabled: true};
        }
        return answer(data);
      }
      if (routine === 'wantiss_general_shop_service_settings') {
        assert.equal(args.p_market_id, market);
        if (showManaged && ++serviceReads === 1) {
          await heldService;
          return unavailable();
        }
        return answer(args.p_business_id === second ? null : service);
      }
      if (routine === 'wantiss_general_set_delivery_area') {
        assert.equal(args.p_business_id, first);
        assert.equal(args.p_market_id, market);
        assert.equal(args.p_city, 'delmas');
        assert.equal(args.p_department, 'ouest');
        assert.equal(args.p_currency, 'USD');
        writes.push({routine, enabled: args.p_enabled, fee: args.p_fee_minor});
        if (!patched) return answer(null);
        if (args.p_enabled) sendWrongReadback = true;
        else area = {...area, fee_minor: args.p_fee_minor};
        return answer(args.p_enabled);
      }
      if (routine === 'wantiss_general_set_store_pickup') {
        assert.equal(args.p_business_id, first);
        assert.equal(args.p_market_id, market);
        pickup = args.p_enabled;
        writes.push({routine, enabled: pickup});
        return answer(pickup);
      }
      assert.equal(routine, 'wantiss_general_set_shop_service');
      assert.equal(args.p_business_id, first);
      assert.equal(args.p_market_id, market);
      writes.push({routine, zone: args.p_time_zone, closes: !!args.p_closed_until});
      if (failService) {
        failService = false;
        return answer(false);
      }
      if (args.p_time_zone === 'Asia/Manila') await waitOld;
      service = {time_zone: args.p_time_zone, hours: args.p_hours, closed_until: args.p_closed_until,
        fast_delivery_minutes: args.p_fast_delivery_minutes, status: args.p_closed_until ? 'temporarily_closed' : 'open'};
      return answer(true);
    });

    const label = name => page.getByText(name, {exact: true});
    const button = name => page.getByRole('button', {name, exact: true});
    const box = name => page.getByRole('textbox', {name, exact: true});
    const notices = page.getByTestId('fulfillment-fixture-notices');
    const countNotices = async () => (await notices.innerText()).split(' | ').filter(Boolean).length;
    await page.goto(origin);
    if (showManaged) {
      await page.getByLabel(presentation.copy_fulfillment_loading).waitFor();
      releaseSettings();
      await label(presentation.copy_fulfillment_reload).waitFor();
      await label(presentation.copy_fulfillment_markets_error).waitFor();
      for (const message of [presentation.copy_fulfillment_reload, presentation.copy_fulfillment_markets_error]) {
        await page.getByRole('alert').filter({hasText: message}).getByRole('button', {name: 'Retry'}).click();
      }
    }
    await label('Fixture Haiti').waitFor();
    await button('Edit fee').click();
    const fee = patched ? box('Delivery fee (0 for free delivery)') : page.getByRole('textbox').nth(2);
    await fee.fill('9.25');
    await button('Save delivery area').click();
    await notices.getByText(copy('copy_fulfillment_saved', 'Fulfillment settings saved')).waitFor();

    if (!patched) {
      assert.deepEqual(writes, [{routine: 'wantiss_general_set_delivery_area', enabled: true, fee: 925}]);
      assert.equal(await label('Fixture Haiti · USD 7.25 · Disabled').count(), 1);
      assert.equal(await countNotices(), 1);
      assert.deepEqual(errors, []);
      return {editReenabledDisabledAreaInRequest: true, nullReceiptReportedSuccess: true};
    }

    await label('Fixture Haiti · USD 9.25 · Disabled').waitFor();
    assert.deepEqual(writes[0], {routine: 'wantiss_general_set_delivery_area', enabled: false, fee: 925});
    if (showManaged) {
      await page.getByLabel(presentation.copy_shop_loading).waitFor();
      releaseService();
      await label(presentation.copy_shop_read_error).waitFor();
      await page.getByRole('alert').filter({hasText: presentation.copy_shop_read_error}).getByRole('button', {name: 'Retry'}).click();
    }
    const deliveryError = copy('copy_fulfillment_unconfirmed', 'Could not confirm the change. Reload the saved settings before trying again.');
    await button('Enable').click();
    await label(deliveryError).waitFor();
    assert.equal(await countNotices(), 1);
    assert.equal(await button('Enable').count(), 0);
    assert.equal(await button('Disable store pickup').count(), 0);
    assert.equal(await button('Save delivery area').isEnabled(), false);
    assert.equal(await fee.inputValue(), '9.25');
    await button('Retry').click();
    await label('Fixture Haiti · USD 9.25 · Enabled').waitFor();
    assert.equal(await countNotices(), 1);
    await button('Disable store pickup').click();
    await button('Enable store pickup').waitFor();
    assert.equal(await countNotices(), 2);

    const serviceError = copy('copy_shop_unconfirmed', 'Could not confirm shop availability. Reload the saved settings before trying again.');
    await box('Time zone').fill('America/Port-au-Prince');
    await button('Save service settings').click();
    await label(serviceError).waitFor();
    assert.equal(await countNotices(), 2);
    assert.equal(await box('Time zone').inputValue(), 'America/Port-au-Prince');
    assert.equal(await button('Save service settings').isEnabled(), false);
    await button('Reload saved shop availability').click();
    await button('Save service settings').click();
    await notices.getByText(copy('copy_shop_saved', 'Shop availability saved'), {exact: false}).waitFor();
    assert.equal(await countNotices(), 3);
    await box('Temporary closure hours').fill('2');
    await button('Temporarily close shop').click();
    await button('Reopen shop').waitFor();
    assert.equal(await countNotices(), 4);
    await button('Reopen shop').scrollIntoViewIfNeeded();
    await page.screenshot({path: path.join(output, 'confirmed-shop-closure.png')});
    await button('Reopen shop').click();
    await button('Temporarily close shop').waitFor();
    assert.equal(await countNotices(), 5);

    await box('Time zone').fill('Asia/Manila');
    const inFlight = page.waitForRequest(request =>
      request.url().endsWith(rpc + 'wantiss_general_set_shop_service') && request.postDataJSON().p_time_zone === 'Asia/Manila');
    await button('Save service settings').click();
    await inFlight;
    await button('Switch fulfillment fixture').click();
    await page.getByTestId('fulfillment-fixture-owner').filter({hasText: /^second$/}).waitFor();
    await page.getByRole('radio', { name: 'Fixture Haiti', exact: true }).click();
    await box('Time zone').waitFor();
    assert.equal(await box('Time zone').inputValue(), '');
    assert.equal(await label('delmas, ouest').count(), 0);
    const oldReceipt = page.waitForResponse(response => response.url().endsWith(rpc + 'wantiss_general_set_shop_service'));
    releaseOld();
    await oldReceipt;
    assert.equal(await countNotices(), 5);
    assert.deepEqual(errors, []);
    return {
      disabledFeeEditPreservedAvailability: true, mismatchedReadbackBlockedActions: true,
      falsePickupReceiptConfirmed: true, failedServiceRetainedInput: true,
      closureAndReopeningReadBack: true, priorWorkspaceReceiptIgnored: true,
      checkoutCalls: 0, writeCalls: writes.length,
      ...(showManaged ? {managedPresentationFieldsObserved: Object.keys(presentation).length} : {}),
    };
  } finally {
    releaseOld();
    releaseSettings();
    releaseService();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

(async () => {
  fs.mkdirSync(output, {recursive: true});
  const result = {baseline: await verify(baseline, false), candidate: await verify(candidate, true)};
  fs.writeFileSync(path.join(output, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
