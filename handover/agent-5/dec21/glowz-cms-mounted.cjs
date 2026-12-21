const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('../../agent-3/scripts/fixture.cjs');

const [consumer, admin, publishedFile, output] = process.argv.slice(2);
assert(consumer && admin && publishedFile && output, 'Pass both web exports, the isolated public CMS readback and an output directory');
const published = JSON.parse(fs.readFileSync(publishedFile, 'utf8'));
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const exploreKey = 'dictionary.account.glowz.explore';
const bookingsKey = 'dictionary.account.glowz.bookings';
const result = { buyer: [], admin: [], source: 'Published fixture rows read from disposable PostgreSQL. Browser Auth is synthetic.' };
const rows = locale => published.filter(row => row.locale === locale);
const payload = (locale, key) => rows(locale).find(row => row.content_key === key).payload;

async function withSite(directory, exercise) {
  const server = serve(path.resolve(directory));
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  try {
    await exercise('http://127.0.0.1:' + server.address().port);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function verifyBuyer(origin, language, locale, absent = false) {
  await visit({ origin, language, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
    handle: async ({ route, endpoint, method, respond }) => {
      if (method === 'POST' && endpoint.endsWith('/wantiss_feature_entry_registry_v3')) {
        await respond(homeFeatureRegistry(['glowz']));
        return true;
      }
      if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
        await respond({ content: absent ? [] : rows(route.request().postDataJSON().locale), assets: [] });
        return true;
      }
      return false;
    },
    exercise: async ({ page, context, label }) => {
      const booking = absent ? 'Bookings' : payload(locale, bookingsKey).copy_heading;
      const upcoming = absent ? 'Upcoming' : payload(locale, bookingsKey).copy_upcoming;
      const empty = absent ? 'Nothing matches yet' : payload(locale, exploreKey).copy_empty_providers;
      await expandCarousel(page, context);
      await page.getByTestId('home-category-carousel').getByRole('button', { name: 'Glowz', exact: true }).tap();
      await page.getByRole('search', { name: 'What beauty service do you need?', exact: true }).click();
      const search = page.getByRole('textbox', { name: 'Search services, salons or areas' });
      await search.fill('synthetic search with no matches');
      await label(empty).waitFor();
      if (!absent) await page.screenshot({ path: path.join(output, `buyer-explore-${locale}.png`) });
      await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
      await label(empty).waitFor({ state: 'hidden' });
      if (await search.isVisible()) {
        await page.getByRole('button', { name: /^(Back|Retour|返回)$/ }).filter({ visible: true }).last().click();
      }
      await page.getByRole('tab', { name: 'Bookings', exact: true }).click();
      await page.getByRole('heading', { name: booking, exact: true }).waitFor();
      await label(upcoming).waitFor();
      await page.getByRole('button', { name: 'Booking GLZ-4821, Confirmed', exact: true }).waitFor();
      result.buyer.push({ locale, fallback: absent, searchEmpty: empty, bookingsHeading: booking, sameBooking: 'GLZ-4821' });
    },
  });
}

async function verifyAdmin(origin) {
  const id = '10000000-0000-4000-8000-000000000051';
  const email = 'glowz-editor@example.test';
  const user = { id, email, aud: 'authenticated', role: 'authenticated',
    email_confirmed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', user_metadata: {}, app_metadata: { provider: 'email' } };
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(12000);
    const errors = [];
    const writes = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend) return route.abort();
      const json = data => route.fulfill({ status: 200, json: data });
      const endpoint = url.pathname;
      if (endpoint === '/auth/v1/user') return json(user);
      if (endpoint === '/auth/v1/token') return json({ access_token: 'synthetic-admin', refresh_token: 'synthetic-refresh', expires_in: 3600, user });
      if (endpoint === '/rest/v1/wantiss_admin_staff') return json([{ user_id: id, display_name: 'Synthetic editor', role: 'staff', status: 'active' }]);
      if (endpoint === '/rest/v1/wantiss_admin_permission_grants') return json([
        { permission_key: 'overview', access_level: 'view' }, { permission_key: 'content.manage', access_level: 'edit' },
      ]);
      if (endpoint === '/rest/v1/wantiss_cms_content' && url.searchParams.has('content_key')) {
        const field = name => url.searchParams.get(name)?.replace(/^eq\./, '');
        const row = field('status') === 'published' ? rows(field('locale')).find(item => item.content_key === field('content_key')) : undefined;
        return json(row ? [{ ...row, id: row.content_key + ':' + row.locale }] : []);
      }
      if (endpoint.endsWith('/wantiss_admin_dashboard_snapshot')) return json({ items: [] });
      if (endpoint === '/functions/v1/wantiss-public-content') return json({ content: [], assets: [] });
      if (req.method() === 'GET') return json([]);
      if (/save|publish|archive/.test(endpoint)) writes.push(endpoint);
      return route.abort();
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const label = value => page.getByText(value, { exact: true }).filter({ visible: true }).first();
    await page.goto(origin);
    await page.getByLabel('Work email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('synthetic-only');
    await button('Sign in').click();
    await page.getByRole('tab', { name: 'Content', exact: true }).click();
    await button('Section').click();
    await button('Dictionary').click();
    await button('Surface').click();
    await button('Features').click();
    await button('Language').click();
    await button('fr').last().click();
    const empty = payload('fr', exploreKey).copy_empty_providers;
    await label(empty).scrollIntoViewIfNeeded();
    result.admin.push({ key: exploreKey, locale: 'fr', readback: empty });
    await page.screenshot({ path: path.join(output, 'admin-glowz-explore-fr.png') });
    await button('Screen').click();
    await button('Glowz Bookings').click();
    const heading = payload('fr', bookingsKey).copy_heading;
    await label(heading).waitFor();
    result.admin.push({ key: bookingsKey, locale: 'fr', readback: heading });
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  await withSite(consumer, async origin => {
    await verifyBuyer(origin, 'Français', 'fr');
    await verifyBuyer(origin, '简体中文', 'zh-CN');
    await verifyBuyer(origin, 'English', 'en', true);
  });
  await withSite(admin, verifyAdmin);
  fs.writeFileSync(path.join(output, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
