const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function routine(file, name) {
  const source = fs.readFileSync(path.join(__dirname, '../supabase', file), 'utf8');
  const start = source.indexOf('CREATE OR REPLACE FUNCTION public.' + name + '(');
  const end = source.indexOf('\n$function$;', start);
  assert.ok(start >= 0 && end > start, `Tracked ${name} SQL is required`);
  return source.slice(start, end + '\n$function$;'.length);
}

module.exports = async ({ actors, pg, scenario, evidence, wait, text, press, captureEntry }) => {
  const { customer, otherCustomer } = actors;
  const detail = 'public.get_my_wallet_activity_detail(text,uuid)';
  const detailSql = routine('operations/wallet_closure_and_reopening_candidate.sql', 'get_my_wallet_activity_detail');
  const notificationsSql = routine('migrations/20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql', 'get_my_wallet_notifications');
  const filterMigration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql'), 'utf8');
  const filterFunction = filterMigration.match(/create function private\.is_wallet_financial_notification\([\s\S]+?\$function\$;/)?.[0];
  assert.ok(filterFunction, 'The tracked notification filter is required');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const contains = async (copy, message = copy) => wait(async () => (await text()).includes(copy), message);
  const activityTitle = 'Wallet detail test top up';
  const notificationTitle = 'Wallet detail test notification';
  const reference = 'synthetic-wallet-detail-reference';

  await scenario('Wallet History and Notifications read the same scoped transaction and return to their origins', async () => {
    for (const actor of [customer, otherCustomer]) assert.match(actor.id, /^[a-f0-9-]{36}$/);
    pg(`
      alter table public.wallets add column closed_at timestamptz, add column replacement_of uuid;
      alter table public.wallet_transactions add column wallet_id uuid;
      create table public.wallet_notifications (
        id uuid primary key default gen_random_uuid(), user_id uuid not null, notification_type text not null,
        title text not null, body text not null, read boolean not null, reference_id text,
        metadata jsonb not null default '{}', created_at timestamptz not null default now()
      );
      alter table public.wallet_notifications enable row level security;
      create table if not exists public.money_requests (
        id uuid primary key, status text, currency text, amount numeric
      );
      alter table public.money_requests enable row level security;
      ${filterFunction}
      ${notificationsSql}
      ${detailSql}
      revoke all on function public.get_my_wallet_notifications(), ${detail} from public, anon, authenticated;
      grant execute on function public.get_my_wallet_notifications(), ${detail} to authenticated;
    `);
    const id = pg(`insert into public.wallet_transactions
      (user_id,wallet_id,description,amount,wallet_amount,wallet_currency,activity_type,direction,status,reference_id)
      select '${customer.id}',id,'${activityTitle}',900,9.93,'USD','wallet_topup','credit','completed','${reference}'
      from public.wallets where user_id='${customer.id}' returning id`);
    assert.match(id, /^[a-f0-9-]{36}$/);
    pg(`insert into public.wallet_notifications(user_id,notification_type,title,body,read,reference_id)
        values ('${customer.id}','money_received','${notificationTitle}','Synthetic receipt',true,'wallet_transaction:${id}'),
        ('${otherCustomer.id}','money_received','Foreign Wallet detail notification','Foreign receipt',true,'wallet_transaction:${id}');
        notify pgrst,'reload schema';`);
    const args = { p_activity_category: 'money', p_activity_id: id };
    let result;
    for (let attempt = 0; attempt < 40; attempt++) {
      result = await customer.sdk.rpc('get_my_wallet_activity_detail', args);
      if (!result.error) break;
      await delay(100);
    }
    assert.equal(result.error, null);
    assert.deepEqual(result.data.map(row => [row.id, Number(row.money_amount), row.money_currency, row.reference_id]), [[id, 9.93, 'USD', reference]]);
    const foreign = await otherCustomer.sdk.rpc('get_my_wallet_activity_detail', args);
    assert.equal(foreign.error, null);
    assert.deepEqual(foreign.data, []);
    const received = await customer.sdk.rpc('get_my_wallet_notifications');
    assert.equal(received.error, null);
    assert.deepEqual(received.data.map(row => row.title), [notificationTitle]);

    await press('Wallet');
    await press('Account');
    await press('Transaction history');
    await contains(activityTitle);
    await press('Top ups');
    await wait(async () => !(await text()).includes('Wallet census newer transfer'), 'History did not apply its Top ups filter');
    await press(activityTitle + ', +9.93 USD');
    await contains(reference);
    assert.ok((await text()).includes('+9.93 USD'));
    await captureEntry('Wallet History transaction detail');
    await press('Back');
    await contains('Transaction history');
    assert.ok(!(await text()).includes('Wallet census newer transfer'), 'History lost its selected filter');
    await contains(activityTitle);
    await press('Back');
    await contains('Payment methods');
    await press('Back');
    await press('Notifications');
    await press(notificationTitle);
    await press('View full details');
    await contains(reference);
    await press('Back');
    await contains(notificationTitle);
    await contains('View full details', 'The expanded receipt did not survive Back from transaction details');
    await press('Back');
    await contains('Recent Activity');
    await press('Back');
    evidence.screens.push({ name: 'Wallet History and notification transaction return', classification: 'PASS', verified: [
      'Tracked lifecycle candidate reads the exact USD amount', 'Foreign activity returns no rows',
      'Tracked notifications function reads only the current owner', 'History and selected filter survive Back',
      'Expanded notification survives Back', 'No payment or notification mutation',
    ] });
  });
};
