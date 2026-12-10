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
}

module.exports = verifyBusinessPreferences;
