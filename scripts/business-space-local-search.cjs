const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function verifyBusinessSearch({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  await scenario('Business Space Search restores the results and filters after the selected product or order', async () => {
    const businessId = businesses.foreignBusiness;
    assert.match(businessId, /^[a-f0-9-]{36}$/i);
    const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/202610240005_goodies_order_queue.sql'), 'utf8');
    const readPolicy = migration.match(/create policy "Customers and store members can read Goodies orders"[^;]+;/)?.[0];
    assert.ok(readPolicy, 'Use the tracked Goodies order read policy');
    pg(`alter table public.goodies_orders enable row level security;
      grant select on public.goodies_orders to authenticated;
      ${readPolicy}
      insert into public.goodies_products
        (id, business_id, name, price, emoji, stock, is_available, restriction, sort_order, created_at, updated_at, review_status, photo_urls)
      values (gen_random_uuid(), '${businessId}', 'LOCAL-REVIEWS Side Product', 4, '🛍️', 1, false, 'none', 1, now(), now(), 'pending', '[]');`);
    const foreign = await actors.owner.sdk.from('goodies_orders').select('id').eq('business_id', businessId);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
    await withPage({}, async ui => {
      await signIn(ui, actors.foreignOwner);
      await ui.text(businesses.foreignName).waitFor();
      const handle = ui.label('Search');
      await handle.tap();
      await handle.tap();
      const query = ui.page.getByPlaceholder('Listings, orders, customers, payouts', { exact: true });
      await query.waitFor();
      await ui.text('Search this business').waitFor();
      const searchReads = [];
      ui.page.on('response', response => {
        const url = new URL(response.url());
        if (url.searchParams.has('name') || url.searchParams.has('order_code')) {
          if (['/rest/v1/goodies_products', '/rest/v1/goodies_orders'].includes(url.pathname)) {
            searchReads.push({ path: url.pathname, workspace: url.searchParams.get('business_id'), status: response.status() });
          }
        }
      });

      await query.fill('Census Goodies Product');
      await ui.text('Listings').last().tap();
      await ui.text('Census Goodies Product').tap();
      await ui.text('Products').waitFor();
      await ui.text('Census Goodies Product').waitFor();
      assert.equal(await ui.text('LOCAL-REVIEWS Side Product').count(), 0);
      await ui.text('Back').tap();
      assert.equal(await query.inputValue(), 'Census Goodies Product');
      await ui.text('Census Goodies Product').waitFor();
      await ui.screenshot('business-search-returned-product');

      await query.fill('LOCAL-REVIEWS');
      await ui.text('LOCAL-REVIEWS Side Product').waitFor();
      await ui.text('Orders').last().tap();
      await ui.text('LOCAL-REVIEWS Side Product').waitFor({ state: 'hidden' });
      const orderRead = ui.page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/rest/v1/goodies_orders' && url.searchParams.has('id');
      });
      await ui.text('LOCAL-REVIEWS-OWNED').tap();
      await ui.text('Goodies orders').waitFor();
      await ui.text('LOCAL-REVIEWS-OWNED').waitFor();
      assert.equal(await ui.text('LOCAL-REVIEWS-OTHER').count(), 0);
      const orderResponse = await orderRead;
      assert.equal(orderResponse.status(), 200);
      assert.deepEqual((await orderResponse.json()).map(row => row.order_code), ['LOCAL-REVIEWS-OWNED']);
      await ui.text('Back').tap();
      assert.equal(await query.inputValue(), 'LOCAL-REVIEWS');
      await ui.text('LOCAL-REVIEWS-OWNED').waitFor();
      assert.equal(await ui.text('LOCAL-REVIEWS Side Product').count(), 0);
      assert.equal(await ui.text('LOCAL-REVIEWS-OTHER').count(), 0);
      await ui.screenshot('business-search-returned-order');
      await ui.text('Back').tap();
      await query.waitFor({ state: 'hidden' });
      await ui.text(businesses.foreignName).waitFor();
      await handle.tap();
      await handle.tap();
      await query.waitFor();
      assert.equal(await query.inputValue(), '');
      await ui.text('Search this business').waitFor();
      assert.deepEqual([...new Set(searchReads.map(row => row.path))].sort(), ['/rest/v1/goodies_orders', '/rest/v1/goodies_products']);
      assert.ok(searchReads.every(row => row.workspace === `eq.${businessId}` && row.status === 200));
    });
    evidence.cases.push({ name: 'business-search-owned-results', productAndOrderOpened: true, workspaceScoped: true, queryAndFilterRestored: true, returnedToWorkspace: true, newSearchCleared: true });
  });
}

module.exports = verifyBusinessSearch;
