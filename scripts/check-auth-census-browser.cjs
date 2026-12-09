const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');

const root = fs.realpathSync(process.argv[2]);
const output = process.argv[3];
const emptyMembership = process.argv.includes('--empty-membership');
const businessSpace = emptyMembership || process.argv.includes('--business-space');
const merchant = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'merchant@example.test',
  app_metadata: {provider:'email'},
  user_metadata: {full_name:'QA Owner'},
  aud:'authenticated',
  role:'authenticated',
  created_at:'2026-01-01T00:00:00Z',
};
const business = {
  id:'10000000-0000-4000-8000-000000000002',
  vendor_id:merchant.id,
  name:'QA Owned Workspace',
  verification:'verified',
  payout_ready:false,
  is_live:false,
  created_at:merchant.created_at,
};
const json = (route, value, status = 200) => route.fulfill({status, json:value});
let membershipReads = 0;
let creationRequests = 0;
const types = {'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json',
  '.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2'};
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {'content-type': types[path.extname(file)] ?? 'application/octet-stream'});
  fs.createReadStream(file).pipe(response);
});

const cases = [], pageErrors = [], requests = [];
let browser;
async function walk() {
  fs.mkdirSync(output, {recursive:true});
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).on('error', reject));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const executablePath = process.env.CHROME_BIN ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(file => fs.existsSync(file));
  assert.ok(executablePath, 'Set CHROME_BIN to a Chromium or Chrome executable');
  browser = await chromium.launch({executablePath, args:['--no-sandbox','--disable-dev-shm-usage']});
  const page = await browser.newPage({viewport:{width:390,height:852}, hasTouch:true, isMobile:true, reducedMotion:'reduce'});
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin || url.protocol === 'data:') return route.continue();
    if (url.hostname !== 'ycbirmgppwavorwudlrv.supabase.co') return route.abort();
    if (businessSpace) {
      requests.push(url.pathname);
      const method = request.method();
      if (method === 'POST' && url.pathname === '/auth/v1/token') {
        assert.equal(request.postDataJSON().email, merchant.email);
        return json(route, {access_token:'synthetic-browser-token',refresh_token:'synthetic-refresh-token',expires_in:3600,token_type:'bearer',user:merchant});
      }
      if (method === 'GET' && url.pathname === '/auth/v1/user') return json(route, merchant);
      if (method === 'POST' && url.pathname === '/rest/v1/rpc/get_my_account_modes') {
        return json(route, {buyer:false,business:true});
      }
      if (method === 'GET' && url.pathname === '/rest/v1/business_members') {
        membershipReads++;
        assert.equal(url.searchParams.get('user_id'), 'eq.' + merchant.id);
        if (emptyMembership && membershipReads === 1) return json(route, []);
        if (membershipReads === 1) return json(route, {message:'Workspace membership is temporarily unavailable.'}, 403);
        return json(route, [{role:'owner',businesses:business}]);
      }
      if (emptyMembership && method === 'POST' && url.pathname === '/rest/v1/rpc/create_business') {
        assert.equal(membershipReads, 1, 'Creation must follow the confirmed empty membership response');
        creationRequests++;
        assert.equal(request.postDataJSON().p_name, 'QA Owner');
        return json(route, business.id);
      }
      if (method === 'GET' && url.pathname === '/rest/v1/profiles') return json(route, [{full_name:'QA Owner'}]);
      if (method === 'GET' && url.pathname === '/rest/v1/notifications') {
        return route.fulfill({status:200,json:[],headers:{'content-range':'*/0'}});
      }
      if (method === 'GET' && ['/rest/v1/goodies_courier_roster','/rest/v1/business_features','/rest/v1/conversations','/rest/v1/listings','/rest/v1/payout_methods','/rest/v1/payout_rules','/rest/v1/goodies_products','/rest/v1/goodies_builder_configs','/rest/v1/feature_orders'].includes(url.pathname)) {
        return json(route, []);
      }
      if (method === 'HEAD' && ['/rest/v1/listings','/rest/v1/notifications','/rest/v1/goodies_orders'].includes(url.pathname)) {
        return route.fulfill({status:200,headers:{'content-range':'*/0'}});
      }
      return route.abort();
    }
    if (request.method() === 'POST') {
      if (url.pathname === '/auth/v1/recover') {
        requests.push(url.pathname);
        return route.fulfill({status:200, json:{}});
      }
      if (url.pathname === '/auth/v1/token') {
        requests.push(url.pathname);
        return route.fulfill({status:400, json:{code:'invalid_credentials', message:'Invalid login credentials'}});
      }
    }
    return route.abort();
  });

  const button = name => page.getByRole('button', {name, exact:true});
  const text = name => page.getByText(name, {exact:true});
  const email = page.getByPlaceholder('Email', {exact:true});
  const password = page.getByPlaceholder('Password', {exact:true});
  const fullName = page.getByPlaceholder('Full Name', {exact:true});
  async function snap(name) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({path:path.join(output, name + '.png')});
  }
  async function record(name) {
    await snap(name);
    cases.push(name);
  }
  try {
    await page.goto(origin, {waitUntil:'domcontentloaded'});
    await button('Sign in').waitFor({timeout:45000});
    if (businessSpace) {
      await button('B&P 2P').tap();
      await email.fill(merchant.email);
      await password.fill('synthetic-password');
      await button('Sign in').tap();
      if (emptyMembership) {
        await text(business.name).waitFor();
        assert.equal(membershipReads, 2);
        assert.equal(creationRequests, 1);
        assert.deepEqual(pageErrors, []);
        await record('confirmed-empty-workspace-created');
        return;
      }
      await text("Couldn't load this").waitFor();
      assert.equal(membershipReads, 1);
      assert.ok(!requests.includes('/rest/v1/rpc/create_business'), 'Membership error must never trigger workspace creation');
      assert.equal(await button('Overview').count(), 0);
      await record('membership-error');
      await button('Retry').tap();
      await text(business.name).waitFor();
      for (const label of ['Overview','Features','Orders','Listings','Payouts']) await button(label).waitFor();
      await record('owned-workspace-after-retry');
      await button('Features').tap();
      const close = page.getByLabel('Close', {exact:true});
      await close.waitFor();
      await record('features-panel');
      await close.tap();
      await close.waitFor({state:'hidden'});
      await text(business.name).waitFor();
      await record('return-to-workspace');
      assert.equal(membershipReads, 2);
      assert.ok(requests.includes('/rest/v1/rpc/get_my_account_modes'));
      assert.ok(!requests.includes('/rest/v1/rpc/create_business'));
      assert.deepEqual(pageErrors, []);
      return;
    }
    assert.equal(await button('Buyer').getAttribute('aria-pressed'), 'true');
    await record('buyer-sign-in');
    await button('Sign in').tap();
    await text('Enter a valid email address.').waitFor();
    await text('Password is required.').waitFor();
    assert.equal(requests.length, 0);
    await record('buyer-sign-in-invalid');
    await email.fill('buyer@example.test');
    await password.fill('synthetic-password');
    await button('Sign in').tap();
    await text('Invalid login credentials').waitFor();
    await record('buyer-sign-in-rejected');
    await text('Register').tap();
    await button('Sign Up').waitFor();
    await record('buyer-registration');
    await button('B&P 2P').tap();
    await text('Business Space').waitFor();
    assert.equal(await button('B&P 2P').getAttribute('aria-pressed'), 'true');
    await fullName.waitFor();
    await record('business-registration-identity');
    await button('Next').tap();
    await text('Full Name is required.').waitFor();
    await fullName.fill('QA Test');
    await button('Next').tap();
    await email.waitFor();
    await page.waitForFunction(() => {
      const input = document.querySelector('input[placeholder="Email"]');
      if (!input) return false;
      const {left,width,top,height} = input.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2) === input;
    });
    await record('business-registration-credentials');
    await text('Sign in').last().tap();
    await button('Sign in').waitFor();
    await text('Business Space').waitFor();
    await record('business-sign-in');
    await button('Forgot password?').tap();
    await text('Reset your password').waitFor();
    await record('forgot-password');
    await button('Send reset link').tap();
    await text('Enter your email address.').waitFor();
    await page.getByRole('textbox').fill('buyer@example.test');
    await button('Send reset link').tap();
    await text('If an account exists for this email, a reset link will arrive shortly.').waitFor();
    await record('forgot-password-acknowledgement');
    await button('Go back').tap();
    await button('Sign in').waitFor();
    await record('forgot-password-return');
    assert.deepEqual(requests, ['/auth/v1/token','/auth/v1/recover']);
    assert.deepEqual(pageErrors, []);
  } catch (error) {
    await snap('failure').catch(() => {});
    throw error;
  }
}

walk().then(() => {
  console.log(`PASS: ${cases.length} rendered ${businessSpace ? 'Business Space' : 'consumer Auth'} cases with isolated responses.`);
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({cases, requests, pageErrors, passed:!process.exitCode}, null, 2) + '\n');
  await browser?.close();
  server.closeAllConnections();
  server.close();
});
