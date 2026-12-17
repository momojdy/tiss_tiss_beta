const assert = require('node:assert/strict');

const button = (page, name) => page.getByRole('button', { name, exact: true });

module.exports = async ({ actors, scenario, signIn }) => {
  await scenario('Admin Home Files launches during a button press and rejects an unsupported file without writing artwork', () =>
    signIn(actors.superAdmin, 'home-artwork-file-chooser', async (page, requests) => {
      await page.getByRole('tab', { name: 'Content', exact: true }).tap();
      await button(page, 'Section').tap();
      await button(page, 'Editor').tap();
      await button(page, 'Main page').tap();
      await button(page, 'Home page').tap();
      await button(page, 'Open Home page editor').tap();
      await button(page, 'Manual editor').tap();
      const choose = button(page, 'Choose from Files').first();
      await choose.waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll('[role="button"]')].some(
        item => item.textContent === 'Choose from Files' && item.getAttribute('aria-disabled') !== 'true'));

      let unblock;
      let authIntercepted = false;
      const pendingAuth = new Promise(resolve => { unblock = resolve; });
      await page.route(url => url.pathname === '/auth/v1/user', async route => {
        authIntercepted = true;
        await pendingAuth;
        await route.fallback();
      });
      try {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3500 }), choose.tap()]);
        await chooser.setFiles({ name: 'unsupported.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic file') });
      } finally {
        unblock();
      }
      assert.equal(authIntercepted, true);
      await page.getByText(/^Choose a JPEG, PNG, WebP, or GIF image\./).waitFor();
      assert.ok(!requests.some(row => row.method !== 'GET' && /asset|content_version/.test(row.path)));
    }));
};
