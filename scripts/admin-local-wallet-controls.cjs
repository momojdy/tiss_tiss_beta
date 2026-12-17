const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const sql = file => readFileSync(path.join(__dirname, '../supabase', file), 'utf8');
const table = 'wantiss_admin_account_restrictions';
const applyRpc = 'wantiss_admin_apply_wallet_restriction';
const releaseRpc = 'wantiss_admin_lift_account_restriction';
const accessRpc = 'get_my_wallet_access_status';
const customerName = 'Census Wallet Owner';
const holdLabel = 'Place Wallet on hold for review';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const text = (page, label) => page.getByText(label, { exact: true });

function definition(file, name, tag) {
  const migration = sql('migrations/' + file);
  const start = migration.indexOf('create or replace function public.' + name + '(');
  const body = migration.indexOf(tag, start);
  const end = migration.indexOf(tag + ';', body + tag.length);
  assert.ok(start >= 0 && body > start && end > body);
  return migration.slice(start, end + tag.length + 1);
}

module.exports = async ({ actors, pg, scenario, signIn }) => {
  const { superAdmin, peopleViewer, requestViewer: buyer, productViewer: foreign } = actors;
  pg(definition('20261101111833_goodies_merchant_restrictions.sql', 'wantiss_admin_apply_account_restriction', '$function$'));
  pg(definition('20261106024100_goodies_admin_restriction_appeals.sql', releaseRpc, '$lift$'));
  pg(sql('migrations/20261024112548_persist_account_restriction_edits.sql'));
  pg(sql('operations/wallet_account_controls_candidate.sql'));
  pg(`
    revoke execute on function public.${releaseRpc}(uuid,text) from public, anon;
    grant execute on function public.${releaseRpc}(uuid,text) to authenticated;
    insert into public.profiles(id,full_name) values ('${buyer.id}','${customerName}');
    insert into public.wallets(user_id,balance) values ('${buyer.id}',100);
    insert into public.wantiss_admin_staff(user_id,display_name,role,status)
      values ('${peopleViewer.id}','Census Read-only Reviewer','staff','active');
    insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
      values ('${peopleViewer.id}','people','view','${superAdmin.id}','Local view-only grant'),
        ('${peopleViewer.id}','accounts.restrict','view','${superAdmin.id}','Local restriction read grant');
    notify pgrst, 'reload schema';
  `);
  const access = async actor => {
    const { data, error } = await actor.sdk.rpc(accessRpc);
    assert.equal(error, null);
    return data;
  };
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!(await buyer.sdk.rpc(accessRpc)).error) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(await access(buyer), 'active');

  const openBuyer = async page => {
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    await button(page, 'People section').tap();
    await button(page, 'Accounts').tap();
    await text(page, customerName).tap();
    await text(page, `Customer · ${buyer.id}`).waitFor();
  };
  const rows = async () => {
    const { data, error } = await superAdmin.sdk.from(table)
      .select('id,target_user_id,kind,status,notify_user').eq('target_user_id', buyer.id).eq('scope', 'Wallet');
    assert.equal(error, null);
    return data;
  };
  await scenario('Admin Wallet recovers a confirmed hold after a read outage, then releases the same receipt', () =>
    signIn(superAdmin, 'wallet-restriction-recovery', async (page, requests, capture) => {
      await openBuyer(page);
      await button(page, holdLabel).tap();
      await page.getByLabel('Internal notes (not shown to the customer)', { exact: true }).fill('Synthetic review only');
      let delayedReceiptReads = 0;
      await page.route(url => url.pathname === '/rest/v1/' + table && url.searchParams.get('scope') === 'eq.Wallet', route => {
        if (delayedReceiptReads++) return route.fallback();
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
      });
      await button(page, holdLabel).last().tap();
      await text(page, 'The Wallet restriction could not be confirmed. Refresh Wallet status before retrying.').waitFor();
      const [hold, ...duplicates] = await rows();
      assert.deepEqual(duplicates, []);
      assert.match(hold.id, /^[0-9a-f-]{36}$/);
      assert.deepEqual(hold, { id: hold.id, target_user_id: buyer.id, kind: 'Suspension', status: 'active', notify_user: false });
      assert.equal(await access(buyer), 'under_review');
      assert.equal(await access(foreign), 'active');
      await button(page, 'Cancel').tap();
      assert.equal(await button(page, holdLabel).count(), 0);
      await button(page, 'Refresh Wallet status').tap();
      await text(page, 'Under review').waitFor();
      await capture('wallet-hold-recovered');
      await button(page, 'Release hold').tap();
      await page.getByLabel('Reason for reinstating', { exact: true }).fill('Synthetic review complete');
      await button(page, 'Lift suspension').tap();
      await text(page, 'Wallet hold released').waitFor();
      assert.deepEqual(await rows(), [{ ...hold, status: 'lifted' }]);
      assert.equal(await access(buyer), 'active');
      assert.equal(Number(pg(`select balance from public.wallets where user_id='${buyer.id}'`)), 100);
      assert.equal(requests.filter(row => row.path === '/rest/v1/rpc/' + applyRpc && row.status === 200).length, 1);
      assert.equal(requests.filter(row => row.path === '/rest/v1/rpc/' + releaseRpc && row.status === 204).length, 1);
      assert.equal(delayedReceiptReads, 2);
    }));
  await scenario('People staff with read-only permission cannot change the same Wallet', async () => {
    await signIn(peopleViewer, 'wallet-read-only-denial', async (page, requests) => {
      await openBuyer(page);
      for (const label of [holdLabel, 'Block Wallet', 'Release hold']) assert.equal(await button(page, label).count(), 0);
      assert.ok(!requests.some(row => row.path === '/rest/v1/rpc/' + applyRpc));
    });
    const denied = await peopleViewer.sdk.rpc(applyRpc, { p_user_id: buyer.id, p_kind: 'Suspension',
      p_reason: 'Synthetic denied test', p_notes: '', p_ends_at: null });
    assert.equal(denied.status, 403);
    assert.equal((await rows()).length, 1);
  });
};
