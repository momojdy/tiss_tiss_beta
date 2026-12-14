const assert = require('node:assert/strict');

module.exports = async function verifyBuyerNotificationRetry({ actors, pg, scenario, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  const preferences = { orders: false, promotions: true, account: false, wallet: true };
  pg(`insert into public.account_modes(user_id, mode) values ('${owner.id}', 'buyer') on conflict do nothing;
      insert into public.user_settings(user_id, notification_preferences) values ('${owner.id}', '${JSON.stringify(preferences)}')
      on conflict (user_id) do update set notification_preferences=excluded.notification_preferences;`);
  const savedPreferences = () => JSON.parse(pg(`select notification_preferences::text from public.user_settings where user_id='${owner.id}'`));

  await scenario('Buyer Notifications can recover from a saved preference read failure without writing defaults', () =>
    withPage({}, async ({ page, text, button, fill, requests, screenshot }) => {
      const settingsPath = '/rest/v1/user_settings';
      const isPreferenceRead = (url, method) => url.pathname === settingsPath && method === 'GET' && url.searchParams.get('select') === '*';
      let rejectRead = true;
      let failures = 0;
      const match = '**/rest/v1/user_settings?*';
      const rejectPreference = async route => {
        const request = route.request();
        if (!rejectRead || !isPreferenceRead(new URL(request.url()), request.method())) return route.fallback();
        failures++;
        await route.fulfill({ status: 503, headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-expose-headers': 'Retry-After',
          'retry-after': '0',
        },
          json: { code: 'PGRST000', message: 'Synthetic preference read outage' } });
      };
      await page.route(match, rejectPreference);
      await fill('Email', owner.email);
      await fill('Password', owner.password);
      await button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();
      const unavailable = response => response.status() === 503 && isPreferenceRead(new URL(response.url()), response.request().method());
      const initialFailure = page.waitForResponse(unavailable);
      await text('Notifications').tap();
      await initialFailure;

      const error = text('Could not load settings');
      const retry = button('Retry');
      await error.waitFor({ timeout: 12000 }).catch(async () => {
        const options = await text('Orders and deliveries').isVisible();
        assert.fail(`HTTP 503 left no visible load error. Preference options visible: ${options}.`);
      });
      const initialFailures = failures;
      assert.ok(initialFailures > 0);
      assert.equal(await page.getByRole('switch').count(), 0);
      assert.equal(await text('Orders and deliveries').count(), 0);
      await screenshot('buyer-notification-preferences-unavailable');

      const failedRetry = page.waitForResponse(unavailable);
      await retry.tap();
      await failedRetry;
      await error.waitFor();
      assert.ok(failures > initialFailures);
      assert.equal(await page.getByRole('switch').count(), 0);
      assert.equal(await text('Orders and deliveries').count(), 0);

      rejectRead = false;
      const recovered = page.waitForResponse(response => isPreferenceRead(new URL(response.url()), response.request().method()));
      await retry.tap();
      const response = await recovered;
      assert.equal(response.status(), 200);
      assert.equal(await response.finished(), null);
      for (const [key, label] of [['orders', 'Orders and deliveries'], ['promotions', 'Offers and promotions'], ['account', 'Account and security'], ['wallet', 'Wallet activity']]) {
        const toggle = text(label).locator('xpath=../..').getByRole('switch');
        await toggle.waitFor();
        assert.equal(await toggle.isChecked(), preferences[key]);
      }
      assert.equal(await error.count(), 0);
      assert.equal(await retry.count(), 0);
      await screenshot('buyer-notification-preferences-recovered');
      assert.deepEqual(savedPreferences(), preferences);
      assert.equal(requests.filter(({ path, method }) => path === settingsPath && method !== 'GET').length, 0);
      await page.unroute(match, rejectPreference);
      evidence.cases.push({ name: 'buyer-notification-preference-read-retry', rejectedReads: failures, controlsDuringFailure: 0, recoveredStatus: 200, savedPreferencesRestored: true, preferenceUpdates: 0 });
    }));
};
