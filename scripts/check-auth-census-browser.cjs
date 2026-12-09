const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');

const root = fs.realpathSync(process.argv[2]);
const output = process.argv[3];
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
    if (request.method() === 'POST' && url.hostname === 'ycbirmgppwavorwudlrv.supabase.co') {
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
  console.log(`PASS: ${cases.length} rendered consumer Auth states with isolated responses.`);
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({cases, requests, pageErrors, passed:!process.exitCode}, null, 2) + '\n');
  await browser?.close();
  server.closeAllConnections();
  server.close();
});
