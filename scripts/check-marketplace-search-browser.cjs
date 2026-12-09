const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('./serve-census-export.cjs');

const [exportPath, evidencePath] = process.argv.slice(2);
assert.ok(exportPath && evidencePath, 'Provide the fixture web export and an evidence directory.');
const root = fs.realpathSync(exportPath);
const output = path.resolve(evidencePath);
fs.mkdirSync(output, { recursive: true });
const server = serve(root);
const report = { observedAt: new Date().toISOString(), viewport: '390×852', cases: [], screenshots: {}, externalRequestsBlocked: 0, productionContacted: false };

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let page;
  try {
    page = await browser.newPage({ viewport: { width: 390, height: 852 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/') || url.startsWith('data:')) return route.continue();
      report.externalRequestsBlocked++;
      return route.abort();
    });
    const journey = page.getByTestId('home-preview-journey');
    const exact = (root, label) => root.getByText(label, { exact: true });
    const button = (root, label) => root.getByRole('button', { name: label, exact: true });
    async function capture(name) {
      const screenshot = await page.screenshot({ path: path.join(output, name + '.png') });
      report.screenshots[name] = createHash('sha256').update(screenshot).digest('hex');
    }
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await button(page, 'Open general preview search').tap();
    const general = journey.getByTestId('preview-search-screen');
    const generalInput = general.getByTestId('preview-search-input');
    await generalInput.waitFor();
    await general.getByTestId('preview-search-submit').tap();
    assert.equal(await journey.getByTestId('preview-catalog-screen').count(), 0);
    await generalInput.fill('wp02-no-sample-find');
    await generalInput.press('Enter');
    const catalogue = journey.getByTestId('preview-catalog-screen');
    await exact(catalogue, 'No finds here yet').waitFor();
    await exact(catalogue, 'Design preview · Sample products & prices').waitFor();
    await capture('general-search-no-results');
    await button(catalogue, 'Go back').filter({ hasText: 'Go back' }).tap();
    await generalInput.waitFor();
    assert.equal(await generalInput.inputValue(), 'wp02-no-sample-find');
    await button(general, 'Back').tap();
    await button(page, 'Open general preview search').waitFor();
    report.cases.push('General preview search keeps its caption, restores the typed query and returns to Home');

    await button(page, 'Open preview cart').tap();
    const cart = journey.getByTestId('preview-cart-screen');
    await exact(cart, 'Cart (0)').waitFor();
    await cart.getByTestId('preview-cart-search').tap();
    const search = journey.getByTestId('preview-cart-search-screen');
    const input = search.getByTestId('preview-cart-search-input');
    await input.waitFor();
    assert.equal(await input.inputValue(), '');
    await button(search, 'Search').tap();
    assert.equal(await journey.getByTestId('preview-catalog-screen').count(), 0);
    await input.fill('wp02-no-cart-find');
    await input.press('Enter');
    await exact(catalogue, 'No finds here yet').waitFor();
    assert.equal(await exact(catalogue, 'Design preview · Sample products & prices').count(), 0);
    await capture('cart-search-no-results');
    await button(catalogue, 'Go back').filter({ hasText: 'Go back' }).tap();
    await input.waitFor();
    assert.equal(await input.inputValue(), 'wp02-no-cart-find');
    await button(search, 'Clear search').tap();
    await search.getByTestId('preview-cart-voice-search').tap();
    await page.getByRole('textbox', { name: 'Dictate or type search', exact: true }).waitFor();
    await button(page, 'Close').tap();
    await search.getByTestId('preview-cart-picture-search').tap();
    await exact(page, 'Choose a catalogue image to find related products.').waitFor();
    await page.getByRole('button', { name: /^Find products like / }).first().tap();
    await catalogue.getByText(/^Results for “.+”$/).waitFor();
    await catalogue.getByText(/^[1-9][0-9]* (?:items?|finds?)$/).first().waitFor();
    assert.equal(await exact(catalogue, 'No finds here yet').count(), 0);
    await capture('cart-search-picture-results');
    await catalogue.getByTestId('preview-back').tap();
    await button(search, 'Back').tap();
    await exact(cart, 'Cart (0)').waitFor();
    await cart.getByTestId('preview-cart-address').tap();
    await page.getByTestId('preview-cart-address-sheet').getByRole('checkbox').first().tap();
    await page.getByTestId('preview-cart-address-sheet').waitFor({ state: 'hidden' });
    await capture('empty-cart-restored');
    report.cases.push('Empty cart search rejects blank submission and returns from no results to the same cart');
    report.cases.push('Cart picture selection opens matching catalogue results and returns through the dedicated screen');
    report.cases.push('The automatic-height dictation sheet and fixed-height address sheet remain usable');
    assert.deepEqual(errors, []);
    report.classification = 'PASS';
  } catch (error) {
    report.classification = 'FAIL';
    report.error = String(error);
    if (page) await page.screenshot({ path: path.join(output, 'failure.png') }).catch(() => {});
    throw error;
  } finally {
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
