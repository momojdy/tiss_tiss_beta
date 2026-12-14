const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

module.exports = async function verifyBusinessPassword({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  const initials = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
    from auth.users u left join public.profiles p on p.id=u.id where u.id='${owner.id}'`)
    .trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
  const password = `Census!${randomBytes(24).toString('base64url')}`;
  const authResponse = (page, path, method) => page.waitForResponse(response =>
    new URL(response.url()).pathname === `/auth/v1/${path}` && response.request().method() === method);

  await scenario('The Business Space password update returns to Security and the new password signs in to the same workspace', async () => {
    await withPage({}, async ui => {
      await signIn(ui, owner);
      await ui.text(businesses.ownerName).waitFor();
      await ui.button(initials).tap();
      await ui.text('Security and privacy').tap();
      await ui.text('Change password').tap();
      const passwordInput = label => ui.text(label).locator('xpath=..').locator('input[type="password"]');
      await passwordInput('New password').fill(password);
      await passwordInput('Confirm new password').fill(password);
      const updated = authResponse(ui.page, 'user', 'PUT');
      const submit = ui.button('Update password');
      await submit.tap();
      assert.equal((await updated).status(), 200);
      await submit.waitFor({ state: 'hidden' });
      await ui.text('Security and privacy').waitFor();
      assert.equal(ui.requests.filter(item => item.path === '/auth/v1/user' && item.method === 'PUT').length, 1);
      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
    });

    await withPage({}, async ui => {
      const original = authResponse(ui.page, 'token', 'POST');
      await signIn(ui, owner);
      assert.equal((await original).status(), 400);
      assert.equal(await ui.button('Overview').count(), 0);
      await ui.fill('Password', password);
      const updated = authResponse(ui.page, 'token', 'POST');
      await ui.button('Sign in').tap();
      assert.equal((await updated).status(), 200);
      await ui.text(businesses.ownerName).waitFor();
      await ui.button('Overview').waitFor();
      assert.deepEqual(ui.requests.filter(row => row.gateMembership && row.status === 200).at(-1)?.workspaceIds, [businesses.ownerBusiness]);
      assert.equal(await ui.text(businesses.foreignName).count(), 0);
    });
    evidence.cases.push({ name: 'business-password-update', authUpdates: 1, returnTargets: ['Security and privacy', 'Profile'], oldPasswordRejected: true, freshLoginSameWorkspace: true });
  });
};
