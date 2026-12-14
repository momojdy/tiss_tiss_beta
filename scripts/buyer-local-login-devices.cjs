const assert = require('node:assert/strict');

module.exports = async function verifyBuyerLoginDevices({ actors, base, anonKey, pg, scenario, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  const backend = new URL(base);
  assert.equal(backend.hostname, '127.0.0.1');
  pg(`insert into public.account_modes(user_id, mode) values ('${owner.id}', 'buyer') on conflict do nothing`);
  const logoutPath = '/auth/v1/logout';

  const dialogResponse = (page, type, accept) => page.waitForEvent('dialog', { predicate: dialog => dialog.type() === type, timeout: 5500 })
    .then(async dialog => {
      const message = dialog.message();
      if (accept) await dialog.accept();
      else await dialog.dismiss();
      return message;
    }, () => null);

  await scenario('Buyer Login Devices cancels safely and revokes only other local Auth sessions when confirmed', () =>
    withPage({}, async ui => {
      const { page, text, button, requests } = ui;
      const signedIn = page.waitForResponse(response => new URL(response.url()).pathname === '/auth/v1/token' && response.request().method() === 'POST');
      await ui.fill('Email', owner.email);
      await ui.fill('Password', owner.password);
      await button('Sign in').tap();
      const login = await signedIn;
      assert.equal(login.status(), 200);
      const current = await login.json();
      assert.equal(current.user.id, owner.id);
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();
      await text('Account & Security').tap();
      await text('Login Devices').tap();
      const control = text('Sign out other devices');
      assert.equal((await owner.sdk.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);

      const cancel = dialogResponse(page, 'confirm', false);
      await control.tap();
      assert.match(await cancel ?? '', /Sign out other devices\?/);
      assert.equal(requests.filter(item => item.path === logoutPath).length, 0);
      const untouched = await owner.sdk.auth.refreshSession();
      assert.equal(untouched.error, null);
      assert.equal(untouched.data.user.id, owner.id);

      const confirmation = dialogResponse(page, 'confirm', true);
      const feedback = dialogResponse(page, 'alert', true);
      const logout = page.waitForResponse(response => new URL(response.url()).pathname === logoutPath);
      await control.tap();
      assert.match(await confirmation ?? '', /This device will stay signed in/);
      const response = await logout;
      assert.equal(response.status(), 204);
      assert.equal(new URL(response.url()).searchParams.get('scope'), 'others');
      assert.equal(requests.filter(item => item.path === logoutPath).length, 1);
      assert.match(await feedback ?? '', /Other sessions have been signed out/);
      assert.ok((await owner.sdk.auth.refreshSession()).error, 'The other session lost refresh access');

      await button('Close account security sheet').tap();
      await button('Back to Settings').tap();
      await page.getByTestId('main-appearance-open').waitFor();
      const retained = await fetch(new URL('/auth/v1/token?grant_type=refresh_token', backend), {
        method: 'POST', headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ refresh_token: current.refresh_token }), redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      assert.equal(retained.status, 200);
      assert.equal((await retained.json()).user.id, owner.id);
      evidence.cases.push({ name: 'buyer-login-devices-revocation', cancelledAuthMutations: 0, confirmedAuthMutations: 1, logoutScope: 'others', logoutStatus: 204, otherRefreshRevoked: true, currentRefreshRetained: true, returnTarget: 'Buyer Settings' });
    }));
};
