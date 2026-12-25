const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const configuredBackend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const resolved = process.env.WANTISS_EVENING_CONSUMER;
const checkout = root => fs.realpathSync(root);
const uuid = /^[0-9a-f-]{36}$/;

async function listen(directory) {
  const server = serve(checkout(directory));
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

async function mountRole({ browser, site, backend, anonKey, actor, role, orders, output, pg, product, anonymous }) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const reads = [], errors = [], denied = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method();
      if (url.origin === site.origin && ['GET', 'HEAD'].includes(method)) {
        const asset = await fetch(url, { method, redirect: 'error' });
        return route.fulfill({
          status: asset.status, contentType: asset.headers.get('content-type') ?? undefined,
          body: Buffer.from(await asset.arrayBuffer()),
        });
      }
      if (url.origin !== configuredBackend) return route.abort();
      const auth = /^\/auth\/v1\/(token|user)(?:\/|$)/.test(url.pathname);
      const read = url.pathname.startsWith('/rest/v1/') && ['GET', 'HEAD'].includes(method);
      const rpc = url.pathname.split('/').at(-1);
      const readRpc = method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && /^(get_|read_|list_|wantiss_has_permission$|wantiss_feature_entry_registry_v3$|wantiss_admin_dashboard_snapshot$|goodies_(admin_(dashboard|orders_page)|group_order_my_invites|vendor_(cash|.*_read)|courier_(?:orders|delivery_details)$|store_review))/.test(rpc);
      const ownDriverRpc = role === 'merchant-own-driver' && method === 'POST'
        && ['/rest/v1/rpc/goodies_assign_own_driver','/rest/v1/rpc/goodies_vendor_dispatch_waits',
          '/rest/v1/rpc/goodies_private_delivery_proof_uploads_enabled'].includes(url.pathname);
      const merchantCancelRpc = role === 'merchant-cancel' && method === 'POST' && url.pathname === '/rest/v1/rpc/cancel_goodies_order_by_store';
      const moderationRpc = role === 'staff-moderation' && method === 'POST'
        && ['/rest/v1/rpc/goodies_admin_review_product','/rest/v1/rpc/goodies_admin_settlement_queue'].includes(url.pathname);
      if (moderationRpc && rpc === 'goodies_admin_review_product') {
        const input = request.postDataJSON();
        assert.equal(input.p_product_id, product.productId);
        assert.ok(['rejected','approved'].includes(input.p_status));
        assert.equal(input.p_note, input.p_status === 'rejected' ? 'Synthetic listing review reason' : null);
      }
      if (merchantCancelRpc) assert.deepEqual(request.postDataJSON(), {
        p_order_id: orders[0].orderId, p_reason_code: 'out_of_stock', p_reason_detail: 'Synthetic internal moderation note',
      });
      if (ownDriverRpc && rpc === 'goodies_assign_own_driver') {
        assert.deepEqual(request.postDataJSON(), {
          p_order_id: orders[0].orderId, p_driver_name: 'Fixture driver', p_driver_phone: '50937000000',
        });
      }
      const courierRpc = role === 'courier' && method === 'POST' && [
        '/rest/v1/rpc/goodies_courier_respond_assignment',
        '/rest/v1/rpc/goodies_courier_update_delivery_status',
      ].includes(url.pathname);
      if (courierRpc) {
        const input = request.postDataJSON();
        assert.equal(input.p_order_id, orders[0].orderId);
        if (rpc.endsWith('respond_assignment')) assert.deepEqual(input, { p_order_id: orders[0].orderId, p_accept: true });
        else assert.ok(['picked_up','delivered'].includes(input.p_status));
      }
      const merchantRpc = role === 'merchant-pickup' && method === 'POST' && [
        '/rest/v1/rpc/accept_goodies_order', '/rest/v1/rpc/set_goodies_order_status',
      ].includes(url.pathname);
      if (merchantRpc) {
        const input = request.postDataJSON();
        assert.equal(input.p_order_id, orders[0].orderId);
        if (rpc === 'set_goodies_order_status') assert.ok(['preparing', 'ready', 'completed'].includes(input.p_status));
      }
      if (!auth && !read && !readRpc && !courierRpc && !merchantRpc && !ownDriverRpc && !merchantCancelRpc && !moderationRpc) {
        denied.push({ method, path: url.pathname });
        return route.abort();
      }
      const from = request.headers();
      const headers = { apikey: anonKey };
      headers.authorization = from.authorization && from.authorization !== 'Bearer ' + from.apikey
        ? from.authorization : 'Bearer ' + anonKey;
      for (const key of ['accept', 'content-type', 'prefer', 'range', 'range-unit']) {
        if (from[key]) headers[key] = from[key];
      }
      const response = await fetch(backend + url.pathname + url.search, {
        method, headers, body: request.postDataBuffer() || undefined, redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      const body = Buffer.from(await response.arrayBuffer());
      let ids = [];
      if (response.ok && ['/rest/v1/goodies_orders', '/rest/v1/rpc/goodies_admin_orders_page'].includes(url.pathname)
          && body.length) {
        const parsed = JSON.parse(body);
        ids = (Array.isArray(parsed) ? parsed : [parsed]).flatMap(row => row?.id ? [row.id] : []);
      }
      reads.push({ method, path: url.pathname, status: response.status, ids });
      const responseHeaders = { 'access-control-allow-origin': site.origin };
      for (const key of ['content-type', 'content-range', 'range-unit']) {
        if (response.headers.has(key)) responseHeaders[key] = response.headers.get(key);
      }
      return route.fulfill({ status: response.status, headers: responseHeaders, body });
    });

    const label = name => page.getByText(name, { exact: true }).filter({ visible: true }).first();
    const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).last();
    try {
      await page.goto(site.origin, { waitUntil: 'domcontentloaded' });
      await button('Sign in').waitFor({ timeout: 40000 });
      if (['merchant', 'merchant-pickup', 'merchant-own-driver', 'merchant-cancel'].includes(role)) await button('B&P 2P').click();
      const staffRole = ['staff','staff-moderation'].includes(role);
      const email = staffRole ? page.getByLabel('Work email', { exact: true }) : page.getByPlaceholder('Email', { exact: true });
      const password = staffRole ? page.getByLabel('Password', { exact: true }) : page.getByPlaceholder('Password', { exact: true });
      await email.fill(actor.email);
      await password.fill(actor.password);
      await button('Sign in').click();
      if (role === 'merchant-cancel') {
        const { orderId, fixtureId, code } = orders[0];
        assert.match(orderId, uuid);
        await button('Orders').tap();
        await label('Open 15-minute response queue').click();
        const card = label(code).locator('..').locator('..');
        await card.getByText('Cancel order', { exact: true }).click();
        await page.getByPlaceholder('Add private context for your team…').fill('Synthetic internal moderation note');
        await label('Confirm cancellation').click();
        await label('Order cancelled. Customer notified.').waitFor();
        const result = JSON.parse(pg("select json_build_object('status',status,'payment',payment_status,'total',total,'reason',cancellation_reason_public) from goodies_orders where id='" + orderId + "'"));
        assert.equal(result.status, 'cancelled');
        assert.equal(result.payment, 'refunded');
        assert.ok(result.reason && !result.reason.includes('Synthetic internal moderation note'));
        const ledger = JSON.parse(pg("select json_agg(json_build_object('amount',amount,'direction',direction) order by direction) from wallet_transactions where reference_id='" + orderId + "' and activity_type in ('goodies_order_refund','goodies_order_payment')"));
        assert.deepEqual(ledger, [{ amount: result.total, direction: 'credit' }, { amount: result.total, direction: 'debit' }]);
        assert.equal(reads.filter(item => item.path === '/rest/v1/rpc/cancel_goodies_order_by_store' && [200,204].includes(item.status)).length, 1);
        assert.deepEqual(errors, []);
        await page.screenshot({ path: path.join(output, `${fixtureId}.png`), animations: 'disabled' });
        return { role, fixtureId, orderId, result: result.status, refunded: result.total, ledger };
      } else if (role === 'merchant-own-driver') {
        const { orderId, fixtureId, code } = orders[0];
        assert.match(orderId, uuid);
        await button('Orders').tap();
        await label('Open 15-minute response queue').click();
        const card = label(code).locator('..').locator('..');
        await card.getByText('Use my own driver', { exact: true }).click();
        await label('Driver name').locator('..').getByRole('textbox').fill('Fixture driver');
        await label('Driver phone').locator('..').getByRole('textbox').fill('50937000000');
        await label('Assign my driver').click();
        await card.getByText(/^Your driver: Fixture driver/).first().waitFor();
        const expected = JSON.parse(pg("select json_build_object('status',status,'ownDriver',self_delivery,'name',self_driver_name) from goodies_orders where id='" + orderId + "'"));
        assert.deepEqual(expected, { status: 'picked_up', ownDriver: true, name: 'Fixture driver' });
        assert.equal(reads.filter(item => item.path === '/rest/v1/rpc/goodies_assign_own_driver' && [200, 204].includes(item.status)).length, 1);
        const deniedBeforeProof = denied.length;
        await card.getByText('Mark delivered with photo', { exact: true }).click();
        await label('Could not save the delivery photo. Please try again.').waitFor();
        assert.ok(reads.some(item => item.path === '/rest/v1/rpc/goodies_private_delivery_proof_uploads_enabled' && item.status === 200));
        assert.ok(!denied.slice(deniedBeforeProof).some(item => item.path.startsWith('/storage/')));
        assert.equal(pg("select status from goodies_orders where id='" + orderId + "' and delivery_proof_url is null"), 'picked_up');
        assert.deepEqual(errors, []);
        await page.screenshot({ path: path.join(output, `${fixtureId}.png`), animations: 'disabled' });
        return { role, fixtureId, orderId, result: expected.status, ownDriver: expected.ownDriver, disabledProofMadeNoStorageRequest: true };
      } else if (role === 'merchant-pickup') {
        const { orderId, fixtureId, code, first } = orders[0];
        assert.match(orderId, uuid);
        await button('Orders').tap();
        await label('Open 15-minute response queue').click();
        const card = label(code).locator('..').locator('..');
        const status = () => pg("select status from goodies_orders where id='" + orderId + "'");
        await card.getByText('Accept order', { exact: true }).waitFor();
        assert.equal(status(), 'placed');
        for (const [action, next] of [
          ['Accept order', 'accepted'], ['Start preparing', 'preparing'],
          ['Mark ready', 'ready'], ['Complete order', 'completed'],
        ]) {
          await card.getByText(action, { exact: true }).click();
          await card.getByText(next[0].toUpperCase() + next.slice(1), { exact: true }).waitFor();
          assert.equal(status(), next);
        }
        if (first) await page.screenshot({ path: path.join(output, 'merchant-pickup-completed.png'), animations: 'disabled' });
        assert.ok(reads.some(entry => entry.path === '/auth/v1/token' && entry.status === 200));
        assert.deepEqual(errors, []);
        return { role, fixtureId, orderId, result: 'placed, accepted, preparing, ready, completed' };
      } else if (role === 'courier' || role === 'other-courier') {
        const order = orders[0];
        await label('My deliveries').waitFor();
        if (role === 'other-courier') {
          await label('No active delivery offers').waitFor();
          assert.equal(await page.getByText(order.code, { exact: false }).count(), 0);
        } else {
          assert.match(order.orderId, uuid);
          const status = () => pg("select status from goodies_delivery_assignments where order_id='" + order.orderId + "'");
          await page.getByText(order.code, { exact: false }).first().waitFor();
          await label('Delivery offer').waitFor();
          assert.equal(status(), 'offered');
          await label('Accept delivery').click();
          await label('Delivery accepted').waitFor();
          assert.equal(status(), 'accepted');
          await label('Picked up order').click();
          await label('Mark delivered').waitFor();
          assert.equal(status(), 'picked_up');
          if (order.first) {
            await page.screenshot({ path: path.join(output, 'courier-picked-up.png'), animations: 'disabled' });
          }
          await label('Mark delivered').click();
          await label('No active delivery offers').waitFor();
          assert.equal(status(), 'delivered');
          assert.equal(pg("select status from goodies_orders where id='" + order.orderId + "'"), 'completed');
        }
        assert.ok(reads.some(entry => entry.path === '/auth/v1/token' && entry.status === 200));
        assert.deepEqual(errors, []);
        return { role, fixtureId: order.fixtureId, orderId: order.orderId,
          result: role === 'courier' ? 'offered, accepted, picked up, delivered' : 'foreign offer hidden' };
      } else if (role === 'buyer') {
        await page.getByTestId('home-category-carousel').getByRole('button', { name: 'Goodies', exact: true }).tap();
        const history = page.getByTestId('goodies-shortcut-history');
        const goodiesOrders = label('Orders');
        await history.or(goodiesOrders).first().waitFor();
        if (await history.isVisible()) await history.tap();
        else await goodiesOrders.tap();
        await label('Your orders').waitFor();
        for (const order of orders.filter(row => row.status !== 'completed')) await page.getByText(order.code, { exact: false }).first().waitFor();
        await label('Past').click();
        for (const order of orders.filter(row => row.status === 'completed')) await page.getByText(order.code, { exact: false }).first().waitFor();
      } else if (role === 'merchant') {
        await button('Orders').tap();
        await label('Open 15-minute response queue').waitFor();
        await label('All').click();
        for (const order of orders) await page.getByText(order.code, { exact: false }).first().waitFor();
      } else {
        await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
        await label('Goodies').tap();
        await label('Ecosystem / Goodies').waitFor();
        await button('Overview').tap();
        await label('Goodies Admin').waitFor();
        if (role === 'staff-moderation') {
          const readBuyer = async () => {
            const result = await anonymous.from('goodies_products').select('id,price,stock').eq('id', product.productId);
            assert.equal(result.error, null);
            return result.data;
          };
          const before = await readBuyer();
          assert.equal(before.length, 1);
          await label('Product review').tap();
          const card = label(product.name).locator('..').locator('..');
          await card.getByText('Restrict listing', { exact: true }).click();
          await page.getByLabel('Rejection reason').fill('Synthetic listing review reason');
          await label('Confirm rejection').click();
          await card.getByText('Restricted', { exact: true }).waitFor();
          assert.deepEqual(await readBuyer(), []);
          await card.getByText('Restore listing', { exact: true }).click();
          await card.getByText('Available', { exact: true }).waitFor();
          assert.deepEqual(await readBuyer(), before);
          assert.equal(reads.filter(item => item.path === '/rest/v1/rpc/goodies_admin_review_product' && [200,204].includes(item.status)).length, 2);
          const changes = JSON.parse(pg("select json_agg(action order by created_at) from wantiss_admin_audit_log where resource_id='" + product.productId + "' and action in ('goodies_product_rejected','goodies_product_approved')"));
          assert.deepEqual(changes.slice(-2), ['goodies_product_rejected','goodies_product_approved']);
          await page.screenshot({ path: path.join(output, `${product.fixtureId}.png`), animations: 'disabled' });
          await label('Settlement').tap();
          await label('No external payouts.').waitFor();
          assert.ok(reads.some(item => item.path === '/rest/v1/rpc/goodies_admin_settlement_queue' && item.status === 200));
          await label('Review bank calendar').click();
          await page.getByLabel('Financial review reason').waitFor();
          const confirm = label('Confirm recorded action');
          const announcedDisabled = await confirm.evaluate(element => !!element.closest('[aria-disabled="true"], [disabled]'));
          await confirm.click({ force: true });
          await page.getByLabel('Financial review reason').waitFor();
          await label('Close').click();
          await page.getByLabel('Financial review reason').waitFor({ state: 'hidden' });
          assert.ok(!denied.some(item => /goodies_admin_set_(bank_calendar|payout_channel)|goodies_admin_settlement_action/.test(item.path)));
          assert.deepEqual(errors, []);
          return { role, fixtureId: product.fixtureId, productId: product.productId, transitions: ['restricted','available'],
            settlementQueue: 'empty', calendarReviewCancelledWithoutWrite: true, calendarConfirmAnnouncedDisabled: announcedDisabled };
        }
        await label('Orders').tap();
        for (const order of orders) {
          const code = label(order.code);
          await code.waitFor();
          const card = code.locator('..').locator('..');
          assert.ok((await card.innerText()).includes(order.status));
          assert.ok((await card.innerText()).includes('$' + order.total.toFixed(2)));
        }
      }
      const ids = new Set(reads.flatMap(entry => entry.ids));
      for (const { orderId } of orders) assert.ok(ids.has(orderId), role + ' missed exact order ' + orderId);
      assert.ok(reads.some(entry => entry.path === '/auth/v1/token' && entry.status === 200));
      assert.deepEqual(errors, []);
      await page.screenshot({ path: path.join(output, role + '-orders.png'), animations: 'disabled' });
      return { role, orderIds: orders.map(order => order.orderId), denied };
    } catch (error) {
      // Keep bodies, credentials and tokens out of the reusable evidence output.
      const assertion = error.message.split('Call log:').at(-1).split(' at ')[0].trim().slice(0, 500);
      console.error(JSON.stringify({
        role, assertion, lastReads: reads.slice(-20).map(({ method, path, status }) => [method, path, status]), denied, errors,
      }));
      throw error;
    }
  } finally {
    await context.close();
  }
}

