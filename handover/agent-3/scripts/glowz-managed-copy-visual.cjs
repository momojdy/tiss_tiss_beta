const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer Expo export and evidence directory.');
const rows = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../agent-5/evidence/glowz-cms/published-fixture.json'), 'utf8'));
const server = serve(root);
const settings = [
  { locale: 'ht', language: 'Kreyòl Ayisyen', mode: 'dark', width: 320, height: 740 },
  { locale: 'es', language: 'Español', mode: 'light', width: 430, height: 932 },
];

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const { locale, language, mode, width, height } of settings) {
    const payload = key => rows.find(row => row.locale === locale && row.content_key === 'dictionary.account.glowz.' + key).payload;
    const explore = payload('explore');
    const bookings = payload('bookings');
    const requests = new Set();
    await visit({
      origin: 'http://127.0.0.1:' + server.address().port,
      viewport: { width, height }, language, reducedMotion: 'reduce',
      setupPage(page) {
        return page.addInitScript(glowz => localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({
          version: 1, main: glowz === 'dark' ? 'light' : 'dark', allFeatures: null, features: { glowz },
        })), mode);
      },
      async handle({ method, endpoint, route, respond }) {
        if (method === 'POST' && endpoint.endsWith('/wantiss_feature_entry_registry_v3')) {
          await respond(homeFeatureRegistry(['glowz']));
          return true;
        }
        if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const { locale: readLocale } = route.request().postDataJSON();
          requests.add(readLocale);
          await respond({ content: rows.filter(row => row.locale === readLocale), assets: [] });
          return true;
        }
        return false;
      },
      async exercise({ page, context, label, fixture }) {
        await expandCarousel(page, context);
        await page.getByTestId('home-category-carousel').getByRole('button', { name: 'Glowz', exact: true }).tap();
        await page.getByRole('search', { name: 'What beauty service do you need?', exact: true }).click();
        const search = page.getByRole('textbox', { name: 'Search services, salons or areas' });
        await search.fill('synthetic search with no matches');
        await label(explore.copy_empty_providers).waitFor();
        await page.getByRole('button', { name: 'Clear filters', exact: true }).press('Enter');
        await label(explore.copy_empty_providers).waitFor({ state: 'hidden' });
        const bookingTab = page.getByRole('tab', { name: 'Bookings', exact: true });
        if (await search.isVisible()) {
          await page.getByRole('button', { name: /^(Back|Retounen|Volver)$/ }).filter({ visible: true }).last().press('Enter');
        }
        await bookingTab.press('Enter');
        const heading = page.getByRole('heading', { name: bookings.copy_heading, exact: true });
        await heading.waitFor();
        await label(bookings.copy_upcoming).waitFor();
        await page.getByRole('button', { name: 'Booking GLZ-4821, Confirmed', exact: true }).waitFor();
        const box = await heading.boundingBox();
        assert(box && box.x >= 0 && box.x + box.width <= width + 1, 'Managed heading remains within the screen');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert(requests.has(locale));
        assert.deepEqual(fixture.sideEffects, []);
        if (process.env.VISUAL_CAPTURE === '1' && locale === 'ht') {
          await page.screenshot({ path: path.join(output, 'glowz-bookings-320-ht-dark.png'), animations: 'disabled' });
        }
        console.log(JSON.stringify({ locale, viewport: { width, height }, mode,
          publishedEmptyAndBookingCopy: true, sameDemoBooking: 'GLZ-4821', writes: 0 }));
      },
    });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
