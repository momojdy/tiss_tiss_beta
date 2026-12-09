const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serveCensusExport = require('./serve-census-export.cjs');

const appSupabaseOrigin = 'https://ycbirmgppwavorwudlrv.supabase.co';
const foundation = '20261024000600_wantiss_admin_cms_security_foundation.sql';
const readMigration = file => fs.readFileSync(path.join(__dirname, '../supabase/migrations', file), 'utf8');
const tabs = ['Overview', 'Operations', 'Ecosystem', 'Content', 'Finance', 'Analytics', 'People'];

function installStaffPolicies(pg) {
  const migration = readMigration(foundation);
  const policies = migration.match(/drop policy if exists wantiss_admin_staff_select[\s\S]+?(?=drop policy if exists wantiss_cms_public_published_select)/)?.[0];
  const grant = migration.match(/grant select on public\.wantiss_admin_staff, public\.wantiss_admin_permission_grants to authenticated;/)?.[0];
  assert.ok(policies && grant, 'Reconcile the Admin staff RLS excerpt with its source migration');
  pg(`
    alter table public.wantiss_admin_staff enable row level security;
    alter table public.wantiss_admin_permission_grants enable row level security;
    revoke all on public.wantiss_admin_staff, public.wantiss_admin_permission_grants from anon, authenticated;
    revoke all on function public.wantiss_has_permission(text,text) from public, anon;
    grant execute on function public.wantiss_has_permission(text,text) to authenticated;
    ${policies}
    ${grant}
  `);
}

