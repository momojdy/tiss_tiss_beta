const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fixtureRoot = path.join(root, 'handover/agent-1/next/money-request');
const readMigration = name => readFileSync(path.join(root, 'supabase/migrations', name), 'utf8');

module.exports = async ({ pg, actors, anonymous, scenario }) => {
  // Reuse the financial table fixture while retaining the actual local GoTrue schema and JWT helpers.
  const fixture = readFileSync(path.join(fixtureRoot, 'fixture.sql'), 'utf8');
  const tableStart = fixture.indexOf('create table public.wallets');
  assert.ok(tableStart > 0);
  pg('create schema if not exists private;'+fixture.slice(tableStart));
  pg(readMigration('20261216082649_standardize_wantiss_exchange_margin.sql'));
  pg(readMigration('20261216083120_allow_php_and_cad_exchange_quotes.sql'));
  pg(readMigration('20261217134401_wp05_money_request_quote_lock.sql'));
  const restrictionSchema = readMigration('20261024112351_server_account_restrictions.sql');
  const tableEnd = restrictionSchema.indexOf('create index if not exists wantiss_admin_restrictions_target_idx');
  assert.ok(tableEnd > 0);
  pg(restrictionSchema.slice(0, tableEnd));
  const controls = readFileSync(path.join(root, 'supabase/operations/wallet_account_controls_candidate.sql'), 'utf8');
  const triggerEnd = controls.indexOf('create function public.wantiss_admin_apply_wallet_restriction');
  assert.ok(triggerEnd > 0);
  pg(controls.slice(0, triggerEnd) + 'commit;');
  pg("notify pgrst,'reload schema'");

  await scenario('Wallet quote changes return a conflict over PostgREST and require reconfirmation', async () => {
    const { owner: payer, foreignOwner: recipient, eligibleEmpty: unrelated } = actors;
    for (const actor of [payer, recipient, unrelated]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
    pg(`insert into public.wallets(user_id,balance) values ('${payer.id}',100),('${recipient.id}',0);`);
    const request = pg(`insert into public.money_requests(id,requester_id,payer_id,currency,amount)
      values (gen_random_uuid(),'${recipient.id}','${payer.id}','DOP',600) returning id;`);
    const preview = sdk => sdk.rpc('preview_money_request_quote', { p_request_id:request });
    const pay = quote => payer.sdk.rpc('pay_money_request_with_quote', { p_request_id:request, p_quote_id:quote });
    const publish = marketRate => pg(`insert into public.exchange_rates
      (from_currency,to_currency,market_rate,wantiss_rate,created_at,expires_at)
      values ('USD','DOP',${marketRate},${marketRate},clock_timestamp(),clock_timestamp()+interval '1 day');`);
    publish(60);
    let original;
    for (let attempt = 0; attempt < 40; attempt++) {
      original = await preview(payer.sdk);
      if (!original.error) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(original.error, null);
    assert.equal(Number(original.data.recipient_usd),9.92);
    assert.equal((await preview(unrelated.sdk)).status,403);
    assert.ok(!(await preview(anonymous)).data);
    publish(62);
    const rejected = await pay(original.data.quote_id);
    assert.equal(pg('select count(*) from public.wallet_transactions;'),'0');
    assert.equal(rejected.status, 409, `Expected a quote conflict, received ${rejected.status} ${rejected.error?.code}`);
    assert.equal(rejected.error?.code, 'PT409');
    assert.equal(rejected.error?.message, 'money_request_refresh_quote');
    const current = await preview(payer.sdk);
    assert.equal(current.error,null);
    assert.notEqual(current.data.quote_id,original.data.quote_id);
    assert.equal(Number(current.data.recipient_usd),9.60);
    const hold = pg(`insert into public.wantiss_admin_account_restrictions
      (target_user_id,kind,scope,reason,starts_at,created_by)
      values ('${payer.id}','Suspension','Wallet','Synthetic finance test',now(),'${unrelated.id}') returning id;`);
    const held = await pay(current.data.quote_id);
    assert.equal(held.status, 403);
    assert.equal(held.error?.message, 'wallet_under_review');
    assert.equal(pg('select count(*) from public.wallet_transactions;'),'0');
    pg(`update public.wantiss_admin_account_restrictions set status='lifted',lifted_at=now(),lifted_by='${unrelated.id}' where id='${hold}';`);
    const confirmed = await pay(current.data.quote_id);
    assert.equal(confirmed.error,null);
    assert.equal(confirmed.data,true);
    assert.equal(pg(`select balance from public.wallets where user_id='${recipient.id}'`),'9.60');
    assert.equal(pg('select count(*) from public.wallet_transactions;'),'2');
  });
};
