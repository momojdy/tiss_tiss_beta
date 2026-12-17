const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const serve = require('../../../scripts/serve-census-export.cjs');
const [web, out, artwork] = process.argv.slice(2);
if (!web || !out || !artwork) throw new Error('Pass the Admin web export, a new evidence directory, and pinned artwork directory.');
const reviewOperations = process.env.ADMIN_CASE === 'guards';
const viewport = reviewOperations ? { width: 390, height: 844 } : { width: 1280, height: 1120 };
const art = JSON.parse(fs.readFileSync(path.join(artwork, 'manifest.json'), 'utf8'));
const assets = new Map(art.assets.map(asset => [asset.name, asset]));
const marketRows = [
  { market_id: '10000000-0000-4000-8000-000000000402', display_name: 'Haïti', country_code: 'HT' },
  { market_id: '10000000-0000-4000-8000-000000000403', display_name: 'Canada', country_code: 'CA' },
];
const cases = [];
const backend = 'ycbirmgppwavorwudlrv.supabase.co';
const created = '2026-01-01T00:00:00Z';
const user = { id: '10000000-0000-4000-8000-000000000401', email: 'staff@example.test', created_at: created,
  email_confirmed_at: created, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {} };
const staff = { user_id: user.id, display_name: 'Visual QA Staff', role: 'super_admin', status: 'active',
  invitation_expires_at: null, invited_at: null };
