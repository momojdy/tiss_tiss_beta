const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const ts = require('typescript');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Consumer Expo export and evidence directory.');
const source = fs.readFileSync(path.resolve(__dirname, '../../../src/lib/generalGroupBuyCopy.ts'), 'utf8');
const copy = {};
new Function('exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(copy);
const disabledState = process.env.EXPECT_GROUP_DISABLED_STATE === '1';
const cases = [
  ['en', 'English', 'light', 390, 844],
  ['ht', 'Kreyòl Ayisyen', 'dark', 320, 740],
  ['fr', 'Français', 'light', 320, 740],
  ['es', 'Español', 'dark', 430, 932],
  ['zh-Hans', '简体中文', 'dark', 390, 844],
];
const market = '10000000-0000-4000-8000-000000000302';
const product = {
  id: '10000000-0000-4000-8000-000000000442',
  business_id: '10000000-0000-4000-8000-000000000440',
  merchant_name: 'Synthetic shop', title: 'Synthetic Canvas Bag',
  description: 'Synthetic fixture product.', currency: 'USD', price_minor: 1250,
  skus: [{ id: '10000000-0000-4000-8000-000000000443', name: 'Canvas', price_minor: 1250, available: true }],
};
const photo = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="160"><rect width="200" height="160" fill="#e6d1e5"/></svg>');
const server = serve(root);

async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const [locale, language, mode, width, height] of cases) {
    const t = key => copy.groupBuyCopy(locale, key);
    let reads = 0;
    const writes = [];
    const offer = {
      sku_id: product.skus[0].id, group_price_minor: 900, retail_price_minor: 1250,
      minimum_buyers: 3, group_duration_minutes: 60,
      campaign_ends_at: new Date(Date.now() + 7200000).toISOString(),
      session_id: null, deadline: null, members: 0, joined: false,
    };
    const offers = [
      { ...offer, campaign_id: 'synthetic-campaign-one' },
      { ...offer, campaign_id: 'synthetic-campaign-two', session_id: 'synthetic-session',
        members: 1, deadline: new Date(Date.now() + 3600000).toISOString() },
      { ...offer, campaign_id: 'synthetic-expired', group_price_minor: 100, campaign_ends_at: '2020-01-01T00:00:00Z' },
    ];
    await visit({
      origin: 'http://127.0.0.1:' + server.address().port,
      viewport: { width, height }, language, reducedMotion: 'reduce',
      setupPage(page) {
        return page.addInitScript(mainAppearance => localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({
          version: 1, main: mainAppearance, allFeatures: null, features: {},
        })), mode);
      },
      async handle({ method, endpoint, route, respond }) {
        if (method !== 'POST') return false;
        switch (endpoint.split('/').at(-1)) {
        case 'wantiss_general_catalogue_state':
          await respond({ catalogue_enabled: true, checkout_enabled: false, wallet_enabled: false, card_enabled: false });
          return true;
        case 'wantiss_general_discovery_ids':
          await respond([product.id]);
          return true;
        case 'wantiss_general_product_cards':
          await respond([product]);
          return true;
        case 'wantiss-general-media':
          await respond({ assets: [{ id: 'visual-fixture-bag', url: photo }] });
          return true;
        case 'wantiss_general_cart':
          await respond([]);
          return true;
        case 'wantiss_general_group_browse':
          assert.deepEqual(route.request().postDataJSON(), { p_market_id: market, p_product_id: product.id });
          reads++;
          await (reads === 1 ? respond({message: 'Synthetic unavailable read'}, 503) : respond(offers));
          return true;
        default:
          if (/group_(?:join|start)|join_group|quote_group|general-payments|checkout/.test(endpoint)) {
            writes.push(endpoint);
            await respond({message: 'Fixture writes disabled'}, 403);
            return true;
          }
          return false;
        }
      },
      async exercise({ page, fixture }) {
        await page.getByText(product.title, { exact: true }).first().click();
        await page.getByTestId('preview-discovery-detail').filter({ visible: true }).first().click();
        const section = page.getByTestId('general-live-group-buy');
        const retry = page.getByRole('button', { name: t('Could not load group offers.') + ' ' + t('Retry'), exact: true });
        await retry.waitFor();
        assert.equal(await section.count(), 0);
        await retry.press('Enter');
        await section.waitFor();
        await section.getByText(t('Shop together'), { exact: true }).waitFor();
        const controls = ['Start group', 'Join'].map(key => section.getByRole('button', {
          name: t(key) + ' · ' + t('Checkout disabled'), exact: true,
        }));
        for (const control of controls) {
          await control.waitFor();
          assert.equal(await control.isDisabled(), disabledState);
        }
        assert.equal(await section.getByText('USD 1.00', { exact: true }).count(), 0);
        assert.equal(await section.getByText('USD 9.00', { exact: true }).count(), 2);
        const bounds = await section.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'Offer section fits the viewport');
        await controls[1].evaluate(node => node.scrollIntoView({ block: 'center' }));
        const lastChoice = await controls[1].boundingBox();
        assert(lastChoice && lastChoice.y >= 0 && lastChoice.y + lastChoice.height < height - 56,
          'The last choice scrolls clear of the Product dock');
        if (disabledState && process.env.VISUAL_CAPTURE === '1' && locale === 'ht') {
          await page.screenshot({ path: path.join(output, 'group-buy-320-ht-dark.png'), animations: 'disabled' });
        }
        assert.deepEqual(writes, []);
        assert.deepEqual(fixture.sideEffects, []);
        console.log(JSON.stringify({ locale, mode, viewport: { width, height }, reads,
          localizedRetry: true, visibleOffers: 2, scrolledClearOfDock: true, disabledStateExposed: disabledState, attemptedPaymentWrites: writes.length,
          classification: 'Normal Consumer browser route with synthetic products and offers' }));
      },
    });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { server.closeAllConnections(); server.close(); });
