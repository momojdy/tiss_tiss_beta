const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [web, out] = process.argv.slice(2);
const feature = process.env.VISUAL_FEATURE;
const inventoryCase = feature === 'stayz' && process.env.STAYZ_CASE === 'inventory';
const bookingsCase = feature === 'glowz' && process.env.GLOWZ_CASE === 'bookings';
const titles = { goodies: 'Goodies', stayz: 'Stays', glowz: 'Glowz', habita: 'Habita', services: 'Services', rideza: 'Rideza', bidz: 'Bidz', konsoliss: 'Konsoliss' };
const title = titles[feature];
const locale = process.env.VISUAL_LOCALE || 'en';
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(Object.hasOwn(languages, locale));
const goodies = {};
const goodiesSource = fs.readFileSync(path.join(__dirname, '../../../src/features/Goodies/i18n/dict.ts'), 'utf8');
new Function('exports', ts.transpileModule(goodiesSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(goodies);
const goodiesLabel = source => goodies.DICT[source]?.[locale] ?? source;

const registered = ['woulib', 'konsoliss', 'stayz', 'flyz', 'frenzies', 'artsLits', 'gatherz', 'glowz',
  'prezo', 'goodies', 'services', 'habita', 'rideza', 'bidz', 'globiz', 'streamz', 'topup', 'dealz', 'lutz', 'sourcingPlus'];

if (!web || !out || !title) throw new Error('Pass a web export, evidence directory and VISUAL_FEATURE.');
const dark = process.env.VISUAL_MODE === 'dark';
const capture = process.env.VISUAL_CAPTURE !== '0';
const expectTabs = process.env.EXPECT_FEATURE_TABS === '1';
const expectAppearance = process.env.EXPECT_FEATURE_APPEARANCE === '1';
const probePersistence = process.env.PROBE_FEATURE_PERSISTENCE === '1';
const viewport = dark ? { width: 320, height: 740 } : { width: 390, height: 844 };
const server = serve(path.resolve(web));
const stayzManifest = inventoryCase ? require('../../agent-4/manifests/stayz-publication-fixtures.json') : null;
const publicStayzRows = stayzManifest?.properties.filter(row => row.state === 'published').map(row => ({
  id: row.id, title: row.title, description: 'Synthetic publication fixture',
  price: Number(row.usdNightly), verified: true, photos: [],
  attributes: { ptype: 'Hotel', country: 'Haiti', city: 'Port-au-Prince', guests: 2, modes: ['Overnight'] },
})) ?? [];
const diagnostic = 'Synthetic listing error: inventory-qa.example.test';
let nextInventoryReadFails = false;
let inventoryEmpty = false;

async function expandCarousel(page, context) {
  const carousel = page.getByTestId('home-category-carousel');
  await carousel.waitFor();
  const box = await carousel.boundingBox();
  if (!box) return;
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

async function setConnected(page, connected) {
  await page.evaluate(online => {
    if (online) delete navigator.onLine;
    else Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
    navigator.connection?.dispatchEvent(new Event('change'));
  }, connected);
}

async function handle({ route, method, endpoint, url, respond }) {
  if (inventoryCase && method === 'GET' && endpoint === '/rest/v1/stayz_listings_view') {
    const id = url.searchParams.get('id');
    if (id) {
      const item = publicStayzRows.find(row => id === 'eq.' + row.id);
      assert(item, 'Only a synthetic published property can open');
      await respond(item);
    } else if (nextInventoryReadFails) {
      nextInventoryReadFails = false;
      await respond({ message: diagnostic }, 400);
    } else await respond(inventoryEmpty ? [] : publicStayzRows);
    return true;
  }
  if (method !== 'POST') return false;
  if (inventoryCase && ['/rest/v1/rpc/stayz_unavailable_listings', '/rest/v1/rpc/stayz_unavailable_dates',
    '/rest/v1/rpc/stayz_notices'].includes(endpoint)) {
    await respond([]);
    return true;
  }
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
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport, reducedMotion: 'reduce', language: languages[locale], handle,
      exercise: async ({ page, context, button, label, signIn }) => {
        const home = page.getByTestId('home-search-input');
        const mainDock = page.getByTestId('home-dock-me');
        const mainPalette = () => (['habita', 'services', 'rideza', 'bidz'].includes(feature) ? mainDock : home)
          .evaluate(node => getComputedStyle(node.parentElement).backgroundColor);
        const initialMainColor = await mainPalette();
        if (feature !== 'goodies') await expandCarousel(page, context);
        if (['services', 'rideza', 'bidz', 'konsoliss'].includes(feature)) await button(title).press('Enter');
        else await button(title).tap();
        await home.waitFor({ state: 'hidden' });
        const tab = name => page.getByRole('tab', { name, exact: feature !== 'stayz' });
        const result = { feature, viewport, mode: dark ? 'dark' : 'light', locale };
        if (feature === 'goodies') {
          const quickMenu = button(goodiesLabel('Open Goodies quick menu'));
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
            await button(goodiesLabel('Open Goodies quick menu')).click();
            await button(goodiesLabel('Dark Mode')).click();
          }
          const categories = tab(goodiesLabel('Categories'));
          result.categoryTab = await categories.count();
          if (expectTabs) assert.equal(result.categoryTab, 1);
          if (result.categoryTab) {
            await categories.click();
            assert.equal(await categories.getAttribute('aria-selected'), 'true');
            assert.equal(await tab(goodiesLabel('Home')).getAttribute('aria-selected'), 'false');
            await tab(goodiesLabel('Cart')).click();
            const localizedTitle = label(goodiesLabel('Your cart'));
            const fallbackTitle = label('Your cart');
            await localizedTitle.or(fallbackTitle).first().waitFor();
            result.cartTitleUsesSourceFallback = locale !== 'en' && !(await localizedTitle.isVisible());
            assert.equal(await tab(goodiesLabel('Cart')).getAttribute('aria-selected'), 'true');
            for (const name of ['Home', 'Categories', 'Orders', 'Cart']) await tab(goodiesLabel(name)).waitFor();
            await tab(goodiesLabel('Home')).click();
            assert.equal(await tab(goodiesLabel('Home')).getAttribute('aria-selected'), 'true');
          } else {
            await label(goodiesLabel('Categories')).click();
            await label(goodiesLabel('Home')).click();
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
            await tab('Home').click();
          }
          if (inventoryCase) {
            const openHotels = async () => {
              const category = page.getByRole('button').filter({ has: page.getByText('Hotels', { exact: true }) }).first();
              await category.evaluate(node => node.scrollIntoView({ block: 'center' }));
              await category.tap();
            };
            nextInventoryReadFails = true;
            await openHotels();
            await label('Results').waitFor();
            await label('Something went wrong').waitFor();
            result.internalDiagnosticVisible = await label(diagnostic).isVisible();
            if (process.env.EXPECT_STAYZ_RECOVERY_COPY === '1') {
              assert.equal(result.internalDiagnosticVisible, false);
              await page.getByRole('alert').getByText('Please try again.', { exact: true }).waitFor();
            }
            if (capture) await page.screenshot({ path: path.join(out, 'stayz-inventory-error.png'), animations: 'disabled' });
            await button('Try again').click();
            await label('3 stays found').waitFor();
            for (const item of publicStayzRows) await label(item.title).waitFor();
            for (const item of stayzManifest.properties.filter(row => row.state !== 'published')) {
              assert.equal(await page.getByText(item.title, { exact: true }).count(), 0);
            }
            await label(publicStayzRows[0].title).click();
            await page.getByLabel('Open photos').waitFor();
            await label(publicStayzRows[0].title).waitFor();
            await button('Back').filter({ visible: true }).last().click();
            await label('3 stays found').waitFor();
            await button('Back').filter({ visible: true }).last().click();
            await label('Find your kind of stay').waitFor();
            result.publishedRows = publicStayzRows.length;
            result.pendingAndPausedExcludedByFixture = true;
            result.propertyReturnedToResults = true;
            inventoryEmpty = true;
            await openHotels();
            await label('No stays match').waitFor();
            assert.equal(await label(diagnostic).count(), 0);
            result.emptyAfterReload = true;
          } else {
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
          }
        } else if (feature === 'konsoliss') {
          const catalog = {};
          const catalogSource = fs.readFileSync(path.join(__dirname, '../../../src/screens/Konsoliss/cms/catalog.ts'), 'utf8');
          new Function('exports', ts.transpileModule(catalogSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(catalog);
          const copy = catalog.konsolissLocaleDefaults(locale);
          const launcher = page.getByText(copy['home.calc.title'], { exact:true });
          await launcher.waitFor();
          if (dark) {
            await button(copy['a11y.quickMenu']).click();
            await button(copy['menu.dark']).click();
          }
          await launcher.click();
          const dialog = page.getByRole('dialog');
          await dialog.getByText(copy['calc.heading'], { exact:true }).waitFor();
          const resultText = volume => dialog.getByText(copy['calc.estimate'].replace('{volume}', volume), { exact:true });
          const keys = ['length', 'width', 'height', 'quantity'];
          const fields = keys.map(key => dialog.getByPlaceholder(copy['calc.' + key], { exact:true }));
          result.explicitFieldLabels = await Promise.all(fields.map(field => field.getAttribute('aria-label')));
          assert.equal(await fields[3].inputValue(), '1');
          await resultText('—').waitFor();
          for (const [index, value] of ['10,5','20','50','2'].entries()) await fields[index].fill(value);
          const estimate = resultText('0.021');
          await estimate.waitFor();
          result.estimateLive = await estimate.getAttribute('aria-live');
          await fields[3].fill('1.5');
          const error = dialog.getByText(copy['calc.invalid'], { exact:true });
          await error.waitFor();
          await resultText('—').waitFor();
          result.errorLive = await error.getAttribute('aria-live');
          await fields[3].fill('2');
          await estimate.waitFor();
          await error.waitFor({ state:'hidden' });
          result.decimalCommaAndCorrection = true;
          result.fieldBackground = await fields[0].evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(result.fieldBackground, dark ? 'rgb(36, 26, 24)' : 'rgb(255, 249, 194)');
          const close = button(copy['common.close'], dialog);
          result.closeButton = await close.count() === 1;
          if (process.env.EXPECT_KONSOLISS_CALC === '1') {
            assert.deepEqual(result.explicitFieldLabels, keys.map(key => copy['calc.' + key]));
            assert.equal(result.estimateLive, 'polite');
            assert.equal(result.errorLive, 'polite');
            assert.equal(result.closeButton, true);
          }
          await fields[3].blur();
          if (capture) await page.screenshot({ path:path.join(out, 'konsoliss-calculator.png'), animations:'disabled' });
          if (result.closeButton) {
            await close.press('Enter');
            await dialog.waitFor({ state:'hidden' });
            await launcher.waitFor();
            result.keyboardClosed = true;
          }
        } else if (feature === 'bidz') {
          const root = page.getByTestId('bidz-home-root');
          const dock = root.getByTestId('bidz-bottom-nav');
          const panel = root.getByTestId('bidz-panel');
          const search = root.getByTestId('bidz-search-input');
          const quick = root.getByTestId('bidz-quick-menu');
          const unavailable = 'Live auctions, bidding, purchases and auction timers are not available yet.';
          await root.getByText(unavailable, { exact:true }).first().waitFor();
          if (dark) {
            await quick.click();
            await root.getByTestId('bidz-menu-dark').click();
          }
          result.surface = await root.evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(result.surface, dark ? 'rgb(23, 43, 40)' : 'rgb(247, 242, 236)');
          result.dock = await dock.evaluate(node => ({ width:node.offsetWidth, height:node.offsetHeight,
            radius:getComputedStyle(node).borderRadius, background:getComputedStyle(node).backgroundColor }));
          assert.deepEqual(result.dock, { width:viewport.width - 28, height:65, radius:'18px',
            background:dark ? 'rgba(35, 59, 54, 0.88)' : 'rgba(247, 242, 236, 0.88)' });
          result.categoryWidths = {};
          for (const name of ['All', 'Electronics', 'Fashion', 'Home', 'Collectibles', 'Art']) {
            result.categoryWidths[name] = await button(name, root).getByText(name, { exact:true }).evaluate(node => ({
              width:node.clientWidth, text:node.scrollWidth,
            }));
          }
          if (process.env.EXPECT_BIDZ_CONTROLS === '1') {
            for (const { width, text } of Object.values(result.categoryWidths)) assert(text <= width);
          }
          if (capture) await page.screenshot({ path:path.join(out, 'bidz-categories.png'), animations:'disabled' });
          await search.fill('synthetic auction search');
          await root.getByText('Search results', { exact:true }).waitFor();
          await root.getByText(unavailable, { exact:true }).waitFor();
          const browse = dock.getByRole('tab', { name:'Browse', exact:true });
          result.browseSelected = await browse.getAttribute('aria-selected');
          await button('Filters', root).click();
          await panel.getByText(unavailable, { exact:true }).waitFor();
          const sort = button('Price: low to high', panel);
          result.sortButton = await sort.count() === 1;
          if (result.sortButton) await sort.press('Enter');
          else await panel.getByText('Price: low to high', { exact:true }).click();
          await panel.waitFor({ state:'hidden' });
          assert.equal(await search.inputValue(), 'synthetic auction search');
          await setConnected(page, false);
          await root.getByText('You’re offline. Reconnect to check again.', { exact:true }).waitFor();
          const retry = button('Try again', root);
          result.retryButton = await retry.count() === 1;
          if (result.retryButton) {
            await retry.press('Enter');
            await root.getByText('You’re offline. Reconnect to check again.', { exact:true }).waitFor();
          }
          await setConnected(page, true);
          await root.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await search.inputValue(), 'synthetic auction search');
          result.offlineSearchRecovered = true;
          const bids = dock.getByRole('tab', { name:'My bids', exact:true });
          await bids.click();
          result.myBidsSelected = await bids.getAttribute('aria-selected');
          result.bidFilters = {};
          for (const name of ['Following', 'Active', 'Won', 'Lost', 'Offers']) {
            const filter = root.getByRole('tab', { name, exact:true });
            if (await filter.count()) {
              await filter.press('Enter');
              result.bidFilters[name] = await filter.getAttribute('aria-selected');
            } else {
              await root.getByText(name, { exact:true }).click();
              result.bidFilters[name] = null;
            }
            await root.getByText(unavailable, { exact:true }).waitFor();
          }
          assert.equal(await root.getByRole('button', { name:/^(Bid|Buy|Pay)\b/ }).count(), 0);
          if (process.env.EXPECT_BIDZ_CONTROLS === '1') {
            for (const key of ['browseSelected', 'myBidsSelected']) assert.equal(result[key], 'true');
            assert.deepEqual(Object.values(result.bidFilters), ['true','true','true','true','true']);
            assert.equal(result.sortButton, true);
            assert.equal(result.retryButton, true);
          }
          if (capture) await page.screenshot({ path:path.join(out, 'bidz-bidding-guard.png'), animations:'disabled' });
          await root.getByTestId('bidz-back').click();
          await root.getByText('Bidz Battles.', { exact:true }).waitFor();
          await root.getByTestId('bidz-back').click();
          await home.waitFor();
          assert.equal(await mainPalette(), initialMainColor);
          result.mainPalettePreserved = true;
        } else if (feature === 'rideza') {
          const root = page.getByTestId('rideza-home-root');
          const dock = root.getByTestId('rideza-bottom-nav');
          const panel = root.getByTestId('rideza-panel');
          const unavailable = 'Live vehicles, parts, rentals and bookings are not available yet.';
          const homeSearch = root.getByTestId('rideza-text-search');
          const quick = root.getByTestId('rideza-quick-menu');
          const setDock = name => dock.getByRole('tab', { name:new RegExp(`${name}$`) });
          const header = root.getByTestId('rideza-header');
          const accessibility = await context.newCDPSession(page);
          const inAccessibilityTree = async name => {
            const { root:{ nodeId:document } } = await accessibility.send('DOM.getDocument');
            const { nodeId } = await accessibility.send('DOM.querySelector', { nodeId:document, selector:`[data-testid="rideza-${name}"]` });
            const { nodes } = await accessibility.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives:false });
            return nodes.some(node => !node.ignored);
          };
          await homeSearch.waitFor();
          if (dark) {
            await quick.click();
            await root.getByTestId('rideza-menu-dark').click();
          }
          result.surface = await root.evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(result.surface, dark ? 'rgb(16, 21, 29)' : 'rgb(242, 244, 247)');
          result.shell = await root.evaluate(node => {
            const find = name => node.querySelector(`[data-testid="rideza-${name}"]`);
            const dock = find('bottom-nav');
            const style = getComputedStyle(dock);
            return { height:dock.offsetHeight, width:dock.offsetWidth, radius:style.borderRadius,
              background:style.backgroundColor, searchRadius:getComputedStyle(find('text-search')).borderRadius,
              rentalRadius:getComputedStyle(find('rental-search')).borderRadius,
              titleWeight:getComputedStyle([...find('header').querySelectorAll('div')].find(child => child.textContent === 'Rideza')).fontWeight };
          });
          assert.deepEqual(result.shell, { height:65, width:viewport.width - 28, radius:'18px',
            background:dark ? 'rgba(24, 33, 44, 0.88)' : 'rgba(255, 255, 255, 0.88)', searchRadius:'7px', rentalRadius:'9px', titleWeight:'600' });
          result.homeSelected = await setDock('Home').getAttribute('aria-selected');
          result.namedHomeTab = await dock.getByRole('tab', { name:'Home', exact:true }).count() === 1;
          result.defaultDepartmentSelected = await header.getByRole('tab', { name:'For You', exact:true }).getAttribute('aria-selected');
          await homeSearch.click();
          const input = panel.getByRole('textbox', { name:'Cars, brands, parts & services', exact:true });
          await input.fill('synthetic vehicle search');
          await panel.getByText(unavailable, { exact:true }).waitFor();
          await setConnected(page, false);
          await panel.getByText('You’re offline. Reconnect to check again.', { exact:true }).waitFor();
          await setConnected(page, true);
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await input.inputValue(), 'synthetic vehicle search');
          result.searchDraftRetained = true;
          result.backgroundTabExposed = await inAccessibilityTree('tab-home');
          result.backgroundSearchExposed = await inAccessibilityTree('text-search');
          await input.focus();
          for (let step = 0; step < 7; step++) {
            await page.keyboard.press('Tab');
            const behind = await page.evaluate(() => !!document.activeElement?.closest('[data-testid="rideza-scroll"], [data-testid="rideza-bottom-nav"]'));
            if (behind) result.tabReachedBackground = true;
          }
          result.tabReachedBackground ??= false;
          if (capture) await page.screenshot({ path:path.join(out, 'rideza-search-guard.png'), animations:'disabled' });
          await quick.click();
          await button('Close menu', root).waitFor();
          result.coveredSearchInputExposed = await inAccessibilityTree('search-input');
          await button('Close menu', root).click();
          await input.waitFor();
          assert.equal(await input.inputValue(), 'synthetic vehicle search');
          await panel.getByTestId('rideza-panel-close').press('Enter');
          await homeSearch.waitFor();
          await root.getByTestId('rideza-rental-search').click();
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await panel.getByRole('textbox').count(), 0);
          await panel.getByTestId('rideza-panel-close').click();
          await panel.waitFor({ state:'hidden' });
          await header.getByRole('tab', { name:'Buy', exact:true }).click();
          result.buySelected = await header.getByRole('tab', { name:'Buy', exact:true }).getAttribute('aria-selected');
          if (process.env.EXPECT_RIDEZA_CONTROLS === '1') {
            assert.deepEqual([result.homeSelected, result.defaultDepartmentSelected, result.buySelected], ['true','true','true']);
            assert.equal(result.namedHomeTab, true);
            assert.equal(result.backgroundTabExposed, false);
            assert.equal(result.backgroundSearchExposed, false);
            assert.equal(result.tabReachedBackground, false);
            assert.equal(result.coveredSearchInputExposed, false);
          }
          await root.getByTestId('rideza-back').click();
          await home.waitFor();
          assert.equal(await mainPalette(), initialMainColor);
          result.mainPalettePreserved = true;
        } else if (feature === 'services') {
          const root = page.getByTestId('services-home-root');
          const dock = root.getByTestId('services-bottom-nav');
          const panel = page.getByTestId('services-panel');
          const unavailable = 'Live services, requests and job applications are not available yet.';
          await root.getByText(unavailable, { exact:true }).first().waitFor();
          if (dark) {
            await root.getByTestId('services-quick-menu').click();
            await page.getByTestId('services-menu-dark').click();
          }
          result.surface = await root.evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(result.surface, dark ? 'rgb(33, 26, 49)' : 'rgb(252, 251, 255)');
          result.dockFrame = await dock.evaluate(node => {
            const frame = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            return { height:frame.height, width:frame.width, radius:style.borderRadius, background:style.backgroundColor };
          });
          assert.deepEqual(result.dockFrame, {
            height:65, width:viewport.width - 28, radius:'18px',
            background:dark ? 'rgba(33, 26, 49, 0.88)' : 'rgba(255, 255, 255, 0.88)',
          });
          const selected = {};
          const select = async (name) => {
            const control = dock.getByRole('tab', { name, exact:true });
            await control.click();
            selected[name] = await control.getAttribute('aria-selected');
          };
          await select('Jobs');
          await button(/^Search jobs/, root).click();
          const input = panel.getByRole('textbox', { name:'Search', exact:true });
          await panel.getByText(unavailable, { exact:true }).waitFor();
          await input.fill('synthetic job search');
          await button('Search', panel).press('Enter');
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await panel.getByText(/No matching results/).count(), 0);
          await setConnected(page, false);
          await panel.getByText('You’re offline. Reconnect to check again.', { exact:true }).waitFor();
          await setConnected(page, true);
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await input.inputValue(), 'synthetic job search');
          result.offlineSearchRecovered = true;
          const backdrop = button('Dismiss sheet');
          result.namedBackdropButton = await backdrop.count() === 1;
          await button('Close', panel).press('Enter');
          await panel.waitFor({ state:'hidden' });
          await button(/^Search jobs/, root).waitFor();
          await select('Requests');
          await button('Post a request', root).click();
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await panel.getByRole('textbox').count(), 0);
          await button('Close', panel).click();
          await panel.waitFor({ state:'hidden' });
          await select('Messages');
          await root.getByText('Feature conversations are not connected here yet.', { exact:true }).waitFor();
          await button('Open Wantiss Messages', root).waitFor();
          await select('Hub');
          assert.equal(await root.getByText('Display options', { exact:true }).count(), 0);
          await select('Home');
          const filter = button('Filters', root);
          result.namedHomeFilterButton = await filter.count() === 1;
          if (result.namedHomeFilterButton) await filter.press('Enter');
          else await root.getByLabel('Filters', { exact:true }).click();
          await panel.getByText(unavailable, { exact:true }).waitFor();
          assert.equal(await panel.getByRole('textbox').count(), 0);
          if (capture) await page.screenshot({ path:path.join(out, 'services-filters-guard.png'), animations:'disabled' });
          if (result.namedBackdropButton) await backdrop.press('Enter');
          else await button('Close', panel).click();
          await panel.waitFor({ state:'hidden' });
          result.dockSelection = selected;
          if (process.env.EXPECT_SERVICES_CONTROLS === '1') {
            assert.equal(result.namedBackdropButton, true);
            assert.equal(result.namedHomeFilterButton, true);
            assert.deepEqual(Object.values(selected), ['true','true','true','true','true']);
            assert.equal(await dock.getByRole('tab', { name:'Jobs', exact:true }).getAttribute('aria-selected'), 'false');
          }
          await root.getByTestId('services-back').click();
          await home.waitFor();
          assert.equal(await mainPalette(), initialMainColor);
          result.mainPalettePreserved = true;
          result.guardedFlows = ['jobs search', 'post request', 'messages', 'hub', 'filters'];
        } else if (feature === 'habita') {
          const root = page.getByTestId('habita-home-root');
          const state = root.getByTestId('habita-data-state');
          const dock = root.getByTestId('habita-bottom-nav');
          const panel = page.getByTestId('habita-panel');
          const unavailable = 'Live property listings, map results and visit requests are not available yet.';
          await state.getByText(unavailable, { exact:true }).waitFor();
          if (dark) {
            await root.getByTestId('habita-quick-menu').click();
            await page.getByTestId('habita-menu-dark').click();
          }
          const surface = () => root.evaluate(node => getComputedStyle(node).backgroundColor);
          const expectedSurface = dark ? 'rgb(33, 25, 24)' : 'rgb(252, 248, 239)';
          await page.waitForFunction(({ expectedSurface }) =>
            getComputedStyle(document.querySelector('[data-testid="habita-home-root"]')).backgroundColor === expectedSurface,
          { expectedSurface });
          result.featureSurface = await surface();
          const explore = dock.getByRole('tab', { name:'Explore', exact:true });
          result.exploreSelected = await explore.getAttribute('aria-selected');
          assert.equal(await root.getByTestId('habita-native-live-map').count(), 0);
          await dock.getByRole('tab', { name:'Saved', exact:true }).press('Enter');
          await panel.getByText('Saved properties are unavailable.', { exact:true }).waitFor();
          const panelClose = button('Close', panel);
          result.savedCloseButton = await panelClose.count() === 1;
          const closeText = panel.getByText('Close', { exact:true });
          if (result.savedCloseButton) await panelClose.press('Enter');
          else await closeText.click();
          await panel.waitFor({ state:'hidden' });
          await dock.getByRole('tab', { name:'Inquiries', exact:true }).click();
          await panel.getByText(unavailable, { exact:true }).waitFor();
          await button('Wantiss Messages', panel).waitFor();
          result.inquiriesCloseCount = await panel.getByText('Close', { exact:true }).count();
          if (capture) await page.screenshot({ path:path.join(out, 'habita-inquiries.png'), animations:'disabled' });
          await button('Close', panel).first().click();
          await panel.waitFor({ state:'hidden' });
          result.inquiriesCloseReturned = await state.isVisible();
          if (process.env.EXPECT_HABITA_OVERLAY === '1') {
            assert.equal(result.exploreSelected, 'true');
            assert.equal(await dock.getByRole('tab', { name:'Saved', exact:true }).getAttribute('aria-selected'), 'false');
            assert.equal(result.savedCloseButton, true);
            assert.equal(result.inquiriesCloseCount, 1);
            assert.equal(result.inquiriesCloseReturned, true);
          }
          await setConnected(page, false);
          await state.getByText('You’re offline. Reconnect to check again.', { exact:true }).waitFor();
          await button('Try again', state).waitFor();
          await setConnected(page, true);
          await state.getByText(unavailable, { exact:true }).waitFor();
          result.offlineAndReconnected = true;
          await root.getByTestId('habita-back').click();
          await home.waitFor();
          assert.equal(await mainPalette(), initialMainColor);
          result.mainPalettePreserved = true;
          await page.reload();
          await home.or(button('Sign in')).first().waitFor();
          if (!(await home.isVisible())) await signIn();
          if (await page.getByTestId('home-category-carousel').isVisible()) await expandCarousel(page, context);
          await button(title).tap();
          await state.getByText(unavailable, { exact:true }).waitFor();
          await page.waitForFunction(({ expectedSurface }) =>
            getComputedStyle(document.querySelector('[data-testid="habita-home-root"]')).backgroundColor === expectedSurface,
          { expectedSurface });
          result.surfaceAfterReload = await surface();
        } else {
          const profile = tab('Profile');
          if (dark) {
            await profile.click();
            await page.getByRole('switch', { name: 'Dark mode', exact: true }).click();
            await button('Back').filter({ visible: true }).last().click();
          }
          if (bookingsCase) {
            await tab('Bookings').click();
            const status = page.getByRole('tablist').filter({ has:tab('Upcoming') });
            const selected = name => status.getByRole('tab', { name, exact:true });
            const bookings = [
              ['Upcoming', 'GLZ-4821', 'Confirmed'], ['Pending', 'GLZ-4790', 'Pending'],
              ['Completed', 'GLZ-4702', 'Completed'], ['Cancelled', 'GLZ-4611', 'Cancelled'],
            ];
            result.statusSelected = {};
            for (const [name, reference, badge] of bookings) {
              const control = selected(name);
              if (name === 'Cancelled') {
                await page.keyboard.press('Tab');
                assert.equal(await control.evaluate(node => node === document.activeElement), true);
                await page.keyboard.press('Enter');
              } else await control.press('Enter');
              const booking = button(`Booking ${reference}, ${badge}`);
              await booking.waitFor();
              result.statusSelected[name] = await control.getAttribute('aria-selected');
              if (name === 'Pending') {
                await booking.press('Enter');
                await label(`Booking ${reference}`).waitFor();
                await page.getByText(/^Waiting for the professional to accept/).waitFor();
                assert.equal(await label('Check-in code').count(), 0);
                await button('Open Pink Pebble Nail Studio').filter({ has:label('High Street South, BGC') }).press('Enter');
                const provider = page.getByRole('tablist').filter({ has:tab('Portfolio') });
                await provider.getByRole('tab', { name:'Portfolio', exact:true }).press('Enter');
                result.portfolioSelected = await provider.getByRole('tab', { name:'Portfolio', exact:true }).getAttribute('aria-selected');
                await button('Back').filter({ visible:true }).last().press('Enter');
                await label(`Booking ${reference}`).waitFor();
                await button('Back').filter({ visible:true }).last().press('Enter');
                await booking.waitFor();
                result.pendingDetailReturned = true;
              }
            }
            result.compactRail = await status.evaluate(node => ({ width:node.clientWidth, innerWidth:node.scrollWidth }));
            result.cancelledTabFullyVisible = await selected('Cancelled').evaluate(node => {
              const control = node.getBoundingClientRect();
              const rail = node.closest('[role="tablist"]').getBoundingClientRect();
              return control.left >= rail.left - 1 && control.right <= rail.right + 1;
            });
            if (process.env.EXPECT_GLOWZ_STATUS_SELECTED === '1') assert.equal(result.cancelledTabFullyVisible, true);
            if (capture) await page.screenshot({ path:path.join(out, 'glowz-booking-status.png'), animations:'disabled' });
            await tab('Favorites').press('Enter');
            const favorite = page.getByRole('tablist').filter({ has:tab('Professionals') });
            await favorite.getByRole('tab', { name:'Services', exact:true }).press('Enter');
            result.favoriteServicesSelected = await favorite.getByRole('tab', { name:'Services', exact:true }).getAttribute('aria-selected');
            if (process.env.EXPECT_GLOWZ_STATUS_SELECTED === '1') {
              assert.deepEqual(Object.values(result.statusSelected), ['true','true','true','true']);
              assert.equal(result.portfolioSelected, 'true');
              assert.equal(result.favoriteServicesSelected, 'true');
              assert.equal(await favorite.getByRole('tab', { name:'Professionals', exact:true }).getAttribute('aria-selected'), 'false');
            }
            await tab('Home').press('Enter');
            const goSearch = page.getByRole('search', { name:'What beauty service do you need?', exact:true });
            await goSearch.click();
            const search = page.getByRole('textbox', { name:'Search services, salons or areas', exact:true });
            await search.fill('unmatched synthetic search visual qa');
            await label('Nothing matches yet').waitFor();
            await button('Clear filters').press('Enter');
            await page.getByText(/^[1-9]\d* professionals$/).waitFor();
            assert.equal(await search.inputValue(), '');
            await button('Back').filter({ visible:true }).last().press('Enter');
            await tab('Home').waitFor();
            result.searchEmptyAndRecovered = true;
            result.bookingLabels = 'en';
          } else {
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
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        await page.evaluate(() => document.fonts.ready);
        if (capture) await page.screenshot({ path: path.join(out, feature + '-' + result.mode + '.png'), animations: 'disabled' });
        fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
        console.log(JSON.stringify(result));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
