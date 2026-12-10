const assert = require('node:assert/strict');

async function verifyBusinessIngredientRequests({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  await scenario('Goodies Tools opens the owned ingredient request and cancels an invalid draft', async () => {
    const businessId = businesses.foreignBusiness;
    const requestId = '29000000-0000-4000-8000-000000000021';
    const ownerId = actors.foreignOwner.id;
    const otherBusinessId = businesses.ownerBusiness;
    const otherOwnerId = actors.owner.id;
    for (const id of [businessId, ownerId, otherBusinessId, otherOwnerId]) assert.match(id, /^[a-f0-9-]{36}$/i);
    pg(`insert into public.goodies_ingredient_rules(id, rules, updated_at)
        values (true, 'Local ingredient photo requirements', now());
      insert into public.goodies_ingredient_requests(id,business_id,requested_by,name,builder,status,review_note,created_at,updated_at)
        values ('${requestId}','${businessId}','${ownerId}','Local owned ingredient','pizza','needs_info','Review needs a new photo',now(),now()),
        ('29000000-0000-4000-8000-000000000022','${otherBusinessId}','${otherOwnerId}','Local foreign ingredient','pizza','approved',null,now(),now());`);
    const listPath = '/rest/v1/rpc/goodies_list_ingredient_requests_page';
    const denied = await actors.owner.sdk.rpc('goodies_list_ingredient_requests_page', { p_business: businessId });
    assert.equal(denied.error?.code, '42501');

    await withPage({}, async ui => {
      await signIn(ui, actors.foreignOwner);
      await ui.text(businesses.foreignName).waitFor();
      await ui.button('Features').tap();
      await ui.text('Self-service restaurant setup').tap();
      await ui.text('Goodies tools').waitFor();
      const authorized = ui.page.waitForResponse(response => new URL(response.url()).pathname === listPath);
      await ui.text('Ingredient requests').tap();
      const response = await authorized;
      assert.equal(response.status(), 200);
      assert.deepEqual((await response.json()).map(row => row.id), [requestId]);
      await ui.text('Local owned ingredient').waitFor();
      await ui.text('Needs info').waitFor();
      await ui.page.getByText('Review needs a new photo', { exact: false }).waitFor();
      assert.equal(await ui.text('Local foreign ingredient').count(), 0);
      await ui.screenshot('business-goodies-owned-ingredient-request');
      await ui.button('Request an ingredient').tap();
      await ui.text('Local ingredient photo requirements').waitFor();
      await ui.button('Send request').tap();
      await ui.text('Enter the ingredient name').waitFor();
      await ui.label('Close').tap();
      await ui.text('Local owned ingredient').waitFor();
      await ui.text('Back').tap();
      await ui.text('Goodies tools').waitFor();
      assert.ok(!ui.requests.some(({ path }) => path === '/rest/v1/rpc/goodies_submit_ingredient_request' || path.startsWith('/storage/v1/object/goodies-ingredient-requests/')));
    });
    assert.equal(pg(`select count(*) from public.goodies_ingredient_requests where business_id='${businessId}'`), '1');
    evidence.cases.push({ name: 'business-goodies-owned-ingredient-request', ownedReviewState: true, unrelatedMerchantDenied: true, invalidDraftBlocked: true, returnTarget: 'Goodies tools', submissions: 0 });
  });
}

module.exports = verifyBusinessIngredientRequests;
