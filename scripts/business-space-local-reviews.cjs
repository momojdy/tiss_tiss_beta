const assert = require('node:assert/strict');

async function verifyBusinessReviews({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner, foreignOwner, businessSignup, eligibleEmpty } = actors;
  const businessId = businesses.foreignBusiness;
  const ids = [businessId, businesses.ownerBusiness, businessSignup.id, eligibleEmpty.id];
  for (const id of ids) assert.match(id, /^[a-f0-9-]{36}$/i);

  await scenario('Goodies Tools shows only the workspace’s own store and delivery reviews', async () => {
    const ownedOrder = '29000000-0000-4000-8000-000000000011';
    const otherOrder = '29000000-0000-4000-8000-000000000012';
    pg(`insert into public.goodies_orders(id, order_code, business_id, customer_id, store_id, status, courier_id)
      values ('${ownedOrder}', 'LOCAL-REVIEWS-OWNED', '${businessId}', '${businessSignup.id}', 'local-review-owned', 'completed', '${eligibleEmpty.id}'),
        ('${otherOrder}', 'LOCAL-REVIEWS-OTHER', '${businesses.ownerBusiness}', '${businessSignup.id}', 'local-review-other', 'completed', null);
      insert into public.goodies_order_reviews(order_id, customer_id, business_id, courier_id, review_target, rating, comment)
      values ('${ownedOrder}', '${businessSignup.id}', '${businessId}', null, 'store', 4, 'Local review for this storefront'),
        ('${ownedOrder}', '${businessSignup.id}', '${businessId}', '${eligibleEmpty.id}', 'courier', 5, 'Local review for this delivery'),
        ('${otherOrder}', '${businessSignup.id}', '${businesses.ownerBusiness}', null, 'store', 2, 'Local review for the other workspace')`);

    const foreign = await owner.sdk.from('goodies_order_reviews').select('order_id').eq('order_id', ownedOrder);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
    const customer = await businessSignup.sdk.from('goodies_order_reviews').select('review_target').eq('order_id', ownedOrder).order('review_target');
    assert.equal(customer.error, null, customer.error?.message);
    assert.deepEqual(customer.data.map(row => row.review_target), ['courier', 'store']);

    await withPage({}, async ui => {
      await signIn(ui, foreignOwner);
      await ui.text(businesses.foreignName).waitFor();
      await ui.button('Features').tap();
      await ui.text('Self-service restaurant setup').tap();
      await ui.text('Goodies tools').waitFor();
      const reviewPath = '/rest/v1/goodies_order_reviews';
      const read = ui.page.waitForResponse(response => new URL(response.url()).pathname === reviewPath);
      await ui.text('Reviews').tap();
      const response = await read;
      const rows = await response.json();
      assert.equal(response.status(), 200, JSON.stringify(rows));
      const filters = new URL(response.url()).searchParams;
      assert.equal(filters.get('business_id'), `eq.${businessId}`);
      assert.deepEqual(rows.map(row => row.order_id), [ownedOrder, ownedOrder]);
      await ui.text('Local review for this storefront').waitFor();
      await ui.text('Local review for this delivery').waitFor();
      await ui.text('4 / 5 · Store').waitFor();
      await ui.text('5 / 5 · Delivery').waitFor();
      assert.equal(await ui.text('Local review for the other workspace').count(), 0);
      assert.equal(await ui.button('Previous page').isDisabled(), true);
      assert.equal(await ui.button('Next page').isDisabled(), true);
      await ui.screenshot('business-goodies-owned-reviews');
      await ui.text('Back').tap();
      await ui.text('Goodies tools').waitFor();
      assert.ok(!ui.requests.some(({ path, method }) => path === reviewPath && method !== 'GET'));
    });
    evidence.cases.push({ name: 'business-goodies-owned-reviews', storeAndCourier: true, customerRead: true, unrelatedOwnerExcluded: true, disabledPagination: true, returnTarget: 'Goodies tools' });
  });
}

module.exports = verifyBusinessReviews;
