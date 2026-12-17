const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [web, out] = process.argv.slice(2);
const feature = process.env.VISUAL_FEATURE;
const titles = { goodies: 'Goodies', stayz: 'Stays', glowz: 'Glowz' };
const title = titles[feature];
const registered = ['woulib', 'konsoliss', 'stayz', 'flyz', 'frenzies', 'artsLits', 'gatherz', 'glowz',
  'prezo', 'goodies', 'services', 'habita', 'rideza', 'bidz', 'globiz', 'streamz', 'topup', 'dealz', 'lutz', 'sourcingPlus'];

if (!web || !out || !title) throw new Error('Pass a web export, evidence directory and VISUAL_FEATURE.');
const dark = process.env.VISUAL_MODE === 'dark';
const expectTabs = process.env.EXPECT_FEATURE_TABS === '1';
const expectAppearance = process.env.EXPECT_FEATURE_APPEARANCE === '1';
const probePersistence = process.env.PROBE_FEATURE_PERSISTENCE === '1';
const viewport = dark ? { width: 320, height: 740 } : { width: 390, height: 844 };
const server = serve(path.resolve(web));

async function expandCarousel(page, context) {
  const carousel = page.getByTestId('home-category-carousel');
  await carousel.waitFor();
  const box = await carousel.boundingBox();
  const input = await context.newCDPSession(page);
  const x = Math.round(box.x + box.width * .8);
  const y = Math.round(box.y + box.height * .5);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 12; step++) {
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - step * 13, y }] });
    await page.waitForTimeout(25);
  }
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(node => node.offsetHeight > 230, await carousel.elementHandle());
}

async function handle({ route, method, endpoint, respond }) {
  if (method !== 'POST') return false;
  if (endpoint.endsWith('/wantiss_feature_entry_registry_v3')) {
    await respond({ v: 3, policy: 'legacy_compatibility', new_release: false, market_grant: false,
      entries: registered.map(name => ({ feature: name, entry: name === 'goodies' ? 'legacy_goodies' : Object.hasOwn(titles, name) ? 'legacy_source' : 'unavailable' })) });
    return true;
  }
  if (endpoint.endsWith('/get_my_goodies_access_status')) {
    await respond([{ status: 'active' }]);
    return true;
  }
  return false;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport, reducedMotion: 'reduce', handle,
      exercise: async ({ page, context, button, label, signIn }) => {
        const home = page.getByTestId('home-search-input');
        const mainPalette = () => home.evaluate(node => getComputedStyle(node.parentElement).backgroundColor);
        const initialMainColor = await mainPalette();
        if (feature !== 'goodies') await expandCarousel(page, context);
        await button(title).tap();
        await home.waitFor({ state: 'hidden' });
        const tab = name => page.getByRole('tab', { name, exact: feature !== 'stayz' });
        const result = { feature, viewport, mode: dark ? 'dark' : 'light' };
        if (feature === 'goodies') {
          const quickMenu = button('Open Goodies quick menu');
          const surfaceColor = () => quickMenu.evaluate(node => {
            let parent = node.parentElement;
            while (parent) {
              const color = getComputedStyle(parent).backgroundColor;
              if (color !== 'rgba(0, 0, 0, 0)') return color;
              parent = parent.parentElement;
            }
            return '';
          });
          await quickMenu.waitFor();
          if (dark) {
            await button('Open Goodies quick menu').click();
            await button('Dark Mode').click();
          }
          const categories = tab('Categories');
          result.categoryTab = await categories.count();
          if (expectTabs) assert.equal(result.categoryTab, 1);
          if (result.categoryTab) {
            await categories.click();
            assert.equal(await categories.getAttribute('aria-selected'), 'true');
            assert.equal(await tab('Home').getAttribute('aria-selected'), 'false');
            await tab('Cart').click();
            await label('Your cart').waitFor();
            assert.equal(await tab('Cart').getAttribute('aria-selected'), 'true');
            await tab('Home').click();
            assert.equal(await tab('Home').getAttribute('aria-selected'), 'true');
          } else {
            await label('Categories').click();
            await label('Home').click();
          }
          result.surfaceColor = await surfaceColor();
          if (expectAppearance) assert.equal(result.surfaceColor, dark ? 'rgb(18, 18, 20)' : 'rgb(255, 255, 255)');
          if (dark && (expectAppearance || probePersistence)) {
            await page.reload();
            await home.or(button('Sign in')).first().waitFor();
            if (!(await home.isVisible())) await signIn();
            await home.waitFor();
            result.mainPalettePreserved = await mainPalette() === initialMainColor;
            await button(title).tap();
            await quickMenu.waitFor();
            result.surfaceAfterReload = await surfaceColor();
            if (expectAppearance) {
              assert.equal(result.mainPalettePreserved, true);
              assert.equal(result.surfaceAfterReload, result.surfaceColor);
            }
          }
        } else if (feature === 'stayz') {
          await label('Find your kind of stay').waitFor();
          if (dark) {
            await tab('Profile').click();
            await page.getByRole('switch').click();
          }
          const saved = tab('Saved');
          await saved.click();
          await label('Nothing saved yet').waitFor();
          assert.equal(await saved.getAttribute('aria-selected'), 'true');
          result.selectedState = 'true';
          const messages = tab('Messages').getByText('Messages', { exact: true });
          result.messages = await messages.evaluate(node => {
            const style = getComputedStyle(node);
            return { width: node.clientWidth, contentWidth: node.scrollWidth,
              font: style.fontSize, ellipsis: style.textOverflow,
              margin: style.margin, parentWidth: node.parentElement.clientWidth };
          });
          if (process.env.EXPECT_STAYZ_DOCK_FIT === '1') assert(result.messages.contentWidth <= result.messages.width + 1);

          const back = button('Back').filter({ visible: true }).last();
          result.back = await back.evaluate(node => ({
            surface: getComputedStyle(node).backgroundColor, icon: getComputedStyle(node.firstElementChild).color,
            width: node.offsetWidth, height: node.offsetHeight,
          }));
          if (expectAppearance) {
            assert.equal(result.back.surface, dark ? 'rgb(27, 33, 41)' : 'rgb(255, 255, 255)');
            assert.deepEqual([result.back.width, result.back.height], [36, 36]);
          }
        } else {
          const profile = tab('Profile');
          if (dark) {
            await profile.click();
            await page.getByRole('switch', { name: 'Dark mode', exact: true }).click();
            await button('Back').filter({ visible: true }).last().click();
          }
          const favorites = tab('Favorites');
          await favorites.click();
          await label('Favorites').waitFor();
          result.selectedState = await favorites.getAttribute('aria-selected');
          if (expectTabs) {
            assert.equal(result.selectedState, 'true');
            assert.equal(await tab('Home').getAttribute('aria-selected'), 'false');
          }
          if (!dark) {
            await profile.click();
            await label('Dark mode').waitFor();
            await button('Back').filter({ visible: true }).last().click();
            await favorites.click();
          }
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(out, feature + '-' + result.mode + '.png'), animations: 'disabled' });
        fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
        console.log(JSON.stringify(result));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
