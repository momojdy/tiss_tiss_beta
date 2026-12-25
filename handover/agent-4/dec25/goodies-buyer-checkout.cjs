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
const groupJoin = '/rest/v1/rpc/goodies_group_order_join';
const groupReads = /^goodies_group_order_(checkout_preview|checkout_estimate|list_members|get_status|my_invites)$/;
const helpPayReads = /^help_pay_(wallet_enabled|request_for_checkout|status)$/;
const createHelpPay = 'help_pay_create_for_account';
const cardEndpoint = '/functions/v1/place-goodies-card-order';
const uuid = /^[0-9a-f-]{36}$/;
const prepared = new WeakSet();

module.exports = async function checkout({ customer, guest, productId, fixture, pg, store, report }) {
  assert.equal(report.productionContacted, false);
  assert.match(customer.id, uuid);
  assert.match(productId, uuid);
  assert.match(store, /^local-api-[0-9a-f-]{36}$/);
  const local = customer.sdk.supabaseUrl;
  assert.match(local, /^http:\/\/127\.0\.0\.1:\d+$/);
  const useGroup = process.env.WANTISS_MOUNTED_GROUP_CHECKOUT === '1';
  const useGuest = process.env.WANTISS_MOUNTED_GROUP_GUEST === '1';
  const helpMode = process.env.WANTISS_MOUNTED_HELP_PAY;
  const cardRecovery = process.env.WANTISS_MOUNTED_CARD_RECOVERY === '1';
  assert.ok(!useGuest || useGroup);
  assert.ok(!helpMode || (!useGroup && ['share','full'].includes(helpMode)));
  assert.ok(!cardRecovery || (!useGroup && !helpMode));
  if (useGuest || helpMode) {
    assert.match(guest.id, uuid);
    assert.notEqual(guest.id, customer.id);
    assert.equal(guest.sdk.supabaseUrl, local);
  }
  const expectedTotal = useGuest ? 5 : 3;
  const upfrontCents = helpMode === 'share' ? 180 : 0;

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
    if (helpMode) pg('update private.goodies_shared_bill_config set wallet_enabled=true where singleton');
    if (cardRecovery) pg(`
      insert into stripe_customers(user_id,stripe_customer_id) values('${customer.id}','cus_qa_offline');
      insert into user_payment_methods(user_id,stripe_customer_id,stripe_payment_method_id,brand,last4,expiry_month,expiry_year,is_default)
        values('${customer.id}','cus_qa_offline','pm_qa_offline','Fixture card','4242',12,2035,true);
    `);
    pg("notify pgrst,'reload schema'");
    prepared.add(pg);
  }

  const cms = JSON.parse(pg("select payload from wantiss_cms_content where content_key='goodies.content' and locale='en' and status='published'"));
  const isScheduled = !useGroup && !helpMode && fixture.key === 'pickup/coffee-roaster';
  const loseReceipt = !useGroup && !helpMode && !cardRecovery && fixture.key === 'pickup/produce-stall';
  const attempts = [], rejected = [], pageErrors = [];
  const cardAttempts = [];
  const groupCalls = [];
  let groupId, inviteCode, requestId;
  const dbOrders = () => JSON.parse(pg("select coalesce(json_agg(row_to_json(o)),'[]') from (select id,order_code,status,scheduled_for,items,payment_status,total from goodies_orders where customer_id='" + customer.id + "' and items @> '[{\"id\":\"" + productId + "\"}]') o"));
  const balance = actor => Number(pg("select balance from wallets where user_id='" + actor.id + "'"));
  const startingBalance = balance(customer);
  const startingGuestBalance = useGuest || helpMode ? balance(guest) : null;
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
    async function fixtureRoute(route, actor) {
      const request = route.request(), url = new URL(request.url()), method = request.method();
      if (url.origin === origin && ['GET', 'HEAD'].includes(method)) {
        const asset = await fetch(url, { method, redirect: 'error' });
        return route.fulfill({ status: asset.status,
          contentType: asset.headers.get('content-type') ?? undefined, body: Buffer.from(await asset.arrayBuffer()) });
      }
      if (url.origin !== host) return route.abort();
      if (cardRecovery && actor === customer && url.pathname === cardEndpoint && method === 'POST') {
        const payload = request.postDataJSON();
        assert.match(payload.payment_method_id, uuid);
        assert.equal(payload.payment_method_id, pg("select id from user_payment_methods where user_id='" + customer.id + "'"));
        assert.equal(payload.order.p_items[0].id, productId);
        assert.equal(payload.order.p_order_type, 'pickup');
        assert.equal(Number(payload.order.p_total), expectedTotal);
        cardAttempts.push(payload.idempotency_key);
        return route.fulfill({ status: 503, json: { error: 'Isolated card provider unavailable' } });
      }
      if (url.pathname === '/functions/v1/wantiss-public-content') {
        return route.fulfill({ json: { assets: [], content: [{ content_key: 'goodies.content', locale: 'en', status: 'published', version: 1, payload: cms }] } });
      }
      const auth = ['/auth/v1/token','/auth/v1/user'].includes(url.pathname);
      const rpc = url.pathname.split('/').at(-1);
      const read = url.pathname.startsWith('/rest/v1/') && ['GET','HEAD'].includes(method);
      const readRpc = method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && /^(get_|list_|read_|goodies_store_review|goodies_my_group_order)/.test(rpc);
      const groupCommand = actor === customer ? [groupCheckout, groupCreate, groupUpsert] : [groupJoin, groupUpsert];
      const allowedGroup = useGroup && method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && (groupReads.test(rpc) || groupCommand.includes(url.pathname));
      const allowedHelp = helpMode && method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')
        && (helpPayReads.test(rpc) || rpc === createHelpPay);
      if (!auth && !read && !readRpc && !allowedGroup && !allowedHelp && (useGroup || helpMode || url.pathname !== place)) {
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
      if (url.pathname === groupJoin) assert.equal(request.postDataJSON().p_invite_code, inviteCode);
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
        assert.equal(Number(order.p_address._goodies_expected_total), expectedTotal);
        attempts.push({ key: order.p_idempotency_key });
      }
      if (rpc === createHelpPay) {
        const input = request.postDataJSON();
        assert.equal(input.p_mode, helpMode);
        assert.equal(input.p_expected_user_id, customer.id);
        assert.equal(input.p_total_cents, 300);
        assert.equal(input.p_checkout_snapshot.p_items[0].id, productId);
        assert.equal(input.p_checkout_snapshot.p_store_id, store);
        attempts.push({ key: input.p_checkout_key });
      }
      const incoming = request.headers(), key = actor.sdk.supabaseKey;
      const headers = { apikey: key, authorization: incoming.authorization && incoming.authorization !== 'Bearer ' + incoming.apikey
        ? incoming.authorization : 'Bearer ' + key };
      for (const name of ['content-type','accept','prefer','range','range-unit']) if (incoming[name]) headers[name] = incoming[name];
      const response = await fetch(local + url.pathname + url.search, {
        method, headers, body: request.postDataBuffer() || undefined, redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      const body = Buffer.from(await response.arrayBuffer());
      if (allowedHelp) {
        const failure = response.ok ? null : JSON.parse(body);
        groupCalls.push({ rpc, status: response.status, code: failure?.code, message: failure?.message });
        if (rpc === createHelpPay && response.ok) {
          requestId = JSON.parse(body);
          assert.match(requestId, uuid);
        }
      }
      if (allowedGroup || (useGroup && url.pathname === '/rest/v1/goodies_group_order_items')) {
        const failure = response.ok ? null : JSON.parse(body);
        groupCalls.push({ rpc, status: response.status, code: failure?.code, message: failure?.message });
      }
      if (url.pathname === groupCreate && response.ok) {
        const result = JSON.parse(body);
        const row = Array.isArray(result) ? result[0] : result;
        groupId = row?.group_id;
        assert.match(groupId, uuid);
        inviteCode = row?.invite_code;
        assert.ok(inviteCode);
      }
      if (url.pathname === place) {
        if (!response.ok) console.error('Checkout RPC reply', response.status, JSON.parse(body).code);
        if (response.ok && loseReceipt && attempts.length === 1) return route.abort();
      }
      const result = {};
      for (const name of ['content-type','content-range','range-unit']) if (response.headers.has(name)) result[name] = response.headers.get(name);
      return route.fulfill({ status: response.status, headers: result, body });
    }

    async function openBuyer(actor) {
      const context = await browser.newContext({ viewport: { width: 412, height: 880 }, isMobile: true, hasTouch: true,
        timezoneId: 'UTC', serviceWorkers: 'block', reducedMotion: 'reduce' });
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', route => fixtureRoute(route, actor));
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(origin + '/?store=' + encodeURIComponent(store));
      await page.getByPlaceholder('Fixture email').fill(actor.email);
      await page.getByPlaceholder('Fixture password').fill(actor.password);
      await page.getByRole('button', { name: 'Sign in to fixture' }).click();
      return page;
    }
    const page = await openBuyer(customer);
    const lookup = target => name => target.getByText(name, { exact: true }).filter({ visible: true }).first();
    const label = lookup(page);
    const openGroup = target => target.getByRole('button', { name: 'Start a group order' }).first().click();
    try {
      await label(fixture.product).click();
      await page.getByText(/^Add to cart ·/).first().click();
      await page.getByText(/^View cart ·/).first().click();
      if (useGroup) {
        await openGroup(page);
        await label('Create group invite').click();
        await label('Shared items').waitFor();
        await page.getByText('1× ' + fixture.product, { exact: true }).waitFor();
        if (useGuest) {
          const participant = await openBuyer(guest);
          const guestLabel = lookup(participant);
          await openGroup(participant);
          await participant.getByPlaceholder('Enter group invite code').fill(inviteCode);
          await guestLabel('Join group order').click();
          await guestLabel('Shared items').waitFor();
          assert.equal(await guestLabel('Place group order · Wallet').count(), 0);
          await guestLabel('Done').click();
          await guestLabel(fixture.product).click();
          await participant.getByText(/^Add to cart ·/).first().click();
          await participant.getByText(/^View cart ·/).first().click();
          await openGroup(participant);
          await participant.getByText('1× ' + fixture.product, { exact: true }).nth(1).waitFor();
          assert.equal(await guestLabel('Review combined cart').count(), 0);
          await label('Done').click();
          await openGroup(page);
          await page.getByText('1× ' + fixture.product, { exact: true }).nth(1).waitFor();
        }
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
        if (helpMode) {
          await label('Help Pay / Share Bill').click();
          await label(helpMode === 'share' ? 'Share bill · 60/40' : 'Help me fully pay').click();
          const submit = page.getByText(helpMode === 'share' ? /^Pay \$1\.80 and create request$/ : /^Create full-payment request$/).first();
          await submit.click();
          await label('Help Pay is ready').waitFor();
          assert.match(requestId, uuid);
          assert.deepEqual(dbOrders(), []);
          assert.equal(Math.round((startingBalance - balance(customer)) * 100), upfrontCents);
          const args = { p_request_id: requestId, p_amount_cents: 300 - upfrontCents,
            p_idempotency_key: 'qa-help-contribution-' + fixture.id, p_expected_user_id: guest.id };
          const foreign = await guest.sdk.rpc('help_pay_contribute_for_account', { ...args, p_expected_user_id: customer.id });
          assert.equal(foreign.error?.code, '42501');
          const first = await guest.sdk.rpc('help_pay_contribute_for_account', args);
          assert.equal(first.error, null, first.error?.message);
          assert.equal(first.data.status, 'fulfilled');
          const duplicate = await guest.sdk.rpc('help_pay_contribute_for_account', args);
          assert.equal(duplicate.error, null, duplicate.error?.message);
          assert.equal(duplicate.data.already_processed, true);
          assert.equal(duplicate.data.order_id, first.data.order_id);
          await label('Order funded').waitFor();
        } else {
          if (cardRecovery) {
            await label('Credit / debit card').click();
            await page.getByText(/ending in 4242/).first().waitFor();
            await label('Continue').click();
            const cardSubmit = page.getByText(/^Place order · \$3\.00$/).first();
            for (let number = 0; number < 2; number++) {
              const failure = page.waitForResponse(response => new URL(response.url()).pathname === cardEndpoint && response.status() === 503);
              await cardSubmit.click();
              await failure;
              await cardSubmit.waitFor();
              assert.deepEqual(dbOrders(), []);
              assert.equal(balance(customer), startingBalance);
              await page.getByText('1× ' + fixture.product, { exact: true }).first().waitFor();
            }
            assert.equal(cardAttempts.length, 2);
            assert.ok(cardAttempts[0]);
            assert.equal(cardAttempts[0], cardAttempts[1]);
            await page.getByLabel('Back', { exact: true }).first().click();
            await label('Wantiss Wallet').click();
          }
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
      }
      const rows = dbOrders();
      assert.equal(rows.length, 1);
      const [row] = rows;
      assert.equal(row.items[0].id, productId);
      if (useGuest) {
        assert.ok(row.items.every(item => item.id === productId));
        assert.equal(row.items.reduce((sum, item) => sum + Number(item.q), 0), 2);
        assert.equal(balance(guest), startingGuestBalance);
        const groupOrder = pg("select order_id from goodies_group_orders where id='" + groupId + "'");
        assert.equal(groupOrder, row.id);
      }
      assert.equal(row.payment_status, 'paid');
      if (isScheduled) assert.equal(Date.parse(row.scheduled_for), Date.parse(attempts[0].scheduledFor));
      const hostCents = helpMode ? upfrontCents : expectedTotal * 100;
      assert.equal(Math.round((startingBalance - balance(customer)) * 100), hostCents);
      let ledger;
      if (helpMode) {
        assert.equal(Math.round((startingGuestBalance - balance(guest)) * 100), 300 - hostCents);
        const state = pg("select order_id from help_pay_requests where status='fulfilled' and id='" + requestId + "'");
        assert.equal(state, row.id);
        ledger = JSON.parse(pg("select json_agg(json_build_object('actor',user_id,'amount',amount) order by amount) from wallet_transactions where direction='debit' and metadata->>'request_id'='" + requestId + "' and metadata->>'order_id'='" + row.id + "'"));
        const charges = [{ actor: guest.id, amount: (300 - hostCents) / 100 }];
        if (hostCents) charges.push({ actor: customer.id, amount: hostCents / 100 });
        assert.deepEqual(ledger, charges);
      } else {
        ledger = JSON.parse(pg("select coalesce(json_agg(json_build_object('actor',user_id,'amount',amount)), '[]') from wallet_transactions where activity_type='goodies_order_payment' and direction='debit' and reference_id='" + row.id + "'"));
        assert.deepEqual(ledger, [{ actor: customer.id, amount: expectedTotal }]);
      }
      assert.equal(attempts.length, loseReceipt ? 2 : 1);
      assert.ok(attempts[0].key);
      if (loseReceipt) assert.equal(attempts[0].key, attempts[1].key);
      if (cardRecovery) assert.notEqual(attempts[0].key, cardAttempts[0]);
      assert.deepEqual(pageErrors, []);
      await page.screenshot({ path: path.join(output, fixture.key.split('/').at(-1) + '.png'), animations: 'disabled' });
      const receipt = { fixtureId: fixture.id, productId, orderId: row.id, orderCode: row.order_code,
        ...(useGroup ? { groupId } : {}),
        status: row.status, scheduledFor: row.scheduled_for, persisted: 1, walletDebit: hostCents / 100,
        ...(useGuest ? { contributingAccounts: 2, guestWalletDebit: 0, ledgerRows: ledger.length } : {}),
        ...(helpMode ? { requestId, helpMode, guestWalletDebit: (300 - hostCents) / 100, ledgerRows: ledger.length, contributorRetryMatchedOrder: true } : {}),
        ...(cardRecovery ? { cardProviderResponses: [503,503], cardRetryUsesSameOperation: true, successfulFallback: 'wallet' } : {}),
        attempts: attempts.length, receiptRetryUsesSameOperation: loseReceipt };
      report.mountedBuyerCheckout ??= [];
      report.mountedBuyerCheckout.push(receipt);
      fs.writeFileSync(path.join(output, 'buyer-checkout.json'), JSON.stringify(report.mountedBuyerCheckout, null, 2) + '\n');
      return [row];
    } catch (error) {
      console.error(JSON.stringify({ fixture: fixture.key, requests: attempts.length, groupCalls, deniedRoutes: rejected,
        pageErrors, visibleControls: await page.locator('body').innerText().then(text => inviteCode ? text.replaceAll(inviteCode, '<fixture invite>') : text).then(text => text.slice(-850)) }));
      throw error;
    }
  } finally {
    await browser?.close();
    site.closeAllConnections();
    await new Promise(resolve => site.close(resolve));
  }
};
