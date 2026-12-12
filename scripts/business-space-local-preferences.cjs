const assert = require('node:assert/strict');

const updatePreferences = 'goodies_set_vendor_notification_preferences';
const startingPreferences = { goodies_vendor_push: true, goodies_vendor_email: false, orders: true, wallet: false };

async function verifyBusinessPreferences({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  assert.match(foreignOwner.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.user_settings(user_id,notification_preferences)
    values ('${foreignOwner.id}','${JSON.stringify(startingPreferences)}')`);
  const profile = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
    from auth.users u left join public.profiles p on p.id=u.id where u.id='${foreignOwner.id}'`);
  const initials = profile.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
  assert.ok(initials);

  const openProfile = async ({ button, fill, text }) => {
    await signIn({ button, fill }, foreignOwner);
    await text(businesses.foreignName).waitFor();
    await button(initials).tap();
    await text('Profile').waitFor();
    return label => text(label).locator('xpath=../..').getByRole('switch');
  };

  await scenario('Business Space appearance remains independent and persists on reload', () =>
    withPage({}, async ui => {
      const toggles = await openProfile(ui);
      const dark = toggles('Dark mode');
      assert.equal(await dark.isChecked(), false);
      await dark.tap();
      await ui.page.waitForFunction(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1') || '{}').features?.business === 'dark');
      assert.equal(await dark.isChecked(), true);
      const stored = await ui.page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
      assert.deepEqual(stored, { version: 1, main: 'light', allFeatures: null, features: { business: 'dark' } });
      await ui.screenshot('business-profile-dark');
      await ui.page.reload();
      await ui.button('Sign in').waitFor();
      const afterReload = await openProfile(ui);
      assert.equal(await afterReload('Dark mode').isChecked(), true);
      await dark.tap();
      await ui.page.waitForFunction(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1') || '{}').features?.business === 'light');
      assert.equal(await dark.isChecked(), false);
      assert.ok(!ui.requests.some(({ path, method }) => path.startsWith('/rest/v1/') && ['POST','PUT','PATCH','DELETE'].includes(method) && !path.includes('/rpc/')));
      evidence.cases.push({ name: 'business-profile-independent-appearance', reloadVerified: true, mainMode: 'light', restoredBusinessMode: 'light' });
    }));

  await scenario('Business Space saves its in-app alert preference and retains the existing buyer and Wallet settings', async () => {
    const foreign = await owner.sdk.from('user_settings').select('notification_preferences').eq('user_id', foreignOwner.id);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);

    await withPage({}, async ui => {
      const toggle = await openProfile(ui);
      const alerts = toggle('In-app alerts');
      assert.equal(await alerts.isChecked(), true);
      assert.equal(await toggle('Email notifications').isDisabled(), true);
      const save = ui.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/' + updatePreferences));
      await alerts.tap();
      assert.equal((await save).status(), 204);
      assert.equal(await alerts.isChecked(), false);
      const saved = JSON.parse(pg(`select notification_preferences::text from public.user_settings where user_id='${foreignOwner.id}'`));
      assert.deepEqual(saved, { ...startingPreferences, goodies_vendor_push: false });
      await ui.screenshot('business-profile-saved-alert-preference');
    });
    await withPage({}, async ui => {
      const toggle = await openProfile(ui);
      assert.equal(await toggle('In-app alerts').isChecked(), false);
      await ui.screenshot('business-profile-reloaded-alert-preference');
    });
    evidence.cases.push({ name: 'business-profile-alert-preference', reloadVerified: true, preservedKeys: ['orders', 'wallet'], emailDisabled: true });
  });

  await scenario('Business Space Language and Security sheets return to Profile without changing the password', () =>
    withPage({}, async ui => {
      await openProfile(ui);
      await ui.text('Language').tap();
      await ui.text('Français').tap();
      await ui.text('Profile').waitFor();
      await ui.text('Français').waitFor();
      await ui.screenshot('business-profile-selected-language');

      await ui.text('Security and privacy').tap();
      await ui.text('Change password').tap();
      await ui.button('Update password').waitFor();
      assert.equal(await ui.button('Update password').isDisabled(), true);
      const passwordInput = label => ui.text(label).locator('xpath=..').locator('input[type="password"]');
      await passwordInput('New password').fill('Synthetic-password-first');
      await passwordInput('Confirm new password').fill('Synthetic-password-second');
      await ui.text('Passwords do not match').waitFor();
      assert.equal(await ui.button('Update password').isDisabled(), true);
      await ui.screenshot('business-profile-password-mismatch');
      await ui.label('Close').tap();
      await ui.button('Update password').waitFor({ state: 'hidden' });
      await ui.text('Security and privacy').waitFor();
      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
      await ui.text('Français').waitFor();
      assert.ok(!ui.requests.some(row => row.path === '/auth/v1/user' && ['PUT', 'PATCH'].includes(row.method)));
      evidence.cases.push({ name: 'business-profile-language-and-security', language: 'Français', mismatchBlocked: true, passwordUpdates: 0, returnTarget: 'Profile' });
    }));

  await scenario('Business information validates, cancels and saves opening hours for the owned schedule', async () => {
    const hours = { Monday: { open: '08:30', close: '17:15', closed: false } };
    const editedHours = { open: '10:30', close: '19:15', closed: false };
    const businessId = businesses.foreignBusiness;
    assert.match(businessId, /^[a-f0-9-]{36}$/i);
    pg(`update public.businesses set hours='${JSON.stringify(hours)}'::jsonb where id='${businessId}'`);
    pg(`insert into public.goodies_store_schedules(business_id, store_id, store_name, hours)
      values ('${businessId}', 'local-hours-store', 'Local hours store', '${JSON.stringify(hours)}'::jsonb)`);
    const storedHours = () => JSON.parse(pg(`select hours::text from public.businesses where id='${businessId}'`));
    const updatePath = '/rest/v1/rpc/update_my_business_info';

    await withPage({}, async ui => {
      await openProfile(ui);
      const info = ui.text('Business information');
      await info.tap();
      await ui.text('Opening hours').waitFor();
      const monday = ui.text('Monday').locator('xpath=..');
      const fields = monday.locator('input[type="time"]');
      if (await fields.count() === 0) await monday.getByText('08:30', { exact: true }).tap();
      await fields.first().waitFor({ timeout: 4500 });
      const opens = ui.label('Monday opening time');
      const closes = ui.label('Monday closing time');
      const save = ui.button('Save changes');
      await ui.text('Local hours store').waitFor();
      assert.equal(await opens.inputValue(), '08:30');
      assert.equal(await closes.inputValue(), '17:15');
      await opens.fill('');
      await save.tap();
      await ui.text('Enter opening and closing times for Monday').waitFor();
      await opens.fill('10:30');
      await closes.fill('19:15');
      assert.equal(await opens.inputValue(), '10:30');
      assert.equal(await closes.inputValue(), '19:15');
      await ui.text('Enter opening and closing times for Monday').waitFor({ state: 'hidden' });
      await ui.screenshot('business-info-opening-hour-draft');

      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
      await info.tap();
      await ui.text('Opening hours').waitFor();
      assert.equal(await opens.inputValue(), '08:30');
      assert.equal(await closes.inputValue(), '17:15');
      assert.ok(!ui.requests.some(({ path, method }) => path === updatePath && method === 'POST'));
      assert.deepEqual(storedHours(), hours);
      await opens.scrollIntoViewIfNeeded();
      await ui.screenshot('business-info-stored-opening-hours');

      await opens.fill(editedHours.open);
      await closes.fill(editedHours.close);
      const saveResponse = ui.page.waitForResponse(response => new URL(response.url()).pathname === updatePath && response.request().method() === 'POST');
      await save.tap();
      const response = await saveResponse;
      assert.equal(response.status(), 204);
      const payload = response.request().postDataJSON();
      assert.equal(payload.p_business, businessId);
      assert.deepEqual(payload.p_fields.hours.Monday, editedHours);
      await ui.text('Profile').waitFor();
      await info.tap();
      await ui.text('Opening hours').waitFor();
      assert.equal(await opens.inputValue(), editedHours.open);
      assert.equal(await closes.inputValue(), editedHours.close);
      assert.equal(ui.requests.filter(({ path, method }) => path === updatePath && method === 'POST').length, 1);
      await opens.scrollIntoViewIfNeeded();
      await ui.screenshot('business-info-saved-opening-hours');

      await ui.page.setViewportSize({ width: 320, height: 700 });
      await opens.scrollIntoViewIfNeeded();
      const [openBox, closeBox] = await Promise.all([opens.boundingBox(), closes.boundingBox()]);
      assert.ok(openBox && closeBox && openBox.width >= 78 && closeBox.width >= 78 && closeBox.x + closeBox.width <= 320);
      await ui.screenshot('business-info-narrow-opening-hours');
    });
    const updated = storedHours();
    assert.deepEqual(updated.Monday, editedHours);
    const schedule = JSON.parse(pg(`select json_build_object('hours', hours, 'live', is_live) from public.goodies_store_schedules where business_id='${businessId}'`));
    assert.deepEqual(schedule, { hours: updated, live: false });
    const denied = await actors.owner.sdk.rpc('update_my_business_info', { p_business: businessId, p_fields: { hours } });
    assert.equal(denied.error?.code, '42501');
    assert.deepEqual(storedHours(), updated);
    evidence.cases.push({ name: 'business-info-opening-hours', invalidBlocked: true, draftDiscarded: true, savedOnImmediateReopen: true, privateScheduleSynced: true, foreignUpdateDenied: true, businessWrites: 1 });
  });
}

module.exports = verifyBusinessPreferences;
