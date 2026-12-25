const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, records, evidence, mode] = process.argv.slice(2);
assert(directory && records && evidence);
const baseline = mode === '--baseline';
const {order, accepted, shipped, business, otherBusiness, sku} = JSON.parse(fs.readFileSync(records, 'utf8'));
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpcPath = '/rest/v1/rpc/';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport: {width: 440, height: 880}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const writes = [], reads = [], errors = [], unexpected = [];
  const rejectionId = '00000000-0000-4000-8000-000000001789';
  let rejectVisible = false, revoke = false, release, orderState = order;
  const delayed = new Promise(resolve => { release = resolve; });
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());

  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== host || !url.pathname.startsWith(rpcPath)) return route.abort();
      const name = url.pathname.slice(rpcPath.length);
      const input = request.postDataJSON();
      const reply = json => route.fulfill({json});
      if (name === 'wantiss_general_payout_preference') {
        return reply({method: null, wallet_enabled: false, digital_wallet_enabled: false,
          bank_transfer_enabled: false, bank_card_enabled: false});
      }
      if (name === 'wantiss_general_orders') {
        reads.push(input);
        assert.deepEqual([input.p_offset, input.p_limit], [0, 30]);
        if (input.p_business_id === otherBusiness) return reply([]);
        assert.equal(input.p_business_id, business);
        if (revoke) return route.fulfill({status: 403, json: {message: 'Synthetic membership denial'}});
        if (!baseline && reads.length === 1) return reply([{...order, business_id: otherBusiness}]);
        return reply(rejectVisible
          ? [orderState, {...order, ...rejectedOrder, id: rejectionId}]
          : [orderState]);
      }
      if (name !== 'wantiss_general_order_action') {
        unexpected.push(name);
        return route.abort();
      }
      writes.push(input);
      if (input.p_action === 'accept') {
        assert.deepEqual(input, {p_order_id: order.id, p_action: 'accept', p_reason: null, p_reference: null});
        if (writes.length === 1) return reply({...accepted, id: rejectionId});
        if (writes.length === 2) return reply(accepted);
        orderState = accepted;
        return reply(accepted);
      }
      if (input.p_action === 'ship') {
        assert.deepEqual(input, {p_order_id: order.id, p_action: 'ship', p_reason: null, p_reference: shipped.fulfillment_reference});
        orderState = shipped;
        rejectVisible = true;
        return reply(shipped);
      }
      assert.deepEqual(input, {p_order_id: rejectionId, p_action: 'reject', p_reason: 'Synthetic rejection', p_reference: null});
      await delayed;
      rejectedOrder = {state: 'rejected', payment_state: 'refund_pending', decision_reason: 'Synthetic rejection'};
      return reply({...order, ...rejectedOrder, id: rejectionId});
    });

    const button = name => page.getByRole('button', {name, exact: true});
    const label = value => page.getByText(value, {exact: true});
    const accept = button('Accept order');
    const refresh = button('Refresh orders');
    const recover = label('Could not confirm the order update. Refresh orders before trying again.');
    const confirmed = label('Order update confirmed.');
    const id = label(order.id);
    let rejectedOrder = {};
    await page.goto(origin);
    if (!baseline) {
      await label('Could not load General orders.').waitFor();
      assert.equal(await id.count(), 0);
      await refresh.click();
    }
    await id.waitFor();
    await label('2 × Fixture jacket · Blue').waitFor();
    await page.getByText(/55\.25.*Merchant proceeds/).waitFor();
    const firstReload = baseline ? page.waitForResponse(response =>
      response.url().endsWith('/wantiss_general_orders')) : null;
    await accept.click();
    if (baseline) {
      await firstReload;
      await accept.waitFor();
      assert.equal(await recover.count(), 0);
      assert.equal(await accept.isEnabled(), true);
      assert.equal(writes.length, 1);
      console.log('Baseline accepted an unrelated write receipt, reloaded the stale row and left Accept enabled.');
      return;
    }

    // A mismatched receipt and a matching receipt with stale page data both require recovery.
    for (let attempt = 0; attempt < 2; attempt++) {
      await recover.waitFor();
      assert.equal(await id.count(), 0);
      assert.equal(await accept.count(), 0);
      assert.equal(await confirmed.count(), 0);
      await refresh.click();
      await id.waitFor();
      await accept.click();
    }
    await confirmed.waitFor();
    await label('accepted · paid').waitFor();
    await page.getByLabel('Tracking or handoff reference', {exact: true}).fill(shipped.fulfillment_reference);
    await button('Mark dispatched / ready for pickup').click();
    await label('shipped · paid').waitFor();
    await confirmed.waitFor();
    fs.mkdirSync(evidence, {recursive: true});
    await page.screenshot({path: path.join(evidence, 'general-order-dispatched.png')});

    // The role change stays within the same identity and workspace. The old reject
    // request completes, but the newly denied screen may neither reload it nor show it.
    await page.getByLabel('Rejection reason', {exact: true}).fill('Synthetic rejection');
    const pending = page.waitForRequest(request => request.url().endsWith('/wantiss_general_order_action'));
    await button('Reject and refund').click();
    await pending;
    assert.equal(await refresh.isEnabled(), false);
    revoke = true;
    await button('Refresh membership role').click();
    await label('Could not load General orders.').waitFor();
    assert.equal(await id.count(), 0);
    const beforeLateReceipt = reads.length;
    const response = page.waitForResponse(value => value.url().endsWith('/wantiss_general_order_action'));
    release();
    await response;
    await page.waitForFunction(() => document.body.innerText.includes('Could not load General orders.'));
    assert.equal(reads.length, beforeLateReceipt);
    assert.equal(await confirmed.count(), 0);

    await button('Switch order workspace').click();
    await label('No General orders.').waitFor();
    assert.equal(await id.count(), 0);
    assert.equal(await accept.count(), 0);
    assert.equal(await confirmed.count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(writes.map(write => write.p_action), ['accept', 'accept', 'accept', 'ship', 'reject']);
    const result = {order: order.id, business, sku, totalMinor: order.total_minor, currency: order.currency,
      foreignRowHidden: true, mismatchedReceiptRequiresRefresh: true, stalePageRequiresRefresh: true,
      acceptedAndDispatched: true, ignoredLateReceiptAfterRoleChange: true, secondWorkspaceEmpty: true,
      unexpectedRpcCount: unexpected.length, pageErrors: errors.length};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log('PASS exact order and SKU, wrong receipt, stale page, confirmed accept and dispatch, revoked role and workspace switch');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
