const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function installSavedAddresses(pg) {
  const migration = name => readFileSync(join(__dirname, '../supabase/migrations', name), 'utf8');
  const settings = migration('20261012171655_complete_me_settings_storage_and_security.sql');
  const start = settings.indexOf('create table if not exists public.user_addresses');
  const end = settings.indexOf('create table if not exists public.account_security_requests');
  assert.ok(start >= 0 && end > start);
  pg(settings.slice(start, end));
  pg(migration('20261012174808_serialize_user_address_default_changes.sql'));
  pg(migration('20261112081658_persist_goodies_checkout_contact_numbers.sql'));
  const coordinates = migration('20261104002317_goodies_fix_wallet_cash_ambiguous_id_and_group_status.sql')
    .split('\n').filter(line => line.startsWith('alter table public.user_addresses '));
  assert.equal(coordinates.length, 6);
  pg(coordinates.join('\n'));
  pg(migration('20261216071837_wantiss_address_management.sql'));
  pg('grant select,insert,update,delete on public.user_addresses to authenticated;');
}

module.exports = async function verifyBuyerAddresses({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  installSavedAddresses(pg);
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${foreignOwner.id}','buyer') on conflict do nothing;
      insert into public.user_addresses(user_id,recipient_name,phone_number,city,street_address,is_default)
      values ('${foreignOwner.id}','Other Buyer Address','+15095550181','Cap-Haitien','Foreign fixture street',true);
      notify pgrst, 'reload schema';`);
  const savePath = '/rest/v1/rpc/save_my_user_address';
  const pinPath = '/rest/v1/rpc/set_user_address_pin';
  const deletePath = '/rest/v1/rpc/delete_my_user_addresses';
  const readOwned = async actor => {
    const { data, error } = await actor.sdk.from('user_addresses').select('id,recipient_name,street_address,is_default,pinned_at');
    assert.equal(error, null, error?.message);
    return data;
  };
  const row = (ui, id) => ui.page.getByTestId('saved-address-' + id);
  const responseFor = (ui, path) => ui.page.waitForResponse(response => new URL(response.url()).pathname === path);
  async function openAddresses(ui) {
    await ui.fill('Email', owner.email);
    await ui.fill('Password', owner.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
    await ui.text('Addresses').tap();
    await ui.page.getByTestId('wantiss-address-book').waitFor();
  }

  await scenario('Buyer Addresses saves the first default atomically and reuses the draft after failure', () =>
    withPage({}, async ui => {
      await openAddresses(ui);
      await ui.text('No saved addresses yet.').waitFor();
      assert.equal(await ui.text('Other Buyer Address').count(), 0);
      await ui.button('Add address').tap();
      await ui.label('Recipient name').fill('Abandoned Address Draft');
      await ui.button('Close address form').press('Enter');
      await ui.label('Recipient name').waitFor({ state: 'hidden' });
      assert.deepEqual(await readOwned(owner), []);
      await ui.button('Add address').tap();
      assert.equal(await ui.label('Recipient name').inputValue(), '');
      await ui.button('Save address').click();
      await ui.text('Enter a recipient, phone number, country, city and street address.').waitFor();
      assert.equal(ui.requests.filter(request => request.path === savePath).length, 0);
      await ui.label('Recipient name').fill('Synthetic Buyer Address');
      await ui.label('Phone number').fill('+15095550180');
      await ui.label('City').fill('Port-au-Prince');
      await ui.label('Street address').fill('Isolated Buyer Street');
      pg('revoke execute on function public.set_default_user_address(uuid) from authenticated');
      let draftId;
      try {
        const response = responseFor(ui, savePath);
        await ui.button('Save address').click();
        const denied = await response;
        assert.equal(denied.status(), 403);
        draftId = denied.request().postDataJSON().p_id;
        assert.match(draftId, /^[a-f0-9-]{36}$/);
        await ui.text('Could not save the address. Please try again.').waitFor();
        assert.deepEqual(await readOwned(owner), [], 'A denied default change must roll back the inserted address');
        assert.equal(await ui.label('Recipient name').inputValue(), 'Synthetic Buyer Address');
      } finally {
        pg('grant execute on function public.set_default_user_address(uuid) to authenticated');
      }
      const response = responseFor(ui, savePath);
      await ui.button('Save address').click();
      const saved = await response;
      assert.ok(saved.ok());
      assert.equal(saved.request().postDataJSON().p_id, draftId);
      await ui.label('Recipient name').waitFor({ state: 'hidden' });
      await row(ui, draftId).waitFor();
      const [address] = await readOwned(owner);
      assert.equal(address.id, draftId);
      assert.equal(address.is_default, true);
      evidence.cases.push({ name:'buyer-address-atomic-retry', ownedEmpty:true, invalidFormDidNotWrite:true, sameDraftId:true, failedDefaultRolledBack:true, defaultSaved:true });
    }));

  await scenario('Buyer Addresses searches the owned rows, persists a pin and restores the list on Back', () =>
    withPage({}, async ui => {
      pg(`insert into public.user_addresses(user_id,recipient_name,phone_number,city,street_address,created_at)
          values ('${owner.id}','Second Buyer Address','+15095550182','Port-au-Prince','Isolated Second Street',now()),
                 ('${owner.id}','Third Buyer Address','+15095550183','Jacmel','Isolated Third Street',now()+interval '1 second');`);
      const addresses = await readOwned(owner);
      const first = addresses.find(address => address.is_default);
      const second = addresses.find(address => address.recipient_name === 'Second Buyer Address');
      await openAddresses(ui);
      await row(ui, first.id).waitFor();
      await ui.button('Search addresses').click();
      await ui.label('Find a saved address').fill('second street');
      await row(ui, second.id).waitFor();
      await row(ui, first.id).waitFor({ state: 'hidden' });
      await ui.label('Find a saved address').fill('foreign fixture street');
      await ui.text('No addresses match your search.').waitFor();
      await ui.button('Back to addresses').press('Enter');
      await row(ui, first.id).waitFor();
      await ui.button('Manage').click();
      const response = responseFor(ui, pinPath);
      await row(ui, second.id).getByRole('button', { name:'Pin', exact:true }).click();
      assert.ok((await response).ok());
      await row(ui, second.id).getByRole('button', { name:'Unpin', exact:true }).waitFor();
      assert.ok((await readOwned(owner)).find(address => address.id === second.id).pinned_at);
      assert.equal(await ui.page.locator('[data-testid^="saved-address-"]').first().getAttribute('data-testid'), 'saved-address-' + second.id);
      await ui.button('Done').click();
      await ui.button('Back to Settings').press('Enter');
      await ui.page.getByTestId('main-appearance-open').waitFor();
      evidence.cases.push({ name:'buyer-address-search-pin-return', ownedSearch:true, foreignExcluded:true, pinStoredAndSorted:true, keyboardReturnToSettings:true });
    }));

  await scenario('Buyer Addresses cancels and confirms a bounded bulk deletion and promotes the remaining address', () =>
    withPage({}, async ui => {
      const list = await readOwned(owner);
      const first = list.find(address => address.is_default);
      const third = list.find(address => address.recipient_name === 'Third Buyer Address');
      const [foreign] = await readOwned(foreignOwner);
      const denied = await owner.sdk.rpc('delete_my_user_addresses', { p_ids: [first.id, foreign.id] });
      assert.equal(denied.error?.code, '22023');
      assert.equal((await readOwned(owner)).length, 3);
      await openAddresses(ui);
      await row(ui, third.id).waitFor();
      await ui.button('Manage').click();
      await ui.page.getByRole('checkbox', { name: 'Select all addresses' }).click();
      const unselect = ui.page.getByRole('checkbox', { name: 'Select address for Third Buyer Address' });
      await unselect.click();
      const remove = ui.button('Delete (2)');
      const cancelled = ui.page.waitForEvent('dialog').then(async dialog => {
        assert.match(dialog.message(), /Delete 2 addresses\?/);
        await dialog.dismiss();
      });
      await remove.click();
      await cancelled;
      assert.equal(ui.requests.filter(request => request.path === deletePath).length, 0);
      assert.equal((await readOwned(owner)).length, 3);
      const confirm = ui.page.waitForEvent('dialog').then(dialog => dialog.accept());
      const deletion = responseFor(ui, deletePath);
      await remove.click();
      await confirm;
      assert.ok((await deletion).ok());
      await row(ui, first.id).waitFor({ state: 'hidden' });
      const remaining = await readOwned(owner);
      assert.deepEqual(remaining.map(address => [address.id,address.is_default]), [[third.id,true]]);
      assert.equal((await readOwned(foreignOwner))[0].id, foreign.id);
      await ui.screenshot('buyer-addresses-next-default');
      evidence.cases.push({ name:'buyer-address-bulk-delete', cancelledWithoutWrite:true, mixedOwnerSelectionDenied:true, exactRemoval:true, remainingDefaultPromoted:true });
    }));
};
module.exports.installSavedAddresses = installSavedAddresses;
