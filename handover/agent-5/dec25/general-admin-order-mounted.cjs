const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, records, evidence, mode] = process.argv.slice(2);
assert(directory && records && evidence);
const {shipped, delivered} = JSON.parse(fs.readFileSync(records, 'utf8'));
const baseline = mode === '--baseline';
const audit = 'Synthetic order decision audit';
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport: {width: 480, height: 920}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const writes = [], errors = [];
  let activeStaff = 1, reads = 0, order = shipped, release;
  const pending = new Promise(resolve => { release = resolve; });
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend || !url.pathname.startsWith(rpc)) return route.abort();
      const input = request.postDataJSON();
      if (url.pathname === rpc + 'wantiss_general_admin_orders') {
        reads += 1;
        assert.deepEqual(input, {p_offset: 0, p_limit: 30});
        return route.fulfill({json: activeStaff === 1 ? [order] : []});
      }
      assert.equal(url.pathname, rpc + 'wantiss_general_order_action');
      writes.push(input);
      assert.equal(input.p_order_id, shipped.id);
      assert.equal(input.p_reason, audit);
      assert.equal(input.p_reference, null);
      if (writes.length === 1) return route.fulfill({json: null});
      if (input.p_action === 'admin_confirm_delivery') {
        order = delivered;
        return route.fulfill({json: order});
      }
      assert.equal(input.p_action, 'admin_accept_return');
      await pending;
      return route.fulfill({json: {...order, state: 'returned', payment_state: 'refund_pending', decision_reason: audit}});
    });

    const button = name => page.getByRole('button', {name, exact: true});
    const label = name => page.getByText(name, {exact: true});
    const confirm = button('Confirm');
    const stale = label('This order page or your access changed. Close the form and reopen the current order.');
    const uncertain = label('Could not confirm the order decision. Close this form and check the refreshed orders before trying again.');
    const staff = async (owner, canRefund = true) => {
      activeStaff = owner;
      await page.evaluate(([id, permission]) => globalThis.setOrderFixtureStaff(id, permission), [owner, canRefund]);
    };
    async function openDecision(action) {
      await button(action).click();
      await page.getByLabel('Audit reason', {exact: true}).fill(audit);
    }

    await page.goto(origin);
    await button('Open').click();
    await openDecision('Verify delivery');
    await confirm.click();
    if (baseline) {
      await label('Saved').waitFor();
      assert.equal(writes.length, 1);
      console.log('Baseline displayed Saved after a missing Admin order receipt.');
      return;
    }

    await uncertain.waitFor();
    assert.equal(await label('Saved').count(), 0);
    await confirm.click();
    await stale.waitFor();
    assert.equal(writes.length, 1);
    await button('Cancel').click();
    await openDecision('Verify delivery');
    await confirm.click();
    await label('Saved').waitFor();
    await label('delivered').waitFor();
    await page.getByText(/USD 55\.25.*Merchant/).waitFor();
    fs.mkdirSync(evidence, {recursive: true});
    await page.screenshot({path: path.join(evidence, 'admin-order-delivery-verified.png')});

    // Keep the same order and switch to the later Buyer return state.
    order = {...delivered, state: 'return_requested', return_reason: 'Synthetic return request'};
    await button('Refresh').click();
    await openDecision('Approve return and refund');
    await staff(1, false);
    await confirm.click();
    await stale.waitFor();
    assert.equal(writes.length, 2);
    await button('Cancel').click();
    assert.equal(await button('Approve return and refund').count(), 0);
    await staff(1, true);
    await openDecision('Approve return and refund');

    const lastWrite = page.waitForRequest(request => request.url().endsWith('/wantiss_general_order_action'));
    await confirm.click();
    await lastWrite;
    await staff(2);
    await label('No records.').waitFor();
    const readsBeforeResponse = reads;
    release();
    await stale.waitFor();
    assert.equal(reads, readsBeforeResponse);
    assert.deepEqual(writes.map(write => write.p_action), ['admin_confirm_delivery', 'admin_confirm_delivery', 'admin_accept_return']);
    assert.deepEqual(errors, []);
    const result = {order: shipped.id, sku: shipped.items[0].sku_id, business: shipped.business_id, totalMinor: shipped.total_minor,
      missingReceiptRejected: true, oldFormCannotRetry: true, verifiedDelivery: true, revokedRefundDenied: true,
      lateReceiptIgnoredAfterStaffChange: true, observedProviderRequests: 0, pageErrors: errors.length};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log('PASS missing receipt, exact delivery, revoked refund grant, and late decision after staff switch');
  } finally {
    release();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
