const assert = require('node:assert/strict');

module.exports = async function verifyBuyerAccountIdentity({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id, mode) values ('${owner.id}', 'buyer'), ('${foreignOwner.id}', 'buyer') on conflict do nothing`);

  await scenario('Buyer Account ID, verification and linked providers show the current isolated Auth identity without mutations', async () => {
    for (const [actor, other] of [[owner, foreignOwner], [foreignOwner, owner]]) {
      const result = await actor.sdk.auth.getUser();
      assert.equal(result.error, null);
      assert.equal(result.data.user?.id, actor.id);
      assert.ok(result.data.user.email_confirmed_at);
      assert.deepEqual(result.data.user.identities.map(identity => identity.provider), ['email']);

      await withPage({}, async ({ page, text, button, fill, requests }) => {
        await fill('Email', actor.email);
        await fill('Password', actor.password);
        await button('Sign in').tap();
        await page.getByTestId('home-dock-me').tap();
        await text('Settings').tap();
        await text('Account & Security').tap();

        await text(`${actor.id.slice(0, 8)}…`).waitFor();
        assert.equal(await text(`${other.id.slice(0, 8)}…`).count(), 0);
        await text('Account ID').tap();
        const sheet = page.getByRole('dialog');
        const sheetText = name => sheet.getByText(name, { exact: true });
        await sheetText('Account details').waitFor();
        await sheetText(actor.id).waitFor();
        assert.equal(await sheetText(other.id).count(), 0);
        const close = button('Close account security sheet');
        await close.tap();
        await text(actor.id).waitFor({ state: 'hidden' });

        await text('Account Verification').tap();
        await sheetText('Account verification').waitFor();
        await sheetText(actor.email).waitFor();
        await sheetText('Verified').waitFor();
        assert.equal(await sheetText(other.email).count(), 0);
        await close.tap();
        await sheet.waitFor({ state: 'hidden' });

        await text('Linked Accounts').tap();
        await sheetText('Linked accounts').waitFor();
        await sheetText('email').waitFor();
        await sheetText('Connected').waitFor();
        assert.equal(await sheetText('Connected').count(), 1);
        const disconnect = sheetText('Disconnect').locator('xpath=..');
        assert.equal(await disconnect.getAttribute('aria-disabled'), 'true');
        await sheetText('Connect Google').waitFor();
        await sheetText('Connect Apple').waitFor();
        await close.tap();
        await text('Connected').waitFor({ state: 'hidden' });
        const returnedSettings = page.waitForResponse(response => {
          const url = new URL(response.url());
          return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
        });
        await button('Back to Settings').tap();
        await page.getByTestId('main-appearance-open').waitFor();
        const settingsResponse = await returnedSettings;
        assert.equal(settingsResponse.status(), 200);
        assert.equal(await settingsResponse.finished(), null);

        const authMutations = requests.filter(item => item.path.startsWith('/auth/v1/') && item.method !== 'GET');
        assert.deepEqual(authMutations.map(({ path, method, status }) => ({ path, method, status })), [{ path: '/auth/v1/token', method: 'POST', status: 200 }]);
      });
    }
    evidence.cases.push({ name: 'buyer-account-identity-readback', ownedIdentitiesVerified: 2, foreignIdOrEmailVisible: false, linkedProvider: 'email', singleProviderDisconnectDisabled: true, identityMutations: 0, returnTarget: 'Buyer Settings' });
  });
};