const server = serve(path.resolve(web));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  const attemptedWrites = [];
  const fixture = reviewOperations ? 'Mounted Finance and People with synthetic active staff; offline fixture'
    : 'Actual Content Studio and Home editor with synthetic active staff; local paired approval assets; no CMS writes';
  try {
    const page = await browser.newPage({ viewport, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce', locale: 'en-US', serviceWorkers: 'block' });
    page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.hostname !== backend) return route.abort();
      const method = request.method();
      const api = url.pathname;
      const respond = json => route.fulfill({ status: 200, json });
      if (method === 'POST' && api === '/auth/v1/token') {
        assert.equal(request.postDataJSON().email, user.email);
        return respond({ access_token: 'synthetic-admin', refresh_token: 'synthetic-refresh', expires_in: 3600, token_type: 'bearer', user });
      }
      if (method === 'GET' && api === '/auth/v1/user') return respond(user);
      if (method === 'GET' && api === '/rest/v1/wantiss_admin_staff') return respond([staff]);
      if (method === 'GET' && api === '/rest/v1/wantiss_shopping_markets') return respond(marketRows);
      if (method === 'GET' && api.startsWith('/rest/v1/')) return respond([]);
      if (method === 'POST' && ['/rest/v1/rpc/wantiss_admin_dashboard_snapshot', '/rest/v1/rpc/wantiss_admin_audit_read', '/functions/v1/wantiss-public-content'].includes(api)) return respond([]);
      if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) attemptedWrites.push({ method, api });
      return route.abort();
    });
    const delivered = new Set();
    await page.route('https://raw.githubusercontent.com/momojdy/tiss_icons_assets/**', async route => {
      const name = decodeURIComponent(new URL(route.request().url()).pathname.split('/').at(-1));
      if (!assets.has(name)) return route.abort();
      const body = fs.readFileSync(path.join(artwork, name));
      assert.equal(createHash('sha256').update(body).digest('hex'), assets.get(name).sha256);
      delivered.add(name);
      await route.fulfill({ body, contentType: 'image/png', headers: { 'access-control-allow-origin': origin } });
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const text = label => page.getByText(label, { exact: true });
    const select = async (name, option) => { await button(name).click(); await button(option).click(); };
    await page.goto(origin);
    await page.getByLabel('Work email', { exact: true }).fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('synthetic staff password');
    await button('Sign in').click();
    await text('Platform & Overview').waitFor({ timeout: 15000 });
    const tab = name => page.getByRole('tab', { name, exact: true });
    if (reviewOperations) {
      await tab('Finance').click();
      for (const area of ['Settlements', 'Payouts', 'Reconciliation']) {
        await select('Financial area', area);
        const notice = text('Platform-wide records for this area are unavailable.');
        await notice.waitFor();
        const bounds = await notice.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1);
        cases.push({ status: 'PASS', scenario: 'unavailable finance area', area,
          screenId: 'WTX-ADMIN-HOST-A-c18cae48f4fb' });
      }
      for (const area of ['Wallet policy', 'Refunds', 'Goodies settlement']) {
        await select('Financial area', area);
        await text('Platform-wide records for this area are unavailable.').waitFor({ state: 'hidden' });
        cases.push({ status: 'PASS', scenario: 'existing finance route remains separate', area,
          screenId: 'WTX-ADMIN-HOST-A-c18cae48f4fb' });
      }
      await tab('People').click();
      await select('People section', 'Requests');
      await text('The staff request queue is unavailable. Staff can contact a Super Admin for access changes.').waitFor();
      cases.push({ status: 'PASS', scenario: 'signed-in requests unavailable', screenId: 'WTX-ADMIN-PEOPLE-A-65e6f80bd0ac' });
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ viewport, cases }));
      return;
    }
    await tab('Content').click();
    await select('Section', 'Editor');
    await select('Page group', 'Main');
    await select('Main page', 'Home page');
    await button('Open Home page editor').click();
    await button('Phone preview').click();
    const stage = page.getByTestId('home-carousel-stage');
    await stage.waitFor();
    const carousel = page.getByTestId('home-category-carousel');
    const indicator = page.getByTestId('home-category-indicator');
    const widthHeight = () => carousel.evaluate(node => ({width:node.offsetWidth,height:node.offsetHeight}));
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (direction) => {
      const frame = await carousel.boundingBox();
      const y = frame.y + 30;
      const start = frame.x + frame.width * (direction < 0 ? .75 : .25);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});
      for(let step=1;step<=14;step++){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start+direction*step*11,y}]});
        await page.waitForTimeout(16);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const waitHeight = height => page.waitForFunction(height => document.querySelector('[data-testid="home-category-carousel"]')?.offsetHeight===height,height);
    for (const mode of ['Light', 'Dark']) {
      await button(mode + ' category preview').click();
      await stage.scrollIntoViewIfNeeded();
      const artFrame = stage.locator('img[src*="' + art.revision + '"]').first();
      await artFrame.evaluate(node => node.decode());
      await waitHeight(88);
      const collapsed = await widthHeight();
      await swipe(-1);
      await waitHeight(244);
      const expanded = await widthHeight();
      const thumb=await indicator.evaluate(node=>({opacity:getComputedStyle(node).opacity,transform:getComputedStyle(node).transform}));
      const visibleEntries = await carousel.evaluate(node=>[...node.querySelectorAll('[role=button]')].filter(x=>{const r=x.getBoundingClientRect();return r.width&&r.height&&x.closest('[aria-hidden="true"]')===null}).length);
      assert.equal(collapsed.width,expanded.width);
      const geometry = await stage.evaluate(node => {
        const stageBounds = node.getBoundingClientRect();
        const loaded = [...node.querySelectorAll('img')].filter(img => img.complete && img.naturalWidth > 0);
        const mask = [...node.querySelectorAll('linearGradient[id^="categoryGradient"]')];
        return { width: stageBounds.width, height: stageBounds.height, y: stageBounds.y, loaded: loaded.length,
          masks: mask.length, sampleCircle: loaded[0]?.parentElement?.getBoundingClientRect().width,
          stops: [...(mask[0]?.querySelectorAll('stop') || [])].map(stop => stop.getAttribute('stop-color')) };
      });
      assert(geometry.loaded > 0);
      if (mode === 'Light') assert.equal(geometry.masks, 0);
      else { assert(geometry.masks > 0); assert.equal(geometry.stops.length, 3); }
      assert.deepEqual(errors, []);
      await page.evaluate(() => document.fonts.ready);
      const file = 'admin-home-'+mode.toLowerCase()+'-expanded.png';
      await stage.screenshot({ path: path.join(out, file), animations: 'disabled' });
      await swipe(1);
      await waitHeight(88);
      cases.push({ status: 'PASS', scenario: 'home-category-preview', label: mode.toLowerCase(), file,
        screenId: 'WTX-ADMIN-HOST-A-e1cb27e6d520', geometry, gesture:{collapsed,expanded,thumb,visibleEntries,returnedHeight:88}, artworkRevision: art.revision,
        assetsDelivered: [...delivered].sort(), coverage: 'Pinned fallback. No authored upload, publish or readback was attempted.' });
      console.log('PASS', mode, JSON.stringify(geometry));
    }
    for (const market of marketRows) {
      await button('Shopping country').first().click();
      const selector = page.getByRole('heading', { name: 'Shopping country', exact: true });
      await selector.waitFor();
      await page.getByRole('radio', { name: market.display_name, exact: true }).click();
      await button('Confirm').click();
      await selector.waitFor({ state: 'hidden' });
      cases.push({ status: 'PASS', scenario: 'preview market confirmation', fixtureMarket: market.country_code,
        screenId: 'WTX-CONTENT-A-8330685aded9' });
      console.log('PASS simulated shopping country', market.country_code);
    }
    assert.deepEqual(attemptedWrites.filter(row => /publish|upload|save/i.test(row.api)), []);
  } catch (error) {
    cases.push({ status: 'FAIL', scenario: 'home-category-preview', error: String(error), errors });
    console.error(error);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(out, reviewOperations ? 'admin-operations.json' : 'admin-home.json'), JSON.stringify({ sourceCommit: process.env.ADMIN_TEST_REVISION, renderer: 'React Native Web',
      platform: 'Linux Chromium', viewport, locale: 'en-US', fixture, cases, interceptedOtherRequests: attemptedWrites }, null, 2) + '\n');
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
