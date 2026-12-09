const assert = require('node:assert/strict');
const { randomBytes, createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serveCensusExport = require('./serve-census-export.cjs');

const appSupabaseOrigin = 'https://ycbirmgppwavorwudlrv.supabase.co';
const membershipPath = '/rest/v1/business_members';
const creationPath = '/rest/v1/rpc/create_business';

module.exports = async function verifyBusinessSpaceBrowser({ exportRoot, output, base, anonKey, actors, businesses, pg, scenario, report, redact, storage }) {
  const backend = new URL(base);
  assert.equal(backend.origin, base);
  assert.equal(backend.protocol, 'http:');
  assert.equal(backend.hostname, '127.0.0.1');
  assert.ok(backend.port);
  assert.ok(fs.existsSync(path.join(exportRoot, 'index.html')), 'Provide the Consumer web export');
  fs.mkdirSync(output, { recursive: true, mode: 0o700 });
  const server = serveCensusExport(exportRoot);
  const evidence = report.businessBrowser = { viewport: '390×852', cases: [], screenshots: {}, externalRequestsBlocked: 0 };
  let browser;

  try {
    await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).on('error', reject));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const executablePath = process.env.CHROME_BIN ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(file => fs.existsSync(file));
    assert.ok(executablePath, 'Set CHROME_BIN to a Chromium or Chrome executable');
    browser = await chromium.launch({
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking'],
      proxy: { server: origin, bypass: '127.0.0.1' },
    });

    async function withPage({ disconnectMembership = false }, run) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const requests = [], pageErrors = [];
      page.on('pageerror', error => pageErrors.push(redact(error.message)));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin || url.protocol === 'data:') return route.continue();
        const localPath = /^\/(auth|rest)\/v1\//.test(url.pathname) || (storage && url.pathname.startsWith('/storage/v1/'));
        if (url.origin !== appSupabaseOrigin || !localPath) {
          evidence.externalRequestsBlocked++;
          return route.abort();
        }
        const item = { method: request.method(), path: url.pathname };
        const gate = item.path === membershipPath && item.method === 'GET' && url.searchParams.get('select')?.startsWith('role,businesses(');
        if (gate) item.gateMembership = true;
        requests.push(item);
        if (disconnectMembership && gate) {
          item.aborted = true;
          return route.abort('connectionfailed');
        }
        const browserHeaders = request.headers();
        const headers = { apikey: anonKey };
        for (const key of ['accept', 'content-type', 'prefer', 'range']) {
          if (browserHeaders[key]) headers[key] = browserHeaders[key];
        }
        headers.authorization = browserHeaders.authorization && browserHeaders.authorization !== 'Bearer ' + browserHeaders.apikey
          ? browserHeaders.authorization : 'Bearer ' + anonKey;
        const response = await fetch(base + url.pathname + url.search, {
          method: item.method, headers, body: request.postDataBuffer() ?? undefined,
          redirect: 'error', signal: AbortSignal.timeout(12000),
        });
        item.status = response.status;
        const body = Buffer.from(await response.arrayBuffer());
        if (gate && response.ok) item.rows = JSON.parse(body.toString()).length;
        if (item.path === creationPath && !response.ok) item.errorCode = JSON.parse(body.toString()).code;
        const replyHeaders = { 'access-control-allow-origin': origin, 'access-control-expose-headers': 'content-range' };
        for (const key of ['content-type', 'content-range']) {
          if (response.headers.has(key)) replyHeaders[key] = response.headers.get(key);
        }
        await route.fulfill({ status: response.status, headers: replyHeaders, body });
      });
      const button = name => page.getByRole('button', { name, exact: true });
      const text = name => page.getByText(name, { exact: true });
      const fill = (placeholder, value) => page.getByPlaceholder(placeholder, { exact: true }).fill(value);
      async function screenshot(name) {
        const image = await page.screenshot({ path: path.join(output, name + '.png') });
        evidence.screenshots[name + '.png'] = createHash('sha256').update(image).digest('hex');
      }
      try {
        await page.goto(origin, { waitUntil: 'domcontentloaded' });
        await button('Sign in').waitFor({ timeout: 45000 });
        const restoreMembership = () => { disconnectMembership = false; };
        await run({ page, button, text, fill, requests, screenshot, restoreMembership, label: name => page.getByLabel(name, { exact: true }) });
        assert.deepEqual(pageErrors, []);
      } catch (error) {
        evidence.failedRequests = requests;
        throw error;
      } finally {
        await context.close();
      }
    }

    async function signIn({ button, fill }, actor) {
      await button('B&P 2P').tap();
      await fill('Email', actor.email);
      await fill('Password', actor.password);
      await button('Sign in').tap();
    }

    const counts = () => pg('select (select count(*) from public.businesses) as businesses, (select count(*) from public.business_members) as members, (select count(*) from public.business_activity) as activity');
    await scenario('Business Space browser owner retry reaches the existing local workspace with zero creation calls', async () => {
      const before = counts();
      await withPage({ disconnectMembership: true }, async ({ button, text, fill, requests, screenshot, restoreMembership }) => {
        await signIn({ button, fill }, actors.owner);
        await button('Retry').waitFor();
        assert.equal(await button('Overview').count(), 0);
        const failed = requests.filter(item => item.gateMembership);
        assert.ok(failed.length > 0 && failed.every(item => item.aborted));
        assert.ok(!requests.some(item => item.path === creationPath));
        await screenshot('owner-membership-retry');
        restoreMembership();
        await button('Retry').tap();
        await text(businesses.ownerName).waitFor();
        await button('Overview').waitFor();
        await text('1 of 6').waitFor();
        assert.equal(await text(businesses.foreignName).count(), 0);
        assert.deepEqual(requests.filter(item => item.gateMembership && !item.aborted).map(item => [item.status, item.rows]), [[200, 1]]);
        assert.ok(requests.some(item => item.path === '/auth/v1/token' && item.status === 200));
        assert.ok(!requests.some(item => item.path === creationPath));
        await screenshot('owner-workspace-after-retry');
        evidence.cases.push({ name: 'owner-retry', abortedMembershipReads: failed.length, successfulMembershipReads: 1, workspaceCreationRequests: 0, setupProgress: '1 of 6' });
      });
      assert.equal(counts(), before);
    });

    await scenario('Fresh Business Space signup opens onboarding and starts an application without creating a workspace', async () => {
      const before = counts();
      const email = 'census-browser-' + randomBytes(8).toString('hex') + '@example.invalid';
      const password = randomBytes(24).toString('base64url') + '!aA1';
      await withPage({}, async ({ page, button, text, fill, requests, screenshot }) => {
        await text('Register').tap();
        await button('B&P 2P').tap();
        await fill('Full Name', 'Local Census Signup');
        await button('Next').tap();
        await fill('Email', email);
        await fill('Password', password);
        await button('Sign Up').tap();
        await text('Set up your business workspace').waitFor();
        await button('Start business application').waitFor();
        await screenshot('business-signup-onboarding');
        assert.equal(await button('Overview').count(), 0);
        const signup = requests.find(item => item.path === '/auth/v1/signup');
        assert.equal(signup?.status, 200);
        const members = requests.find(item => item.gateMembership);
        assert.equal(members?.rows, 0);
        assert.ok(!requests.some(item => item.path === creationPath));
        await fill('Business name', 'Census Approval Workspace');
        await button('Start business application').tap();
        await text('Application status: Pending review').waitFor();
        await button('Refresh status').tap();
        await text('Application status: Pending review').waitFor();
        await button('Refresh status').click({ trial: true });
        await screenshot('business-application-pending');
        assert.equal(counts(), before);
        evidence.cases.push({ name: 'fresh-business-signup', membershipRows: 0, workspaceCreationRequests: 0, applicationStatus: 'pending' });

        if (storage) {
          const applicationId = pg(`select a.id from public.business_applications a join auth.users u on a.user_id=u.id where u.email='${email}'`);
          assert.match(applicationId, /^[0-9a-f-]{36}$/);
          const review = async (status, note = '') => {
            const { error } = await actors.reviewer.sdk.rpc('wantiss_admin_review_business_application', {
              p_application_id: applicationId, p_status: status, p_review_note: note, p_final_rejection: false,
            });
            assert.equal(error, null, error?.message);
          };
          await review('needs_info', 'Please attach the three requested documents.');
          await button('Refresh status').tap();
          await text('Application status: More information needed').waitFor();
          await text('Please attach the three requested documents.').waitFor();
          const bytes = Buffer.from('%PDF-1.4\n% Synthetic browser document\n%%EOF');
          for (const [type, remaining] of [['business-licence', 2], ['tax-id', 1], ['owner-id', 0]]) {
            const chooser = page.waitForEvent('filechooser');
            await page.getByRole('button', { name: 'Upload', exact: true }).first().tap();
            await (await chooser).setFiles({ name: type + '.pdf', mimeType: 'application/pdf', buffer: bytes });
            await page.getByText(new RegExp(type + '\\.pdf$')).waitFor();
            assert.equal(await button('Upload').count(), remaining);
          }
          await button('Resubmit application').tap();
          await text('Application status: Pending review').waitFor();
          assert.equal(counts(), before);
          const docs = await actors.reviewer.sdk.from('business_application_documents').select('id,status').eq('application_id', applicationId);
          assert.equal(docs.error, null, docs.error?.message);
          assert.equal(docs.data.length, 3);
          for (const doc of docs.data) {
            assert.equal(doc.status, 'pending');
            const { error } = await actors.reviewer.sdk.rpc('wantiss_admin_set_application_document_status', { p_document_id: doc.id, p_status: 'verified' });
            assert.equal(error, null, error?.message);
          }
          await review('approved');
          await button('Refresh status').tap();
          await button('Overview').waitFor();
          await text('Census Approval Workspace').waitFor();
          assert.ok(!requests.some(item => item.path === creationPath));
          assert.deepEqual(counts().split('|').map(Number), before.split('|').map(Number).map((n, i) => n + (i < 2 ? 1 : 0)));
          await screenshot('business-application-approved-workspace');
          evidence.cases.push({ name: 'first-workspace-approved', documentsUploaded: 3, applicationStatus: 'approved', workspaceCreationRequests: 0, ownerWorkspacesCreated: 1 });
        }
      });
      assert.equal(pg(`
        select p.role, m.mode from auth.users u
        join public.profiles p on p.id = u.id
        join public.account_modes m on m.user_id = u.id
        where u.email = '${email}'
      `), 'buyer|business');
    });

    // Seed one private row for each renderer after the empty-workspace checks.
    const { ownerBusiness, foreignBusiness } = businesses;
    for (const id of [ownerBusiness, foreignBusiness]) assert.match(id, /^[a-f0-9-]{36}$/i);
    pg(`
      insert into public.listings (business_id, title, feature)
      values ('${ownerBusiness}', 'Census General Listing', 'stayz');
      insert into public.business_features (business_id, feature, status)
      values ('${foreignBusiness}', 'goodies', 'active');
      insert into public.goodies_products
        (id, business_id, name, price, emoji, stock, is_available, restriction, sort_order, created_at, updated_at, review_status, photo_urls)
      values (gen_random_uuid(), '${foreignBusiness}', 'Census Goodies Product', 12, '🛍️', 1, false, 'none', 0, now(), now(), 'pending', '[]');
    `);
    await scenario('Non-Goodies Listings opens the general panel and closes to the workspace', async () => {
      await withPage({}, async ({ button, text, fill, label, screenshot }) => {
        await signIn({ button, fill }, actors.owner);
        await text(businesses.ownerName).waitFor();
        await button('Listings').tap();
        await text('Census General Listing').waitFor();
        assert.equal(await text('Census Goodies Product').count(), 0);
        await screenshot('general-listings-panel');
        await label('Close').tap();
        await text('Census General Listing').waitFor({ state: 'hidden' });
        await text(businesses.ownerName).waitFor();
      });
      evidence.cases.push({ name: 'general-listings', returnTarget: 'workspace' });
    });

    await scenario('Goodies Listings and Tools Products render the same product with distinct Back targets', async () => {
      await withPage({}, async ({ button, text, fill, screenshot }) => {
        await signIn({ button, fill }, actors.foreignOwner);
        await text(businesses.foreignName).waitFor();
        await button('Listings').tap();
        await text('Census Goodies Product').waitFor();
        assert.equal(await text('Census General Listing').count(), 0);
        await screenshot('goodies-products-from-listings');
        await text('Back').tap();
        await text('Census Goodies Product').waitFor({ state: 'hidden' });
        await text(businesses.foreignName).waitFor();

        await button('Features').tap();
        await text('Self-service restaurant setup').tap();
        await text('Goodies tools').waitFor();
        await text('Products').tap();
        await text('Census Goodies Product').waitFor();
        await screenshot('goodies-products-from-tools');
        await text('Back').tap();
        await text('Census Goodies Product').waitFor({ state: 'hidden' });
        await text('Goodies tools').waitFor();
      });
      evidence.cases.push({ name: 'goodies-products-alias', dockReturnTarget: 'workspace', toolsReturnTarget: 'Goodies tools' });
    });
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
};
