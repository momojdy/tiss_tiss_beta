const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');
const records = require('../dec21/manifests/goodies-builder-fixtures.json');

const [root, output, selected = 'all'] = process.argv.slice(2);
assert.ok(root && output && ['all', 'goodies', 'voice', 'cart'].includes(selected), 'Pass web export, report directory and mode');
const server = serve(path.resolve(root));
const fixtureBackend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const user = {
  id: '53000000-0000-4000-8000-000000000011', aud: 'authenticated', role: 'authenticated',
  email: 'lifecycle-buyer@example.test', app_metadata: {}, user_metadata: {},
};
const hours = Object.fromEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  .map(day => [day, { open: '00:00', close: '00:00', closed: false }]));
const alternatives = { available: ['regular', 'first'], 'size unavailable': ['large', 'first'], 'ingredient unavailable': ['regular', 'second'] };

function store(record) {
  return {
    business_id: 'merchant-' + record.id, store_id: record.id, store_name: record.shop,
    category: 'restaurants', kind: 'Restaurant', hours, is_live: true, min_order: 0, delivery_fee: 0,
    scheduled_order_timezone: 'UTC', delivery_modes: ['pickup', 'delivery'], accept_scheduled_orders: true,
  };
}

function builder(record) {
  return {
    business_id: 'merchant-' + record.id,
    builder_id: record.id,
    enabled: true,
    config: {
      id: record.id, name: record.product, type: record.kind, base: record.price, enabled: true,
      sizes: [
        { id: 'regular', name: 'Regular', add: 0, avail: record.variant !== 'size unavailable' },
        { id: 'large', name: 'Large', add: 2.25, avail: true },
      ],
      groups: [{
        id: 'extras', name: 'Extras', kind: 'many', min: 1, max: 2, inc: 1,
        items: [
          { id: 'first', name: record.option, price: 0.75, avail: record.variant !== 'ingredient unavailable' },
          { id: 'second', name: 'Herb garnish', price: 1.35, avail: true },
        ],
      }],
    },
  };
}

async function prepare(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  const signed = [], writes = [], errors = [];
  page.setDefaultTimeout(8500);
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', ws => ws.close());
  await page.route('**/*', async route => {
    const request = route.request();
    const { origin: source, pathname } = new URL(request.url());
    if (source === origin && request.method() === 'GET') {
      const asset = await fetch(request.url(), { redirect: 'error' });
      return route.fulfill({
        status: asset.status,
        contentType: asset.headers.get('content-type') ?? undefined,
        body: Buffer.from(await asset.arrayBuffer()),
      });
    }
    if (source !== fixtureBackend) return route.abort();
    const json = (data, status = 200) => route.fulfill({ status, json: data });
    const method = request.method();
    if (pathname === '/auth/v1/token' && method === 'POST') {
      assert.match(request.postDataJSON().email, /@example\.test$/);
      return json({ access_token: 'test-only-token', token_type: 'bearer', expires_in: 3600, refresh_token: 'test-only', user });
    }
    if (pathname === '/auth/v1/user' && method === 'GET') return json(user);
    if (method === 'HEAD' && ['/rest/v1/notifications', '/rest/v1/goodies_orders'].includes(pathname)) {
      return route.fulfill({ status: 200, headers: { 'content-range': '*/0' } });
    }
    if (pathname === '/functions/v1/wantiss-public-content') return json({ content: [], assets: [] });
    if (pathname === '/rest/v1/goodies_store_schedules' && method === 'GET') return json(records.map(store));
    if (pathname === '/rest/v1/goodies_builder_configs' && method === 'GET') {
      return json(records.filter(record => record.variant !== 'disabled').map(builder));
    }
    if (pathname === '/rest/v1/goodies_products' && method === 'GET') {
      return json(records.map(record => ({
        id: 'menu-' + record.id, business_id: 'merchant-' + record.id,
        name: 'House special ' + record.id, price: 8, stock: 10, restriction: 'none',
      })));
    }
    if (pathname === '/rest/v1/rpc/get_my_goodies_access_status') return json([{ status: 'active' }]);
    if (pathname === '/rest/v1/rpc/goodies_group_order_my_invites' && method === 'POST') return json([]);
    if (pathname.startsWith('/storage/v1/object/sign/')) {
      signed.push(pathname);
      return json({ message: 'Synthetic signing expired' }, 403);
    }
    if (method === 'GET' || method === 'POST' && /\/rpc\/(get_|read_|list_|goodies_store_review)/.test(pathname)) return json([]);
    writes.push({ method, pathname });
    return route.abort();
  });
  return { context, page, signed, writes, errors };
}

