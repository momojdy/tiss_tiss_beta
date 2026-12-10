const assert = require('node:assert/strict');

async function verifyBusinessStore({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  await scenario('Goodies Store setup reads the private workspace and discards an unsaved draft', async () => {
    const businessId = businesses.foreignBusiness;
    assert.match(businessId, /^[a-f0-9-]{36}$/i);
    const storeName = 'Local Private Store Setup';
    const street = '100 Fixture Street';
    pg(`insert into public.goodies_store_schedules (business_id, store_id, store_name, category, address, city, country)
      values ('${businessId}', 'local-private-store-setup', '${storeName}', 'restaurants', '${street}', 'Local City', 'HT')`);
    const privateRead = await actors.owner.sdk.from('goodies_store_schedules').select('store_name').eq('business_id', businessId);
    assert.equal(privateRead.error, null, privateRead.error?.message);
    assert.deepEqual(privateRead.data, []);

    await withPage({}, async ui => {
      await signIn(ui, actors.foreignOwner);
      await ui.text(businesses.foreignName).waitFor();
      await ui.button('Features').tap();
      await ui.text('Self-service restaurant setup').tap();
      await ui.text('Goodies tools').waitFor();
      const open = () => ui.text('Store setup').tap();
      await open();
      const name = ui.page.getByPlaceholder('Name customers will see', { exact: true });
      const address = ui.page.getByPlaceholder('Street, building and number', { exact: true });
      await ui.text('Store category').waitFor();
      assert.equal(await name.inputValue(), storeName);
      assert.equal(await address.inputValue(), street);
      await name.fill('Unsaved private store name');
      await address.fill('Unsaved fixture address');
      await name.scrollIntoViewIfNeeded();
      await ui.screenshot('business-goodies-store-draft');
      await ui.text('Back').tap();
      await ui.text('Goodies tools').waitFor();
      await open();
      await ui.text('Store category').waitFor();
      assert.equal(await name.inputValue(), storeName);
      assert.equal(await address.inputValue(), street);
      await name.scrollIntoViewIfNeeded();
      await ui.screenshot('business-goodies-store-restored');
      await ui.text('Back').tap();
      await ui.text('Goodies tools').waitFor();
      const mutations = ui.requests.filter(({ path, method }) => method !== 'GET' &&
        /^\/rest\/v1\/(?:goodies_store_schedules|rpc\/goodies_(?:save_store|set_store_live))/.test(path));
      assert.deepEqual(mutations, []);
    });

    const stored = JSON.parse(pg(`select json_build_object('name', store_name, 'address', address, 'live', is_live)
      from public.goodies_store_schedules where business_id='${businessId}'`));
    assert.deepEqual(stored, { name: storeName, address: street, live: false });
    pg(`delete from public.goodies_store_schedules where business_id='${businessId}' and store_id='local-private-store-setup'`);
    evidence.cases.push({ name: 'business-goodies-private-store-setup', workspaceScoped: true, storedDraftRestored: true, unpublishedPreserved: true, storeWrites: 0, returnTarget: 'Goodies tools' });
  });
}

module.exports = verifyBusinessStore;
