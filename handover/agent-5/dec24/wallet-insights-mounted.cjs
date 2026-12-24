const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const runner = require.resolve('../../../scripts/test-goodies-local-api.cjs');
const baselineExport = process.env.WANTISS_WALLET_INSIGHTS_BASELINE;
const candidateExport = process.env.WANTISS_WALLET_INSIGHTS_CANDIDATE;
const evidence = process.env.WANTISS_WALLET_INSIGHTS_OUTPUT;
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/get_my_wallet_cash_flow';
const loadingCopy = 'Fixture loading for the current Wallet account';
const walletKey = 'dictionary.account.wallet.walletinsightsscreen';
assert(baselineExport && candidateExport && evidence, 'Set both offline exports and the evidence directory');

function prepareSchema(pg) {
  // Only the cash-flow projection is added to the reusable disposable Wallet data store.
  pg(`alter table public.wallet_transactions enable row level security;
    grant select on public.wallet_transactions to authenticated;
    create policy wallet_insights_fixture_owner on public.wallet_transactions
      for select to authenticated using (user_id = auth.uid());`);
  pg(fs.readFileSync(path.resolve(__dirname,
    '../../../supabase/migrations/20261217034709_wallet_cash_flow_insights.sql'), 'utf8'));
}

async function mounted(directory, candidate, service) {
  const {base, anonKey, actors, report} = service;
  assert.equal(new URL(base).hostname, '127.0.0.1');
  const aliases = {first: actors.customer, second: actors.otherCustomer};
  const principals = new Map();
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  const requests = [], errors = [];
  let releaseOlder, releaseSecond;
  const older = new Promise(resolve => { releaseOlder = resolve; });
  const second = new Promise(resolve => { releaseSecond = resolve; });
  let holdOlder = false, olderReplyReady = false, failSecond = false;
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 844}, serviceWorkers: 'block'});
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== host) return route.abort();
      if (url.pathname === '/functions/v1/wantiss-public-content') {
        return route.fulfill({json: {assets: [], content: [{
          content_key: walletKey, locale: 'en', version: 1, payload: {copy_wallet_insights_loading: loadingCopy},
        }]}});
      }
      if (!url.pathname.startsWith('/auth/v1/') && url.pathname !== rpc) return route.abort();
      const headers = await req.allHeaders();
      delete headers.host;
      delete headers.origin;
      delete headers['content-length'];
      headers.apikey = anonKey;
      if (!headers.authorization || headers.authorization.includes('wallet_fixture_only')) headers.authorization = 'Bearer ' + anonKey;
      let body = req.postDataBuffer() ?? undefined;
      let loginAlias;
      if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        loginAlias = req.postDataJSON().email.split('@')[0];
        const account = aliases[loginAlias];
        assert(account, 'Unknown synthetic login');
        body = JSON.stringify({email: account.email, password: account.password});
      }
      let requestInfo;
      if (url.pathname === rpc) {
        requestInfo = {owner: principals.get(headers.authorization) ?? 'signed out', days: req.postDataJSON().p_days};
        requests.push(requestInfo);
        if (failSecond && requestInfo.owner === 'second') {
          failSecond = false;
          await second;
          return route.fulfill({status: 503, json: {message: 'Synthetic service unavailable'}});
        }
      }
      const response = await fetch(base + url.pathname + url.search, {method: req.method(), headers, body});
      const data = Buffer.from(await response.arrayBuffer());
      if (loginAlias) {
        const session = JSON.parse(data.toString());
        assert.equal(session.user?.id, aliases[loginAlias].id);
        principals.set('Bearer ' + session.access_token, loginAlias);
      }
      if (holdOlder && requestInfo?.owner === 'first' && requestInfo?.days === 7) {
        assert.equal(response.status, 200);
        assert.equal(JSON.parse(data.toString()).incoming, 137.29);
        olderReplyReady = true;
        await older;
      }
      if (!page.isClosed()) await route.fulfill({
        status: response.status, contentType: response.headers.get('content-type') ?? undefined, body: data,
      });
    });
    const button = name => page.getByRole('button', {name, exact: true});
    const label = name => page.getByText(name, {exact: true});
    const firstAmount = label('$137.29'), secondAmount = label('$29.47');
    const identity = text => page.getByTestId('fixture-identity').filter({hasText: new RegExp('^' + text + '$')});
    const eventually = async predicate => {
      for (let attempt = 0; attempt < 120; attempt++) {
        if (predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      assert.fail('No receipt for the expected synthetic request');
    };
    await page.goto(origin);
    await button('Sign in first fixture account').waitFor();
    if (!candidate) await label('Wallet insights could not load.').waitFor();
    await button('Sign in first fixture account').click();
    await identity('first').waitFor();
    if (!candidate) await button('Try again').click();
    await firstAmount.waitFor();

    if (!candidate) {
      await button('Sign in second fixture account').click();
      await identity('second').waitFor();
      assert.equal(await firstAmount.isVisible(), true);
      assert.equal(requests.filter(request => request.owner === 'second').length, 0);
      report.baseline = {firstOwnerTotalsRemainOnSecondAccount: true};
      assert.deepEqual(errors, []);
      return;
    }

    holdOlder = true;
    await page.getByRole('tab', {name: '7 days', exact: true}).click();
    await eventually(() => olderReplyReady);
    failSecond = true;
    await button('Sign in second fixture account').click();
    await identity('second').waitFor();
    await page.getByLabel(loadingCopy, {exact: true}).waitFor();
    assert.equal(await firstAmount.count(), 0);
    await eventually(() => requests.some(request => request.owner === 'second'));
    releaseOlder();
    releaseSecond();
    await label('Wallet insights could not load.').waitFor();
    assert.equal(await firstAmount.count(), 0);
    assert.equal(await secondAmount.count(), 0);
    await button('Try again').click();
    await secondAmount.waitFor();
    assert.equal(await firstAmount.count(), 0);
    await page.screenshot({path: path.join(evidence, 'wallet-insights-second-account.png')});
    await button('Sign out fixture account').click();
    await identity('signed out').waitFor();
    assert.equal(await secondAmount.count(), 0);
    assert.equal(await button('Try again').count(), 0);
    assert.equal(requests.filter(request => request.owner === 'signed out').length, 0);
    assert.deepEqual(errors, []);
    report.candidate = {
      confirmedFirstAccountResponseHeldAcrossSwitch: true,
      oldResponseBlocked: true,
      newAccountFailureKeptTotalsHidden: true,
      retriedForSecondAccount: true,
      signOutClearedTotals: true,
      managedLoadingCopyRendered: true,
      requests,
    };
  } finally {
    releaseOlder();
    releaseSecond();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function exercise(service) {
  fs.mkdirSync(evidence, {recursive: true});
  const {pg, actors: {customer, otherCustomer}, anonymous, scenario, report} = service;
  const id = actor => { assert.match(actor.id, /^[a-f\d-]{36}$/); return actor.id; };
  pg(`insert into public.wallet_transactions(id,created_at,status,description,amount,user_id,wallet_currency,direction,metadata)
      values
      (gen_random_uuid(),now()-interval '1 day','completed','Synthetic A',137.29,'${id(customer)}','USD','credit','{}'),
      (gen_random_uuid(),now()-interval '1 day','completed','Synthetic B',29.47,'${id(otherCustomer)}','USD','credit','{}'),
      (gen_random_uuid(),now()-interval '1 day','pending','Synthetic pending',1000,'${id(customer)}','USD','credit','{}'),
      (gen_random_uuid(),now()-interval '1 day','completed','Synthetic other currency',1000,'${id(otherCustomer)}','HTG','credit','{}');`);
  report.scope = 'Wallet Insights mounted on Chromium with disposable GoTrue, PostgREST and the tracked cash-flow routine.';
  await scenario('The cash-flow routine returns only the current account’s completed USD totals', async () => {
    for (const [actor, amount] of [[customer, 137.29], [otherCustomer, 29.47]]) {
      const result = await actor.sdk.rpc('get_my_wallet_cash_flow', {p_days: 30});
      assert.equal(result.error, null, result.error?.message);
      assert.equal(result.data.incoming, amount);
      assert.equal(result.data.transactions, 1);
      assert.equal(result.data.buckets.length, 6);
    }
    const signedOut = await anonymous.rpc('get_my_wallet_cash_flow', {p_days: 30});
    assert(signedOut.error, 'Signed-out account unexpectedly read totals');
  });
  await scenario('Unscoped Wallet Insights retains the first account report in a live component account switch', () =>
    mounted(baselineExport, false, service));
  await scenario('Owner-scoped Wallet Insights clears pending and displayed totals through switch, retry and sign-out', () =>
    mounted(candidateExport, true, service));
}

const source = fs.readFileSync(runner, 'utf8');
const schema = " const rest=service('rest',3000,";
const session = ' report.actorRoles=Object.keys(actors);';
for (const marker of [schema, session]) assert.equal(source.split(marker).length, 2, 'Reconcile the service fixture anchor');
new Function('require', '__dirname', 'prepareSchema', 'exercise', source
  .replace(schema, ' prepareSchema(pg);\n' + schema)
  .replace(session, session + '\n return await exercise({pg, base, anonKey, actors, anonymous, scenario, report});')
)(createRequire(runner), path.dirname(runner), prepareSchema, exercise);
