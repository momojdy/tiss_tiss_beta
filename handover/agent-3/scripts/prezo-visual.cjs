const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const mainMode = process.env.VISUAL_MODE || 'light';
const dark = mainMode === 'dark';
const viewport = dark ? { width: 320, height: 740 } : { width: 390, height: 844 };
const locale = process.env.VISUAL_LOCALE || (dark ? 'fr' : 'en');
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(locale in languages);
const candidate = process.env.EXPECT_PREZO_ACCESSIBILITY === '1';
const server = serve(root);

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport,
      language: languages[locale],
      reducedMotion: 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['prezo']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(main => {
          if (!localStorage.getItem('wantiss.manual-appearance.v1')) {
            localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({ version: 1, main, allFeatures: null, features: {} }));
          }
        }, mainMode);
      },
      async exercise({ page, context, button, label, signIn, login, fixture }) {
        const buyerHome = page.getByTestId('home-search-input');
        const logo = page.getByRole('link', { name: 'Prezo home', exact: true });
        const tab = name => page.getByRole('tab', { name, exact: true });
        const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        const ink = () => logo.getByText('Prezo', { exact: true }).evaluate(node => getComputedStyle(node).color);
        const open = async () => {
          await expandCarousel(page, context);
          await button('Prezo', page.getByTestId('home-category-carousel')).press('Enter');
          await buyerHome.waitFor({ state: 'hidden' });
          await logo.waitFor();
        };
        const capture = async state => {
          if (process.env.VISUAL_CAPTURE === '1') {
            await page.screenshot({ path: path.join(output, `prezo-${state}-${locale}-${mainMode}.png`), animations: 'disabled' });
          }
        };
        await page.emulateMedia({ colorScheme: dark ? 'light' : 'dark' });
        await open();
        assert.equal(await ink(), 'rgb(18, 18, 18)');
        const homeTab = tab('Home');
        const selected = name => tab(name).getAttribute('aria-selected');
        const tablists = await page.getByRole('tablist').count();
        assert.equal(tablists, candidate ? 1 : 0);
        assert.equal(await selected('Home'), candidate ? 'true' : null);

        await tab('Profile').press('Enter');
        await label('Profile unavailable').waitFor();
        const themeSwitch = page.getByRole('switch', { name: 'Dark mode', exact: true });
        const initialChecked = await themeSwitch.getAttribute('aria-checked');
        assert.equal(initialChecked, candidate ? 'false' : null);
        await themeSwitch.press('Enter');
        assert.equal(await themeSwitch.getAttribute('aria-checked'), candidate ? 'true' : null);
        assert.equal((await preference()).main, mainMode);
        assert.equal((await preference()).features.prezo, 'dark');
        if (!dark) {
          await themeSwitch.press('Enter');
          assert.equal(await themeSwitch.getAttribute('aria-checked'), candidate ? 'false' : null);
        }
        await homeTab.press('Enter');
        await logo.waitFor();
        assert.equal(await ink(), dark ? 'rgb(243, 241, 239)' : 'rgb(18, 18, 18)');

        await tab('Explore').press('Enter');
        await label('No campaigns match').waitFor();
        assert.equal(await selected('Explore'), candidate ? 'true' : null);
        const search = page.getByRole('textbox', { name: 'Search campaigns' });
        await search.fill('Synthetic local search');
        await search.press('Enter');
        await button('Clear').press('Enter');
        assert.equal(await search.inputValue(), '');

        await button('Filters').press('Enter');
        await page.getByRole('heading', { name: 'Filters', exact: true }).waitFor();
        const duplicateAllControls = await button('All').count();
        assert.equal(duplicateAllControls, candidate ? 0 : 2);
        const live = button(candidate ? 'Status: Live' : 'Live');
        const allOrderTypes = button('Order type: All');
        const initialPressed = await live.getAttribute('aria-pressed');
        assert.equal(initialPressed, candidate ? 'false' : null);
        if (candidate) assert.equal(await allOrderTypes.getAttribute('aria-pressed'), 'true');
        await live.press('Enter');
        assert.equal(await live.getAttribute('aria-pressed'), candidate ? 'true' : null);
        if (candidate) assert.equal(await allOrderTypes.getAttribute('aria-pressed'), 'true');
        await capture('filters');
        await button('Apply').press('Enter');
        await page.getByRole('heading', { name: 'Filters', exact: true }).waitFor({ state: 'hidden' });
        await label('No campaigns match').waitFor();

        await tab('Orders').press('Enter');
        await label('No orders yet').waitFor();
        assert.equal(await selected('Orders'), candidate ? 'true' : null);
        await capture('empty-orders');
        if (!dark) {
          await tab('Profile').press('Enter');
          await themeSwitch.press('Enter');
        }
        await homeTab.press('Enter');
        await button('Exit Prezo').press('Enter');
        await buyerHome.waitFor();
        await page.reload();
        await buyerHome.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await open();
        assert.equal(await ink(), 'rgb(243, 241, 239)');
        assert.equal((await preference()).main, mainMode);
        assert.equal((await preference()).features.prezo, 'dark');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ candidate, mainMode, locale, viewport, tablists, initialChecked, initialPressed, duplicateAllControls, searchReturn: true, emptyCampaigns: true, emptyOrders: true, independentThemeAfterReload: true, sideEffects: fixture.sideEffects }));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
