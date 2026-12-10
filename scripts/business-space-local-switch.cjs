const assert = require('node:assert/strict');

const secondWorkspaceName = 'Census Second Workspace';
const secondListing = 'Census Second Workspace Listing';

async function verifyBusinessSwitch({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner } = actors;
  const { ownerBusiness, foreignBusiness, ownerName, foreignName } = businesses;
  await scenario('Business Space switches between owned workspaces and cancels Add business without creating a record', async () => {
    const created = await owner.sdk.rpc('create_business', { p_name: secondWorkspaceName });
    assert.equal(created.error, null, created.error?.message);
    const secondWorkspace = created.data;
    assert.match(secondWorkspace, /^[a-f0-9-]{36}$/i);
    pg(`insert into public.listings(business_id,title,feature)
      values ('${secondWorkspace}', '${secondListing}', 'stayz'), ('${foreignBusiness}', 'Census Unrelated Listing', 'stayz')`);
    const own = await owner.sdk.from('listings').select('title').eq('business_id', secondWorkspace);
    assert.equal(own.error, null, own.error?.message);
    assert.deepEqual(own.data, [{ title: secondListing }]);
    const foreign = await owner.sdk.from('listings').select('title').eq('business_id', foreignBusiness);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
    const membership = await owner.sdk.from('business_members').select('business_id');
    assert.equal(membership.error, null, membership.error?.message);
    assert.deepEqual(new Set(membership.data.map(row => row.business_id)), new Set([ownerBusiness, secondWorkspace]));
    const recordCount = () => pg('select count(*) from public.businesses');
    const beforeCancel = recordCount();

    await withPage({}, async ({ button, fill, label, text, requests, screenshot }) => {
      await signIn({ button, fill }, owner);
      const header = label('Notifications').locator('xpath=..');
      const headerBusiness = name => header.getByText(name, { exact: true });
      const currentName = headerBusiness(ownerName).or(headerBusiness(secondWorkspaceName));
      const tapBusinessName = async matches => {
        // During a workspace refresh, use the header that can receive the pointer.
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline) {
          const index = await matches.evaluateAll(nodes => nodes.findIndex(node => {
            const {left, top, width, height} = node.getBoundingClientRect();
            return node.contains(document.elementFromPoint(left + width / 2, top + height / 2));
          }));
          if (index >= 0) {
            await matches.nth(index).tap();
            return;
          }
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        assert.fail('The current workspace name did not receive the pointer.');
      };
      const switchTitle = text('Switch business');
      const switchSheet = switchTitle.locator('xpath=../../..');
      const sheetText = name => switchSheet.getByText(name, { exact: true });
      await tapBusinessName(currentName);
      await switchTitle.waitFor();
      await sheetText(ownerName).waitFor();
      await sheetText(secondWorkspaceName).waitFor();
      assert.equal(await sheetText(foreignName).count(), 0);
      await screenshot('business-switch-owned-memberships');
      await sheetText(secondWorkspaceName).tap();
      await switchTitle.waitFor({ state: 'hidden' });

      await button('Listings').tap();
      await text(secondListing).waitFor();
      assert.equal(await text('Census General Listing').count(), 0);
      assert.equal(await text('Census Unrelated Listing').count(), 0);
      await screenshot('business-switch-second-listing');
      await label('Close').tap();
      await text(secondListing).waitFor({ state: 'hidden' });

      await tapBusinessName(headerBusiness(secondWorkspaceName));
      await sheetText(ownerName).tap();
      await switchTitle.waitFor({ state: 'hidden' });
      await button('Listings').tap();
      await text('Census General Listing').waitFor();
      assert.equal(await text(secondListing).count(), 0);
      await screenshot('business-switch-original-listing');
      await label('Close').tap();
      await text('Census General Listing').waitFor({ state: 'hidden' });

      await tapBusinessName(headerBusiness(ownerName));
      await sheetText('Add business').tap();
      await text('Add business').waitFor();
      assert.equal(await button('Create business').isDisabled(), true);
      await screenshot('business-switch-add-disabled');
      await label('Close').tap();
      await text('Add business').waitFor({ state: 'hidden' });
      await headerBusiness(ownerName).first().waitFor();
      assert.ok(!requests.some(row => row.path === '/rest/v1/rpc/create_business'));
    });
    assert.equal(recordCount(), beforeCancel);
    evidence.cases.push({ name: 'business-switch-owned-workspaces', ownedWorkspaces: 2, unrelatedExcluded: true, listingReadsScoped: true, cancelCreationCalls: 0 });
  });
}

module.exports = verifyBusinessSwitch;
