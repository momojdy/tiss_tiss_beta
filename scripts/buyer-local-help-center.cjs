const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = async function verifyBuyerHelpCenter({ actors, pg, scenario, withPage, evidence }) {
  const { owner, foreignOwner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer') on conflict do nothing`);
  pg(readFileSync(join(__dirname, '../supabase/migrations/20261012172018_add_settings_support_requests.sql'), 'utf8'));
  pg("notify pgrst, 'reload schema';");

  await scenario('Buyer Help Center validates required fields and returns to Settings without submitting a draft', () =>
    withPage({}, async ui => {
      const { page, text, button, fill, requests, screenshot } = ui;
      await fill('Email', owner.email);
      await fill('Password', owner.password);
      await button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();
      await text('Help Center').tap();
      await text(owner.email).waitFor();
      const subject = page.getByPlaceholder('What do you need help with?');
      const message = page.getByPlaceholder('Describe the issue…');
      const send = text('Send support request');
      const supportPath = '/rest/v1/settings_support_requests';
      const countSubmissions = () => requests.filter(item => item.path === supportPath && item.method === 'POST').length;
      await subject.fill(' ');
      await message.fill('Isolated Help Center message');
      await send.click();
      await page.getByText('Add a subject and message', { exact: true }).waitFor({ timeout: 5500 });
      assert.equal(countSubmissions(), 0);
      assert.equal(await message.inputValue(), 'Isolated Help Center message');
      await screenshot('buyer-help-center-validation');
      const returned = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
      });
      await button('Back').press('Enter');
      const response = await returned;
      assert.equal(response.status(), 200);
      assert.equal(await response.finished(), null);
      await page.getByTestId('main-appearance-open').waitFor();
      assert.equal(countSubmissions(), 0);
      evidence.cases.push({ name: 'buyer-help-center-validation', validationShown: true, draftRetained: true, writes: 0, returnTarget: 'Buyer Settings' });
    }));

  await scenario('Buyer Help Center keeps a rejected draft and posts one private request only after retry succeeds', () =>
    withPage({}, async ui => {
      const { page, text, button, fill, screenshot } = ui;
      await fill('Email', owner.email);
      await fill('Password', owner.password);
      await button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();
      await text('Help Center').tap();
      await text(owner.email).waitFor();
      const subject = page.getByPlaceholder('What do you need help with?');
      const message = page.getByPlaceholder('Describe the issue…');
      const send = text('Send support request');
      const submission = () => page.waitForResponse(response =>
        new URL(response.url()).pathname === '/rest/v1/settings_support_requests' && response.request().method() === 'POST');
      const readOwn = async () => {
        const { data, error } = await owner.sdk.from('settings_support_requests').select('user_id,email,subject,message,status');
        assert.equal(error, null, error?.message);
        return data;
      };
      await subject.fill(' Isolated Help Center subject ');
      await message.fill(' Isolated Help Center message ');
      pg('revoke insert on public.settings_support_requests from authenticated');
      try {
        const rejected = submission();
        await send.click();
        assert.equal((await rejected).status(), 403);
        await page.getByText('Could not submit request', { exact: true }).waitFor();
        assert.equal(await subject.inputValue(), ' Isolated Help Center subject ');
        assert.equal(await message.inputValue(), ' Isolated Help Center message ');
        assert.deepEqual(await readOwn(), []);
      } finally {
        pg('grant insert on public.settings_support_requests to authenticated');
      }
      const accepted = submission();
      await send.click();
      assert.equal((await accepted).status(), 201);
      await page.getByText('Request sent', { exact: true }).waitFor();
      assert.equal(await subject.inputValue(), '');
      assert.equal(await message.inputValue(), '');
      assert.deepEqual(await readOwn(), [{
        user_id: owner.id, email: owner.email, subject: 'Isolated Help Center subject',
        message: 'Isolated Help Center message', status: 'open',
      }]);
      const foreign = await foreignOwner.sdk.from('settings_support_requests').select('id').eq('user_id', owner.id);
      assert.equal(foreign.error, null, foreign.error?.message);
      assert.deepEqual(foreign.data, []);
      await screenshot('buyer-help-center-sent');
      evidence.cases.push({ name: 'buyer-help-center-private-request', retryConfirmed: true, rowsStored: 1, storedStatus: 'open', foreignDenied: true });
    }));
};
