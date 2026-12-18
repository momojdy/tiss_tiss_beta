const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { installLegacyOrderReads } = require('./business-space-local-legacy-orders.cjs');

module.exports = async ({ actors, businesses, pg, scenario, signIn, withPage, evidence }) => {
  const { owner, foreignOwner } = actors;
  const { ownerBusiness, foreignBusiness } = businesses;
  for (const id of [ownerBusiness, foreignBusiness]) assert.match(id, /^[0-9a-f-]{36}$/i);
  const queue = readFileSync(join(__dirname, '../supabase/migrations/202610240005_goodies_order_queue.sql'), 'utf8');
  const orderPolicy = queue.match(/drop policy if exists "Customers and store members can read Goodies orders"[\s\S]*?\n\);/)?.[0];
  assert.ok(orderPolicy);
  pg(`
    alter table public.goodies_orders enable row level security;
    ${orderPolicy}
    grant select on public.goodies_orders to authenticated;
    insert into public.business_features(business_id,feature,status) values
      ('${ownerBusiness}','goodies','active'),('${ownerBusiness}','flyz','active'),('${ownerBusiness}','general','active'),
      ('${foreignBusiness}','goodies','active');
    insert into public.goodies_builder_configs(id,business_id,builder_id,config,enabled,created_at,updated_at) values
      (gen_random_uuid(),'${ownerBusiness}','CensusActive','{"enabled":true}',true,now(),now()),
      (gen_random_uuid(),'${ownerBusiness}','CensusDisabled','{"enabled":true}',false,now(),now()),
      (gen_random_uuid(),'${foreignBusiness}','CensusForeign','{"enabled":true}',true,now(),now());
    insert into public.listings(business_id,title,feature,status) values
      ('${ownerBusiness}','Synthetic legacy listing','flyz','draft'),
      ('${foreignBusiness}','Synthetic unrelated listing','flyz','draft');
    notify pgrst,'reload schema';`);

  await scenario('Goodies counts remain valid while legacy Business Tools counts recover independently', () => withPage({}, async ui => {
    await signIn(ui, owner);
    await ui.text(businesses.ownerName).waitFor();
    await ui.text('Business Tools').waitFor();
    await ui.text('Physical products').waitFor();
    const goodies = ui.text('1 listings · 0 open');
    await goodies.waitFor();
    const unavailable = ui.text('Counts unavailable');
    await unavailable.first().waitFor();
    assert.equal(await ui.text('0 listings · 0 open').count(), 0);
    const retry = ui.page.getByRole('alert').filter({ has: unavailable }).getByRole('button', { name: 'Retry', exact: true });
    assert.ok(ui.requests.some(row => row.path === '/rest/v1/feature_orders' && row.status === 404));
    await ui.screenshot('business-overview-independent-counts');
    installLegacyOrderReads(pg);
    pg(`insert into public.feature_orders(business_id,title,feature,status) values
        ('${ownerBusiness}','Synthetic in-progress order','flyz','Booked'),
        ('${foreignBusiness}','Synthetic unrelated order','flyz','Booked');
        notify pgrst,'reload schema';`);
    const query = actor => actor.sdk.from('feature_orders').select('business_id,title').eq('business_id', ownerBusiness);
    for (let attempt = 0; attempt < 40; attempt++) {
      if (!(await query(owner)).error) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.deepEqual((await query(owner)).data, [{ business_id: ownerBusiness, title: 'Synthetic in-progress order' }]);
    assert.deepEqual((await query(foreignOwner)).data, []);
    await retry.tap();
    await ui.text('1 listings · 1 open').waitFor();
    assert.equal(await goodies.count(), 1);
    assert.equal(await unavailable.count(), 0);
    assert.ok(!ui.requests.some(row => /advance_order|cancel_order|refund_order/.test(row.path)));
    await ui.screenshot('business-overview-legacy-counts-recovered');
    evidence.cases.push({ name: 'business-overview-independent-counts', goodiesUnchanged: true, legacyRetry: true,
      foreignOrdersExcluded: true, generalCopyPreserved: true, orderMutations: 0 });
  }));
  await scenario('A Goodies-only workspace reads Goodies counts without opening legacy tools', () => withPage({}, async ui => {
    await signIn(ui, foreignOwner);
    await ui.text(businesses.foreignName).waitFor();
    await ui.text('1 listings · 0 open').waitFor();
    assert.ok(!ui.requests.some(row => row.path === '/rest/v1/feature_orders'));
    assert.equal(await ui.text('Counts unavailable').count(), 0);
    evidence.cases.push({ name: 'business-overview-goodies-only', legacyReads: 0, actualGoodiesCount: true });
  }));

  await scenario('Mixed-workspace Goodies counts stay visible when known-missing legacy reporting is skipped', async () => {
    pg(`alter table public.listings rename to census_unavailable_listings;
      alter table public.payout_methods rename to census_unavailable_payout_methods;
      notify pgrst,'reload schema';`);
    for (let attempt = 0; attempt < 40; attempt++) {
      const { error } = await owner.sdk.from('listings').select('business_id').limit(1);
      if (error?.code === 'PGRST205') break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    await withPage({}, async ui => {
      await signIn(ui, owner);
      await ui.text('1 listings · 0 open').waitFor();
      await ui.page.getByRole('button', { name: /Flyz Counts unavailable/ }).waitFor();
      await ui.text('Physical products').waitFor();
      assert.ok(ui.requests.some(row => row.path === '/rest/v1/listings' && row.status === 404));
      assert.ok(!ui.requests.some(row => row.path === '/rest/v1/feature_orders'));
      evidence.cases.push({ name: 'business-overview-combined-reporting-unavailable', actualGoodiesCount: true,
        generalTileVisible: true, legacyOrderReads: 0 });
    });
  });
};
