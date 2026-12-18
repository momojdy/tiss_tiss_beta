const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const orderPath = '/rest/v1/feature_orders';
const ownOrder = '80000000-0000-4000-8000-000000000001';
const otherOrder = '80000000-0000-4000-8000-000000000002';
const ownerLabel = 'Synthetic Workspace Order';
const foreignLabel = 'Synthetic Foreign Order';

function installLegacyOrderReads(pg) {
  const sql = readFileSync(join(__dirname, '../supabase/migrations/202610100001_business_space_compatibility.sql'), 'utf8');
  const table = sql.match(/create table if not exists public\.feature_orders \([\s\S]*?\n\);/)?.[0];
  const policy = sql.match(/drop policy if exists feature_orders_member_read[\s\S]*?using \(public\.is_business_member\(business_id\)\);/)?.[0];
  const activation = readFileSync(join(__dirname, '../supabase/migrations/20261102120000_business_feature_activation_rpcs.sql'), 'utf8');
  const member = activation.match(/create or replace function public\.is_business_member[\s\S]*?grant execute on function public\.is_business_member\(uuid\) to authenticated;/)?.[0];
  assert.ok(table && policy && member);
  pg(`${member}
    ${table}
    alter table public.feature_orders enable row level security;
    ${policy}
    grant select on public.feature_orders to authenticated;`);
}

module.exports = async ({ actors, businesses, pg, scenario, signIn, withPage, evidence }) => {
  const { owner, foreignOwner } = actors;
  const { ownerBusiness, foreignBusiness } = businesses;
  for (const id of [ownerBusiness, foreignBusiness]) assert.match(id, /^[0-9a-f-]{36}$/i);
  const read = actor => actor.sdk.from('feature_orders').select('id,business_id,title').order('id');
  const openOrders = async (ui, actor, workspaceName) => {
    await signIn(ui, actor);
    await ui.text(workspaceName).waitFor();
    await ui.button('Orders').tap();
    await ui.text('Other orders').waitFor();
    await ui.button('All').tap();
  };

  await scenario('Business Space legacy orders recover from an unavailable source without showing an empty success', () =>
    withPage({}, async ui => {
      assert.equal(pg("select to_regclass('public.feature_orders') is null;"), 'true');
      await openOrders(ui, owner, businesses.ownerName);
      const unavailable = ui.text('Orders could not be loaded.');
      await unavailable.waitFor();
      assert.equal(await ui.text('No orders yet').count(), 0);
      assert.ok(ui.requests.some(row => row.path === orderPath && row.status === 404));
      await ui.screenshot('business-legacy-orders-unavailable');
      installLegacyOrderReads(pg);
      pg(`insert into public.feature_orders(id,business_id,title,feature,status,amount) values
        ('${ownOrder}','${ownerBusiness}','${ownerLabel}','flyz','Completed',12.50),
        ('${otherOrder}','${foreignBusiness}','${foreignLabel}','flyz','Completed',14.50);
        notify pgrst,'reload schema';`);
      for (let attempt = 0; attempt < 40; attempt++) {
        if (!(await read(owner)).error) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.deepEqual((await read(owner)).data, [{ id: ownOrder, business_id: ownerBusiness, title: ownerLabel }]);
      await unavailable.locator('..').getByRole('button', { name: 'Retry', exact: true }).tap();
      const owned = ui.page.getByText(new RegExp('^' + ownerLabel + ' · '));
      await owned.waitFor();
      assert.equal(await ui.page.getByText(new RegExp('^' + foreignLabel + ' · ')).count(), 0);
      await ui.button('Cancelled').tap();
      await ui.text('No orders here').waitFor();
      assert.equal(await owned.count(), 0);
      await ui.button('All').tap();
      await owned.waitFor();
      await ui.screenshot('business-legacy-orders-recovered');
      assert.ok(!ui.requests.some(row => /advance_order|cancel_order|refund_order/.test(row.path)));
    }));

  await scenario('The other business sees only its own persisted legacy order', () =>
    withPage({}, async ui => {
      assert.deepEqual((await read(foreignOwner)).data,
        [{ id: otherOrder, business_id: foreignBusiness, title: foreignLabel }]);
      await openOrders(ui, foreignOwner, businesses.foreignName);
      await ui.page.getByText(new RegExp('^' + foreignLabel + ' · ')).waitFor();
      assert.equal(await ui.page.getByText(new RegExp('^' + ownerLabel + ' · ')).count(), 0);
      assert.ok(!ui.requests.some(row => /advance_order|cancel_order|refund_order/.test(row.path)));
      evidence.cases.push({ name: 'business-legacy-orders-read-scope', unavailableRetry: true, exactOwnedOrders: true,
        filteredEmpty: true, foreignDenied: true, orderMutations: 0 });
    }));
};
module.exports.installLegacyOrderReads = installLegacyOrderReads;
