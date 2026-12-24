const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [root] = process.argv.slice(2);
if (!root) throw new Error('Pass the Admin Expo export.');
const server = serve(root);
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const user = {
  id: '10000000-0000-4000-8000-000000000051', email: 'visual-staff@example.test',
  aud: 'authenticated', role: 'authenticated', email_confirmed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z', user_metadata: {}, app_metadata: { provider: 'email' },
};
const grants = [
  { permission_key: 'overview', access_level: 'view' },
  { permission_key: 'ecosystem', access_level: 'view' },
  { permission_key: 'general.customer_feedback.manage', access_level: 'manage' },
  { permission_key: 'general.promotions.manage', access_level: 'view' },
];
const review = {
  kind: 'review', id: '40000000-0000-4000-8000-000000000001',
  product_id: '40000000-0000-4000-8000-000000000002',
  body: 'Synthetic review for visual verification.', rating: 4,
  seller_rating: null, created_at: '2026-12-18T15:00:00Z',
};

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const { width, height, mode } of [{ width: 320, height: 740, mode: 'dark' }, { width: 430, height: 932, mode: 'light' }]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block' });
      const errors = [];
      const writes = [];
      let reads = 0;
      let releaseFirst;
      const gate = new Promise(resolve => { releaseFirst = resolve; });
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(theme => {
        localStorage.setItem('@wantiss-admin-settings-v1', JSON.stringify({ Appearance: { mode: theme } }));
      }, mode);
      await page.routeWebSocket('**/*', socket => socket.close());
      await page.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
        if (url.origin !== backend) return route.abort();
        const json = (data, status = 200) => route.fulfill({ json: data, status });
        switch (url.pathname) {
        case '/auth/v1/user': return json(user);
        case '/auth/v1/token':
          return json({ access_token: 'synthetic-staff', refresh_token: 'synthetic-refresh', expires_in: 3600, user });
        case '/rest/v1/wantiss_admin_staff':
          return json([{ user_id: user.id, display_name: 'Synthetic staff', role: 'staff', status: 'active' }]);
        case '/rest/v1/wantiss_admin_permission_grants': return json(grants);
        case '/rest/v1/rpc/wantiss_general_feedback_queue':
          reads++;
          if (reads === 1) {
            await gate;
            return json({message: 'Synthetic unavailable read'}, 503);
          }
          return json(reads === 2 ? [review] : []);
        case '/rest/v1/rpc/wantiss_general_voucher_drafts':
        case '/rest/v1/rpc/wantiss_general_promotions':
          return json([]);
        case '/rest/v1/rpc/wantiss_admin_dashboard_snapshot': return json({items: []});
        case '/functions/v1/wantiss-public-content': return json({content: [], assets: []});
        default:
          if (request.method() === 'GET') return json([]);
          if (/save|publish|archive|decide/.test(url.pathname)) writes.push(url.pathname);
          return route.abort();
        }
      });
      try {
        page.setDefaultTimeout(12000);
        const button = name => page.getByRole('button', { name, exact: true });
        await page.goto(origin);
        await page.getByLabel('Work email', { exact: true }).fill(user.email);
        await page.getByLabel('Password', { exact: true }).fill('synthetic-only');
        await button('Sign in').click();
        await page.getByRole('tab', { name: 'Ecosystem', exact: true }).click();
        await page.getByText('General', { exact: true }).filter({ visible: true }).first().click();
        const commerce = page.getByText('General commerce', { exact: true }).locator('..');
        await commerce.getByRole('button', { name: 'Open', exact: true }).click();
        await page.getByText('Voucher drafts', { exact: true }).filter({ visible: true }).first().click();
        await page.getByText('Campaign authoring only. Buyer coupon redemption is not enabled.', { exact: true }).waitFor();
        await page.getByText('No records.', { exact: true }).waitFor();
        await page.getByText('Customer feedback', { exact: true }).filter({ visible: true }).first().click();
        await page.getByLabel('Loading customer feedback', { exact: true }).waitFor();
        releaseFirst();
        const feedbackError = page.getByText('Could not load customer feedback.', { exact: true });
        await feedbackError.waitFor();
        const ink = await feedbackError.evaluate(node => getComputedStyle(node).color);
        assert.equal(ink, mode === 'dark' ? 'rgb(242, 239, 230)' : 'rgb(22, 26, 23)');
        await button('Retry feedback').press('Enter');
        await page.getByText(review.body, { exact: true }).waitFor();
        await button('Refresh feedback').press('Enter');
        await page.getByText('No pending feedback on this page.', { exact: true }).waitFor();
        assert.equal(reads, 3);
        assert.deepEqual(writes, []);
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ viewport: { width, height }, mode, ink, feedbackReads: reads,
          confirmedVoucherEmpty: true, feedback: ['loading', 'failed', 'retry', 'populated', 'empty'], writeCalls: writes.length }));
      } catch (error) {
        console.error(JSON.stringify({ errors, visible: (await page.locator('body').innerText()).slice(0, 1200) }));
        throw error;
      } finally {
        releaseFirst();
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
