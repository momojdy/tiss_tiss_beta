const assert = require('node:assert/strict');
const { randomBytes, createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serveCensusExport = require('./serve-census-export.cjs');
const verifyBusinessInbox = require('./business-space-local-inbox.cjs');
const verifyBusinessPreferences = require('./business-space-local-preferences.cjs');
const verifyBusinessReviews = require('./business-space-local-reviews.cjs');
const verifyBusinessSearch = require('./business-space-local-search.cjs');
const verifyBusinessStore = require('./business-space-local-store.cjs');
const verifyBusinessIngredientRequests = require('./business-space-local-ingredient-requests.cjs');
const verifyBusinessBuilders = require('./business-space-local-builders.cjs');
const verifyBusinessWizard = require('./business-space-local-wizard.cjs');
const verifyBusinessModeSwitch = require('./business-space-local-mode-switch.cjs');
const verifyBusinessSwitch = require('./business-space-local-switch.cjs');
const verifyBusinessRange = require('./business-space-local-range.cjs');

const appSupabaseOrigin = 'https://ycbirmgppwavorwudlrv.supabase.co';
const membershipPath = '/rest/v1/business_members';
const creationPath = '/rest/v1/rpc/create_business';

module.exports = async function verifyBusinessSpaceBrowser({ exportRoot, adminRoot, output, base, anonKey, actors, businesses, pg, scenario, report, redact, storage }) {
  const backend = new URL(base);
  assert.equal(backend.origin, base);
  assert.equal(backend.protocol, 'http:');
  assert.equal(backend.hostname, '127.0.0.1');
  assert.ok(backend.port);
  assert.ok(fs.existsSync(path.join(exportRoot, 'index.html')), 'Provide the Consumer web export');
  fs.mkdirSync(output, { recursive: true, mode: 0o700 });
  const server = serveCensusExport(exportRoot);
  const adminServer = adminRoot && serveCensusExport(adminRoot);
  const evidence = report.businessBrowser = { viewport: '390×852', cases: [], screenshots: {}, externalRequestsBlocked: 0 };
  let browser;

  try {
    await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).on('error', reject));
    const origin = 'http://127.0.0.1:' + server.address().port;
    if (adminServer) await new Promise((resolve, reject) => adminServer.listen(0, '127.0.0.1', resolve).on('error', reject));
    const adminOrigin = adminServer && 'http://127.0.0.1:' + adminServer.address().port;
    const executablePath = process.env.CHROME_BIN ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(file => fs.existsSync(file));
    assert.ok(executablePath, 'Set CHROME_BIN to a Chromium or Chrome executable');
    browser = await chromium.launch({
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking'],
      proxy: { server: origin, bypass: '127.0.0.1' },
    });

    async function withPage({ disconnectMembership = false, appOrigin = origin }, run) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const requests = [], pageErrors = [];
      page.on('pageerror', error => pageErrors.push(redact(error.message)));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === appOrigin || url.protocol === 'data:') return route.continue();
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
        if (appOrigin === adminOrigin && item.method === 'GET' && url.pathname.startsWith('/storage/v1/object/sign/') && response.ok) {
          item.documentHash = createHash('sha256').update(body).digest('hex');
        }
        if (gate && response.ok) {
          const memberships = JSON.parse(body.toString());
          item.rows = memberships.length;
          item.workspaceIds = memberships.map(row => row.businesses?.id).filter(Boolean);
        }
        if (item.path === creationPath && !response.ok) item.errorCode = JSON.parse(body.toString()).code;
        const replyHeaders = { 'access-control-allow-origin': appOrigin, 'access-control-expose-headers': 'content-range' };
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
        await page.goto(appOrigin, { waitUntil: 'domcontentloaded' });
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

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-personal-information') {
      await require('./buyer-local-personal-information.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-inbox-unread') {
      await require('./buyer-local-inbox-unread.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-creator-drafts') {
      await require('./buyer-local-creator-drafts.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-wishlist-address') {
      await require('./buyer-local-wishlist-address.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-payouts') {
      await scenario('Business Space Payouts shows unavailable reads and returns without submitting a request', () =>
        withPage({}, async ({ button, fill, text, label, requests, screenshot }) => {
          await signIn({ button, fill }, actors.owner);
          await text(businesses.ownerName).waitFor();
          await button('Payouts').tap();
          await text('Payout summary unavailable.').waitFor();
          await text('Payout ledger unavailable.').waitFor();
          assert.equal(await text('No transactions yet').count(),0);
          await text('Payout history').tap();
          await text('Payout history unavailable.').waitFor();
          assert.equal(await text('No payouts yet').count(),0);
          assert.equal(await button('Request payout').count(),0);
          await screenshot('business-payouts-unavailable');
          await label('Close').tap();
          await text('Payout summary unavailable.').waitFor({ state:'hidden' });
          await text(businesses.ownerName).waitFor();
          assert.equal(requests.filter(request => request.path.endsWith('/rpc/request_payout')).length,0);
          evidence.cases.push({ name:'business-payouts-unavailable', summaryUnavailable:true, ledgerUnavailable:true, historyUnavailable:true, returnedToWorkspace:true, payoutRequests:0 });
        }));
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'business-legacy-orders') {
      await require('./business-space-local-legacy-orders.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'business-overview-counts') {
      await require('./business-space-local-overview-counts.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-addresses') {
      await require('./buyer-local-addresses.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-region-preference') {
      await require('./buyer-local-region-preference.cjs')({ actors, base, anonKey, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-help-center') {
      await require('./buyer-local-help-center.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-login-devices-appearance') {
      await require('./buyer-local-login-devices-appearance.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-notification-save') {
      await require('./buyer-local-notification-save.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-notification-retry') {
      await require('./buyer-local-notification-retry.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-phone-country') {
      await require('./buyer-local-phone-country.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-account-identity') {
      await require('./buyer-local-account-identity.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-login-devices') {
      await require('./buyer-local-login-devices.cjs')({ actors, base, anonKey, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-settings-detail-appearance') {
      await require('./buyer-local-settings-appearance.cjs')({ actors, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'buyer-settings-logout') {
      await require('./buyer-local-logout.cjs')({ actors, base, anonKey, pg, scenario, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-password') {
      await require('./business-space-local-password.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-information-pickers') {
      await require('./business-space-local-information-pickers.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-vendor-qr') {
      await require('./business-space-local-vendor-qr.cjs')({ actors, businesses, base, anonKey, pg, scenario, signIn, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-export-intake') {
      await require('./business-space-local-export.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence, adminOrigin });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-security') {
      await require('./business-space-local-security.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'business-promotions') {
      await require('./business-space-local-promotions.cjs')({ actors, businesses, pg, scenario, signIn, withPage, evidence });
      return;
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

    const signupScenario = adminOrigin
      ? 'Applicant uploads documents, Admin reviews through the drawer and Business Space opens the same approved workspace'
      : 'Fresh Business Space signup opens onboarding and starts an application without creating a workspace';
    await scenario(signupScenario, async () => {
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
          assert.ok(docs.data.every(doc => doc.status === 'pending'));
          if (adminOrigin) {
            const { id } = actors.reviewer;
            pg(`insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason)
              values ('${id}', 'approve.submissions', 'view', '${id}', 'Local approval fixture'),
                ('${id}', 'ecosystem', 'view', '${id}', 'Local business profile read fixture')`);
            await withPage({ appOrigin: adminOrigin }, ui => require('./admin-local-approval-browser.cjs')({
              ...ui, reviewer: actors.reviewer, applicationId, documentBytes: bytes, evidence,
              approvedBusiness: () => pg(`select business_id from public.business_applications where id='${applicationId}' and status='approved'`),
            }));
          } else {
            for (const doc of docs.data) {
              const { error } = await actors.reviewer.sdk.rpc('wantiss_admin_set_application_document_status', { p_document_id: doc.id, p_status: 'verified' });
              assert.equal(error, null, error?.message);
            }
            await review('approved');
          }
          await button('Refresh status').tap();
          await button('Overview').waitFor();
          await text('Census Approval Workspace').waitFor();
          assert.ok(!requests.some(item => item.path === creationPath));
          assert.deepEqual(counts().split('|').map(Number), before.split('|').map(Number).map((n, i) => n + (i < 2 ? 1 : 0)));
          await screenshot('business-application-approved-workspace');
          const workspaceId = pg(`select business_id from public.business_applications where id='${applicationId}'`);
          assert.match(workspaceId, /^[0-9a-f-]{36}$/);
          assert.equal(pg(`select b.id from public.businesses b join public.business_members m on m.business_id=b.id
            join auth.users u on u.id=m.user_id where b.id='${workspaceId}' and u.email='${email}' and m.role='owner' and not b.is_live`), workspaceId);
          if (adminOrigin) {
            assert.equal(evidence.adminApproval.workspaceId, workspaceId);
            const finalMembership = requests.filter(item => item.gateMembership && item.status === 200).at(-1);
            assert.deepEqual(finalMembership?.workspaceIds, [workspaceId]);
            evidence.adminApproval.applicantOpenedWorkspace = true;
          }
          evidence.cases.push({ name: 'first-workspace-approved', documentsUploaded: 3, applicationStatus: 'approved', workspaceCreationRequests: 0, ownerWorkspacesCreated: 1 });
          const registrationStart = requests.length;
          await button('LC').tap();
          await text('Profile').waitFor();
          const workspaceApplication = page.waitForResponse(response => {
            const url = new URL(response.url());
            return url.pathname === '/rest/v1/business_applications' &&
              url.searchParams.get('or')?.includes(`business_id.eq.${workspaceId}`);
          });
          await text('Business registration').tap();
          const registration = await workspaceApplication;
          assert.equal(registration.status(), 200);
          const applications = await registration.json();
          assert.deepEqual(applications.map(({ id, business_id, status }) => ({ id, businessId: business_id, status })),
            [{ id: applicationId, businessId: workspaceId, status: 'approved' }]);
          await text('Application status: Approved').waitFor();
          for (const name of ['business-licence.pdf', 'tax-id.pdf', 'owner-id.pdf']) {
            const doc = page.getByText(new RegExp(name.replace('.', '\\.') + '$'));
            await doc.waitFor();
            await doc.locator('xpath=../..').getByText('Verified', { exact: true }).waitFor();
          }
          assert.equal(await button('Start business application').count(), 0);
          assert.equal(await button('Upload').count(), 0);
          await screenshot('business-registration-approved-application');
          await text('Back').tap();
          await text('Profile').waitFor();
          assert.ok(!requests.slice(registrationStart).some(({ path, method }) => method === 'POST' &&
            [creationPath, '/rest/v1/rpc/submit_business_application', '/rest/v1/rpc/resubmit_business_application'].includes(path)));
          assert.equal(pg(`select count(*) from public.business_applications a join auth.users u on a.user_id=u.id where u.email='${email}'`), '1');
          assert.deepEqual(counts().split('|').map(Number), before.split('|').map(Number).map((n, i) => n + (i < 2 ? 1 : 0)));
          evidence.cases.push({ name: 'business-registration-approved-workspace', documentsVerified: 3, sameApplication: true, returnTarget: 'Profile', additionalApplications: 0, additionalWorkspaces: 0 });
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
    await scenario('Business Space notifications respect workspace scope and open the linked Goodies product', async () => {
      const noticeId = '70000000-0000-4000-8000-000000000011';
      const foreignNoticeId = '70000000-0000-4000-8000-000000000012';
      const productId = pg(`select id from public.goodies_products where business_id='${foreignBusiness}' and name='Census Goodies Product'`);
      assert.match(productId, /^[a-f0-9-]{36}$/i);
      pg(`
        insert into public.goodies_products
          (id, business_id, name, price, emoji, stock, is_available, restriction, sort_order, created_at, updated_at, review_status, photo_urls)
        values (gen_random_uuid(), '${foreignBusiness}', 'Census Other Goodies Product', 17, '🛍️', 2, false, 'none', 0, now(), now(), 'pending', '[]');
        insert into public.notifications(id,user_id,title,body,notification_type,feature_name,destination,metadata)
        values ('${noticeId}', '${actors.foreignOwner.id}', 'Census owned product review', 'Ready to review', 'goodies_vendor_product_review', 'Goodies', 'business_goodies_products', jsonb_build_object('business_id','${foreignBusiness}','product_id','${productId}')),
          ('${foreignNoticeId}', '${actors.owner.id}', 'Census foreign recipient notice', 'Private recipient', 'goodies_vendor_product_review', 'Goodies', 'business_goodies_products', jsonb_build_object('business_id','${foreignBusiness}','product_id','${productId}')),
          ('70000000-0000-4000-8000-000000000013', '${actors.foreignOwner.id}', 'Census other workspace notice', 'Private workspace', 'goodies_vendor_product_review', 'Goodies', 'business_goodies_products', jsonb_build_object('business_id','${ownerBusiness}'));
      `);
      const foreign = await actors.foreignOwner.sdk.from('notifications').select('id').eq('id', foreignNoticeId);
      assert.equal(foreign.error, null, foreign.error?.message);
      assert.deepEqual(foreign.data, []);

      await withPage({}, async ({ button, text, fill, label, requests, screenshot }) => {
        await signIn({ button, fill }, actors.foreignOwner);
        await text(businesses.foreignName).waitFor();
        await label('Notifications').tap();
        // The workspace's Recent activity feed can show the same title beneath the Notifications page.
        const inbox = text('Notifications').locator('xpath=../../..');
        const notice = inbox.getByText('Census owned product review', { exact: true });
        await notice.waitFor();
        assert.equal(await inbox.getByText('Census foreign recipient notice', { exact: true }).count(), 0);
        assert.equal(await inbox.getByText('Census other workspace notice', { exact: true }).count(), 0);
        await screenshot('business-notice-owned-list');
        await notice.tap();
        await text('Census Goodies Product').waitFor();
        assert.equal(await text('Census Other Goodies Product').count(), 0, 'A product review notification must focus its original product.');
        assert.equal(pg(`select read from public.notifications where id='${noticeId}'`), 'true');
        assert.ok(requests.some(item => item.path === '/rest/v1/notifications' && item.method === 'PATCH' && item.status === 204));
        await screenshot('business-notice-goodies-product');
        await text('Back').tap();
        await notice.waitFor();
        await screenshot('business-notice-goodies-return');
        await text('Back').tap();
        await text(businesses.foreignName).waitFor();
      });

      await withPage({}, async ({ button, text, fill, label, screenshot }) => {
        await signIn({ button, fill }, actors.owner);
        await text(businesses.ownerName).waitFor();
        await label('Notifications').tap();
        await text('No notifications yet').waitFor();
        assert.equal(await text('Census foreign recipient notice').count(), 0);
        await screenshot('business-notice-empty');
      });
      evidence.cases.push({ name: 'business-goodies-product-notice', workspaceScoped: true, recipientScoped: true, sameProduct: true, returnTarget: 'Notifications' });
    });
    await verifyBusinessInbox({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessReviews({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessSearch({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessStore({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessIngredientRequests({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessBuilders({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessWizard({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessPreferences({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessModeSwitch({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessSwitch({ actors, businesses, pg, scenario, signIn, withPage, evidence });
    await verifyBusinessRange({ actors, businesses, scenario, signIn, withPage, evidence });
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (adminServer?.listening) {
      adminServer.closeAllConnections();
      await new Promise(resolve => adminServer.close(resolve));
    }
  }
};
