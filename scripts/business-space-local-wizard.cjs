const assert = require('node:assert/strict');

async function verifyBusinessWizard({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  await scenario('Gatherz listing validates an empty event and closes to Features without a draft', async () => {
    const businessId = businesses.ownerBusiness;
    assert.match(businessId, /^[a-f0-9-]{36}$/i);
    pg(`insert into public.business_features (business_id, feature, status) values ('${businessId}', 'gatherz', 'active')`);
    const countListings = () => pg(`select count(*) from public.listings where business_id='${businessId}'`);
    const before = countListings();
    await withPage({}, async ui => {
      await signIn(ui, actors.owner);
      await ui.text(businesses.ownerName).waitFor();
      await ui.button('Features').tap();
      const add = ui.label('Add to Gatherz / Eventiss');
      await add.tap();
      await ui.text('Create an event').waitFor();
      await ui.text('Event name *').waitFor();
      assert.equal(await ui.button('Back').isDisabled(), true);
      await ui.button('Next').tap();
      await ui.text('Complete the highlighted fields').waitFor();
      assert.equal(await ui.text('Starts *').count(), 0);
      await ui.text('Save draft').tap();
      await ui.text('Event name *').locator('xpath=..').getByText('Add a title to save a draft', { exact: true }).waitFor();
      await ui.screenshot('business-gatherz-listing-invalid-draft');
      await ui.text('Create an event').locator('xpath=..').getByText('Close', { exact: true }).tap();
      await ui.text('Create an event').waitFor({ state: 'hidden' });
      await add.waitFor();
      await ui.screenshot('business-gatherz-listing-return');
      const writes = ui.requests.filter(({ path, method }) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
        /^\/rest\/v1\/(listings|rpc\/(create_draft|publish_listing|set_draft_stock))$/.test(path));
      assert.deepEqual(writes, []);
    });
    assert.equal(countListings(), before);
    pg(`delete from public.business_features where business_id='${businessId}' and feature='gatherz'`);
    evidence.cases.push({ name: 'business-gatherz-listing-empty-wizard', entryStep: 'Event', validateNext: true, validateDraft: true, listingWrites: 0, returnTarget: 'Features' });
  });
}

module.exports = verifyBusinessWizard;
