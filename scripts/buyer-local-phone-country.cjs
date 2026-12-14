const assert = require('node:assert/strict');

module.exports = async function verifyBuyerPhoneCountry({ actors, pg, scenario, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id, mode) values ('${owner.id}', 'buyer') on conflict do nothing;
      update public.profiles set phone_number='+5095550123' where id='${owner.id}';`);
  const contact = () => pg(`select json_build_array(p.phone_number,u.phone,u.raw_user_meta_data->>'phone_country_iso')::text
    from public.profiles p join auth.users u on p.id=u.id where p.id='${owner.id}'`);

  await scenario('Buyer Phone Number searches calling codes and discards the unsaved phone draft on Close', () =>
    withPage({}, async ({ page, text, button, fill, requests, screenshot }) => {
      const savedContact = contact();
      assert.ok(savedContact.includes('+5095550123'));
      await fill('Email', owner.email);
      await fill('Password', owner.password);
      await button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();
      await text('Account & Security').tap();
      await text('Phone Number').tap();
      await page.getByText('Current phone: +5095550123', { exact: false }).waitFor();
      const phoneInput = page.getByPlaceholder('Phone number', { exact: true });
      await phoneInput.fill('8112233');
      await page.getByText(/\+509 ▾$/).tap();
      const search = page.getByPlaceholder('Search country', { exact: true });
      await search.fill(' +63 ');
      await page.getByText(/Philippines$/).waitFor({ timeout: 4500 });
      const picker = page.getByRole('dialog').filter({ hasText: 'Choose country code' });
      const philippines = picker.getByRole('button', { name: 'Philippines +63', exact: true });
      await philippines.waitFor();
      assert.equal(await picker.getByRole('button', { name: 'Haiti +509', exact: true }).count(), 0);
      await search.fill('no-such-country');
      await picker.getByText('No countries found.', { exact: true }).waitFor();
      await screenshot('buyer-phone-country-no-results');
      await page.keyboard.press('Escape');
      await search.waitFor({ state: 'hidden' });
      const haiti = button('Phone country code, Haiti +509');
      await haiti.tap();
      assert.equal(await search.inputValue(), '');
      await search.fill(' JAPAN ');
      await picker.getByRole('button', { name: 'Japan +81', exact: true }).waitFor();
      await button('Close phone country picker').tap();
      await search.waitFor({ state: 'hidden' });
      await haiti.tap();
      assert.equal(await search.inputValue(), '');
      await search.fill('PH');
      await philippines.tap();
      await button('Phone country code, Philippines +63').waitFor();
      assert.equal(await phoneInput.inputValue(), '8112233');

      await button('Close account security sheet').tap();
      await phoneInput.waitFor({ state: 'hidden' });
      await text('Phone Number').tap();
      await haiti.waitFor();
      assert.equal(await phoneInput.inputValue(), '');
      await button('Close account security sheet').tap();
      const returnedSettings = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
      });
      await button('Back to Settings').tap();
      const settingsResponse = await returnedSettings;
      assert.equal(settingsResponse.status(), 200);
      assert.equal(await settingsResponse.finished(), null);
      await page.getByTestId('main-appearance-open').waitFor();
      assert.equal(contact(), savedContact);
      const contactWrites = requests.filter(({ path, method }) =>
        (path.startsWith('/auth/v1/') && !['GET', 'HEAD'].includes(method) && path !== '/auth/v1/token') ||
        ['/rest/v1/rpc/request_account_security_action', '/rest/v1/rpc/update_my_personal_information'].includes(path));
      assert.deepEqual(contactWrites, []);
      evidence.cases.push({ name: 'buyer-phone-country-picker', dialAndCountrySearch: true, searchResetOnCloseAndEscape: true, draftCleared: true, contactUpdates: 0, smsRequests: 0, returnTarget: 'Buyer Settings' });
    }));
};
