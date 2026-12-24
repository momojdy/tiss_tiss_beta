const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, publishedFile, output] = process.argv.slice(2);
assert(directory && publishedFile && output, 'Provide the Admin web export, isolated SQL readback and output directory');
const published = JSON.parse(fs.readFileSync(publishedFile, 'utf8'));
const key = 'dictionary.account.vendor.generalfulfillment';
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  try {
    const page = await browser.newPage({viewport: {width: 425, height: 880}, hasTouch: true, serviceWorkers: 'block'});
    page.setDefaultTimeout(12000);
    const user = {id: '10000000-0000-4000-8000-000000000051', email: 'fulfillment-editor@example.test',
      aud: 'authenticated', role: 'authenticated', email_confirmed_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z', user_metadata: {}, app_metadata: {provider: 'email'}};
    const errors = [], writes = [], locales = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend) return route.abort();
      const endpoint = url.pathname;
      const json = data => route.fulfill({json: data});
      if (endpoint === '/auth/v1/user') return json(user);
      if (endpoint === '/auth/v1/token') return json({access_token: 'synthetic-admin', refresh_token: 'synthetic-refresh', expires_in: 3600, user});
      if (endpoint === '/rest/v1/wantiss_admin_staff') return json([{user_id: user.id, display_name: 'Synthetic editor', role: 'staff', status: 'active'}]);
      if (endpoint === '/rest/v1/wantiss_admin_permission_grants') return json([
        {permission_key: 'overview', access_level: 'view'}, {permission_key: 'content.manage', access_level: 'edit'},
      ]);
      if (endpoint === '/rest/v1/wantiss_cms_content') {
        const parameter = name => url.searchParams.get(name)?.replace(/^eq\./, '');
        const [contentKey, locale, status] = ['content_key', 'locale', 'status'].map(parameter);
        if (contentKey === key && status === 'published') locales.push(locale);
        const row = status === 'published' && published.find(item => item.content_key === contentKey && item.locale === locale);
        return json(row ? [{...row, id: '60000000-0000-4000-8000-000000000051'}] : []);
      }
      if (endpoint.endsWith('/wantiss_admin_dashboard_snapshot')) return json({items: []});
      if (endpoint === '/functions/v1/wantiss-public-content') return json({content: [], assets: []});
      if (request.method() === 'GET') return json([]);
      if (/save|publish|archive/.test(endpoint)) writes.push(endpoint);
      return route.abort();
    });
    const button = name => page.getByRole('button', {name, exact: true});
    await page.goto(origin);
    await page.getByLabel('Work email', {exact: true}).fill(user.email);
    await page.getByLabel('Password', {exact: true}).fill('synthetic-only');
    await button('Sign in').click();
    await page.getByRole('tab', {name: 'Content', exact: true}).click();
    await button('Section').click();
    await button('Dictionary').click();
    await button('Surface').click();
    await button('Vendor').click();
    await button('Screen').click();
    await button('General fulfillment').click();
    const results = [];
    for (const [menu, storage] of [['fr', 'fr'], ['zh-Hans', 'zh-CN']]) {
      await button('Language').click();
      await button(menu).last().click();
      const row = published.find(record => record.locale === storage && record.content_key === key);
      const label = page.getByText(row.payload.copy_fulfillment_loading, {exact: true}).filter({visible: true}).first();
      await label.scrollIntoViewIfNeeded();
      assert.equal(await label.isVisible(), true);
      const fields = Object.values(row.payload);
      assert.equal(fields.length, 9);
      for (const value of fields) await page.getByText(value, {exact: true}).filter({visible: true}).first().waitFor();
      assert(locales.includes(storage));
      if (storage === 'fr') await page.screenshot({path: path.join(output, 'admin-fulfillment-fr.png')});
      results.push({appLocale: menu, storageLocale: storage, matchedFields: fields.length});
    }
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    const result = {screen: key, rowsFromIsolatedPublication: results, writeCalls: writes.length};
    fs.writeFileSync(path.join(output, 'admin-mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

fs.mkdirSync(output, {recursive: true});
verify().catch(error => {console.error(error); process.exitCode = 1;});
