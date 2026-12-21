const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw Error('Pass the Expo web export and evidence directory.');
const candidate = process.env.EXPECT_GLOWZ_SETTINGS_STATE === '1';
const main = process.env.VISUAL_MODE || 'light';
const compact = main === 'dark';
const viewport = compact ? { width: 320, height: 740 } : { width: 390, height: 844 };
const locale = process.env.VISUAL_LOCALE || (compact ? 'fr' : 'en');
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(locale in languages);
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
        await respond(homeFeatureRegistry(['glowz']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(mode => {
          if (!localStorage.getItem('wantiss.manual-appearance.v1')) {
            localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({ version: 1, main: mode, allFeatures: null, features: {} }));
          }
        }, main);
      },
      async exercise({ page, context, button, login, signIn, fixture }) {
        const buyerHome = page.getByTestId('home-search-input');
        const profile = page.getByRole('tab', { name: 'Profile', exact: true });
        const darkSwitch = page.getByRole('switch', { name: 'Dark mode', exact: true });
        const required = page.getByRole('switch', { name: 'Booking and payment', exact: true });
        const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        const openProfile = async () => {
          await expandCarousel(page, context);
          await button('Glowz', page.getByTestId('home-category-carousel')).press('Enter');
          await buyerHome.waitFor({ state: 'hidden' });
          await profile.or(darkSwitch).filter({ visible: true }).first().waitFor();
          if (!(await darkSwitch.isVisible())) await profile.press('Enter');
          await darkSwitch.waitFor();
        };
        const back = button('Back').filter({ visible: true }).last();
        await page.emulateMedia({ colorScheme: compact ? 'light' : 'dark' });
        await openProfile();
        const switchInk = () => darkSwitch.getByText('Dark mode', { exact: true }).evaluate(node => getComputedStyle(node).color);
        assert.equal(await switchInk(), 'rgb(55, 48, 45)');
        const first = await darkSwitch.getAttribute('aria-checked');
        const locked = await required.isDisabled();
        assert.equal(first, candidate ? 'false' : null);
        assert.equal(locked, candidate);
        assert.equal(await required.getAttribute('aria-checked'), candidate ? 'true' : null);
        await darkSwitch.press('Enter');
        assert.equal(await darkSwitch.getAttribute('aria-checked'), candidate ? 'true' : null);
        assert.equal(await switchInk(), 'rgb(245, 235, 227)');
        assert.equal((await preference()).features.glowz, 'dark');
        assert.equal((await preference()).main, main);
        if (process.env.VISUAL_CAPTURE === '1') {
          await darkSwitch.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(output, `glowz-profile-${locale}-main-${main}.png`), animations: 'disabled' });
        }
        await back.press('Enter');
        await profile.waitFor();
        await page.reload();
        await buyerHome.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await openProfile();
        assert.equal(await switchInk(), 'rgb(245, 235, 227)');
        assert.equal((await preference()).features.glowz, 'dark');
        assert.equal((await preference()).main, main);
        assert.equal(await darkSwitch.getAttribute('aria-checked'), candidate ? 'true' : null);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ candidate, main, locale, viewport, initialChecked: first, locked, independentGlowzDarkAfterReload: true, sideEffects: fixture.sideEffects }));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
