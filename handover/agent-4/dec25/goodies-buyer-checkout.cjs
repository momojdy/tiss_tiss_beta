const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const place = '/rest/v1/rpc/place_goodies_order_with_payment_once';
const groupCheckout = '/rest/v1/rpc/goodies_group_order_checkout';
const groupCreate = '/rest/v1/rpc/goodies_group_order_create';
const groupUpsert = '/rest/v1/rpc/goodies_group_order_upsert_item';
const groupReads = /^goodies_group_order_(checkout_preview|checkout_estimate|list_members|get_status|my_invites)$/;
const uuid = /^[0-9a-f-]{36}$/;
const prepared = new WeakSet();

module.exports = async function checkout({ customer, productId, fixture, pg, store, report }) {
  assert.equal(report.productionContacted, false);
  assert.match(customer.id, uuid);
  assert.match(productId, uuid);
  assert.match(store, /^local-api-[0-9a-f-]{36}$/);
  const local = customer.sdk.supabaseUrl;
  assert.match(local, /^http:\/\/127\.0\.0\.1:\d+$/);
  const useGroup = process.env.WANTISS_MOUNTED_GROUP_CHECKOUT === '1';

  if (!prepared.has(pg)) {
    pg(`
      alter table public.wallets enable row level security;
      grant select(id,user_id,balance) on public.wallets to authenticated;
      create policy qa_buyer_wallet on public.wallets for select to authenticated using (user_id=auth.uid());
      update public.profiles set phone_number='50937000000' where id='${customer.id}';
      update public.goodies_store_schedules set accept_scheduled_orders=true where store_id='${store}';
    `);
    if (useGroup) pg(`
      create extension if not exists pgcrypto with schema extensions;
      alter table public.goodies_group_order_items add constraint goodies_group_order_items_product_id_fkey
        foreign key(product_id) references public.goodies_products(id) on delete restrict;
    `);
    pg("notify pgrst,'reload schema'");
    prepared.add(pg);
  }

  const cms = JSON.parse(pg("select payload from wantiss_cms_content where content_key='goodies.content' and locale='en' and status='published'"));
  const isScheduled = !useGroup && fixture.key === 'pickup/coffee-roaster';
  const loseReceipt = !useGroup && fixture.key === 'pickup/produce-stall';
  const attempts = [], rejected = [], pageErrors = [];
  const groupCalls = [];
  let groupId;
  const dbOrders = () => JSON.parse(pg("select coalesce(json_agg(row_to_json(o)),'[]') from (select id,order_code,status,scheduled_for,items,payment_status,total from goodies_orders where customer_id='" + customer.id + "' and items @> '[{\"id\":\"" + productId + "\"}]') o"));
  const balance = () => Number(pg("select balance from wallets where user_id='" + customer.id + "'"));
  const startingBalance = balance();
  assert.deepEqual(dbOrders(), []);
  const output = process.env.WANTISS_CHECKOUT_OUTPUT;
  fs.mkdirSync(output, { recursive: true });
  const site = serve(process.env.WANTISS_CHECKOUT_EXPORT);
  await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + site.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
      proxy: { server: origin }, args: ['--no-sandbox', '--disable-background-networking'] });
    const context = await browser.newContext({ viewport: { width: 412, height: 880 }, isMobile: true, hasTouch: true,
      timezoneId: 'UTC', serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => pageErrors.push(error.message));
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), method = request.method();
      if (url.origin === origin && ['GET', 'HEAD'].includes(method)) {
        const asset = await fetch(url, { method, redirect: 'error' });
        return route.fulfill({ status: asset.status,
          contentType: asset.headers.get('content-type') ?? undefined, body: Buffer.from(await asset.arrayBuffer()) });
      }
      if (url.origin !== host) return route.abort();
      if (url.pathname === '/functions/v1/wantiss-public-content') {
        return route.fulfill({ json: { assets: [], content: [{ content_key: 'goodies.content', locale: 'en', status: 'published', version: 1, payload: cms }] } });
      }
      const auth = ['/auth/v1/token','/auth/v1/user'].includes(url.pathname);
      const rpc = url.pathname.split('/').at(-1);
      const read = url.pathname.startsWith('/rest/v1/') && ['GET','HEAD'].includes(method);
      const readRpc = method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && /^(get_|list_|read_|goodies_store_review|goodies_my_group_order)/.test(rpc);
      const allowedGroup = useGroup && method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && (groupReads.test(rpc) || [groupCheckout, groupCreate, groupUpsert].includes(url.pathname));
      if (!auth && !read && !readRpc && !allowedGroup && (useGroup || url.pathname !== place)) {
        rejected.push([method, url.pathname]);
        return route.abort();
      }
      if (url.pathname === place) {
        assert.equal(method, 'POST');
        const order = request.postDataJSON();
        assert.equal(order.p_order_type, 'pickup');
        assert.equal(order.p_payment_method, 'wallet');
        assert.equal(order.p_store_id, store);
        assert.equal(order.p_items.length, 1);
        assert.equal(order.p_items[0].id, productId);
        assert.equal(order.p_items[0].q, 1);
        assert.equal(Number(order.p_total), 3);
        if (isScheduled) assert.ok(Date.parse(order.p_scheduled_for) > Date.now());
        else assert.equal(order.p_scheduled_for, null);
        attempts.push({ key: order.p_idempotency_key, scheduledFor: order.p_scheduled_for });
      }
      if (url.pathname === groupCreate) assert.equal(request.postDataJSON().p_store_id, store);
      if (url.pathname === groupUpsert) {
        const item = request.postDataJSON();
        assert.equal(item.p_group_id, groupId);
        assert.equal(item.p_product_id, productId);
        assert.equal(item.p_quantity, 1);
      }
      if (url.pathname === groupCheckout) {
        const order = request.postDataJSON();
        assert.equal(order.p_group_id, groupId);
        assert.equal(order.p_order_type, 'pickup');
        assert.equal(order.p_scheduled_for, null);
        assert.equal(Number(order.p_address._goodies_expected_total), 3);
        attempts.push({ key: order.p_idempotency_key });
      }
      const incoming = request.headers(), key = customer.sdk.supabaseKey;
      const headers = { apikey: key, authorization: incoming.authorization && incoming.authorization !== 'Bearer ' + incoming.apikey
        ? incoming.authorization : 'Bearer ' + key };
      for (const name of ['content-type','accept','prefer','range','range-unit']) if (incoming[name]) headers[name] = incoming[name];
      const response = await fetch(local + url.pathname + url.search, {
        method, headers, body: request.postDataBuffer() || undefined, redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      const body = Buffer.from(await response.arrayBuffer());
      if (allowedGroup || (useGroup && url.pathname === '/rest/v1/goodies_group_order_items')) {
        const failure = response.ok ? null : JSON.parse(body);
        groupCalls.push({ rpc, status: response.status, code: failure?.code, message: failure?.message });
      }
      if (url.pathname === groupCreate && response.ok) {
        const result = JSON.parse(body);
        groupId = (Array.isArray(result) ? result[0] : result)?.group_id;
        assert.match(groupId, uuid);
      }
      if (url.pathname === place) {
        if (!response.ok) console.error('Checkout RPC reply', response.status, JSON.parse(body).code);
        if (response.ok && loseReceipt && attempts.length === 1) return route.abort();
      }
      const result = {};
      for (const name of ['content-type','content-range','range-unit']) if (response.headers.has(name)) result[name] = response.headers.get(name);
      return route.fulfill({ status: response.status, headers: result, body });
    });

    const label = name => page.getByText(name, { exact: true }).filter({ visible: true }).first();
    try {
      await page.goto(origin + '/?store=' + encodeURIComponent(store));
      await page.getByPlaceholder('Fixture email').fill(customer.email);
      await page.getByPlaceholder('Fixture password').fill(customer.password);
      await page.getByRole('button', { name: 'Sign in to fixture' }).click();
      await label(fixture.product).click();
      await page.getByText(/^Add to cart ·/).first().click();
      await page.getByText(/^View cart ·/).first().click();
      if (useGroup) {
        await page.getByRole('button', { name: 'Start a group order' }).first().click();
        await label('Create group invite').click();
        await label('Shared items').waitFor();
        await page.getByText('1× ' + fixture.product, { exact: true }).waitFor();
        await label('Review combined cart').click();
        await label('Combined cart').waitFor();
        await label('Estimated total').waitFor();
        await label('Review combined cart').waitFor();
        await label('Place group order · Wallet').click();
        await page.getByText(/^Group order placed\. Order /).first().waitFor();
      } else {
        await label('Choose time').click();
        await label('Pick-up').click();
        if (isScheduled) await label('Tomorrow').click();
        await label('Apply').click();
        await label('Change time').waitFor();
        if (!isScheduled) await label('Switch to ASAP').click();
        await page.getByText(/^Checkout · \$3\.00$/).first().click();
        await label('Continue').click();
        await label('When do you want it?').waitFor();
        await label('Continue').click();
        await label('Wantiss Wallet').waitFor();
        await page.getByText(/^Balance \$/).first().waitFor();
        await label('Continue').click();
        const submit = page.getByText(/^Place order · \$3\.00$/).first();
        await submit.click();
        if (loseReceipt) {
          await submit.waitFor();
          assert.equal(dbOrders().length, 1, 'The first request persisted before its receipt was lost');
          await submit.click();
        }
        await label('Order placed').waitFor();
      }
      const rows = dbOrders();
      assert.equal(rows.length, 1);
      const [row] = rows;
      assert.equal(row.items[0].id, productId);
      assert.equal(row.payment_status, 'paid');
      if (isScheduled) assert.equal(Date.parse(row.scheduled_for), Date.parse(attempts[0].scheduledFor));
      assert.equal(startingBalance - balance(), 3);
      assert.equal(attempts.length, loseReceipt ? 2 : 1);
      assert.ok(attempts[0].key);
      if (loseReceipt) assert.equal(attempts[0].key, attempts[1].key);
      assert.deepEqual(pageErrors, []);
      await page.screenshot({ path: path.join(output, fixture.key.split('/').at(-1) + '.png'), animations: 'disabled' });
      const receipt = { fixtureId: fixture.id, productId, orderId: row.id, orderCode: row.order_code,
        ...(useGroup ? { groupId } : {}),
        status: row.status, scheduledFor: row.scheduled_for, persisted: 1, walletDebit: 3,
        attempts: attempts.length, receiptRetryUsesSameOperation: loseReceipt };
      report.mountedBuyerCheckout ??= [];
      report.mountedBuyerCheckout.push(receipt);
      fs.writeFileSync(path.join(output, 'buyer-checkout.json'), JSON.stringify(report.mountedBuyerCheckout, null, 2) + '\n');
      return [row];
    } catch (error) {
      console.error(JSON.stringify({ fixture: fixture.key, requests: attempts.length, groupCalls, deniedRoutes: rejected,
        pageErrors, visibleControls: await page.locator('body').innerText().then(text => text.slice(-850)) }));
      throw error;
    }
  } finally {
    await browser?.close();
    site.closeAllConnections();
    await new Promise(resolve => site.close(resolve));
  }
};
