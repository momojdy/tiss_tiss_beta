const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serveCensusExport = require('./serve-census-export.cjs');
const { installCmsReads, verifyContent } = require('./admin-local-content-browser.cjs');
const { installRestrictionReads, verifyPeople } = require('./admin-local-people-browser.cjs');
const verifyAdminCustomers = require('./admin-local-customers.cjs');
const { installBranding, verifyBranding } = require('./admin-local-branding-browser.cjs');
const { installIngredientReads, verifyIngredientRequests } = require('./admin-local-ingredient-requests.cjs');
const { installProductNoticeReads, verifyProductNotice } = require('./admin-local-product-notice.cjs');

const appSupabaseOrigin = 'https://ycbirmgppwavorwudlrv.supabase.co';
const foundation = '20261024000600_wantiss_admin_cms_security_foundation.sql';
const dashboardMigration = '20261101073830_business_application_business_link_and_verification_state.sql';
const applicationMigration = '20261010101709_business_access_and_auth_hardening.sql';
const documentMigration = '20261025124925_require_verified_business_application_documents.sql';
const financeMigration = '20261024113225_financial_adjustment_and_refund_requests.sql';
const readMigration = file => fs.readFileSync(path.join(__dirname, '../supabase/migrations', file), 'utf8');
const tabs = ['Overview', 'Operations', 'Ecosystem', 'Content', 'Finance', 'Analytics', 'People'];
const snapshotPath = '/rest/v1/rpc/wantiss_admin_dashboard_snapshot';
const searchPlaceholder = 'Applications, payments, services, staff, content…';
const textAt = (page, text) => page.getByText(text, { exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const directory = page => textAt(page, 'Ecosystem Services');
const businessName = 'Census Private Business';
const linkedBusiness = '10000000-0000-4000-8000-000000000001';
const otherBusiness = '10000000-0000-4000-8000-000000000002';
const linkedApplication = '20000000-0000-4000-8000-000000000001';
const otherApplication = '20000000-0000-4000-8000-000000000002';
const originalName = 'Census Original Business Name';
const serviceTransaction = '30000000-0000-4000-8000-000000000001';

function installStaffReads(pg) {
  const migration = readMigration(foundation);
  const policies = migration.match(/drop policy if exists wantiss_admin_staff_select[\s\S]+?(?=drop policy if exists wantiss_cms_public_published_select)/)?.[0];
  const grant = migration.match(/grant select on public\.wantiss_admin_staff, public\.wantiss_admin_permission_grants to authenticated;/)?.[0];
  assert.ok(policies && grant, 'Reconcile the Admin staff RLS excerpt with its source migration');
  const snapshot = readMigration(dashboardMigration).match(/CREATE OR REPLACE FUNCTION public\.wantiss_admin_dashboard_snapshot\(p_domain text\)[\s\S]+?end \$function\$;/)?.[0];
  assert.ok(snapshot, 'Reconcile the Admin dashboard RPC excerpt with its source migration');
  pg(`
    alter table public.wantiss_admin_staff enable row level security;
    alter table public.wantiss_admin_permission_grants enable row level security;
    revoke all on public.wantiss_admin_staff, public.wantiss_admin_permission_grants from anon, authenticated;
    revoke all on function public.wantiss_has_permission(text,text) from public, anon;
    grant execute on function public.wantiss_has_permission(text,text) to authenticated;
    ${policies}
    ${grant}
    ${snapshot}
    revoke all on function public.wantiss_admin_dashboard_snapshot(text) from public, anon;
    grant execute on function public.wantiss_admin_dashboard_snapshot(text) to authenticated;
  `);
}

function installStaffPolicies(pg, adminRepo) {
  const applications = readMigration(applicationMigration).match(/create table if not exists public\.business_applications\s*\([\s\S]+?\n\);/)?.[0];
  const applicationRead = readMigration(applicationMigration).match(/create policy "Users can view own business applications"[\s\S]+?;/)?.[0];
  const documents = readMigration(documentMigration).match(/create table if not exists public\.business_application_documents[\s\S]+?(?=drop policy if exists "Applicants submit own)/)?.[0];
  const finance = readMigration(financeMigration).split('create or replace function public.wantiss_admin_request_financial_adjustment')[0];
  assert.ok(applications && applicationRead && documents, 'Reconcile the application and document read excerpts');
  pg(`
    ${applications}
    alter table public.business_applications add column business_id uuid references public.businesses(id) on delete set null;
    alter table public.business_applications add column final_rejection boolean not null default false;
    alter table public.business_applications enable row level security;
    ${applicationRead}
    grant select on public.business_applications to authenticated;
    ${documents}
    grant select on public.business_application_documents to authenticated;
    ${finance}
  `);
  installStaffReads(pg);
  installCmsReads(pg);
  installRestrictionReads(pg);
  installIngredientReads(pg);
  installProductNoticeReads(pg);
  if (adminRepo) installBranding(pg, adminRepo);
}

async function verify({ exportRoot, output, base, anonKey, actors, anonymous, adminRepo, pg, scenario, report }) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:[0-9]+$/);
  const { superAdmin, restrictedStaff, suspendedStaff, ecosystemStaff, financeStaff } = actors;
  for (const { id } of Object.values(actors)) assert.match(id, /^[0-9a-f-]{36}$/);
  pg(`
    insert into public.wantiss_admin_staff (user_id, display_name, role, status) values
      ('${superAdmin.id}', 'Census Super Admin', 'super_admin', 'active'),
      ('${restrictedStaff.id}', 'Census Restricted Staff', 'staff', 'active'),
      ('${suspendedStaff.id}', 'Census Suspended Staff', 'staff', 'suspended'),
      ('${ecosystemStaff.id}', 'Census Ecosystem Staff', 'staff', 'active'),
      ('${financeStaff.id}', 'Census Finance Staff', 'staff', 'active');
    insert into public.wantiss_admin_permission_grants
      (staff_user_id, permission_key, access_level, expires_at, revoked_at, revoked_by, granted_by, reason) values
      ('${restrictedStaff.id}', 'analytics', 'view', null, null, null, '${superAdmin.id}', 'Local active grant'),
      ('${restrictedStaff.id}', 'finance', 'view', now() - interval '1 day', null, null, '${superAdmin.id}', 'Local expired grant'),
      ('${restrictedStaff.id}', 'people', 'view', null, now(), '${superAdmin.id}', '${superAdmin.id}', 'Local revoked grant'),
      ('${ecosystemStaff.id}', 'ecosystem', 'view', null, null, null, '${superAdmin.id}', 'Local directory view grant'),
      ('${financeStaff.id}', 'finance', 'view', null, null, null, '${superAdmin.id}', 'Local Finance view grant');
    insert into public.businesses(id, name, verification, city) values
      ('${linkedBusiness}', '${businessName}', 'verified', 'Census North'),
      ('${otherBusiness}', '${businessName}', 'verified', 'Census South');
    insert into public.business_applications(id, user_id, business_id, business_name) values
      ('${linkedApplication}', '${restrictedStaff.id}', '${linkedBusiness}', '${originalName}'),
      ('${otherApplication}', '${restrictedStaff.id}', '${otherBusiness}', '${businessName}');
    insert into public.business_application_documents(application_id, document_type, storage_path, status)
    values ('${linkedApplication}', 'business_licence', '${linkedApplication}/business_licence/synthetic.pdf', 'verified');
    insert into public.wallet_transactions(id, user_id, feature_name, description, amount, status, metadata) values
      ('${serviceTransaction}', '${restrictedStaff.id}', 'Arts & Lits', 'Census Arts receipt', 20, 'completed', '{}'),
      ('30000000-0000-4000-8000-000000000002', '${restrictedStaff.id}', 'Stayz', 'Census Stays receipt', 15, 'completed', '{}'),
      ('30000000-0000-4000-8000-000000000003', '${restrictedStaff.id}', 'Unmapped Census Service', 'Unknown service fixture', 8, 'completed', '{}');
    insert into public.wantiss_admin_refund_requests(transaction_id, target_user_id, amount, reason, created_by)
    values ('${serviceTransaction}', '${restrictedStaff.id}', 5, 'Synthetic private test', '${superAdmin.id}');
  `);
  report.scope = 'Admin staff shell, service routes, Business Records, Operations reads, Finance navigation, Content Studio and People in Chromium against isolated GoTrue, PostgREST and PostgreSQL.';
  report.staffPolicyMigrationExcerpt = foundation;
  report.ecosystemSnapshotMigrationExcerpt = dashboardMigration;
  report.operationSchemaExcerpts = [applicationMigration, documentMigration];
  report.financeSchemaExcerpt = financeMigration;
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

  await scenario('Ecosystem view grants permit the actual directory snapshot and do not grant adjacent domains', async () => {
    const snapshot = (actor, domain) => actor.sdk.rpc('wantiss_admin_dashboard_snapshot', { p_domain: domain });
    const permitted = await snapshot(ecosystemStaff, 'ecosystem');
    assert.equal(permitted.error, null, permitted.error?.message);
    assert.deepEqual(permitted.data.items.map(row => ({ name: row.name, live: row.is_live })), [{ name: businessName, live: false }, { name: businessName, live: false }]);
    for (const [actor, domain] of [[ecosystemStaff, 'finance'], [ecosystemStaff, 'operations'], [restrictedStaff, 'ecosystem']]) {
      assert.equal((await snapshot(actor, domain)).error?.code, '42501');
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
      page.setDefaultTimeout(10000);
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
        const requestRecord = { method, path: url.pathname, status: response.status };
        if (url.pathname === snapshotPath) requestRecord.domain = request.postDataJSON()?.p_domain;
        requests.push(requestRecord);
        const replyHeaders = { 'access-control-allow-origin': origin };
        if (response.headers.has('content-type')) replyHeaders['content-type'] = response.headers.get('content-type');
        await route.fulfill({ status: response.status, headers: replyHeaders, body: Buffer.from(await response.arrayBuffer()) });
      });
      async function capture(label) {
        const png = label + '.png';
        const image = await page.screenshot({ path: path.join(output, png) });
        proof.screenshots[png] = createHash('sha256').update(image).digest('hex');
      }
      try {
        await page.goto(origin, { waitUntil: 'domcontentloaded' });
        await button(page, 'Sign in').waitFor({ timeout: 45000 });
        await page.getByLabel('Work email', { exact: true }).fill(actor.email);
        await page.getByLabel('Password', { exact: true }).fill(actor.password);
        await button(page, 'Sign in').tap();
        await check(page, requests, capture);
        await capture(name);
        assert.ok(requests.some(request => request.path === '/auth/v1/token' && request.status === 200));
        assert.ok(requests.some(request => request.path === '/rest/v1/wantiss_admin_staff' && request.status === 200));
        assert.deepEqual(errors, []);
        proof.cases.push({ name, requests });
      } finally {
        await context.close();
      }
    }

    if (process.env.WANTISS_BROWSER_CENSUS === 'admin-money-requests') {
      await require('./admin-local-money-requests.cjs')({ actors, anonymous, pg, scenario, signIn, proof });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'admin-wallet-controls') {
      await require('./admin-local-wallet-controls.cjs')({ actors, pg, scenario, signIn });
      return;
    }
    if (process.env.WANTISS_BROWSER_CENSUS === 'admin-home-artwork') {
      await require('./admin-local-home-artwork.cjs')({ actors, scenario, signIn });
      return;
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

    await scenario('Ecosystem-only staff cannot find Konsoliss operations in search and can leave a denied route', () => signIn(ecosystemStaff, 'ecosystem-role-boundaries', async (page, _requests, capture) => {
      await directory(page).waitFor({ timeout: 25000 });
      assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Ecosystem']);
      assert.equal(await textAt(page, 'Konsoliss').count(), 0);
      assert.equal(await button(page, '+ Propose service').count(), 0);
      assert.equal(await button(page, 'Export').count(), 0);

      await textAt(page, 'Stays').tap();
      await textAt(page, 'Ecosystem / Stays').waitFor();
      await textAt(page, 'Transactions matched').tap();
      await textAt(page, 'No access').waitFor();
      await capture('ecosystem-finance-denied');
      await button(page, /Go to (Overview|Ecosystem)$/).tap();
      const canRecover = await directory(page).waitFor({ timeout: 1500 }).then(() => true, () => false);
      if (!canRecover) await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      await directory(page).waitFor();

      await button(page, 'Search').tap();
      await page.getByPlaceholder(searchPlaceholder, { exact: true }).fill('Konsoliss');
      await textAt(page, 'Konsoliss').or(textAt(page, 'No live results for “Konsoliss”.')).waitFor();
      const hiddenFromSearch = await textAt(page, 'Konsoliss').count() === 0;
      assert.deepEqual({ canRecover, hiddenFromSearch }, { canRecover: true, hiddenFromSearch: true });
      await textAt(page, 'No live results for “Konsoliss”.').waitFor();
    }));

    await scenario('Grid, Table and global search open the same Stays hub, and hub and workspace return to Ecosystem', () => signIn(superAdmin, 'service-directory-aliases', async (page, requests, capture) => {
      await textAt(page, 'Platform & Overview').waitFor({ timeout: 25000 });
      await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      await directory(page).waitFor();
      await button(page, 'Business records · 2').waitFor();
      assert.ok(requests.some(row => row.path === snapshotPath && row.domain === 'ecosystem' && row.status === 200));
      const staysHub = () => textAt(page, 'Ecosystem / Stays').waitFor();
      const selectService = service => textAt(page, service).tap();

      const directorySearch = page.getByLabel('Search services', { exact: true });
      await directorySearch.fill('Stays');
      await selectService('Stays');
      await staysHub();
      await capture('stays-service-hub');
      await button(page, 'Back').tap();
      await directory(page).waitFor();
      assert.equal(await directorySearch.inputValue(), 'Stays');

      await button(page, 'Table').tap();
      await selectService('Stays');
      await staysHub();
      await textAt(page, 'Bookings').tap();
      await textAt(page, 'Stays · Workspace').waitFor();
      const search = page.getByLabel('Search bookings', { exact: true });
      await search.fill('census');
      await textAt(page, 'No records match this search or filter').waitFor();
      await button(page, 'Clear').tap();
      await textAt(page, 'No records yet for this module').waitFor();
      await capture('stays-bookings-workspace');
      await button(page, 'Ecosystem').tap();
      await directory(page).waitFor();

      await button(page, 'Search').tap();
      await page.getByPlaceholder(searchPlaceholder, { exact: true }).fill('Stays');
      const searchResult = page.getByRole('button', { name: /^Stays Hourly and overnight$/ });
      await searchResult.waitFor();
      await capture('stays-search-result');
      await searchResult.tap();
      await staysHub();
      await button(page, 'Back').tap();
      await directory(page).waitFor();
      await button(page, 'Grid').tap();
      await directorySearch.fill('');
    }));

    await scenario('Potssy, Goodies and Konsoliss modules open their dedicated workspaces', () => signIn(superAdmin, 'dedicated-workspaces', async (page, _requests, capture) => {
      await textAt(page, 'Platform & Overview').waitFor({ timeout: 25000 });
      await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      await directory(page).waitFor();
      await textAt(page, 'Potssy').tap();
      await textAt(page, 'Ecosystem / Potssy').waitFor();
      await textAt(page, 'Campaign approvals').tap();
      await textAt(page, 'Potssy Campaign approvals').waitFor();
      await textAt(page, 'Production workflow unavailable').waitFor();
      await capture('potssy-campaign-approvals');
      await button(page, 'Ecosystem').tap();
      await directory(page).waitFor();
      await textAt(page, 'Goodies').tap();
      await textAt(page, 'Ecosystem / Goodies').waitFor();
      await button(page, 'Overview').tap();
      await textAt(page, 'Goodies Admin').waitFor();
      await capture('goodies-dedicated-overview');
      await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      await directory(page).waitFor();

      await button(page, 'Search').tap();
      await page.getByPlaceholder(searchPlaceholder, { exact: true }).fill('Konsoliss');
      await page.getByRole('button', { name: /^Konsoliss Container shipping$/ }).tap();
      await textAt(page, 'Ecosystem / Konsoliss').waitFor();
      await button(page, 'Overview').tap();
      await textAt(page, 'Konsoliss Operations').waitFor();
      await capture('konsoliss-dedicated-overview');
      await button(page, 'Back to hub').tap();
      await textAt(page, 'Ecosystem / Konsoliss').waitFor();
      await button(page, 'Back').tap();
      await directory(page).waitFor();
    }));

    await scenario('Business details and Operations show the exact linked application despite duplicate business names', () => signIn(superAdmin, 'business-record-operations-link', async (page, requests, capture) => {
      await textAt(page, 'Platform & Overview').waitFor({ timeout: 25000 });
      await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
      const openRecords = () => button(page, 'Business records · 2').tap();
      await openRecords();
      const north = page.getByRole('button', { name: /^Census Private Business Census North/ });
      await north.tap();
      await textAt(page, linkedBusiness).waitFor();
      const operationsReads = requests.filter(row => row.path === snapshotPath && row.domain === 'operations');
      assert.ok(operationsReads.some(row => row.status === 200), JSON.stringify(operationsReads));
      await capture('business-details-linked-history');
      const history = { linked: await textAt(page, linkedApplication).count(), unrelated: await textAt(page, otherApplication).count() };
      await button(page, 'Ecosystem').tap();
      await directory(page).waitFor();
      await openRecords();
      const reopenedList = await north.waitFor({ timeout: 1500 }).then(() => true, () => false);
      assert.deepEqual({ ...history, reopenedList }, { linked: 1, unrelated: 0, reopenedList: true });

      await north.tap();
      await textAt(page, linkedApplication).tap();
      await textAt(page, 'Operations Queue').waitFor();
      assert.equal(await page.getByLabel('Search business, reviewer, service', { exact: true }).inputValue(), linkedApplication);
      await textAt(page, originalName).tap();
      await textAt(page, 'Server-submitted documents').waitFor();
      await button(page, 'View file').waitFor();
      assert.equal(await textAt(page, otherApplication).count(), 0);
      await capture('operations-linked-application-drawer');
      await button(page, 'Approve').tap();
      await textAt(page, 'Cannot approve yet').waitFor();
      assert.ok(!requests.some(row => row.path.endsWith('/wantiss_admin_review_business_application')));
    }));

    await scenario('Finance and Analytics open the correct registered service, with one shared transaction and refund drawer', () => signIn(superAdmin, 'finance-analytics-service-aliases', async (page, requests, capture) => {
      await textAt(page, 'Platform & Overview').waitFor({ timeout: 25000 });
      const tab = name => page.getByRole('tab', { name, exact: true });
      await tab('Finance').tap();
      await textAt(page, serviceTransaction).tap();
      await button(page, 'Close').waitFor();
      await textAt(page, 'A refund request for $5 is pending.').waitFor();
      assert.equal(await button(page, 'Refund').count(), 0);
      assert.equal(await button(page, 'Review refund request').count(), 0);
      await capture('finance-transaction-drawer');
      await button(page, 'Open related service').tap();
      await textAt(page, 'Ecosystem / Arts & Litts').waitFor();
      await button(page, 'Back').tap();
      await directory(page).waitFor();

      await tab('Finance').tap();
      await button(page, 'Financial area').tap();
      await page.getByRole('button', { name: 'Refunds', exact: true }).first().tap();
      await textAt(page, 'Refund requests and outcomes').waitFor();
      await page.getByText('Requested $5 of $20', { exact: true }).tap();
      await textAt(page, 'A refund request for $5 is pending.').waitFor();
      await capture('finance-refund-drawer');
      await button(page, 'Close').tap();

      await tab('Analytics').tap();
      await textAt(page, 'By service (same dataset)').waitFor();
      const rows = label => textAt(page, label).last();
      await rows('Unmapped Census Service').tap();
      await textAt(page, 'Platform & Analytics').waitFor();
      await rows('Stayz').tap();
      await textAt(page, 'Ecosystem / Stays').waitFor();
      assert.ok(requests.some(row => row.path === snapshotPath && row.domain === 'finance' && row.status === 200));
      assert.ok(!requests.some(row => row.path.includes('request_refund') || row.path.includes('review_financial_action')));
    }));

    await scenario('Finance-only staff can view the transaction but have no related service or refund action', () => signIn(financeStaff, 'finance-view-only', async page => {
      await textAt(page, 'Money & Transactions').waitFor({ timeout: 25000 });
      assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Finance']);
      await textAt(page, serviceTransaction).tap();
      await textAt(page, 'A refund request for $5 is pending.').waitFor();
      assert.equal(await button(page, 'Open related service').count(), 0);
      assert.equal(await button(page, 'Refund').count(), 0);
    }));

    await verifyContent({ actors, pg, scenario, signIn });
    await verifyPeople({ actors, pg, scenario, signIn, linkedBusiness, otherBusiness, originalName });
    await verifyAdminCustomers({ actors, anonymous, pg, scenario, signIn });
    await scenario('People Requests exposes its current empty state', () => signIn(superAdmin, 'people-drawer-availability', async (page, requests, capture) => {
      await page.getByRole('tab', { name: 'People', exact: true }).tap();
      await button(page, 'People section').tap();
      await button(page, 'Requests').tap();
      await textAt(page, 'No requests are waiting.').waitFor();
      assert.equal(await button(page, 'Close').count(), 0);
      await capture('people-drawer-requests');
      assert.ok(requests.some(row => row.path === '/rest/v1/wantiss_admin_permission_grants' && row.status === 200));
      assert.ok(requests.some(row => row.path === snapshotPath && row.domain === 'people' && row.status === 200));
    }));

    await scenario('Finance-only staff can open the relevant sections and return to the real transaction list', () => signIn(financeStaff, 'finance-drawer-availability', async (page, requests, capture) => {
      await textAt(page, 'Money & Transactions').waitFor();
      for (const [section, title] of [['Settlements', 'Settlements'], ['Payouts', 'Payouts'], ['Reconciliation', 'Reconciliation exceptions']]) {
        await button(page, 'Financial area').tap();
        await button(page, section).tap();
        const heading = textAt(page, title).last();
        await heading.waitFor();
        const rows = await heading.evaluate(element => element.parentElement?.parentElement?.querySelectorAll('[role="button"]').length);
        assert.equal(rows, 0);
        await capture(`finance-drawer-${section.toLowerCase()}`);
      }
      await button(page, 'Financial area').tap();
      await button(page, 'Transactions').tap();
      await textAt(page, serviceTransaction).waitFor();
      assert.ok(requests.some(row => row.path === snapshotPath && row.domain === 'finance' && row.status === 200));
    }));
    if (adminRepo) await verifyBranding({ actors, anonymous, pg, report, scenario, signIn });
    await verifyIngredientRequests({ actors, anonymous, pg, scenario, signIn, linkedBusiness });
    await verifyProductNotice({ actors, anonymous, pg, scenario, signIn, linkedBusiness });
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = { installStaffPolicies, installStaffReads, verify };
