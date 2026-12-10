const assert = require('node:assert/strict');

async function verifyBusinessBuilders({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  await scenario('Goodies Products opens the owned builder and the offered draft without saving on Back', async () => {
    const businessId = businesses.foreignBusiness;
    const otherBusinessId = businesses.ownerBusiness;
    for (const id of [businessId, otherBusinessId]) assert.match(id, /^[a-f0-9-]{36}$/i);
    const editor = { id: 'local-test-burger', type: 'burger', name: 'Local Merchant Burger', desc: 'Local builder description', emoji: '🍔', base: '10', enabled: true, available: true, productCreated: true, notes: false, sizes: [], groups: [] };
    const draft = { ...editor, id: 'local-test-pizza', type: 'pizza', name: 'Local Offered Pizza Draft', productCreated: false };
    const unrelated = { ...editor, id: 'local-other-burger', name: 'Unrelated Merchant Burger' };
    const row = (workspace, builder) => `(gen_random_uuid(), '${workspace}', '${builder.id}', '${JSON.stringify(builder)}'::jsonb, true, now(), now())`;
    pg(`insert into public.goodies_builder_configs(id,business_id,builder_id,config,enabled,created_at,updated_at)
      values ${row(businessId, editor)}, ${row(businessId, draft)}, ${row(otherBusinessId, unrelated)}`);
    const denied = await actors.owner.sdk.from('goodies_builder_configs').select('builder_id').eq('business_id', businessId);
    assert.equal(denied.error, null, denied.error?.message);
    assert.deepEqual(denied.data, []);

    await withPage({}, async ui => {
      await signIn(ui, actors.foreignOwner);
      await ui.text(businesses.foreignName).waitFor();
      await ui.button('Listings').tap();
      await ui.text(editor.name).waitFor();
      assert.equal(await ui.text(unrelated.name).count(), 0);
      assert.equal(await ui.text(draft.name).count(), 0);
      await ui.text(editor.name).tap();
      await ui.text('Product details').waitFor();
      const name = ui.text('Name').locator('xpath=..').locator('input');
      assert.equal(await name.inputValue(), editor.name);
      await name.fill('Local unsaved burger edit');
      await ui.text('Back').tap();
      await ui.text(editor.name).waitFor();
      assert.equal(await ui.text('Local unsaved burger edit').count(), 0);
      await ui.button('+ Add product').tap();
      await ui.button('Custom product').tap();
      await ui.button('Pizza').tap();
      await ui.text('Product details').waitFor();
      await ui.button('Add custom product').waitFor();
      assert.equal(await name.inputValue(), draft.name);
      await ui.screenshot('business-goodies-builder-offered-draft');
      await ui.text('Back').tap();
      await ui.text(editor.name).waitFor();
      assert.equal(await ui.text(draft.name).count(), 0);
      await ui.screenshot('business-goodies-builder-return');
      assert.ok(!ui.requests.some(({ path, method }) => method !== 'GET' &&
        /\/rest\/v1\/(goodies_builder_configs|rpc\/goodies_(?:save_vendor_builders|save_builder))/.test(path)));
    });
    const stored = JSON.parse(pg(`select json_agg(config order by builder_id) from public.goodies_builder_configs where business_id='${businessId}'`));
    assert.deepEqual(stored, [editor, draft]);
    evidence.cases.push({ name: 'business-goodies-builder-entry-variants', existingEditor: true, offeredDraft: true, unrelatedMerchantExcluded: true, draftWrites: 0, returnTarget: 'Products' });
  });
}

module.exports = verifyBusinessBuilders;
