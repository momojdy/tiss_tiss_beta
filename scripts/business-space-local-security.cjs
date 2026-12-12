const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function currentTotp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.toUpperCase().replace(/=+$/, '')].map(character => {
    const index = alphabet.indexOf(character);
    assert.ok(index >= 0, 'Expected a synthetic Base32 enrollment secret');
    return index.toString(2).padStart(5, '0');
  }).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map(byte => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function answerConfirmation(page, open, title, accept) {
  const answer = page.waitForEvent('dialog').then(async dialog => {
    const message = dialog.message();
    if (accept) await dialog.accept();
    else await dialog.dismiss();
    assert.equal(dialog.type(), 'confirm');
    assert.equal(message.split('\n')[0], title);
  });
  await Promise.all([open(), answer]);
}

module.exports = async function verifyBusinessSecurity({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  for (const actor of [owner, foreignOwner]) assert.match(actor.id, /^[a-f0-9-]{36}$/i);
  const factors = () => pg(`select coalesce(string_agg(status::text,',' order by id),'') from auth.mfa_factors where user_id='${owner.id}'`);
  const enrollmentResponse = (page) => page.waitForResponse(response =>
    new URL(response.url()).pathname === '/auth/v1/factors' && response.request().method() === 'POST');
  const removalResponse = (page) => page.waitForResponse(response =>
    new URL(response.url()).pathname.startsWith('/auth/v1/factors/') && response.request().method() === 'DELETE');

  async function openSecurity(ui, actor, workspace) {
    const initials = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
      from auth.users u left join public.profiles p on p.id=u.id where u.id='${actor.id}'`)
      .trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
    await signIn(ui, actor);
    await ui.text(workspace).waitFor();
    await ui.button(initials).tap();
    await ui.text('Security and privacy').tap();
    await ui.text('Security and privacy').waitFor();
  }

  await scenario('Business Space discards abandoned TOTP enrollment and preserves a verified factor', () =>
    withPage({}, async ui => {
      assert.equal(factors(), '');
      await openSecurity(ui, owner, businesses.ownerName);
      await ui.text('Add a second check when you sign in').waitFor();
      const start = ui.text('Two-step verification').locator('xpath=../..').getByRole('switch');
      const submit = ui.button('Turn on');

      const created = enrollmentResponse(ui.page);
      await start.tap();
      assert.equal((await created).status(), 200);
      await submit.waitFor();
      assert.ok(await submit.isDisabled());
      assert.equal(factors(), 'unverified');
      const removed = removalResponse(ui.page);
      await ui.label('Close').tap();
      await submit.waitFor({state: 'hidden'});
      assert.equal((await removed).status(), 200);
      assert.equal(factors(), '');

      // Delay the enroll request until the overlay has closed to exercise a late server result.
      let releaseEnrollment;
      const release = new Promise(resolve => { releaseEnrollment = resolve; });
      const requested = ui.page.waitForRequest(request =>
        new URL(request.url()).pathname === '/auth/v1/factors' && request.method() === 'POST');
      const delayEnrollment = async route => {
        if (route.request().method() === 'POST') await release;
        await route.fallback();
      };
      await ui.page.route('**/auth/v1/factors', delayEnrollment);
      const lateCreated = enrollmentResponse(ui.page);
      const lateRemoved = removalResponse(ui.page);
      try {
        await start.tap();
        await requested;
        await ui.label('Close').tap();
      } finally {
        releaseEnrollment();
      }
      assert.equal((await lateCreated).status(), 200);
      assert.equal((await lateRemoved).status(), 200);
      await ui.page.unroute('**/auth/v1/factors', delayEnrollment);
      assert.equal(factors(), '');

      const ready = enrollmentResponse(ui.page);
      await start.tap();
      const response = await ready;
      assert.equal(response.status(), 200);
      const {totp} = await response.json();
      assert.equal(typeof totp?.secret, 'string');
      const code = ui.page.getByPlaceholder('6-digit code');
      await code.fill('abc123');
      assert.equal(await code.inputValue(), '123');
      assert.ok(await submit.isDisabled());
      await code.fill(currentTotp(totp.secret));
      await submit.tap();
      await ui.text('On · authenticator app').waitFor();
      await submit.waitFor({state: 'hidden'});
      assert.equal(factors(), 'verified');
      await ui.text('Delete account').waitFor();
      await ui.screenshot('business-mfa-after-verification');

      const otherDeviceLogin = await owner.sdk.auth.signInWithPassword({email: owner.email, password: owner.password});
      assert.equal(otherDeviceLogin.error, null, 'Created a separate synthetic session after MFA enrollment');
      const otherDevice = () => ui.text('Sign out of other devices').tap();
      const logoutPath = '/auth/v1/logout';
      const logoutCount = () => ui.requests.filter(request => request.path === logoutPath).length;
      const beforeLogout = logoutCount();
      await answerConfirmation(ui.page, otherDevice, 'Sign out everywhere else?', false);
      assert.equal(logoutCount(), beforeLogout);
      const previousSession = await owner.sdk.auth.refreshSession();
      assert.equal(previousSession.error, null, 'The synthetic other session survives cancellation');
      assert.equal(previousSession.data.user?.id, owner.id);
      const logout = ui.page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === logoutPath && url.searchParams.get('scope') === 'others';
      });
      await answerConfirmation(ui.page, otherDevice, 'Sign out everywhere else?', true);
      assert.ok((await logout).ok());
      await ui.text('Other devices signed out').waitFor();
      const revoked = await owner.sdk.auth.refreshSession();
      assert.ok(revoked.error, 'The synthetic other session cannot refresh after sign-out');

      await answerConfirmation(ui.page, () => ui.text('Delete account').tap(), 'Delete your account?', false);
      assert.ok(!ui.requests.some(request => request.path === '/rest/v1/settings_support_requests' && request.method === 'POST'));
      await answerConfirmation(ui.page, () => start.tap(), 'Turn off two-step verification?', false);
      assert.ok(await start.isChecked());
      assert.equal(factors(), 'verified');
      const disabled = removalResponse(ui.page);
      await answerConfirmation(ui.page, () => start.tap(), 'Turn off two-step verification?', true);
      assert.equal((await disabled).status(), 200);
      await ui.text('Add a second check when you sign in').waitFor();
      assert.equal(factors(), '');
      assert.equal(await start.isChecked(), false);
      await ui.screenshot('business-security-after-confirmations');

      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
      evidence.cases.push({name: 'business-mfa-enrollment-lifecycle', abandonedRemoved: true, lateEnrollmentRemoved: true, verifiedPreserved: true, digitsOnly: true, deleteAccountLabelRendered: true, returnTarget: 'Profile'});
      evidence.cases.push({name: 'business-security-web-confirmations', cancellationPreserved: true, otherSessionRevoked: true, factorDisabledOnConfirm: true, deleteRequestCancelled: true, returnTarget: 'Profile'});
    }));

  pg(fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261012172018_add_settings_support_requests.sql'), 'utf8'));
  pg("notify pgrst, 'reload schema';");
  await scenario('Business Space data export creates one private support request for the selected workspace', () =>
    withPage({}, async ui => {
      await openSecurity(ui, foreignOwner, businesses.foreignName);
      const created = ui.page.waitForResponse(response =>
        new URL(response.url()).pathname === '/rest/v1/settings_support_requests' && response.request().method() === 'POST');
      await ui.text('Download my data').tap();
      assert.equal((await created).status(), 201);
      await ui.text('Data export request received. Support will review your request.').waitFor();
      const {data, error} = await foreignOwner.sdk.from('settings_support_requests').select('user_id,subject,message,status');
      assert.equal(error, null, error?.message);
      assert.deepEqual(data, [{
        user_id: foreignOwner.id,
        subject: 'Business data export request',
        message: `Please review my data export request. Business reference: ${businesses.foreignBusiness}`,
        status: 'open',
      }]);
      const foreign = await owner.sdk.from('settings_support_requests').select('id').eq('user_id', foreignOwner.id);
      assert.equal(foreign.error, null, foreign.error?.message);
      assert.deepEqual(foreign.data, []);
      await ui.text('Back').tap();
      await ui.text('Profile').waitFor();
      evidence.cases.push({name: 'business-private-data-export-request', storedStatus: 'open', selectedWorkspace: true, foreignDenied: true, returnTarget: 'Profile'});
    }));
};
