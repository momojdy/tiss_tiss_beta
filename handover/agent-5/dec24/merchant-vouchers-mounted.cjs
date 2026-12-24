const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [baseline, candidate, output] = process.argv.slice(2);
assert(baseline && candidate && output, 'Provide both web exports and an evidence directory');

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const first = id(10), second = id(11), market = id(12), created = id(80);
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const managed = process.env.WANTISS_MERCHANT_VOUCHER_MANAGED_COPY === '1';
const campaignCopy = {
  copy_voucher_markets_loading: 'Fixture loading voucher markets',
  copy_voucher_markets_unavailable: 'Fixture voucher markets unavailable',
  copy_voucher_campaigns_loading: 'Fixture loading merchant campaigns',
  copy_voucher_campaigns_unavailable: 'Fixture campaign list unavailable',
  copy_voucher_page_empty: 'Fixture empty voucher page',
};
const loadingCampaigns = managed ? campaignCopy.copy_voucher_campaigns_loading : 'Loading voucher campaigns';
const failedCampaigns = managed ? campaignCopy.copy_voucher_campaigns_unavailable : 'Could not load voucher campaigns.';
const emptyCampaigns = managed ? campaignCopy.copy_voucher_page_empty : 'No vouchers on this page.';
const campaign = (n, owner, code, state = 'draft') => ({
  id: id(n), business_id: owner, funding: 'merchant', code, currency: 'USD',
  discount_type: 'fixed', discount_value: 850, state, ends_at: '2099-01-01T00:00:00Z',
});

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
  let resolvePage, resolveMarket;
  const held = new Promise(resolve => { resolvePage = resolve; });
  const heldMarket = new Promise(resolve => { resolveMarket = resolve; });
  let marketReads = 0, laterPageReads = 0, secondShopReads = 0, createWrites = 0, activationWrites = 0;
  const original = campaign(20, first, 'FIRST-OFFER');
  const voucher = campaign(80, first, 'NEW-OFFER');
  const initial = [original, ...Array.from({length: 29}, (_, i) => campaign(21 + i, first, 'EXISTING-' + i, 'archived'))];

  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== host) return route.abort();
      if (managed && url.pathname === '/functions/v1/wantiss-public-content') {
        return route.fulfill({json: {assets: [], content: [{
          content_key: 'dictionary.account.vendor.generalvoucherdrafts', locale: 'en', version: 1, payload: campaignCopy,
        }]}});
      }
      if (!url.pathname.startsWith(rpc)) return route.abort();
      const routine = url.pathname.slice(rpc.length), args = request.postDataJSON();
      if (routine === 'wantiss_general_markets') {
        if (++marketReads === 1 && patched && managed) {
          await heldMarket;
          return route.fulfill({status: 503, json: {message: 'Synthetic market read unavailable'}});
        }
        return route.fulfill({json: [{id: market, name: 'Fixture Haiti'}]});
      }
      if (routine === 'wantiss_general_voucher_drafts') {
        if (args.p_business_id === second) {
          ++secondShopReads;
          const rows = secondShopReads === 1 ? [original] : secondShopReads === 2 ? [] : [campaign(99, second, 'SECOND-OFFER')];
          return route.fulfill({json: rows});
        }
        assert.equal(args.p_business_id, first);
        if (args.p_offset === 0) return route.fulfill({json: createWrites >= 2 ? [voucher, ...initial.slice(0, 29)] : initial});
        assert.equal(args.p_offset, 30);
        if (++laterPageReads === 1) {
          await held;
          return route.fulfill({status: 503, json: {message: 'Synthetic unavailable list'}});
        }
        if (laterPageReads === 2) return route.fulfill({json: {invalid: []}});
        return route.fulfill({json: [campaign(69, first, 'PAGE-TWO')]});
      }
      writes.push({routine, args});
      if (routine === 'wantiss_general_create_voucher_draft') {
        assert.equal(args.p_business_id, first);
        return route.fulfill({json: ++createWrites === 1 ? null : created});
      }
      assert.deepEqual(args, {p_id: created, p_reason: null});
      if (routine === 'wantiss_general_activate_voucher') {
        if (++activationWrites === 1) return route.fulfill({json: false});
        voucher.state = 'active';
      } else {
        assert.equal(routine, 'wantiss_general_archive_voucher_draft');
        voucher.state = 'archived';
      }
      return route.fulfill({json: true});
    });
    const label = name => page.getByText(name, {exact: true});
    const button = name => page.getByRole('button', {name, exact: true});
    const textBox = name => page.getByRole('textbox', {name, exact: true});
    await page.goto(origin);
    await label('Vouchers').click();
    if (patched && managed) {
      await page.getByLabel(campaignCopy.copy_voucher_markets_loading).waitFor();
      assert.equal(await button('Save voucher draft').isEnabled(), false);
      resolveMarket();
      await label(campaignCopy.copy_voucher_markets_unavailable).waitFor();
      await button('Retry').click();
      await page.getByRole('radio', {name: 'Fixture Haiti', exact: true}).waitFor();
    }
    await label('FIRST-OFFER').waitFor();
    const nextPage = page.waitForRequest(request => request.url().endsWith(rpc + 'wantiss_general_voucher_drafts')
      && request.postDataJSON().p_offset === 30);
    await button('Next').click();
    await nextPage;
    if (patched) {
      await page.getByLabel(loadingCampaigns).waitFor();
      assert.equal(await label('FIRST-OFFER').count(), 0);
      assert.equal(await button('Activate').count(), 0);
    }
    resolvePage();
    await button('Retry').waitFor();
    if (!patched) {
      assert.equal(await label('FIRST-OFFER').isVisible(), true);
      assert.equal(await button('Activate').isEnabled(), true);
      assert.deepEqual(writes, []);
      assert.deepEqual(errors, []);
      return {staleFirstPageActionsSurviveFailedRead: true};
    }

    await label(failedCampaigns).waitFor();
    assert.equal(await label(emptyCampaigns).count(), 0);
    assert.equal(await label('FIRST-OFFER').count(), 0);
    await button('Retry').click();
    await label(failedCampaigns).waitFor();
    assert.equal(await button('Activate').count(), 0);
    await button('Retry').click();
    await label('PAGE-TWO').waitFor();
    assert.equal(await label('FIRST-OFFER').count(), 0);
    await button('Previous').click();
    await label('FIRST-OFFER').waitFor();

    await page.getByRole('radio', {name: 'Fixture Haiti', exact: true}).click();
    await page.getByRole('radio', {name: 'Fixed amount', exact: true}).click();
    for (const [name, value] of [['Voucher code', 'NEW-OFFER'], ['USD amount', '8.50'], ['Total redemptions', '60'], ['Days active', '7']]) {
      await textBox(name).fill(value);
    }
    const uncertain = 'Could not confirm the voucher change. Check the refreshed campaigns before trying again.';
    await button('Save voucher draft').click();
    await label(uncertain).waitFor();
    await label('FIRST-OFFER').waitFor();
    assert.equal(await textBox('Voucher code').inputValue(), 'NEW-OFFER');
    assert.equal(await label('Voucher draft saved.').count(), 0);
    await button('Save voucher draft').click();
    await label('Voucher draft saved.').waitFor();
    await label('NEW-OFFER').waitFor();
    assert.equal(await textBox('Voucher code').inputValue(), '');
    const {p_discount_value, p_market_id, p_redemption_limit, p_currency, p_code} = writes[1].args;
    assert.deepEqual({p_discount_value, p_market_id, p_redemption_limit, p_currency, p_code},
      {p_discount_value: 850, p_market_id: market, p_redemption_limit: 60, p_currency: 'USD', p_code: 'NEW-OFFER'});

    const createdRow = label('NEW-OFFER').locator('..').locator('..');
    await createdRow.getByRole('button', {name: 'Activate', exact: true}).click();
    await label(uncertain).waitFor();
    assert.equal(await label('Voucher activated.').count(), 0);
    await createdRow.getByRole('button', {name: 'Activate', exact: true}).click();
    await label('Voucher activated.').waitFor();
    await createdRow.getByText('USD 8.50 · active', {exact: true}).waitFor();
    await createdRow.getByRole('button', {name: 'Archive', exact: true}).click();
    await label('Voucher archived.').waitFor();
    await createdRow.getByText('USD 8.50 · archived', {exact: true}).waitFor();
    assert.equal(await createdRow.getByRole('button', {name: 'Archive', exact: true}).count(), 0);
    await createdRow.scrollIntoViewIfNeeded();
    await page.screenshot({path: path.join(output, 'archived-voucher.png')});

    await button('Switch merchant fixture').click();
    await label('Vouchers').click();
    await label(failedCampaigns).waitFor();
    assert.equal(await label('FIRST-OFFER').count(), 0);
    assert.equal(await label('NEW-OFFER').count(), 0);
    await button('Retry').click();
    await label(emptyCampaigns).waitFor();
    if (managed) {
      await label(emptyCampaigns).scrollIntoViewIfNeeded();
      await page.screenshot({path: path.join(output, 'managed-empty-vouchers.png')});
    }
    await label('Vouchers').click();
    await label('Vouchers').click();
    await label('SECOND-OFFER').waitFor();
    assert.equal(await textBox('Voucher code').inputValue(), '');
    assert.equal(await label('Voucher archived.').count(), 0);

    assert.deepEqual(writes.map(({routine}) => routine), [
      'wantiss_general_create_voucher_draft', 'wantiss_general_create_voucher_draft',
      'wantiss_general_activate_voucher', 'wantiss_general_activate_voucher', 'wantiss_general_archive_voucher_draft',
    ]);
    assert.deepEqual(errors, []);
    return {
      staleActionsHiddenDuringLoadAndFailure: true,
      malformedListDidNotBecomeEmpty: true,
      uncertainCreationPreservedInput: true,
      rejectedActivationDidNotDisplaySuccess: true,
      confirmedLifecycleId: created,
      unrelatedWorkspacePayloadRejected: true,
      checkoutCalls: 0,
      receivedPublishedMarketAndCampaignLoadingErrorAndEmptyCopy: managed,
    };
  } finally {
    resolvePage();
    resolveMarket();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

(async () => {
  fs.mkdirSync(output, {recursive: true});
  const result = { baseline: await verify(baseline, false), candidate: await verify(candidate, true) };
  fs.writeFileSync(path.join(output, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
