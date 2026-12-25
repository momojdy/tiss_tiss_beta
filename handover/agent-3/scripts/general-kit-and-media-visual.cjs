const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer web export and evidence directory.');
const expectedDisabled = process.env.EXPECT_GROUP_DISABLED_STATE === '1';
const expectedCaption = process.env.EXPECT_KIT_DISPLAY_CAPTION === '1';
const market = '10000000-0000-4000-8000-000000000302';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const product = {
  id: id(442), business_id: id(440), merchant_name: 'Synthetic tools',
  title: 'Synthetic Workshop Kit', description: 'Visual fixture only.',
  category: 'Tools', currency: 'USD', price_minor: 1250,
  skus: [
    { id: id(443), name: 'Supplier code A', display_name: 'Compact single kit',
      stock: 8, price_minor: 1250, available: true,
      option_values: { Model: 'Compact', Kit: 'Single battery', Packaging: 'Carry case' } },
    { id: id(444), name: 'Supplier code B', display_name: 'Compact double kit',
      stock: 6, price_minor: 1590, available: true,
      option_values: { Model: 'Compact', Kit: 'Double battery', Packaging: 'Carry case' } },
    { id: id(445), name: 'Supplier code C', display_name: 'Bench double kit',
      stock: 0, price_minor: 2190, available: false,
      option_values: { Model: 'Bench', Kit: 'Double battery', Packaging: 'Carton' } },
  ],
};
const validPhoto = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#efddf0"/><path d="M75 105h168v66H75zM129 104v-26h59v26" fill="none" stroke="#684e6a" stroke-width="6"/></svg>');
const server = serve(root);

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (const [width, height, mode] of [[320, 740, 'dark'], [430, 932, 'light']]) {
    let scenario = 'populated';
    let offersRead = 0;
    let galleryReads = 0;
    const writes = [];
    const offer = (sku, ends, price, campaign) => ({
      sku_id: sku.id, campaign_id: campaign, group_price_minor: price, retail_price_minor: sku.price_minor,
      minimum_buyers: 3, group_duration_minutes: 60, campaign_ends_at: ends,
      session_id: null, deadline: null, members: 0, joined: false,
    });
    const expiry = new Date(Date.now() + 3600000).toISOString();
    const cover = { id: id(460), url: validPhoto, width: 320, height: 240 };
    const broken = { id: id(461), url: origin + '/unavailable-kit-media.jpg', width: 320, height: 240 };
    await visit({
      origin, viewport: { width, height }, language: 'English', reducedMotion: 'reduce',
      setupPage(page) {
        return page.addInitScript(main => {
          localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({
            version: 1, main, features: {}, allFeatures: null,
          }));
          for (const key of Object.keys(localStorage)) {
            if (key.startsWith('wantiss.shopper.continuity.v1:') && key.endsWith('"general-routes"]')) {
              localStorage.removeItem(key);
            }
          }
        }, mode);
      },
      async handle({ method, endpoint, route, respond }) {
        if (method !== 'POST') return false;
        switch (endpoint.split('/').at(-1)) {
        case 'wantiss_general_catalogue_state':
          await respond({ catalogue_enabled: true, checkout_enabled: false, wallet_enabled: false, card_enabled: false });
          return true;
        case 'wantiss_general_discovery_ids':
          await respond([product.id]); return true;
        case 'wantiss_general_product_cards':
        case 'wantiss_general_storefront':
          await respond([product]); return true;
        case 'wantiss_general_variant_photos':
          // Two vendor SKU aliases link to the same canonical photo.
          await respond(product.skus.slice(0, 2).map(sku => ({ sku_id: sku.id, media_id: cover.id })));
          return true;
        case 'wantiss-general-preview-media':
          await respond(scenario === 'populated' ? { photos: { [product.id]: [cover] } } : { photos: {} });
          return true;
        case 'wantiss-general-media':
          galleryReads++;
          if (scenario === 'failure') await respond({ message: 'Synthetic unavailable gallery' }, 503);
          else await respond({ assets: scenario === 'populated' ? [cover, broken] : [] });
          return true;
        case 'wantiss_general_group_browse':
          assert.deepEqual(route.request().postDataJSON(), { p_market_id: market, p_product_id: product.id });
          offersRead++;
          if (scenario === 'populated' && offersRead === 1) await respond({message: 'Synthetic failed group read'}, 503);
          else await respond(scenario === 'populated' ? [
            offer(product.skus[0], expiry, 900, 'single'),
            offer(product.skus[1], expiry, 1100, 'double'),
            offer(product.skus[0], '2020-01-01T00:00:00Z', 100, 'expired'),
          ] : []);
          return true;
        case 'wantiss_general_cart':
          await respond([]); return true;
        default:
          if (/group_(?:join|start)|join_group|quote_group|general-payments|checkout/.test(endpoint)) {
            writes.push(endpoint);
            await respond({ message: 'Fixture writes disabled' }, 403);
            return true;
          }
          return false;
        }
      },
      async exercise({ page, signIn, login, fixture }) {
        const exact = name => page.getByRole('button', { name, exact: true });
        const section = page.getByTestId('general-live-group-buy');
        const productScreen = page.getByTestId('preview-product-screen');
        const open = async () => {
          await page.getByText(product.title, { exact: true }).first().click();
          await page.getByTestId('preview-discovery-detail').filter({ visible: true }).first().click();
          await productScreen.waitFor();
        };
        const reload = async () => {
          await page.reload();
          const home = page.getByTestId('home-search-input');
          await home.or(login).first().waitFor();
          if (await login.isVisible()) await signIn();
          await open();
        };
        await open();
        await exact('Could not load group offers. Retry').press('Enter');
        await section.waitFor();
        assert.equal(await section.getByText('USD 1.00', { exact: true }).count(), 0);
        const starts = section.getByRole('button', { name: 'Start group · Checkout disabled', exact: true });
        assert.equal(await starts.count(), 2);
        assert.equal(await starts.first().isDisabled(), expectedDisabled);
        const order = () => section.getByText(/^Compact (single|double) kit$/).allTextContents();
        assert.deepEqual(await order(), ['Compact single kit', 'Compact double kit']);
        await exact('Open product photo 2 of 2').waitFor({ state: 'attached' });
        assert.equal(await exact('Open product photo 3 of 3').count(), 0);
        const image = productScreen.getByRole('img', { name: product.title + ', photo 2', exact: true });
        await image.waitFor({ state: 'attached' });
        await page.waitForFunction(label => [...document.querySelectorAll('img')].some(node =>
          (node.getAttribute('aria-label') === label || node.alt === label) &&
          /\/icon\.[^/]+\.png/.test(node.currentSrc) && node.naturalWidth > 0), product.title + ', photo 2');
        await exact('Choose options and quantity').press('Enter');
        const controls = page.getByTestId('general-grouped-variant-options');
        await controls.waitFor();
        for (const label of ['Model (2)', 'Kit (2)', 'Packaging (2)']) {
          await controls.getByRole('heading', { name: label, exact: true }).waitFor();
        }
        const double = controls.getByRole('radio', { name: 'Kit: Double battery', exact: true });
        assert.match(await double.innerText(), /USD 15\.90/);
        await double.press('Enter');
        await page.getByTestId('preview-product-confirm-selection').press('Enter');
        await controls.waitFor({ state: 'hidden' });
        assert.deepEqual(await order(), ['Compact double kit', 'Compact single kit']);
        assert.equal(await section.getByText('USD 11.00', { exact: true }).count(), 1);
        const caption = await exact('Choose options and quantity').innerText();
        assert.match(caption, expectedCaption ? /Compact double kit/ : /Supplier code B/);
        await productScreen.getByText('USD 15.90', { exact: true }).first().waitFor();
        if (process.env.VISUAL_CAPTURE === '1' && mode === 'dark') {
          await exact('Choose options and quantity').evaluate(node => node.scrollIntoView({block:'center'}));
          await page.screenshot({ path: path.join(output, 'buyer-kit-selected-320-dark.png'), animations: 'disabled' });
        }

        const mediaSettled = page.getByText('Photos unavailable', { exact: true });
        const galleryStates = {};
        for (const next of ['empty', 'failure']) {
          scenario = next;
          const startOffers = offersRead, startGallery = galleryReads;
          await reload();
          await page.waitForFunction(() => document.querySelector('[data-testid="preview-product-screen"]'));
          await expectRead(() => offersRead > startOffers && galleryReads > startGallery);
          await mediaSettled.waitFor();
          galleryStates[next] = true;
          assert.equal(await section.count(), 0);
          assert.equal(await exact('Could not load group offers. Retry').count(), 0);
        }
        assert.deepEqual(writes, []);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ width, height, mode, offerRetry: true, exactSelectedSkuPrice: 'USD 15.90',
          selectedOfferFirst: true, expiredExcluded: true, emptyOffersHidden: true, photoFallback: true,
          photosUnavailableShown: galleryStates, selectedCaption: expectedCaption ? 'Compact double kit' : 'Supplier code B', groupDisabledExposed: expectedDisabled, writeCalls: writes.length }));
      },
    });
  }
}

async function expectRead(fn) {
  for (let tries = 0; tries < 100 && !fn(); tries++) await new Promise(resolve => setTimeout(resolve, 35));
  assert(fn(), 'Synthetic read was issued');
  // Let the response commit before checking the absence of the completed-state UI.
  await new Promise(resolve => setTimeout(resolve, 200));
}

main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
