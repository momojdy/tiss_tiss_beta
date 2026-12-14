const assert = require('node:assert/strict');

module.exports = async function verifyBuyerLoginDevicesAppearance({ actors, pg, scenario, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer') on conflict do nothing`);

  await scenario('Buyer Account & Security and Login Devices use the manual Main appearance at a narrow viewport', () =>
    withPage({}, async ui => {
      const { page, text, button, fill, requests, screenshot } = ui;
      const viewport = { width: 320, height: 740 };
      await page.setViewportSize(viewport);
      await fill('Email', owner.email);
      await fill('Password', owner.password);
      await button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Settings').tap();

      async function checkSheet(mode) {
        await text('Account & Security').tap();
        await text(owner.email).waitFor();
        const pageColors = await text('Account & Security').evaluate(title => ({
          background: getComputedStyle(title.parentElement.parentElement).backgroundColor,
          header: getComputedStyle(title.parentElement).backgroundColor,
          title: getComputedStyle(title).color,
          titleSize: getComputedStyle(title).fontSize,
        }));
        await text('Login Devices').tap();
        const sheet = page.getByRole('dialog');
        const sheetTitle = sheet.getByText('Login devices', { exact: true });
        const sheetColors = await sheetTitle.evaluate(title => ({
          background: getComputedStyle(title.parentElement.parentElement).backgroundColor,
          title: getComputedStyle(title).color,
          titleSize: getComputedStyle(title).fontSize,
        }));
        await page.getByTestId('main-security-other-sessions').waitFor();
        await screenshot(`buyer-login-devices-${mode}`);
        await button('Close account security sheet').press('Enter');
        await sheet.waitFor({ state: 'hidden' });
        const returned = page.waitForResponse(response => {
          const url = new URL(response.url());
          return url.pathname === '/rest/v1/business_members' && url.searchParams.get('select') === 'businesses(id,vendor_id)';
        });
        await button('Back to Settings').press('Enter');
        const response = await returned;
        assert.equal(response.status(), 200);
        assert.equal(await response.finished(), null);
        await page.getByTestId('main-appearance-open').waitFor();
        return { page: pageColors, sheet: sheetColors };
      }

      async function choose(mode) {
        await page.getByTestId('main-appearance-open').tap();
        await page.getByTestId(`main-appearance-${mode}`).tap();
        const apply = page.getByTestId('main-appearance-save');
        await apply.tap();
        await apply.waitFor({ state: 'hidden' });
      }

      const light = await checkSheet('light');
      assert.deepEqual(light, {
        page: { background: 'rgb(255, 255, 255)', header: 'rgb(255, 255, 255)', title: 'rgb(30, 27, 58)', titleSize: '20px' },
        sheet: { background: 'rgb(255, 255, 255)', title: 'rgb(30, 27, 58)', titleSize: '18px' },
      });
      await choose('dark');
      const dark = await checkSheet('dark');
      assert.deepEqual(dark, {
        page: { background: 'rgb(34, 28, 39)', header: 'rgb(34, 28, 39)', title: 'rgb(245, 239, 246)', titleSize: '20px' },
        sheet: { background: 'rgb(34, 28, 39)', title: 'rgb(245, 239, 246)', titleSize: '18px' },
      });
      await choose('light');
      assert.deepEqual(await checkSheet('restored-light'), light);
      assert.equal(requests.filter(request => request.path === '/auth/v1/logout').length, 0);
      evidence.cases.push({ name: 'buyer-login-devices-appearance', viewport, light, dark, restoredLight: true, keyboardReturn: true, logoutRequests: 0 });
    }));
};
