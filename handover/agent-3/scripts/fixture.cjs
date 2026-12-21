const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const id = '10000000-0000-4000-8000-000000000301';
const user = {
  id, email: 'visual-buyer@example.test', aud: 'authenticated', role: 'authenticated',
  user_metadata: { full_name: 'Visual Sample' }, app_metadata: { provider: 'email' },
  email_confirmed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z',
};
const pricing = {
  version: 1, standard_withdrawal_htg: 50000, enhanced_withdrawal_htg: 500000, withdrawal_fee_bps: 200,
  mobile_min_cents: 5000, digital_min_cents: 5000, bank_min_cents: 1000, card_min_cents: 1000,
  mobile_fee_bps: 0, digital_fee_bps: 0, bank_fee_bps: 0, card_fee_bps: 0,
};
const profiles = [{ id, full_name: 'Visual Sample', nickname: 'Visual Sample', email: user.email, role: 'buyer', preferred_currency: 'USD' }];
function body(route, json, status = 200) {
  return route.fulfill({ status, json });
}

async function install(page, origin, { language = 'English', handle } = {}) {
  const market = '10000000-0000-4000-8000-000000000302';
  const preferences = { user_id: id, language, region: 'Haiti', currency: 'USD' };
  const blocked = [];
  const sideEffects = [];
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
    if (url.origin !== backend) {
      blocked.push(url.hostname);
      return route.abort();
    }
    const method = request.method();
    const endpoint = url.pathname;
    if (handle && await handle({ route, method, endpoint, url, respond: (json, status) => body(route, json, status) })) return;
    if (method === 'POST' && endpoint === '/auth/v1/token') {
      assert.equal(request.postDataJSON().email, user.email);
      return body(route, { access_token: 'synthetic-token', refresh_token: 'synthetic-refresh',
        expires_in: 3600, token_type: 'bearer', user });
    }
    if (method === 'GET' && endpoint === '/auth/v1/user') return body(route, user);
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_account_modes') return body(route, { buyer: true, business: false });
    if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') return body(route, { content: [], assets: [] });
    if (method === 'POST' && endpoint === '/functions/v1/wallet-card-topup') {
      if (request.postDataJSON().action === 'availability') return body(route, { status: 'available' });
      sideEffects.push(endpoint);
      return route.abort();
    }
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_wallet_pricing_policy') return body(route, pricing);
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_wallet_notification_badge') return body(route, { count: 0 });
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_wallet_nationality') {
      return body(route, { primary_code: 'HT', secondary_code: 'CA', can_change: true });
    }
    if (method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_connections') return body(route, { people: [], counts: null });
    if (method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_connection_notifications') return body(route, { items: [], unread: 0 });
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_wallet_access_status') return body(route, { status: 'not_verified' });
    if (method === 'POST' && /\/get_my_wallet_activity(_detail)?$/.test(endpoint)) {
      return body(route, [{ id: '10000000-0000-4000-8000-000000000399', activity_category: 'money',
        source_feature: 'Wallet', direction: 'credit', money_amount: 12.35, money_currency: 'USD',
        status: 'completed', title: 'Synthetic Wallet entry', subtitle: 'Offline visual fixture',
        reference_id: 'TEST-FIXTURE-399', created_at: new Date().toISOString() }]);
    }
    if (method === 'POST' && endpoint === '/rest/v1/rpc/get_my_wallet_cash_flow') {
      const days = request.postDataJSON().p_days;
      const count = { 7: 7, 30: 6, 90: 9 }[days];
      const date = day => new Date(Date.UTC(2026, 11, day)).toISOString();
      const buckets = Array.from({ length: count }, (_, i) => ({ incoming: i ? 0 : 12.35,
        outgoing: 0, transactions: i ? 0 : 1, period_start: date(i + 1), period_end: date(i + 2) }));
      return body(route, { incoming: 12.35, outgoing: 0, transactions: 1, as_of: date(17), buckets });
    }
    if (method === 'GET' && endpoint === '/rest/v1/profiles') return body(route, profiles);
    if (method === 'GET' && endpoint === '/rest/v1/user_settings') return body(route, [preferences]);
    if (method === 'POST' && endpoint === '/rest/v1/user_settings') {
      const change = request.postDataJSON();
      if (change.user_id !== id || Object.keys(change).some(key => !['user_id', 'language', 'updated_at'].includes(key))) {
        sideEffects.push(endpoint);
        return route.abort();
      }
      preferences.language = change.language;
      return body(route, [], 201);
    }
    if (method === 'GET' && endpoint === '/rest/v1/wantiss_shopping_markets') return body(route, [{ market_id: market, country_code: 'HT', display_name: 'Haïti' }]);
    if (method === 'GET' && endpoint === '/rest/v1/wantiss_shopping_preferences') return body(route, [{ market_id: market }]);
    if (method === 'GET' && endpoint.startsWith('/rest/v1/')) return body(route, []);
    if (method === 'POST' && endpoint.startsWith('/rest/v1/rpc/') && /^get_|^read_|^list_/.test(endpoint.split('/').at(-1))) return body(route, []);
    if (method === 'HEAD') return route.fulfill({ status: 200, headers: { 'content-range': '*/0' } });
    blocked.push(endpoint);
    return route.abort();
  });
  return { blocked, sideEffects };
}

