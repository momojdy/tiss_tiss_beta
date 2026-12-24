const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo fixture export and evidence directory.');
const candidate = process.env.EXPECT_VOICE_BUSY === '1';
const server = serve(root);
const retryName = 'Voice message unavailable · Retry';

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    for (const { width, height, dark } of [{ width: 320, height: 740, dark: true }, { width: 430, height: 932, dark: false }]) {
      const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: 'block' });
      const errors = [];
      const signed = [];
      let respondToFirst;
      const pending = new Promise(resolve => { respondToFirst = resolve; });
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        const prefix = '/storage/v1/object/sign/wantiss-voice-notes/';
        if (url.origin !== 'https://ycbirmgppwavorwudlrv.supabase.co' || !url.pathname.startsWith(prefix)) return route.abort();
        signed.push({ path: url.pathname.slice(prefix.length), body: route.request().postDataJSON() });
        if (signed.length === 1) {
          await pending;
          return route.fulfill({ status: 400, json: { message: 'Synthetic unavailable object' } });
        }
        return route.fulfill({ json: { signedURL: '/object/sign/fixture/voice.webm?token=fixture' } });
      });
      try {
        await page.goto(origin + (dark ? '/?dark=1' : '/'));
        const button = name => page.getByRole('button', { name, exact: true });
        const play = button('Play voice message');
        const retry = button(retryName);
        const pause = button('Pause voice message');
        await play.waitFor();
        assert.equal(signed.length, 0);
        await play.press('Enter');
        await page.waitForFunction(() => document.querySelector('[aria-label="Play voice message"]')?.getAttribute('aria-disabled') === 'true');
        const busy = await play.getAttribute('aria-busy');
        assert.equal(busy, candidate ? 'true' : null);
        respondToFirst();
        await retry.waitFor();
        assert.equal(await retry.isEnabled(), true);
        assert.notEqual(await retry.getAttribute('aria-busy'), 'true');
        if (dark && candidate) {
          await page.screenshot({ path: path.join(output, 'voice-retry-320-dark.png'), animations: 'disabled' });
        }
        await retry.press('Enter');
        await pause.waitFor();
        assert.notEqual(await pause.getAttribute('aria-busy'), 'true');
        await pause.press('Enter');
        await play.waitFor();
        assert.equal(signed.length, 2);
        assert.deepEqual(signed[0], {
          path: '10000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000002/10000000-0000-4000-8000-000000000003.webm',
          body: { expiresIn: 300 },
        });
        assert.deepEqual(signed[1], signed[0]);

        await button('Open recorder').press('Enter');
        await button('Record voice message').press('Enter');
        const denied = page.getByRole('alert').filter({ hasText: 'Allow microphone access in Settings' });
        await denied.waitFor();
        await button('Record voice message').press('Enter');
        await button('Stop recording').press('Enter');
        const send = button('Send voice message');
        await send.waitFor();
        await button('Cancel recording').press('Enter');
        await send.waitFor({ state: 'hidden' });
        assert.equal(await page.getByTestId('attempts').innerText(), '0');
        await button('Open recorder').press('Enter');
        await button('Record voice message').press('Enter');
        await button('Stop recording').press('Enter');
        await send.press('Enter');
        await page.getByRole('alert').filter({ hasText: 'Voice message not confirmed' }).waitFor();
        await send.press('Enter');
        await send.waitFor({ state: 'hidden' });
        assert.equal(await page.getByTestId('attempts').innerText(), '2');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ width, height, dark, busy, signedReads: signed.length,
          recovery: ['failed playback and retry', 'permission denial', 'record and cancel', 'failed send and retry'],
          transport: 'synthetic browser routing and simulated media clock' }));
      } finally {
        respondToFirst();
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
