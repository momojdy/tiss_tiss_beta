const assert = require('node:assert/strict');

async function verifyBusinessModeSwitch({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  async function openProfile(ui, actor, workplace) {
    await signIn(ui, actor);
    await ui.text(workplace).waitFor();
    const name = pg(`select coalesce(p.full_name, u.raw_user_meta_data->>'full_name', u.email)
      from public.profiles p join auth.users u on p.id=u.id where p.id='${actor.id}'`);
    const initials = name.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
    assert.ok(initials);
    await ui.button(initials).tap();
    await ui.text('Profile').waitFor();
    return initials;
  }
  for (const actor of [actors.owner, actors.foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);

  await scenario('A Business-only account stays in its workspace and explains the Buyer mode requirement', () => withPage({}, async ui => {
    await openProfile(ui, actors.foreignOwner, businesses.foreignName);
    const modesPath = '/rest/v1/rpc/get_my_account_modes';
    const modeResponse = ui.page.waitForResponse(response => new URL(response.url()).pathname === modesPath);
    const alert = ui.page.waitForEvent('dialog', { timeout: 5000 }).then(async dialog => {
      const message = dialog.message();
      await dialog.dismiss();
      return message;
    }, () => null);
    await ui.button('Switch to Buyer').tap();
    const response = await modeResponse;
    assert.equal(response.status(), 200);
    const modes = await response.json();
    assert.equal(modes.buyer, false);
    assert.equal(modes.business, true);
    assert.match(await alert ?? '', /Register Buyer mode for this account before switching to Buyer\./);
    await ui.text('Profile').waitFor();
    assert.ok(!ui.requests.some(({ path }) => path === '/auth/v1/logout'));
    await ui.screenshot('business-only-profile-after-denial');
    evidence.cases.push({ name: 'business-only-buyer-mode-denied', explanationVisible: true, stayedInProfile: true, authLogouts: 0 });
  }));

  await scenario('A dual-mode account returns to the same workspace from Buyer Settings and signs out', async () => {
    pg(`insert into public.account_modes(user_id, mode) values ('${actors.owner.id}', 'buyer') on conflict do nothing`);
    await withPage({}, async ui => {
      const initials = await openProfile(ui, actors.owner, businesses.ownerName);
      await ui.button('Switch to Buyer').tap();
      await ui.text('Me').tap();
      await ui.text('Settings').tap();
      await ui.text('Switch Account').tap();
      await ui.text('Business Space').tap();
      await ui.text(businesses.ownerName).waitFor();
      const ownerReads = ui.requests.filter(row => row.gateMembership && row.status === 200);
      assert.deepEqual(ownerReads.at(-1)?.workspaceIds, [businesses.ownerBusiness]);
      assert.ok(!ui.requests.some(({ path }) => ['/auth/v1/logout', '/rest/v1/rpc/create_business'].includes(path)));
      await ui.screenshot('business-buyer-switch-original-workspace');
      await ui.button(initials).tap();
      await ui.text('Profile').waitFor();
      await ui.button('Sign out').tap();
      await ui.button('Sign in').waitFor();
      assert.equal(ui.requests.find(({ path }) => path === '/auth/v1/logout')?.status, 204);
      await ui.screenshot('business-buyer-switch-signed-out');
    });
    evidence.cases.push({ name: 'business-buyer-mode-round-trip', workspaceRestored: true, reusedSession: true, logoutVerified: true });
  });
}

module.exports = verifyBusinessModeSwitch;
