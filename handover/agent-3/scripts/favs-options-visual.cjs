const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw Error('Pass the isolated Following export and evidence directory.');
const server = serve(root);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
    for (const width of [320, 390, 430]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true,
        hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try {
        const pageErrors = [];
        page.on('pageerror', error => pageErrors.push(String(error)));
        await page.route('**/*', route => {
          const url = new URL(route.request().url());
          return url.origin === origin || url.protocol === 'data:' ? route.continue() : route.abort();
        });
        await page.goto(origin);
        await page.getByTestId('home-channel-favs').tap();
        const options = page.getByRole('button', { name: 'Display options', exact: true });
        await options.waitFor();
        assert.equal(await page.getByText('Display options', { exact: true }).count(), 0);
        const dotSizes = await options.evaluate(node => Array.from(node.querySelectorAll('div'))
          .map(dot => dot.getBoundingClientRect())
          .filter(rect => rect.width === rect.height && [5, 7, 10].includes(rect.width))
          .map(rect => rect.width));
        assert.deepEqual(dotSizes, [5, 7, 10]);
        await options.press('Enter');
        const sheet = page.getByTestId('following-states-sheet');
        await sheet.waitFor();
        await sheet.getByRole('button', { name: 'Close', exact: true }).press('Enter');
        await sheet.waitFor({ state: 'hidden' });
        assert.deepEqual(pageErrors, []);
        if (width === 320) {
          await page.screenshot({ path: path.join(output, 'favs-options-320.png'), animations: 'disabled' });
        }
        console.log(JSON.stringify({ width, viewportHeight: 844, accessibleName: 'Display options', visibleLabel: false, dotSizes, keyboardOpenAndClose: true, pageErrors }));
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
