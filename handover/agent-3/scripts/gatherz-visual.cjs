const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const dark = mode === 'dark';
const viewport = dark ? { width: 320, height: 740 } : { width: 390, height: 844 };
const code = process.env.VISUAL_LOCALE || (dark ? 'fr' : 'en');
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(code in languages);
const candidate = process.env.EXPECT_GATHERZ_ACCESSIBILITY === '1';
const server = serve(root);

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport,
      language: languages[code],
      reducedMotion: 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['gatherz']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(main => {
          if (!localStorage.getItem('wantiss.manual-appearance.v1')) {
            localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({ version: 1, main, allFeatures: null, features: {} }));
          }
        }, mode);
      },
      async exercise({ page, context, button, label, signIn, login, fixture }) {
        const home = page.getByTestId('home-search-input');
        const brand = label('gatherz.');
        const header = brand.locator('../..');
        const search = page.getByRole('textbox', { name: 'Search events' });
        const filters = candidate ? button(/^Filters/) : page.getByText(/^Filters(?: · \d+)?$/).locator('..');
        const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        const open = async () => {
          await expandCarousel(page, context);
          await button('Gatherz', page.getByTestId('home-category-carousel')).press('Enter');
          await home.waitFor({ state: 'hidden' });
          await brand.waitFor();
        };
        const turnOnDark = async () => {
          await button('Open Gatherz quick menu').press('Enter');
          await button('Dark Mode').click();
          assert.equal(await header.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(14, 11, 29)');
          assert.equal((await preference()).main, mode);
          assert.equal((await preference()).features.gatherz, 'dark');
        };
        const capture = async state => {
          if (process.env.VISUAL_CAPTURE === '1') {
            await page.screenshot({ path: path.join(output, `gatherz-${state}-${code}-${mode}.png`), animations: 'disabled' });
          }
        };

        await page.emulateMedia({ colorScheme: dark ? 'light' : 'dark' });
        await open();
        assert.equal(await header.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(246, 244, 251)');
        assert.equal(await header.evaluate(node => node.getBoundingClientRect().height), 100);
        const homeTab = page.getByRole('tab', { name: 'Home', exact: true });
        assert.equal(await homeTab.getAttribute('aria-selected'), candidate ? 'true' : null);
        if (dark) await turnOnDark();
        await button('Search experiences and places').press('Enter');
        await search.waitFor({ state: 'visible' });
        assert.equal(await filters.getAttribute('aria-expanded'), candidate ? 'false' : null);
        await filters.press('Enter');
        assert.equal(await filters.getAttribute('aria-expanded'), candidate ? 'true' : null);

        const all = button('All');
        const category = button('Category: All');
        const price = button('Price: All');
        assert.equal(await all.count(), candidate ? 0 : 2);
        const selection = candidate ? category : all.first();
        const initialSelection = await selection.evaluate(node => ({
          pressed: node.getAttribute('aria-pressed'),
          selected: node.getAttribute('aria-selected'),
        }));
        console.log(JSON.stringify({ candidate, initialSelection, duplicateAllControls: await all.count() }));
        if (candidate) {
          assert.equal(await category.getAttribute('aria-pressed'), 'true');
          assert.equal(await price.getAttribute('aria-pressed'), 'true');
        }
        await button(candidate ? 'Category: Music' : 'Music').press('Enter');
        if (candidate) {
          assert.equal(await category.getAttribute('aria-pressed'), 'false');
          assert.equal(await price.getAttribute('aria-pressed'), 'true');
          assert.equal(await button('Category: Music').getAttribute('aria-pressed'), 'true');
        }
        await button(candidate ? 'Price: Free' : 'Free').press('Enter');
        if (candidate) {
          assert.equal(await price.getAttribute('aria-pressed'), 'false');
        }
        assert.match(await filters.innerText(), /Filters · 2/);
        const mapBounds = await button('Show map').boundingBox();
        assert(mapBounds);
        const mapRightInset = Math.round(viewport.width - mapBounds.x - mapBounds.width);
        if (candidate) assert(mapRightInset >= 10, `Map control inset was ${mapRightInset}px`);
        console.log(JSON.stringify({ mapRightInset, viewport: viewport.width }));
        await capture('filters');
        if (candidate) {
          await price.press('Enter');
          await category.press('Enter');
        } else {
          await all.nth(1).press('Enter');
          await all.first().press('Enter');
        }
        await page.getByRole('button', { name: /^Show \d+ results$/ }).press('Enter');
        assert.equal(await filters.getAttribute('aria-expanded'), candidate ? 'false' : null);
        await search.fill('Synthetic test string with no events');
        await label('No events match').waitFor({ state: 'visible' });
        await capture('empty');
        await button('Reset filters').press('Enter');
        assert.equal(await search.inputValue(), '');
        const jazz = page.getByRole('button', { name: /Rooftop Jazz Night/ });
        await jazz.waitFor({ state: 'visible' });
        await button('Show map').press('Enter');
        await label('Map unavailable').waitFor({ state: 'visible' });
        await jazz.waitFor({ state: 'visible' });
        await button('Show list').press('Enter');
        assert.equal(await label('Map unavailable').count(), 0);
        await jazz.press('Enter');
        await label('Rooftop Jazz Night').first().waitFor({ state: 'visible' });
        await button('Back').press('Enter');
        await search.waitFor({ state: 'visible' });
        await button('Back').press('Enter');
        await brand.waitFor({ state: 'visible' });
        if (!dark) await turnOnDark();
        await button('Back').press('Enter');
        await home.waitFor({ state: 'visible' });
        await page.reload();
        await home.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await open();
        assert.equal(await header.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(14, 11, 29)');
        assert.equal((await preference()).main, mode);
        assert.equal((await preference()).features.gatherz, 'dark');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ candidate, mode, code, viewport, independentThemeAfterReload: true, homeHeaderHeight: 100, selectedDockTab: candidate, expandAndClose: true, emptyReset: true, mapFallback: true, eventReturn: true, sideEffects: fixture.sideEffects }));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