async function verifyGoodies(browser, origin, results, cartOnly) {
  const recordedVariants = new Set();
  for (const record of cartOnly ? records.filter(record => record.variant === 'available') : records) {
    const { context, page, writes, errors } = await prepare(browser, origin);
    const label = name => page.getByText(name, { exact: true }).filter({ visible: true }).first();
    const button = name => page.getByRole('button', { name });
    try {
      if (cartOnly) await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
      await page.goto(origin + '/?store=' + record.id);
      await label('House special ' + record.id).waitFor();
      const capture = async () => {
        if (recordedVariants.has(record.variant)) return;
        await page.screenshot({ path: path.join(output, record.id + '.png'), animations: 'disabled' });
        recordedVariants.add(record.variant);
      };
      if (record.variant === 'disabled') {
        await label(record.product).waitFor({ state: 'hidden' });
        assert.equal(await page.locator('[data-testid="qa-goodies-cart-receipt"]').textContent(), '[]');
        assert.deepEqual(writes, []);
        assert.deepEqual(errors, []);
        await capture();
        results.push({ recordId: record.id, variant: record.variant, restaurant: 'menu visible, Builder absent' });
        continue;
      }
      await label(record.product).click();
      if (record.variant === 'size unavailable') {
        const regular = label('Regular');
        await regular.waitFor();
        assert.ok(await regular.evaluate(node => !!node.closest('[aria-disabled=true], [disabled]')));
      }
      if (record.variant === 'ingredient unavailable') {
        assert.equal(await button(new RegExp('^' + record.option + ',')).isDisabled(), true);
      }
      const [size, ingredient] = alternatives[record.variant];
      await button(ingredient === 'first' ? new RegExp('^' + record.option + ',') : /^Herb garnish,/).click();
      const price = record.price + (size === 'large' ? 2.25 : 0);
      await page.getByText(new RegExp('^Add to Order.*\\$' + price.toFixed(2).replace('.', '\\.'))).click();
      await label('Added to your order!').waitFor();
      const lines = JSON.parse(await page.getByTestId('qa-goodies-cart-receipt').textContent());
      assert.equal(lines.length, 1);
      const [line] = lines;
      assert.equal(line.id, 'byo:' + record.id);
      assert.equal(line.price, price);
      assert.equal(line.quantity, 1);
      assert.equal(line.builder.sid, record.id);
      assert.equal(line.builder.bid, record.id);
      assert.equal(line.builder.size, size);
      assert.deepEqual(line.builder.sel, { extras: [ingredient] });
      if (cartOnly) {
        await label('View Cart (1)').click();
        await label('Your cart').waitFor();
        await label('Choose time').click();
        await label('Choose a day').waitFor();
        await label('Tomorrow').click();
        await label('Pick-up').click();
        await label('Apply').click();
        await label('Change time').waitFor();
        await label('Pickup').waitFor();
        await label('Switch to ASAP').click();
        await label('Choose time').click();
        await label('Delivery').click();
        await label('Apply').click();
        await label('Change time').waitFor();
        await label('Pickup').waitFor({ state: 'hidden' });
        await label('Switch to ASAP').click();
        await label('ASAP').waitFor();
        await Promise.all([
          page.waitForResponse(response => response.url().endsWith('/rpc/goodies_group_order_my_invites') && response.ok()),
          button('Start a group order').click(),
        ]);
        await label('Group order').waitFor();
        await button('Close group order').click();
        await label('Group order').waitFor({ state: 'hidden' });
        await label('Your cart').waitFor();
        assert.deepEqual(JSON.parse(await page.getByTestId('qa-goodies-cart-receipt').textContent()), lines);
        results.push({ recordId: record.id, pickupSchedule: true, deliverySchedule: true,
          resetToAsap: true, groupSheetDismissed: true, personalCartPreserved: true });
      } else {
        await capture();
        results.push({ recordId: record.id, variant: record.variant, cartPrice: price, size, ingredient });
      }
      assert.deepEqual(writes, []);
      assert.deepEqual(errors, []);
    } catch (error) {
      console.error(JSON.stringify({
        recordId: record.id, writes, errors,
        orderLabels: await page.getByText(/Add to Order/).allTextContents(),
      }));
      throw error;
    } finally {
      await context.close();
    }
  }
}

async function verifyVoice(browser, origin) {
  const { context, page, signed, writes, errors } = await prepare(browser, origin);
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Browser.setPermission', { permission: { name: 'microphone' }, setting: 'denied', origin });
    await page.goto(origin + '/?fixture=voice');
    const button = name => page.getByRole('button', { name, exact: true });
    await button('Record voice message').click();
    await page.getByText('Allow microphone access in Settings to record a voice message.', { exact: true }).waitFor();
    assert.equal(await button('Send voice message').count(), 0);
    await button('Play voice message').click();
    const retry = button('Voice message unavailable · Retry');
    await retry.waitFor();
    await Promise.all([
      page.waitForResponse(response => response.url().includes('/storage/v1/object/sign/')),
      retry.click(),
    ]);
    await retry.waitFor();
    assert.equal(signed.length, 2);
    assert.equal(signed[0], signed[1]);
    await button('Switch fixture conversation').click();
    await page.getByText('Voice message unavailable', { exact: true }).waitFor();
    assert.equal(await button('Play voice message').count(), 0);
    assert.equal(signed.length, 2);
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    return {
      microphoneDenied: true,
      noRecordingSend: true,
      expiredSignatureRequests: signed.length,
      retriedSameObject: signed[0] === signed[1],
      staleThreadRejectedBeforeSigning: true,
      unhandledErrors: errors.length,
      unexpectedWrites: writes.length,
    };
  } finally {
    await context.close();
  }
}

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--disable-background-networking'], proxy: { server: origin },
  });
  const results = [];
  try {
    if (selected !== 'voice') await verifyGoodies(browser, origin, results, selected === 'cart');
    const voice = ['voice', 'all'].includes(selected) ? await verifyVoice(browser, origin) : undefined;
    console.log(JSON.stringify({ scope: 'mounted React Native Web with offline transport', selected, results, voice, status: 'passed' }, null, 2));
  } finally {
    fs.writeFileSync(path.join(output, 'builder-receipts.json'), JSON.stringify(results, null, 2) + '\n');
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
