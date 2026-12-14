const assert = require('node:assert/strict');

module.exports = async function verifyBuyerNotificationSave({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const initial = { orders: false, promotions: true, account: false, wallet: true };
  const updated = { ...initial, wallet: false };
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${foreignOwner.id}','buyer') on conflict do nothing;
      grant insert,update on public.user_settings to authenticated;
      update public.profiles set preferred_currency='DOP' where id='${foreignOwner.id}';
      insert into public.user_settings(user_id,region,currency,notification_preferences,privacy_preferences)
      values ('${owner.id}','Haiti','USD','${JSON.stringify(initial)}','{"analytics":false}')
      on conflict (user_id) do update set notification_preferences=excluded.notification_preferences;`);
  const settings = actor => JSON.parse(pg(`select row_to_json(u)::text from public.user_settings u where u.user_id='${actor.id}'`) || 'null');
  const isWrite = request => new URL(request.url()).pathname === '/rest/v1/user_settings' && ['POST', 'PATCH'].includes(request.method());

  async function openNotifications(ui, actor) {
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text('Settings').tap();
    await ui.text('Notifications').tap();
    const toggle = ui.text('Orders and deliveries').locator('xpath=../..').getByRole('switch');
    await toggle.waitFor();
    return toggle;
  }

  await scenario('Buyer Notifications recovers a failed and a conflicting save without overwriting unrelated preferences', () =>
    withPage({}, async ui => {
      const { page, text, button, screenshot } = ui;
      const toggle = await openNotifications(ui, owner);
      assert.equal(await toggle.isChecked(), false);
      let rejectWrite = true;
      let triggerConflict = false;
      const match = '**/rest/v1/user_settings?*';
      const intercept = async route => {
        if (!isWrite(route.request())) return route.fallback();
        if (rejectWrite) {
          return route.fulfill({ status: 503, headers: { 'access-control-allow-origin': new URL(page.url()).origin },
            json: { code: 'PGRST000', message: 'Synthetic preference write outage' } });
        }
        if (triggerConflict) {
          triggerConflict = false;
          pg(`update public.user_settings set region='Canada',privacy_preferences='{"analytics":true}',
            notification_preferences='${JSON.stringify(updated)}' where user_id='${owner.id}'`);
        }
        return route.fallback();
      };
      await page.route(match, intercept);

      const rejected = page.waitForResponse(response => response.status() === 503 && isWrite(response.request()));
      await toggle.click();
      await rejected;
      const error = text('Could not save settings');
      const retry = button('Retry');
      await error.waitFor({ timeout: 4500 }).catch(async () => {
        assert.fail(`HTTP 503 showed no save error. Unsaved switch shown as on: ${await toggle.isChecked()}.`);
      });
      assert.equal(await toggle.isChecked(), false);
      assert.deepEqual(settings(owner).notification_preferences, initial);
      await screenshot('buyer-notification-save-rejected');

      rejectWrite = false;
      triggerConflict = true;
      const conflict = page.waitForResponse(response => response.ok() && isWrite(response.request()));
      await retry.tap();
      const conflictBody = await (await conflict).json();
      assert.ok(conflictBody === null || (Array.isArray(conflictBody) && conflictBody.length === 0));
      await error.waitFor();
      assert.equal(await toggle.isChecked(), false);
      assert.deepEqual(settings(owner).notification_preferences, updated);

      const recovered = page.waitForResponse(response => response.ok() && isWrite(response.request()));
      await retry.tap();
      const response = await recovered;
      assert.equal(response.request().method(), 'PATCH');
      assert.deepEqual(Object.keys(response.request().postDataJSON()).sort(), ['notification_preferences', 'updated_at']);
      await text('Changes saved').waitFor();
      assert.equal(await toggle.isChecked(), true);
      assert.deepEqual(settings(owner).notification_preferences, { ...updated, orders: true });
      assert.equal(settings(owner).region, 'Canada');
      assert.deepEqual(settings(owner).privacy_preferences, { analytics: true });
      await page.unroute(match, intercept);
      evidence.cases.push({ name: 'buyer-notification-preference-save-retry', rejectedWritePreservedState: true, conflictingWriteApplied: false, finalWritesApplied: 1, unrelatedPreferencesPreserved: true });
    }));

  await scenario('Buyer Notifications creates a missing preferences row on the first successful change', () =>
    withPage({}, async ui => {
      assert.equal(settings(foreignOwner), null);
      const toggle = await openNotifications(ui, foreignOwner);
      assert.equal(await toggle.isChecked(), true);
      const created = ui.page.waitForResponse(response => response.ok() && isWrite(response.request()));
      await toggle.click();
      assert.equal((await created).request().method(), 'POST');
      await ui.text('Changes saved').waitFor();
      assert.equal(await toggle.isChecked(), false);
      assert.deepEqual(settings(foreignOwner).notification_preferences, { ...initial, account: true });
      assert.equal(settings(foreignOwner).currency, 'DOP');
      evidence.cases.push({ name: 'buyer-notification-first-save', settingsRowCreated: true, defaultValuesPreserved: true, legacyProfileCurrencyPreserved: true });
    }));
};