const readyFixtures = new WeakSet();
const moderationFixtures = new WeakSet();
function prepareReadback(pg) {
  if (readyFixtures.has(pg)) return;
  const modes = fs.readFileSync(path.join(resolved, 'supabase/migrations/20261010104513_separate_account_modes.sql'), 'utf8');
  assert.ok(modes.includes('-- Preserve legacy Buyer access') && modes.includes('-- Read-only mode check'));
  pg(modes.split('-- Preserve legacy Buyer access')[0] + '\n' + modes.slice(modes.indexOf('-- Read-only mode check')));
  pg("insert into public.account_modes(user_id,mode) select id,'buyer' from auth.users on conflict do nothing; insert into public.account_modes(user_id,mode) select user_id,'business' from public.business_members where role='owner' on conflict do nothing;");
  for (const migration of ['145954_wantiss_feature_entry_registry_v1','162053_wantiss_feature_entry_registry_v2','164939_wantiss_feature_entry_registry_v3']) {
    pg(fs.readFileSync(path.join(resolved, 'supabase/migrations/20261205' + migration + '.sql'), 'utf8'));
  }
  require(path.join(resolved, 'scripts/admin-local-staff-browser.cjs')).installStaffReads(pg);
  if (process.env.WANTISS_EVENING_CONSUMER_EXPORT) {
    const read = name => fs.readFileSync(path.join(resolved, 'supabase/migrations', name), 'utf8');
    const compatibility = read('202610100001_business_space_compatibility.sql');
    const features = compatibility.match(/create table if not exists public\.business_features \([\s\S]+?\n\);/)?.[0];
    const onboarding = read('20261217203133_wantiss_general_goodies_catalogue_onboarding.sql')
      .match(/alter table public\.businesses\s+add column catalogue_onboarding boolean not null default false;/)?.[0];
    assert.ok(features && onboarding, 'Reconcile the archived Business Space definitions');
    pg(`
      ${onboarding.replace('add column ', 'add column if not exists ')}
      ${features}
      alter table public.business_members drop constraint if exists qa_evening_members_business;
      alter table public.business_members add constraint qa_evening_members_business
        foreign key (business_id) references public.businesses(id);
      update public.businesses b set goodies_store_id=s.store_id, is_live=s.is_live
        from public.goodies_store_schedules s where b.id=s.business_id;
      insert into public.business_features (business_id,feature,status)
        select business_id,'goodies','active' from public.goodies_store_schedules
        on conflict (business_id,feature) do nothing;
      alter table public.business_members enable row level security;
      alter table public.businesses enable row level security;
      alter table public.business_features enable row level security;
      alter table public.notifications enable row level security;
      alter table public.conversations enable row level security;
      grant select on public.business_members, public.businesses, public.business_features, public.notifications to authenticated;
      grant select (business_id,unread_business,feature) on public.conversations to authenticated;
      create policy qa_evening_member on public.business_members for select to authenticated using (user_id=auth.uid());
      create policy qa_evening_workspace on public.businesses for select to authenticated
        using (exists (select 1 from public.business_members m where m.business_id=businesses.id and m.user_id=auth.uid()));
      create policy qa_evening_feature on public.business_features for select to authenticated
        using (exists (select 1 from public.business_members m where m.business_id=business_features.business_id and m.user_id=auth.uid()));
      create policy qa_evening_owned_notification on public.notifications for select to authenticated using (user_id=auth.uid());
      create policy qa_evening_workspace_conversation on public.conversations for select to authenticated
        using (exists (select 1 from public.business_members m where m.business_id=conversations.business_id and m.user_id=auth.uid()));
    `);
  }
  pg("notify pgrst,'reload schema'");
  readyFixtures.add(pg);
}

