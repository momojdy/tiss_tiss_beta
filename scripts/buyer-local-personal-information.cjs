const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = async function verifyBuyerPersonalInformation({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer') on conflict do nothing;
      update public.profiles set full_name='Synthetic Buyer Name', phone_number='+50955550180' where id='${owner.id}';
      update public.profiles set full_name='Other Buyer Name' where id='${foreignOwner.id}';`);
  pg(readFileSync(join(__dirname, '../supabase/migrations/20261012175252_secure_settings_profile_updates.sql'), 'utf8'));
  pg("notify pgrst, 'reload schema';");
  const updatePath = '/rest/v1/rpc/update_my_personal_information';
  const profile = actor => JSON.parse(pg(`select json_build_object('name',full_name,'phone',phone_number)::text from public.profiles where id='${actor.id}'`));

  async function openSettings(ui) {
    await ui.fill('Email', owner.email);
    await ui.fill('Password', owner.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
  }

  function outage(route, page) {
    return route.fulfill({ status: 503, headers: {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-expose-headers': 'Retry-After', 'retry-after': '0',
    }, json: { message: 'Synthetic service outage' } });
  }

  await scenario('Buyer Personal Information blocks edits when its profile is unavailable and Retry restores owned data', () =>
    withPage({}, async ui => {
      await openSettings(ui);
      const { page, text, button, screenshot } = ui;
      let reject = true;
      const isProfileRead = url => url.pathname === '/rest/v1/profiles' && url.searchParams.get('select') === 'full_name,email,phone_number';
      await page.route(isProfileRead, route => reject ? outage(route, page) : route.fallback());
      const rejected = page.waitForResponse(response => response.status() === 503 && isProfileRead(new URL(response.url())));
      await text('Personal Information').tap();
      await rejected;
      await text('Could not load personal information').waitFor({ timeout: 12000 }).catch(async () => {
        assert.fail(`HTTP 503 showed no load error. Profile form visible: ${await page.getByPlaceholder('Full name').isVisible()}.`);
      });
      assert.equal(await page.getByPlaceholder('Full name').count(), 0);
      await screenshot('buyer-personal-information-load-error');
      reject = false;
      await button('Retry').click();
      await text(owner.email).waitFor();
      assert.equal(await page.getByPlaceholder('Full name').inputValue(), 'Synthetic Buyer Name');
      assert.equal(await page.getByPlaceholder('Phone number').inputValue(), '55550180');
      assert.equal(ui.requests.filter(request => request.path === updatePath).length, 0);
      await page.waitForLoadState('networkidle');
      evidence.cases.push({ name: 'buyer-personal-information-load-retry', editsBlocked: true, ownerRestored: true, writes: 0 });
    }));

  await scenario('Buyer Personal Information validates drafts and retries account metadata after the owned profile was saved', () =>
    withPage({}, async ui => {
      await openSettings(ui);
      const { page, text, button, screenshot } = ui;
      await text('Personal Information').tap();
      await text(owner.email).waitFor();
      const save = button('Save changes');
      await ui.fill('Full name', ' ');
      await save.click();
      await text('Name required').waitFor();
      await ui.fill('Full name', ' Synthetic Updated Name ');
      await ui.fill('Phone number', '123');
      await save.click();
      await text('Check phone number').waitFor();
      assert.equal(ui.requests.filter(request => request.path === updatePath).length, 0);
      await ui.fill('Phone number', '55550180');

      let rejectMetadata = true;
      await page.route('**/auth/v1/user', route =>
        rejectMetadata && route.request().method() === 'PUT' ? outage(route, page) : route.fallback());
      await save.click();
      await text('Profile saved. Account sync failed.').waitFor();
      assert.equal(profile(owner).name, 'Synthetic Updated Name');
      assert.equal(profile(foreignOwner).name, 'Other Buyer Name');
      assert.equal(await page.getByPlaceholder('Full name').inputValue(), ' Synthetic Updated Name ');
      await screenshot('buyer-personal-information-sync-retry');

      rejectMetadata = false;
      const metadata = page.waitForResponse(response =>
        new URL(response.url()).pathname === '/auth/v1/user' && response.request().method() === 'PUT');
      await save.click();
      assert.equal((await metadata).status(), 200);
      await text('Your personal information has been updated.').waitFor();
      assert.equal(await save.isDisabled(), true);
      const account = await owner.sdk.auth.getUser();
      assert.equal(account.error, null);
      assert.equal(account.data.user.user_metadata.full_name, 'Synthetic Updated Name');
      assert.deepEqual(profile(owner), { name: 'Synthetic Updated Name', phone: '+50955550180' });
      assert.equal(profile(foreignOwner).name, 'Other Buyer Name');
      const returned = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
      });
      await button('Back').press('Enter');
      const reload = await returned;
      assert.equal(reload.status(), 200);
      assert.equal(await reload.finished(), null);
      await page.getByTestId('main-appearance-open').waitFor();
      await page.waitForLoadState('networkidle');
      evidence.cases.push({ name: 'buyer-personal-information-save', invalidWrites: 0, partialSaveShown: true, authMetadataRetried: true, foreignUnchanged: true, keyboardReturn: true });
    }));
};
