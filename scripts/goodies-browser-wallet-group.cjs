const assert = require('node:assert/strict');

module.exports = async function verifyWalletGroup({
  actors, pg, scenario, signIn, press, selector, visible, present, scopeText, evaluate, wait, captureEntry, evidence, requests,
}) {
  const {customer, otherCustomer} = actors;
  for (const actor of [customer, otherCustomer]) assert.match(actor.id, /^[\da-f-]{36}$/i);
  const product = selector('preview-product-screen');
  const sheet = selector('preview-wallet-group-join-sheet');
  const confirm = 'preview-wallet-group-confirm';
  const group = suffix => `preview-wallet-group-join-preview-013-group-${suffix}`;
  const balance = () => Number(pg(`select balance from public.wallets where user_id='${customer.id}'`));
  const ledgerCount = () => pg(`select count(*) from public.wallet_transactions where user_id='${customer.id}'`);
  const setBalance = value => pg(`update public.wallets set balance=${value} where user_id='${customer.id}'`);
  const say = text => wait(async () => (await scopeText(sheet)).includes(text), `Wallet group did not show ${text}`);
  const disabled = () => evaluate(`document.querySelector(${JSON.stringify(selector(confirm))})?.getAttribute('aria-disabled')==='true'`);
  const joined = suffix => evaluate(`document.querySelector(${JSON.stringify(selector(group(suffix)))})?.getAttribute('aria-label')==='Already joined group'`);
  const openGroup = async suffix => {
    await wait(() => present(selector(group(suffix))), 'The sample group did not render');
    await evaluate(`document.querySelector(${JSON.stringify(selector(group(suffix)))}).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})`);
    await press(group(suffix));
    await wait(() => present(sheet), 'Wallet group did not open');
  };
  const closeGroup = async () => {
    await press('preview-wallet-group-close', sheet);
    await wait(async () => !(await present(sheet)), 'Wallet group did not close');
  };

  await scenario('Signed-in Marketplace group reads an owned Wallet, rechecks eligibility and records a preview-only join', async () => {
    await wait(() => visible(selector('isolated-wallet-group-fixture')), 'Provide the isolated Wallet group Expo entry export');
    const previousBalance = balance();
    const previousLedger = ledgerCount();
    assert.ok(Number.isFinite(previousBalance) && previousBalance > 0, 'Expected a seeded isolated wallet');
    // This scoped harness tests the existing client queries against a synthetic owner policy.
    pg(`alter table public.wallets enable row level security;
        grant select (user_id, balance) on public.wallets to authenticated;
        create policy local_wallet_group_owner on public.wallets for select to authenticated using (user_id=auth.uid());
        grant select on public.exchange_rates to authenticated;`);
    const foreign = await otherCustomer.sdk.from('wallets').select('balance').eq('user_id', customer.id);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
    const rate = expiresAt => pg(`insert into public.exchange_rates(from_currency,to_currency,wantiss_rate,market_rate,is_active,expires_at)
        values('USD','PHP',50,55,true,${expiresAt}) returning id;`);
    const expired = rate("now()-interval '1 hour'");
    let current;
    try {
      await signIn(customer);
      await press('Open sample mug');
      await wait(() => present(product), 'The product did not open');
      await openGroup('a');
      await say('No current USD to PHP exchange rate is available.');
      assert.ok(await disabled());
      await captureEntry('Wallet group expired rate');

      current = rate("now()+interval '1 hour'");
      setBalance(1);
      await press('Retry Wallet check', sheet);
      await say('Insufficient Wallet funds. Cards are not permitted.');
      assert.ok(await disabled());
      await closeGroup();

      setBalance(20);
      await openGroup('a');
      await say('Sufficient Wallet balance');
      await say('Required: US$3.99');
      assert.equal(await scopeText(selector('preview-wallet-group-balance')), 'US$20.00');
      assert.equal(await disabled(), false);
      setBalance(1);
      await press(confirm, sheet);
      await say('Insufficient Wallet funds. Cards are not permitted.');
      assert.ok(await disabled());
      assert.equal(await joined('a'), false);
      await captureEntry('Wallet group confirm-time denial');
      await closeGroup();

      setBalance(20);
      await openGroup('a');
      await say('Sufficient Wallet balance');
      await press(confirm, sheet);
      await wait(async () => !(await present(sheet)) && await joined('a'), 'Preview join did not return to the same product');
      assert.ok(await present(product));
      assert.equal(await joined('b'), false);
      assert.equal(balance(), 20);
      assert.equal(ledgerCount(), previousLedger);
      await openGroup('b');
      await say('Commitments: US$3.99 · no funds held');
      await captureEntry('Wallet group preview commitment');
      await closeGroup();
      assert.ok(await present(product));
      assert.ok(requests.some(request => request.path === '/rest/v1/wallets' && request.status === 200));
      assert.ok(requests.some(request => request.path === '/rest/v1/exchange_rates' && request.status === 200));
      assert.ok(requests.filter(request => request.path.startsWith('/rest/v1/')).every(request => ['GET', 'HEAD', 'OPTIONS'].includes(request.method)), 'Preview emitted a database write request');
      evidence.screens.push({name: 'Signed-in Wallet group preview', classification: 'PASS', verified: ['foreign wallet hidden', 'expired FX blocks Join', 'current FX and low balance', 'confirm-time balance recheck', 'preview commitment and product return', 'wallet and ledger unchanged by browser']});
    } finally {
      for (const id of [expired, current].filter(Boolean)) {
        assert.match(id, /^[\da-f-]{36}$/i);
        pg(`delete from public.exchange_rates where id='${id}'`);
      }
      setBalance(previousBalance);
    }
  });
};
