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
const locale = process.env.VISUAL_LOCALE || (dark ? 'fr' : 'en');
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(locale in languages);
const candidate = process.env.EXPECT_ARTS_LITS_ACCESSIBILITY === '1';
const animated = process.env.ARTS_LITS_ANIMATED === '1';
const inertSpill = process.env.EXPECT_ARTS_LITS_SPILL_INERT === '1';
const previewStates = process.env.ARTS_LITS_PREVIEW_STATES === '1';
const server = serve(root);

async function run() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport,
      language: languages[locale],
      reducedMotion: animated ? 'no-preference' : 'reduce',
      async handle({ method, endpoint, respond }) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['artsLits']));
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
        const buyerHome = page.getByTestId('home-search-input');
        const brand = page.getByTestId('arts-lits-section-header').getByText('Arts & Lits', { exact: true });
        const panel = page.getByTestId('arts-lits-detail-panel');
        const close = button('Close detail', panel);
        const heading = name => panel.getByRole('heading', { name, exact: true });
        const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        const ink = () => brand.evaluate(node => getComputedStyle(node).color);
        const open = async () => {
          await expandCarousel(page, context);
          await button('Arts & Lits', page.getByTestId('home-category-carousel')).press('Enter');
          await buyerHome.waitFor({ state: 'hidden' });
          await brand.waitFor();
        };
        const turnOnDark = async () => {
          await page.getByTestId('arts-lits-floating-quick-menu').press('Enter');
          await button('Switch to dark mode').click();
          if (animated) {
            const transition = page.getByTestId('arts-lits-target-arts-lits-section-header');
            await transition.waitFor({ state: 'attached' });
            const activeButtons = await button('Search').count();
            const focusProbe = await transition.evaluate(node => {
              const overlay = node.closest('[data-testid="arts-lits-spill-ink"]');
              const target = node.querySelector('button[aria-label="Search"]');
              target?.focus();
              return { inert: overlay?.inert === true, targetFocused: document.activeElement === target };
            });
            assert.equal(activeButtons, inertSpill ? 1 : 2);
            assert.equal(focusProbe.inert, inertSpill);
            assert.equal(focusProbe.targetFocused, !inertSpill);
            console.log(JSON.stringify({ searchButtonsDuringSpill: activeButtons, ...focusProbe }));
            await transition.waitFor({ state: 'detached', timeout: 12000 });
          }
          await page.waitForFunction(node => getComputedStyle(node).color === 'rgb(240, 233, 221)', await brand.elementHandle(), { timeout: 12000 });
          assert.equal((await preference()).main, mode);
          assert.equal((await preference()).features.artslits, 'dark');
        };
        const capture = async state => {
          if (process.env.VISUAL_CAPTURE === '1') {
            await page.screenshot({ path: path.join(output, `arts-lits-${state}-${locale}-${mode}.png`), animations: 'disabled' });
          }
        };

        await page.emulateMedia({ colorScheme: dark ? 'light' : 'dark' });
        await open();
        assert.equal(await ink(), 'rgb(34, 37, 34)');
        if (dark) await turnOnDark();

        await button('Search').press('Enter');
        await heading('Search').waitFor();
        const closeControls = await button('Close detail').count();
        assert.equal(closeControls, candidate ? 1 : 2);
        const search = panel.getByRole('textbox', { name: 'Search catalog' });
        await page.waitForFunction(input => document.activeElement === input, await search.elementHandle());
        await search.fill('Synthetic title with no matches');
        await label('No results. Try another title or creator.').waitFor();
        await capture('search-empty');
        await search.fill('Jane Eyre');
        const result = button(/Jane Eyre · Charlotte Brontë/, panel);
        await result.press('Enter');
        await heading('Jane Eyre').waitFor();
        await button('Previous detail', panel).press('Enter');
        await heading('Search').waitFor();
        assert.equal(await search.inputValue(), 'Jane Eyre');
        await close.press('Enter');
        await panel.waitFor({ state: 'hidden' });

        if (process.env.ARTS_LITS_BACKDROP === '1') {
          await button('Search').press('Enter');
          await heading('Search').waitFor();
          const bounds = await panel.boundingBox();
          assert(bounds && bounds.y > 48);
          await page.mouse.click(12, Math.floor(bounds.y / 2));
          await panel.waitFor({ state: 'hidden' });
          console.log(JSON.stringify({ backdropDismissal: true }));
        }
        const display = page.getByText('Display options', { exact: true }).locator('..');
        await display.scrollIntoViewIfNeeded();
        await display.press('Enter');
        await heading('Preview controls').waitFor();
        const region = button(candidate ? 'Preview region, Haiti' : 'Haiti', panel);
        const collapsed = await region.getAttribute('aria-expanded');
        assert.equal(collapsed, candidate ? 'false' : null);
        await region.press('Enter');
        assert.equal(await region.getAttribute('aria-expanded'), candidate ? 'true' : null);
        const regions = panel.getByRole('radiogroup', { name: 'Preview region', exact: true });
        assert.equal(await regions.count(), candidate ? 1 : 0);
        const haiti = panel.getByRole('radio', { name: 'Haiti', exact: true });
        const canada = panel.getByRole('radio', { name: 'Canada', exact: true });
        const checked = await haiti.getAttribute('aria-checked');
        assert.equal(checked, candidate ? 'true' : null);
        assert.equal(await canada.getAttribute('aria-checked'), candidate ? 'false' : null);
        await canada.scrollIntoViewIfNeeded();
        await capture('display-options');
        await canada.press('Enter');
        const nextRegion = button(candidate ? 'Preview region, Canada' : 'Canada', panel);
        await nextRegion.waitFor();
        if (candidate) assert.equal(await nextRegion.getAttribute('aria-expanded'), 'false');
        if (previewStates) {
          const dictionary = { fr: ['French', 'Réduire la sélection'], ht: ['Haitian Creole', 'Fèmen seleksyon an'] };
          const [language, localizedAction] = dictionary[locale];
          await button('Section copy language, English', panel).press('Enter');
          await panel.getByRole('radio', { name: language, exact: true }).press('Enter');
          await button('Connection / catalog, Normal', panel).press('Enter');
          await panel.getByRole('radio', { name: 'Error', exact: true }).press('Enter');
          await close.press('Enter');
          await label(localizedAction).waitFor();
          await label('Could not refresh the cultural edit. Showing the last available catalog.').waitFor();
          await button('Retry').press('Enter');
          await label('Loading your cultural edit…').waitFor();
          await label('Loading your cultural edit…').waitFor({ state: 'hidden' });
          await page.getByTestId('arts-lits-marketplace-grid').waitFor();
        } else {
          await close.press('Enter');
        }
        await panel.waitFor({ state: 'hidden' });
        await page.getByTestId('arts-lits-home-scroll').evaluate(node => { node.scrollTop = 0; });
        if (!dark) await turnOnDark();
        await button('Back to Wantiss').press('Enter');
        await buyerHome.waitFor();
        await page.reload();
        await buyerHome.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await open();
        assert.equal(await ink(), 'rgb(240, 233, 221)');
        assert.equal((await preference()).main, mode);
        assert.equal((await preference()).features.artslits, 'dark');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ candidate, mode, locale, viewport, animated, previewStates, closeControls, collapsed, checked, searchReturn: true, regionSelection: true, independentThemeAfterReload: true, sideEffects: fixture.sideEffects }));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
