const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [web, out] = process.argv.slice(2);
if (!web || !out) throw Error('Pass a local Admin Expo web export and an output directory.');
const requestId = '00000000-0000-4000-8000-000000000801';
const subject = 'Business data export request';
const message = 'Synthetic export intake';
const sample = { id: requestId, subject, message, status: 'open', created_at: '2026-12-17T10:00:00.000Z', email: 'synthetic@example.test' };
const other = { ...sample, id: '00000000-0000-4000-8000-000000000899', subject: 'Unrelated fixture', message: 'Unrelated message' };
const staffId = '00000000-0000-4000-8000-000000000804';
const staffUser = { id: staffId, email: 'support-fixture@example.test', created_at: '2026-01-01T00:00:00Z',
  email_confirmed_at: '2026-01-01T00:00:00Z', aud: 'authenticated', role: 'authenticated',
  app_metadata: { provider: 'email' }, user_metadata: {} };
const originForFixtures = process.env.SUPPORT_FIXTURE_ORIGIN;
if (!originForFixtures) throw Error('Set SUPPORT_FIXTURE_ORIGIN to the configured Admin Supabase origin.');
const server = serve(path.resolve(web));

async function run() {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ] });
  const cases = [];
  const capturedWrites = [];
  const pageErrors = [];
  try {
    for (const permitted of [true, false]) {
      let supportReads = 0;
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      page.setDefaultTimeout(9000);
      page.on('pageerror', cause => pageErrors.push(cause.message));
      await page.routeWebSocket('**/*', socket => socket.close());
      await page.route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
        if (url.origin !== originForFixtures) return route.abort();
        const method = request.method();
        const endpoint = url.pathname;
        const reply = (json, status = 200) => route.fulfill({ status, json, headers: { 'access-control-allow-origin': origin } });
        if (method === 'POST' && endpoint === '/auth/v1/token') {
          assert.equal(request.postDataJSON().email, staffUser.email);
          return reply({ access_token: 'synthetic-admin', refresh_token: 'synthetic-refresh', expires_in: 3600, token_type: 'bearer', user: staffUser });
        }
        if (method === 'GET' && endpoint === '/auth/v1/user') return reply(staffUser);
        if (method === 'GET' && endpoint === '/rest/v1/wantiss_admin_staff') return reply([
          { user_id: staffId, display_name: 'Synthetic Support Staff', role: 'staff', status: 'active', invitation_expires_at: null, invited_at: null },
        ]);
        if (method === 'GET' && endpoint === '/rest/v1/wantiss_admin_permission_grants') return reply([
          { permission_key: 'overview', access_level: 'view', expires_at: null, revoked_at: null },
          ...(permitted ? [{ permission_key: 'support', access_level: 'view', expires_at: null, revoked_at: null }] : []),
        ]);
        if (method === 'GET' && endpoint.startsWith('/rest/v1/')) return reply([]);
        if (method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_admin_dashboard_snapshot') {
          if (request.postDataJSON().p_domain !== 'support') return reply({ items: [] });
          supportReads += 1;
          if (!permitted) return reply({ code: '42501', message: 'Synthetic support access denied' }, 403);
          if (supportReads === 2) return reply({ code: 'PGRST003', message: 'Synthetic transient read failure' }, 503);
          return reply({ items: supportReads === 1 ? [sample] : [other, sample] });
        }
        if (method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_admin_audit_read') return reply([]);
        if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') return reply({ content: [], assets: [] });
        if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) capturedWrites.push({ method, endpoint });
        return route.abort();
      });
      const text = label => page.getByText(label, { exact: true });
      const button = label => page.getByRole('button', { name: label, exact: true });
      await page.goto(origin);
      await page.getByLabel('Work email', { exact: true }).fill(staffUser.email);
      await page.getByLabel('Password', { exact: true }).fill('Synthetic staff password');
      await button('Sign in').click();
      await text('Platform & Overview').waitFor({ timeout: 16000 });
      if (permitted) {
        await text('Open support case').click();
        await text('The support request could not be loaded.').waitFor();
        await button('Try again').click();
        await text(message).waitFor();
        assert(await text(requestId).isVisible());
        assert(await text(subject).isVisible());
        assert.equal(await text(other.message).count(), 0);
        assert.equal(await button('Assign to me').count(), 0);
        assert.equal(await button('Resolve').count(), 0);
        await page.screenshot({ path: path.join(out, 'admin-support-request.png') });
        await button('Close').click();
        await text(message).waitFor({ state: 'hidden' });
        assert(await text('Platform & Overview').isVisible());
        assert.equal(supportReads, 3);
        cases.push({ case: 'Scoped intake card, failed detail, retry, exact request and close to Overview', status: 'PASS', supportReads });
      } else {
        assert.equal(await text('Open support case').count(), 0);
        assert.equal(await text(message).count(), 0);
        assert.equal(supportReads, 1);
        cases.push({ case: 'Staff without support scope sees no support card or message', status: 'PASS', supportReads });
      }
      await page.close();
    }
    assert.deepEqual(capturedWrites, []);
    assert.deepEqual(pageErrors, []);
    fs.writeFileSync(path.join(out, 'admin-support-request-browser.json'), JSON.stringify({
      sourceRevision: process.env.ADMIN_TEST_REVISION, cases, mutationCalls: capturedWrites.length, pageErrors: pageErrors.length,
      backend: 'Synthetic loopback fixture. All external browser requests were intercepted.', requestId,
    }, null, 2) + '\n');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { server.close(); console.error(error); process.exitCode = 1; });