module.exports = async function mount({ actors, base, anonKey, pg, scenario, report }) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(report.productionContacted, false);
  const output = path.resolve(process.env.WANTISS_EVENING_GOODIES_OUTPUT);
  fs.mkdirSync(output, { recursive: true });
  const catalogue = require(path.join(resolved, 'tests/qa/fixtures/goodies-fulfillment.json'));
  const received = report.fulfillmentFixtures;
  assert.equal(received.length, catalogue.cases.length);
  const fixtureById = new Map(catalogue.cases.map(entry => [entry.id, entry]));
  const orders = received.map(entry => {
    assert.match(entry.orderId, uuid);
    assert.match(entry.productId, uuid);
    const rows = JSON.parse(pg(`select json_agg(q) from (select order_code, items, status, total from goodies_orders where id='${entry.orderId}') q`));
    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.equal(row.status, entry.status);
    assert.equal(Number(row.total), entry.total);
    assert.match(row.order_code, /\S/);
    assert.equal(row.items.length, 1);
    assert.equal(row.items[0].id, entry.productId);
    assert.equal(fixtureById.get(entry.fixtureId).variant, entry.variant);
    return { ...entry, code: row.order_code };
  });
  fs.writeFileSync(path.join(output, 'canonical-readback.json'), JSON.stringify(orders, null, 2) + '\n');

  prepareReadback(pg);
  const exportsByRole = [
    ['staff', process.env.WANTISS_EVENING_ADMIN_EXPORT, actors.superAdmin],
    ['buyer', process.env.WANTISS_EVENING_CONSUMER_EXPORT, actors.customer],
    ['merchant', process.env.WANTISS_EVENING_CONSUMER_EXPORT, actors.vendor],
  ].filter(([, directory]) => directory);
  assert.ok(exportsByRole.length, 'Pass at least one of the mounted web exports');
  const sites = new Map();
  let browser;
  try {
    for (const [, directory] of exportsByRole) {
      if (!sites.has(directory)) sites.set(directory, await listen(directory));
    }
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
      proxy: { server: sites.values().next().value.origin }, args: ['--no-sandbox', '--disable-background-networking'],
    });
    report.canonicalMounted = [];
    // Run independently so a failed app path cannot conceal another role's result.
    for (const [role, directory, actor] of exportsByRole) {
      try {
        await scenario('Mounted Goodies ' + role + ' reconciles nine exact canonical orders', async () => {
          const receipt = await mountRole({ browser, site: sites.get(directory), backend: base, anonKey, actor, role, orders, output });
          report.canonicalMounted.push({ status: 'passed', ...receipt });
        });
      } catch (error) {
        report.canonicalMounted.push({ status: 'failed', role, reason: error.message.split('\n')[0] });
      }
      fs.writeFileSync(path.join(output, 'mounted-results.json'), JSON.stringify(report.canonicalMounted, null, 2) + '\n');
    }
    assert.ok(report.canonicalMounted.every(item => item.status === 'passed'), 'One or more mounted role checks failed');
  } finally {
    await browser?.close();
    for (const { server } of sites.values()) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
};

