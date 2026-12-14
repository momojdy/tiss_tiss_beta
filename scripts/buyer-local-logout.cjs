const assert = require('node:assert/strict');

module.exports = async function verifyBuyerLogout({ actors, base, anonKey, pg, scenario, withPage, evidence }) {
  const first = actors.owner;
  const second = actors.foreignOwner;
  for (const actor of [first, second]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const backend = new URL(base);
  assert.equal(backend.hostname, '127.0.0.1');
  pg(`insert into public.account_modes(user_id, mode) values ('${first.id}', 'buyer'), ('${second.id}', 'buyer') on conflict do nothing;
      insert into public.user_settings(user_id, language) values ('${first.id}', 'Français'), ('${second.id}', 'English')
      on conflict (user_id) do update set language=excluded.language;`);
  const languages = () => pg(`select string_agg(language, ',' order by language) from public.user_settings where user_id in ('${first.id}', '${second.id}')`);

  async function openSettings(ui, actor, heading) {
    const signedIn = ui.page.waitForResponse(response => new URL(response.url()).pathname === '/auth/v1/token' && response.request().method() === 'POST');
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    const response = await signedIn;
    assert.equal(response.status(), 200);
    const login = await response.json();
    assert.equal(login.user.id, actor.id);
    await ui.page.getByTestId('home-dock-me').tap();
    await ui.text(heading).tap();
    await ui.page.getByTestId('main-appearance-open').waitFor();
    return login.refresh_token;
  }

  async function respondToConfirmation(ui, shouldAccept) {
    const response = ui.page.waitForEvent('dialog', { timeout: 4500 }).then(async dialog => {
      const type = dialog.type();
      const message = dialog.message();
      if (shouldAccept) await dialog.accept();
      else await dialog.dismiss();
      return { type, message };
    }, () => null);
    await ui.text('Se déconnecter').tap();
    const dialog = await response;
    assert.ok(dialog, 'Buyer Log Out did not open a confirmation');
    assert.equal(dialog.type, 'confirm');
    assert.match(dialog.message, /Voulez-vous vraiment vous déconnecter de Wantiss \?/);
  }

  await scenario('Buyer Settings cancels and confirms localized Log Out and isolates the next account', () =>
    withPage({}, async ui => {
      const preferencesBefore = languages();
      const refreshToken = await openSettings(ui, first, 'Paramètres');
      assert.equal(typeof refreshToken, 'string');
      const logouts = () => ui.requests.filter(request => request.path === '/auth/v1/logout');
      await respondToConfirmation(ui, false);
      await ui.text('Paramètres').waitFor();
      assert.equal(logouts().length, 0);
      await ui.screenshot('buyer-settings-after-cancel-logout');

      await respondToConfirmation(ui, true);
      await ui.button('Sign in').waitFor();
      assert.deepEqual(logouts().map(({ method, status }) => ({ method, status })), [{ method: 'POST', status: 204 }]);
      assert.equal(await ui.page.getByTestId('main-appearance-open').count(), 0);
      assert.equal(await ui.page.evaluate(() => Object.keys(localStorage).some(key => key.endsWith('-auth-token'))), false);
      const revoked = await fetch(new URL('/auth/v1/token?grant_type=refresh_token', backend), {
        method: 'POST', headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }), redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      assert.equal(revoked.status, 400);

      await openSettings(ui, second, 'Settings');
      await ui.text('Log Out').waitFor();
      assert.equal(await ui.text('Se déconnecter').count(), 0);
      assert.equal(languages(), preferencesBefore);
      evidence.cases.push({ name: 'buyer-settings-logout', localizedConfirmation: 'fr', cancellationAuthMutations: 0, confirmedLogoutStatus: 204, refreshRevoked: true, returnTarget: 'Buyer Sign in', nextAccountLocale: 'en', persistedPreferencesUnchanged: true });
    }));
};