async function visit({ origin, viewport, reducedMotion = 'no-preference', language, handle, setupPage, exercise, business = false }) {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] } : {});
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
      reducedMotion, colorScheme: 'light', serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const fixture = await install(page, origin, { language, handle });
    if (setupPage) await setupPage(page);
    const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' });
    const label = name => page.getByText(name, { exact: true }).filter({ visible: true }).first();
    const login = button(/^(Sign in|Se connecter|Konekte|Iniciar sesión|登录)$/);
    const signIn = async () => {
      if (business) await button('B&P 2P').click();
      await page.getByPlaceholder(/^(Email|E-mail|Imèl|Correo electrónico|电子邮箱)$/).fill(user.email);
      await page.getByPlaceholder(/^(Password|Mot de passe|Modpas|Contraseña|密码)$/).fill('synthetic-only');
      await login.click();
      if (business) await button('Overview').waitFor();
      else await page.getByTestId('home-search-input').waitFor();
    };
    try {
      await page.goto(origin);
      await signIn();
      await exercise({ page, context, button, label, fixture, signIn, login });
      assert.deepEqual(errors, []);
      assert.deepEqual(fixture.sideEffects, []);
    } catch (error) {
      console.error('Visible app state', (await page.locator('body').innerText()).slice(0, 1000));
      console.error('Browser page errors', errors, 'Blocked origins and routes', [...new Set(fixture.blocked)]);
      throw error;
    }
  } finally {
    await browser.close();
  }
}

async function expandCarousel(page, context) {
  const carousel = page.getByTestId('home-category-carousel');
  await carousel.waitFor();
  const box = await carousel.boundingBox();
  if (!box) return;
  const input = await context.newCDPSession(page);
  const x = Math.round(box.x + box.width * .8);
  const y = Math.round(box.y + box.height * .5);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 12; step++) {
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - step * 13, y }] });
    await page.waitForTimeout(25);
  }
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(node => node.offsetHeight > 230, await carousel.elementHandle());
}

const registered = ['woulib', 'konsoliss', 'stayz', 'flyz', 'frenzies', 'artsLits', 'gatherz', 'glowz',
  'prezo', 'goodies', 'services', 'habita', 'rideza', 'bidz', 'globiz', 'streamz', 'topup', 'dealz', 'lutz', 'sourcingPlus'];

function homeFeatureRegistry(legacySources) {
  return { v:3, policy:'legacy_compatibility', new_release:false, market_grant:false,
    entries:registered.map(feature=>({feature, entry:feature === 'goodies' ? 'legacy_goodies' : legacySources.includes(feature) ? 'legacy_source' : 'unavailable'})) };
}

module.exports = { expandCarousel, homeFeatureRegistry, id, visit };