module.exports.courier = async function verifyCourier({ courier, otherCourier, orderId, fixtureId, pg, report }) {
  assert.match(orderId, uuid);
  const backend = courier.sdk.supabaseUrl;
  const anonKey = courier.sdk.supabaseKey;
  assert.match(backend, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(report.productionContacted, false);
  const output = path.resolve(process.env.WANTISS_EVENING_GOODIES_OUTPUT);
  fs.mkdirSync(output, { recursive: true });
  const code = pg("select order_code from goodies_orders where id='" + orderId + "'");
  const first = !report.canonicalCourier;
  const orders = [{ code, orderId, fixtureId, first }];
  report.canonicalCourier ??= [];
  const site = await listen(process.env.WANTISS_EVENING_CONSUMER_EXPORT);
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
      proxy: { server: site.origin }, args: ['--no-sandbox', '--disable-background-networking'],
    });
    if (first) {
      report.canonicalCourier.push(await mountRole({ browser, site, backend, anonKey, actor: otherCourier,
        role: 'other-courier', orders, output, pg }));
    }
    report.canonicalCourier.push(await mountRole({ browser, site, backend, anonKey, actor: courier,
      role: 'courier', orders, output, pg }));
    fs.writeFileSync(path.join(output, 'courier-results.json'), JSON.stringify(report.canonicalCourier, null, 2) + '\n');
  } finally {
    await browser?.close();
    site.server.closeAllConnections();
    await new Promise(resolve => site.server.close(resolve));
  }
};