async function verify({ exportRoot, output, base, anonKey, actors, pg, scenario, report }) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:[0-9]+$/);
  const { superAdmin, restrictedStaff, suspendedStaff } = actors;
  for (const { id } of Object.values(actors)) assert.match(id, /^[0-9a-f-]{36}$/);
  pg(`
    insert into public.wantiss_admin_staff (user_id, display_name, role, status) values
      ('${superAdmin.id}', 'Census Super Admin', 'super_admin', 'active'),
      ('${restrictedStaff.id}', 'Census Restricted Staff', 'staff', 'active'),
      ('${suspendedStaff.id}', 'Census Suspended Staff', 'staff', 'suspended');
    insert into public.wantiss_admin_permission_grants
      (staff_user_id, permission_key, access_level, expires_at, revoked_at, revoked_by, granted_by, reason) values
      ('${restrictedStaff.id}', 'analytics', 'view', null, null, null, '${superAdmin.id}', 'Local active grant'),
      ('${restrictedStaff.id}', 'finance', 'view', now() - interval '1 day', null, null, '${superAdmin.id}', 'Local expired grant'),
      ('${restrictedStaff.id}', 'people', 'view', null, now(), '${superAdmin.id}', '${superAdmin.id}', 'Local revoked grant');
  `);
  report.scope = 'Admin staff shell in Chromium against isolated GoTrue, PostgREST and PostgreSQL. Optional dashboard domains and installed-device behavior are outside this check.';
  report.staffPolicyMigrationExcerpt = foundation;
  const proof = report.adminBrowser = { viewport: '390×852', cases: [], screenshots: {}, externalRequestsBlocked: 0 };

  await scenario('Restricted staff can read their own grants and use only the live Analytics grant', async () => {
    const { data, error } = await restrictedStaff.sdk.from('wantiss_admin_staff').select('role');
    assert.equal(error, null, error?.message);
    assert.deepEqual(data, [{ role: 'staff' }]);
    const grants = await restrictedStaff.sdk.from('wantiss_admin_permission_grants').select('permission_key');
    assert.equal(grants.error, null, grants.error?.message);
    assert.deepEqual(grants.data.map(row => row.permission_key).sort(), ['analytics', 'finance', 'people']);
    for (const [permission, allowed] of [['analytics', true], ['finance', false], ['people', false], ['overview', false]]) {
      const result = await restrictedStaff.sdk.rpc('wantiss_has_permission', { p_permission: permission });
      assert.equal(result.error, null, result.error?.message);
      assert.equal(result.data, allowed);
    }
  });

  fs.mkdirSync(output, { recursive: true, mode: 0o700 });
  const server = serveCensusExport(exportRoot);
  let browser;
  try {
    await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).on('error', reject));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const executablePath = process.env.CHROME_BIN ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(file => fs.existsSync(file));
    assert.ok(executablePath, 'Set CHROME_BIN to a Chromium or Chrome executable');
    browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking'], proxy: { server: origin, bypass: '127.0.0.1' } });

    async function signIn(actor, name, check) {
      const context = await browser.newContext({ viewport: { width: 390, height: 852 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const page = await context.newPage();
      const requests = [], errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin || url.protocol === 'data:') return route.continue();
        if (url.origin !== appSupabaseOrigin || !/^\/(auth|rest)\/v1\//.test(url.pathname)) {
          proof.externalRequestsBlocked++;
          return route.abort();
        }
        const originalHeaders = request.headers();
        const headers = { apikey: anonKey, authorization: originalHeaders.authorization === 'Bearer ' + originalHeaders.apikey ? 'Bearer ' + anonKey : originalHeaders.authorization || 'Bearer ' + anonKey };
        for (const key of ['accept', 'content-type', 'prefer', 'range']) if (originalHeaders[key]) headers[key] = originalHeaders[key];
        const method = request.method();
        const response = await fetch(base + url.pathname + url.search, { method, headers, body: request.postDataBuffer() ?? undefined, redirect: 'error', signal: AbortSignal.timeout(12000) });
        requests.push({ method, path: url.pathname, status: response.status });
        const replyHeaders = { 'access-control-allow-origin': origin };
        if (response.headers.has('content-type')) replyHeaders['content-type'] = response.headers.get('content-type');
        await route.fulfill({ status: response.status, headers: replyHeaders, body: Buffer.from(await response.arrayBuffer()) });
      });
      try {
        await page.goto(origin, { waitUntil: 'domcontentloaded' });
        const button = label => page.getByRole('button', { name: label, exact: true });
        await button('Sign in').waitFor({ timeout: 45000 });
        await page.getByLabel('Work email', { exact: true }).fill(actor.email);
        await page.getByLabel('Password', { exact: true }).fill(actor.password);
        await button('Sign in').tap();
        await check(page, requests);
        const png = name + '.png';
        const image = await page.screenshot({ path: path.join(output, png) });
        assert.ok(requests.some(request => request.path === '/auth/v1/token' && request.status === 200));
        assert.ok(requests.some(request => request.path === '/rest/v1/wantiss_admin_staff' && request.status === 200));
        assert.deepEqual(errors, []);
        proof.screenshots[png] = createHash('sha256').update(image).digest('hex');
        proof.cases.push({ name, requests });
      } finally {
        await context.close();
      }
    }

    await scenario('Active Super Admin sees all shell tabs and navigates between Overview and Analytics', () => signIn(superAdmin, 'super-admin-overview', async page => {
      await page.getByText('Platform & Overview', { exact: true }).waitFor({ timeout: 25000 });
      assert.deepEqual(await page.getByRole('tab').allTextContents(), tabs);
      await page.getByRole('tab', { name: 'Analytics', exact: true }).tap();
      await page.getByText('Platform & Analytics', { exact: true }).waitFor();
      await page.getByRole('tab', { name: 'Overview', exact: true }).tap();
      await page.getByText('Platform & Overview', { exact: true }).waitFor();
    }));
    await scenario('Active restricted staff starts on Analytics and cannot see ungranted, expired or revoked tabs', () => signIn(restrictedStaff, 'restricted-staff-analytics', async page => {
      await page.getByText('Platform & Analytics', { exact: true }).waitFor({ timeout: 25000 });
      assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Analytics']);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText('Platform & Analytics', { exact: true }).waitFor({ timeout: 25000 });
      assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Analytics']);
    }));
    await scenario('Suspended staff authenticates, signs out and cannot enter the shell', () => signIn(suspendedStaff, 'suspended-staff-denial', async (page, requests) => {
      await page.getByText('Staff access unavailable', { exact: true }).waitFor({ timeout: 25000 });
      assert.equal(await page.getByRole('tab').count(), 0);
      assert.ok(requests.some(request => request.path === '/auth/v1/logout' && request.status === 204));
      assert.ok(!requests.some(request => request.path === '/rest/v1/wantiss_admin_permission_grants'));
    }));
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = { installStaffPolicies, verify };
