const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = async function verifyBuyerAddresses({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const migration = name => readFileSync(join(__dirname, '../supabase/migrations', name), 'utf8');
  const settings = migration('20261012171655_complete_me_settings_storage_and_security.sql');
  const start = settings.indexOf('create table if not exists public.user_addresses');
  const end = settings.indexOf('create table if not exists public.account_security_requests');
  assert.ok(start >= 0 && end > start);
  pg(settings.slice(start, end));
  pg(migration('20261012174808_serialize_user_address_default_changes.sql'));
  pg(migration('20261112081658_persist_goodies_checkout_contact_numbers.sql'));
  pg(`grant select,insert,update,delete on public.user_addresses to authenticated;
      insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${foreignOwner.id}','buyer') on conflict do nothing;
      insert into public.user_addresses(user_id,recipient_name,phone_number,city,street_address,is_default)
      values ('${foreignOwner.id}','Other Buyer Address','+15095550181','Cap-Haitien','Foreign fixture street',true);`);
  pg("notify pgrst, 'reload schema';");
  const addressPath = '/rest/v1/user_addresses';
  const readOwned = async actor => {
    const { data, error } = await actor.sdk.from('user_addresses').select('id,recipient_name,street_address,is_default');
    assert.equal(error, null, error?.message);
    return data;
  };

  async function openAddresses(ui) {
    await ui.fill('Email', owner.email);
    await ui.fill('Password', owner.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
    await ui.text('Addresses').tap();
    await ui.text('Delivery addresses').waitFor();
  }

  await scenario('Buyer Addresses shows an owned empty list and saves an isolated first default', () =>
    withPage({}, async ui => {
      await openAddresses(ui);
      await ui.text('No saved addresses yet').waitFor();
      assert.equal(await ui.text('Other Buyer Address').count(), 0);
      await ui.text('Add new address').tap();
      await ui.fill('Full name', 'Abandoned Address Draft');
      const dialog = ui.page.getByRole('dialog');
      await ui.button('Close address form').press('Enter');
      await ui.text('Add address').waitFor({ state: 'hidden' });
      assert.deepEqual(await readOwned(owner), []);
      await ui.text('Add new address').tap();
      assert.equal(await dialog.getByPlaceholder('Full name').inputValue(), '');
      await ui.fill('Full name', 'Synthetic Buyer Address');
      await ui.fill('Country code + phone number', '+15095550180');
      await ui.fill('City', 'Port-au-Prince');
      await ui.fill('Street, building and house number', 'Isolated Buyer Street');
      const addressWrite = method => ui.page.waitForResponse(response =>
        new URL(response.url()).pathname === addressPath && response.request().method() === method);
      const defaultResponse = () => ui.page.waitForResponse(response =>
        new URL(response.url()).pathname === '/rest/v1/rpc/set_default_user_address');
      pg('revoke execute on function public.set_default_user_address(uuid) from authenticated');
      let savedId;
      try {
        const created = addressWrite('POST');
        const rejected = defaultResponse();
        await ui.button('Save address').click();
        assert.equal((await created).status(), 201);
        assert.equal((await rejected).status(), 403);
        await ui.text('Your address was saved, but the default could not be changed. Please retry.').waitFor();
        const partial = await readOwned(owner);
        assert.equal(partial.length, 1);
        assert.equal(partial[0].is_default, false);
        savedId = partial[0].id;
      } finally {
        pg('grant execute on function public.set_default_user_address(uuid) to authenticated');
      }
      const saved = addressWrite('PATCH');
      const selected = defaultResponse();
      await ui.button('Save address').click();
      assert.equal((await saved).status(), 200);
      assert.ok((await selected).ok());
      await dialog.waitFor({ state: 'hidden' });
      await ui.text('Synthetic Buyer Address').waitFor();
      await ui.text('DEFAULT').waitFor();
      const owned = await readOwned(owner);
      assert.equal(owned.length, 1);
      assert.equal(owned[0].id, savedId);
      assert.equal(owned[0].street_address, 'Isolated Buyer Street');
      assert.equal(owned[0].is_default, true);
      const foreign = await readOwned(foreignOwner);
      assert.deepEqual(foreign.map(row => row.recipient_name), ['Other Buyer Address']);
      evidence.cases.push({ name: 'buyer-address-first-default', emptyIsolated: true, discardedDraft: true, defaultFailureShown: true, retryReusedAddress: true, ownedDefault: true, foreignExcluded: true });
    }));

  await scenario('Buyer Addresses shows required-field feedback and safely returns after closing the draft', () =>
    withPage({}, async ui => {
      await openAddresses(ui);
      await ui.text('Synthetic Buyer Address').waitFor();
      await ui.text('Add new address').tap();
      await ui.text('Save address').click();
      await ui.text('Required information').waitFor({ timeout: 5500 });
      assert.equal(ui.requests.filter(request => request.path === addressPath && request.method !== 'GET').length, 0);
      await ui.screenshot('buyer-addresses-validation');
      await ui.button('Close address form').press('Enter');
      await ui.text('Add address').waitFor({ state: 'hidden' });
      await ui.button('Back to Settings').press('Enter');
      await ui.page.getByTestId('main-appearance-open').waitFor();
      evidence.cases.push({ name: 'buyer-address-validation-and-return', invalidWriteCount: 0, keyboardReturnToSettings: true });
    }));

  await scenario('Buyer address delete can be cancelled and promotes the next owned default after confirmation', () =>
    withPage({}, async ui => {
      const { id: firstId } = (await readOwned(owner))[0];
      const foreignDenied = await foreignOwner.sdk.rpc('delete_user_address', { p_address_id: firstId });
      assert.ok(foreignDenied.error);
      pg(`insert into public.user_addresses(user_id,recipient_name,phone_number,city,street_address)
          values ('${owner.id}','Second Buyer Address','+15095550182','Port-au-Prince','Isolated Second Street');`);
      await openAddresses(ui);
      await ui.text('Second Buyer Address').waitFor();
      const remove = ui.button('Delete Synthetic Buyer Address');
      const deletePath = '/rest/v1/rpc/delete_user_address';
      const cancel = ui.page.waitForEvent('dialog').then(async dialog => {
        assert.equal(dialog.type(), 'confirm');
        assert.match(dialog.message(), /Delete address\?/);
        await dialog.dismiss();
      });
      await remove.click();
      await cancel;
      assert.equal(ui.requests.filter(request => request.path === deletePath).length, 0);
      assert.equal((await readOwned(owner)).length, 2);

      const confirm = ui.page.waitForEvent('dialog').then(dialog => dialog.accept());
      const deleted = ui.page.waitForResponse(response => new URL(response.url()).pathname === deletePath);
      await remove.click();
      await confirm;
      assert.ok((await deleted).ok());
      await remove.waitFor({ state: 'hidden' });
      const remaining = await readOwned(owner);
      assert.equal(remaining.length, 1);
      assert.equal(remaining[0].recipient_name, 'Second Buyer Address');
      assert.equal(remaining[0].is_default, true);
      assert.equal((await readOwned(foreignOwner))[0].recipient_name, 'Other Buyer Address');
      await ui.screenshot('buyer-addresses-next-default');
      evidence.cases.push({ name: 'buyer-address-delete-and-promote', cancelPreservedBoth: true, nextDefaultPromoted: true, foreignDeleteDenied: true });
    }));
};