async function verifyMerchant({ vendor, orderId, fixtureId, pg, report }, role) {
  assert.match(orderId, uuid);
  const backend = vendor.sdk.supabaseUrl;
  assert.match(backend, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(report.productionContacted, false);
  prepareReadback(pg);
  const output = path.resolve(process.env.WANTISS_EVENING_GOODIES_OUTPUT);
  fs.mkdirSync(output, { recursive: true });
  const code = pg("select order_code from goodies_orders where id='" + orderId + "'");
  const first = !report.canonicalMerchant;
  const orders = [{ code, orderId, fixtureId, first }];
  report.canonicalMerchant ??= [];
  const site = await listen(process.env.WANTISS_EVENING_CONSUMER_EXPORT);
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
      proxy: { server: site.origin }, args: ['--no-sandbox', '--disable-background-networking'],
    });
    const receipt = await mountRole({ browser, site, backend, anonKey: vendor.sdk.supabaseKey, actor: vendor,
      role, orders, output, pg });
    report.canonicalMerchant.push(receipt);
    fs.writeFileSync(path.join(output, 'merchant-transition-results.json'), JSON.stringify(report.canonicalMerchant, null, 2) + '\n');
  } finally {
    await browser?.close();
    site.server.closeAllConnections();
    await new Promise(resolve => site.server.close(resolve));
  }
}

