const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const native = process.env.WANTISS_EVENING_SERVICES && require('./goodies-native-http.cjs');

const root = path.resolve(process.env.WANTISS_EVENING_CONSUMER || process.cwd());
const runner = path.join(root, 'scripts/test-goodies-local-api.cjs');
const args = process.argv.slice(2);
assert.deepEqual(args.filter((_, index) => index % 2 === 0).sort(), ['--native-bin', '--report']);
assert.equal(args.length, 4);
process.argv.push('--fulfillment-fixtures');

let source = fs.readFileSync(runner, 'utf8');
function replace(anchor, substitute) {
  assert.equal(source.split(anchor).length, 2, 'Review changed runner anchor: ' + anchor);
  source = source.replace(anchor, substitute);
}
function replaceBlock(start, end, replacement) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from && source.indexOf(start, from + 1) < 0, start);
  source = source.slice(0, from) + replacement + source.slice(to);
}
if (native) {
  replaceBlock('function service(kind,port,settings){', 'async function scenario', `
    const service = (kind, port, settings) => native.service(kind, settings, socket, state, env);
    const ready = native.ready;
    const authStarted = auth => native.ready(auth, '/health');
    async function localTransport(auth,rest) {
      const {server,port} = await native.transport(auth,rest);
      proxy = server;
      report.transport = 'Pinned stand-alone GoTrue and PostgREST through a loopback-only proxy.';
      return {port};
    }
  `);
  replace(" docker(['network','create','--internal',network]);networkCreated=true;\n assert.equal(JSON.parse(docker(['network','inspect',network]))[0].Internal,true);", '');
  replace("const auth=service(", "const auth=await service(");
  replace("const rest=service(", "const rest=await service(");
  replaceBlock(" await require('./goodies-local-recovery.cjs')(", '\n}', `
    report.localRecovery = {classification:'SKIPPED', scope:'Scoped run with stand-alone local services.'};
  `);
  replace(' for(const name of containers.reverse())', ' await native.finish();\n for(const name of containers.reverse())');
  replaceBlock('  const localContainers=', "  report.fulfillmentCleanup=", '');
  replace('Disposable database directory, containers and network removed.',
    'Disposable database removed and local Auth and PostgREST exited.');
}
// This hook receives only the current disposable fixture and runs before teardown.
const marker = native ? '    report.localRecovery = {classification:' : " await require('./goodies-local-recovery.cjs')(";
replace(marker, `
 if (process.env.WANTISS_EVENING_ORDER_HOOK && process.env.WANTISS_MOUNTED_OWN_DRIVER !== '1' && process.env.WANTISS_MOUNTED_MERCHANT_CANCEL !== '1' && process.env.WANTISS_MOUNTED_GOODIES_MODERATION !== '1') {
  await require(process.env.WANTISS_EVENING_ORDER_HOOK)({actors, base, anonKey, pg, scenario, report});
 }
` + marker);
const load = createRequire(runner);
const loadRunnerModule = file => {
  const buyerCheckout = process.env.WANTISS_MOUNTED_PICKUP_CHECKOUT;
  if (!native || (!process.env.WANTISS_EVENING_ORDER_HOOK && !buyerCheckout) || file !== './goodies-local-api-scenarios.cjs') return load(file);
  const modulePath = load.resolve(file);
  const text = fs.readFileSync(modulePath, 'utf8');
  const around = (start, end) => {
    const from = text.indexOf(start);
    const to = text.indexOf(end, from);
    assert.ok(from >= 0 && to > from && text.indexOf(start, from + 1) < 0, start);
    return text.slice(from, to);
  };
  const fixture = { exports: {} };
  const groupCheckout = process.env.WANTISS_MOUNTED_GROUP_CHECKOUT === '1';
  const guestCheckout = process.env.WANTISS_MOUNTED_GROUP_GUEST === '1';
  const helpPayMode = process.env.WANTISS_MOUNTED_HELP_PAY;
  const useCardRecovery = process.env.WANTISS_MOUNTED_CARD_RECOVERY === '1';
  const useOwnDriver = process.env.WANTISS_MOUNTED_OWN_DRIVER === '1';
  const useCancel = process.env.WANTISS_MOUNTED_MERCHANT_CANCEL === '1';
  const useModeration = process.env.WANTISS_MOUNTED_GOODIES_MODERATION === '1';
  const scope = useModeration
    ? 'Three canonical Goodies products with mounted staff moderation and Buyer catalogue readback.'
    : useCancel
    ? 'Three canonical Goodies pickup orders with mounted merchant cancellation and exact Wallet refund.'
    : useOwnDriver
    ? 'Three canonical Goodies own-driver orders with mounted merchant assignment and API role readback.'
    : helpPayMode
    ? `Three canonical Goodies pickup orders with mounted ${helpPayMode} requests and isolated contributor RPCs.`
    : useCardRecovery
    ? 'Three mounted Goodies pickups reprised an isolated card error before completing through Wallet.'
    : guestCheckout
    ? 'Three canonical Goodies SKUs contributed by separate mounted guest sessions and paid by the host.'
    : groupCheckout
    ? 'Three canonical Goodies SKUs in mounted group carts with isolated API role readback.'
    : buyerCheckout ? 'Three canonical Goodies pickup fixtures with mounted checkout and isolated API role readback.'
    : 'Nine canonical Goodies fixtures through real local services and focused mounted readback.';
  const focused = around('const assert=', " await scenario('Authenticated clients cannot forge Stripe") + `
    report.scope = ${JSON.stringify(scope)};
    let product;
    ${around(' const checkout=', " await scenario('Server pricing rejects")}
    ${around(' const deliveryCheckout=', " await scenario('A delivery quote belongs")}
    await require('./goodies-local-fulfillment.cjs')({
      actors:a, anonymous, pg, scenario, report, call, denied, rows, productArgs, checkout, deliveryCheckout,
    });
  };
  `;
  const requireScenario = createRequire(modulePath);
  function loadScenario(file) {
    const useCourier = process.env.WANTISS_EVENING_COURIER === '1';
    const useMerchant = process.env.WANTISS_EVENING_MERCHANT === '1';
    if ((!useCourier && !useMerchant && !buyerCheckout && !useOwnDriver && !useCancel && !useModeration) || file !== './goodies-local-fulfillment.cjs') return requireScenario(file);
    assert.ok(!buyerCheckout || (!useCourier && !useMerchant), 'Buyer checkout verifies only the three canonical pickup cases.');
    assert.ok(!useOwnDriver || (!buyerCheckout && !useCourier && !useMerchant));
    assert.ok(!useCancel || (!useOwnDriver && !buyerCheckout && !useCourier && !useMerchant));
    assert.ok(!useModeration || (!useCancel && !useOwnDriver && !buyerCheckout && !useCourier && !useMerchant));
    const fulfillment = requireScenario.resolve(file);
    let patched = fs.readFileSync(fulfillment, 'utf8');
    if (useCourier) {
      const first = patched.indexOf("        await call(courier, 'goodies_courier_respond_assignment'");
      const last = patched.indexOf('      } else {', first);
      assert.ok(first >= 0 && last > first, 'Review the canonical courier transitions');
      patched = patched.slice(0, first) + `
        await mountCourier({courier, otherCourier: actors.otherCourier, orderId, fixtureId: fixture.id, pg, report});
      ` + patched.slice(last);
    }
    if (useMerchant) {
      const first = patched.indexOf("      await call(vendor, 'accept_goodies_order'");
      const last = patched.indexOf("      } else if (fixture.variant === 'platform-courier')", first);
      assert.ok(first >= 0 && last > first, 'Review the canonical merchant pickup transitions');
      const original = patched.slice(first, last);
      const terminal = original.indexOf("      if (fixture.variant === 'pickup')");
      assert.ok(terminal >= 0);
      const justPrepare = original.slice(0, terminal).replace("      let status = 'completed';", '');
      patched = patched.slice(0, first) + `
      let status = 'completed';
      if (fixture.variant === 'pickup') {
        await mountMerchant({vendor, orderId, fixtureId: fixture.id, pg, report});
      } else {
        ${justPrepare}
      }
      if (fixture.variant === 'pickup') {
        // The mounted merchant already completed this exact pickup.
      ` + patched.slice(last);
    }
    if (useOwnDriver) {
      const first = patched.indexOf("        await call(vendor, 'goodies_assign_own_driver'");
      const last = patched.indexOf("        status = 'picked_up';", first);
      assert.ok(first >= 0 && last > first);
      patched = patched.slice(0, first) + `
        await mountOwnDriver({ vendor, courier, orderId, fixtureId: fixture.id, pg, report });
      ` + patched.slice(last);
      assert.equal(patched.split('catalogue.cases').length, 3);
      patched = patched.replaceAll('catalogue.cases', "catalogue.cases.filter(fixture => fixture.variant === 'own-driver')");
    }
    if (useCancel) {
      const first = patched.indexOf("      await call(vendor, 'accept_goodies_order'");
      const last = patched.indexOf("      const fields = ", first);
      const paid = "const expected = { id: orderId, status, total, payment_status: 'paid' };";
      assert.ok(first >= 0 && last > first);
      assert.equal(patched.split(paid).length, 2);
      patched = patched.slice(0, first) + `
      await mountMerchantCancel({ vendor, orderId, fixtureId: fixture.id, pg, report });
      const status = 'cancelled';
      ` + patched.slice(last);
      patched = patched.replace(paid, paid.replace("'paid'", "'refunded'"));
      assert.equal(patched.split('catalogue.cases').length, 3);
      patched = patched.replaceAll('catalogue.cases', "catalogue.cases.filter(fixture => fixture.variant === 'pickup')");
    }
    if (useModeration) {
      const point = "      const key = 'wp07:' + fixture.id;";
      assert.equal(patched.split(point).length, 2);
      patched = patched.replace(point, `
      await mountModeration({staff: superAdmin, restrictedStaff, anonymous, productId, fixture, pg, report});
      \n` + point);
      assert.equal(patched.split('catalogue.cases').length, 3);
      patched = patched.replaceAll('catalogue.cases', "catalogue.cases.filter(fixture => fixture.variant === 'pickup')");
    }
    if (buyerCheckout) {
      const selected = "catalogue.cases.filter(fixture => fixture.variant === 'pickup')";
      const originalCheckout = patched.indexOf("      const placed = await call(customer, 'place_goodies_order_with_payment_once'");
      const accept = patched.indexOf("      await call(vendor, 'accept_goodies_order'", originalCheckout);
      const transitionEnd = patched.indexOf("      } else if (fixture.variant === 'platform-courier')", accept);
      const record = patched.indexOf("      const fields = ", transitionEnd);
      assert.ok(originalCheckout > 0 && accept > originalCheckout && transitionEnd > accept && record > transitionEnd);
      patched = patched.slice(0, originalCheckout) + `
      const [order] = await mountCheckout({customer, guest: otherCustomer, productId, fixture, pg, store: orderPayload.p_store_id, report});
      const orderId = order.id;
      assert.match(orderId, /^[0-9a-f-]{36}$/);
      const status = order.status === 'scheduled' ? 'scheduled' : 'completed';
      if (status !== 'scheduled') {
        await call(vendor, 'accept_goodies_order', { p_order_id: orderId });
        for (const state of ['preparing','ready','completed']) {
          await call(vendor, 'set_goodies_order_status', { p_order_id: orderId, p_status: state });
        }
      }
      ` + patched.slice(record);
      if (guestCheckout) {
        const expected = 'const expected = { id: orderId, status, total, payment_status:';
        assert.equal(patched.split(expected).length, 2);
        patched = patched.replace(expected, 'const expected = { id: orderId, status, total: total + 2, payment_status:');
        patched = patched.replace('productId, orderId, status, total });', 'productId, orderId, status, total: total + 2 });');
      }
      assert.equal(patched.split('catalogue.cases').length, 3, 'Review the canonical fixture loop and total');
      patched = patched.replaceAll('catalogue.cases', selected);
    }
    const delivery = { exports: {} };
    const hook = process.env.WANTISS_EVENING_ORDER_HOOK ? require(process.env.WANTISS_EVENING_ORDER_HOOK) : {};
    const checkout = buyerCheckout && require(buyerCheckout);
    new Function('require', 'module', 'mountCourier', 'mountMerchant', 'mountCheckout', 'mountOwnDriver', 'mountMerchantCancel', 'mountModeration', patched)(
      createRequire(fulfillment), delivery, hook.courier, hook.merchant, checkout, hook.ownDriver, hook.merchantCancel, hook.moderation,
    );
    return delivery.exports;
  }
  new Function('require', 'module', focused)(loadScenario, fixture);
  return fixture.exports;
};
new Function('require', '__dirname', 'native', source)(loadRunnerModule, path.dirname(runner), native);
