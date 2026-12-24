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
 if (process.env.WANTISS_EVENING_ORDER_HOOK) {
  await require(process.env.WANTISS_EVENING_ORDER_HOOK)({actors, base, anonKey, pg, scenario, report});
 }
` + marker);
const load = createRequire(runner);
const loadRunnerModule = file => {
  if (!native || !process.env.WANTISS_EVENING_ORDER_HOOK || file !== './goodies-local-api-scenarios.cjs') return load(file);
  const modulePath = load.resolve(file);
  const text = fs.readFileSync(modulePath, 'utf8');
  const around = (start, end) => {
    const from = text.indexOf(start);
    const to = text.indexOf(end, from);
    assert.ok(from >= 0 && to > from && text.indexOf(start, from + 1) < 0, start);
    return text.slice(from, to);
  };
  const fixture = { exports: {} };
  const focused = around('const assert=', " await scenario('Authenticated clients cannot forge Stripe") + `
    report.scope = 'Nine canonical Goodies fixtures through real local services and focused mounted readback.';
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
    if (process.env.WANTISS_EVENING_COURIER !== '1' || file !== './goodies-local-fulfillment.cjs') return requireScenario(file);
    const fulfillment = requireScenario.resolve(file);
    const original = fs.readFileSync(fulfillment, 'utf8');
    const first = original.indexOf("        await call(courier, 'goodies_courier_respond_assignment'");
    const last = original.indexOf('      } else {', first);
    assert.ok(first >= 0 && last > first, 'Review the canonical courier transitions');
    const patched = original.slice(0, first) + `
        await mountCourier({courier, otherCourier: actors.otherCourier, orderId, fixtureId: fixture.id, pg, report});
    ` + original.slice(last);
    const delivery = { exports: {} };
    const { courier: mountCourier } = require(process.env.WANTISS_EVENING_ORDER_HOOK);
    new Function('require', 'module', 'mountCourier', patched)(createRequire(fulfillment), delivery, mountCourier);
    return delivery.exports;
  }
  new Function('require', 'module', focused)(loadScenario, fixture);
  return fixture.exports;
};
new Function('require', '__dirname', 'native', source)(loadRunnerModule, path.dirname(runner), native);