module.exports.merchant = parameters => verifyMerchant(parameters, 'merchant-pickup');
module.exports.merchantCancel = parameters => verifyMerchant(parameters, 'merchant-cancel');
module.exports.moderation = async function verifyModeration({ staff, restrictedStaff, anonymous, productId, fixture, pg, report }) {
  assert.match(productId, uuid);
  const backend = staff.sdk.supabaseUrl;
  assert.match(backend, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(restrictedStaff.sdk.supabaseUrl, backend);
  assert.equal(anonymous.supabaseUrl, backend);
  assert.equal(report.productionContacted, false);
  const restricted = await restrictedStaff.sdk.rpc('goodies_admin_review_product', {
    p_product_id: productId, p_status: 'rejected', p_note: 'Restricted member check',
  });
  assert.equal(restricted.error?.code, '42501');
  prepareReadback(pg);
  if (!moderationFixtures.has(pg)) {
    pg(`
      alter table public.wantiss_cms_content enable row level security;
      grant select(content_key,locale,status,version,payload) on public.wantiss_cms_content to authenticated;
      create policy qa_staff_goodies_cms on public.wantiss_cms_content for select to authenticated using (
        content_key='goodies.content' and status='published' and public.wantiss_has_permission('goodies.ops','view')
      );
      notify pgrst,'reload schema';
    `);
    moderationFixtures.add(pg);
  }
  const output = path.resolve(process.env.WANTISS_EVENING_GOODIES_OUTPUT);
  fs.mkdirSync(output, { recursive: true });
  const site = await listen(process.env.WANTISS_EVENING_ADMIN_EXPORT);
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
      proxy: { server: site.origin }, args: ['--no-sandbox', '--disable-background-networking'] });
    const receipt = await mountRole({ browser, site, backend, anonKey: staff.sdk.supabaseKey, actor: staff,
      role: 'staff-moderation', output, pg, anonymous, product: { productId, fixtureId: fixture.id, name: fixture.product } });
    report.mountedModeration ??= [];
    report.mountedModeration.push(receipt);
  } finally {
    await browser?.close();
    site.server.closeAllConnections();
    await new Promise(resolve => site.server.close(resolve));
  }
};
module.exports.ownDriver = async function verifyOwnDriver(parameters) {
  const { vendor, courier, orderId } = parameters;
  assert.match(orderId, uuid);
  assert.match(vendor.sdk.supabaseUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(courier.sdk.supabaseUrl, vendor.sdk.supabaseUrl);
  const setAvailable = async available => {
    const result = await courier.sdk.rpc('goodies_set_courier_availability', {
      p_is_available: available, p_accepts_cash_on_delivery: false,
    });
    assert.equal(result.error, null, result.error?.message);
  };
  await setAvailable(true);
  const early = await vendor.sdk.rpc('goodies_assign_own_driver', {
    p_order_id: orderId, p_driver_name: 'Fixture driver', p_driver_phone: '50937000000',
  });
  assert.equal(early.error?.code, 'P0001');
  await setAvailable(false);
  await verifyMerchant(parameters, 'merchant-own-driver');
};
