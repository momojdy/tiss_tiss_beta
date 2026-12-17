const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { id: owner, visit } = require('./fixture.cjs');
const catalogue = require('../../../src/content/accountSurfaceCopy.json');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const code = process.env.VISUAL_LOCALE || 'en';
const scenario = process.env.VENDOR_CASE || 'setup';
const baseline = process.env.VENDOR_ERROR_BASELINE === '1';
const checkHeader = process.env.VENDOR_HEADER_CHECK === '1';
const oldHeader = process.env.VENDOR_HEADER_BASELINE === '1';
assert(['light', 'dark'].includes(mode));
assert(['setup', 'action-error', 'active'].includes(scenario));
const languages = { en:'English', ht:'Kreyòl Ayisyen', fr:'Français', es:'Español', 'zh-Hans':'简体中文' };
assert(code in languages);
const viewport = mode === 'dark' ? { width:320, height:740 } : { width:390, height:844 };
const key = 'dictionary.account.vendor.businessspacehomescreen';
const fields = catalogue.find(screen => screen.key === key).fields.filter(field => field.id.startsWith('vendor_'));
assert.equal(fields.length, 11);
const english = Object.fromEntries(fields.map(({ id, fallback }) => [id, 'QA · ' + fallback]));
const french = {vendor_register_business:'QA · Enregistrez votre entreprise pour afficher le badge de vérification', vendor_sales_hint:'',
  vendor_financial_summary_unavailable:'QA · Récapitulatif financier indisponible.'};
const label = id => (code === 'fr' ? french[id] : null) || english[id];
const summary = { available:0, pending:0, revenue:0, prev_revenue:0, gross:0, fees:0, refunds:0, series:[], features:[] };
const business = { id:'10000000-0000-4000-8000-000000000415', vendor_id:owner, name:'QA Visual Workspace',
  verification:scenario === 'action-error' ? 'action' : scenario === 'active' ? 'verified' : 'setup', is_live:false };
let financialReads = 0;
const cmsReads = new Set();
const server = serve(root);

async function run() {
  fs.mkdirSync(output, { recursive:true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({ origin:`http://127.0.0.1:${server.address().port}`, viewport, reducedMotion:'reduce', language:languages[code], business:true,
      setupPage: page => page.addInitScript(businessMode => {
        localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({version:1, main:'light', allFeatures:null, features:{business:businessMode}}));
      }, mode),
      async handle({ method, endpoint, route, respond }) {
        if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const { locale } = route.request().postDataJSON();
          cmsReads.add(locale);
          const payload = locale === 'en' ? english : locale === 'fr' ? french : null;
          await respond({ content:payload ? [{ content_key:key, locale, version:1, payload }] : [], assets:[] });
          return true;
        }
        if (endpoint === '/rest/v1/rpc/get_my_account_modes') {
          await respond({buyer:false, business:true});
          return true;
        }
        if (method === 'GET' && endpoint === '/rest/v1/business_members') {
          await respond([{role:'owner', businesses:business}]);
          return true;
        }
        if (method === 'GET' && endpoint === '/rest/v1/business_features') {
          await respond(scenario === 'active' ? [{feature:'general', status:'active'}] : []);
          return true;
        }
        if (method === 'POST' && endpoint === '/rest/v1/rpc/dashboard_range') {
          financialReads++;
          if (scenario === 'action-error' && financialReads === 1) await respond({message:'Synthetic dashboard interruption'}, 503);
          else await respond(summary);
          return true;
        }
        if (method === 'POST' && ['/rest/v1/rpc/action_required', '/rest/v1/rpc/activity_feed'].includes(endpoint)) {
          await respond([]);
          return true;
        }
        return false;
      },
      async exercise({ page, button, fixture }) {
        const workspace = page.getByText(business.name, { exact:true }).first();
        await workspace.waitFor();
        let header;
        if (checkHeader) {
          header = await workspace.evaluate(node => {
            const style = getComputedStyle(node);
            return { width:node.clientWidth, contentWidth:node.scrollWidth, height:node.clientHeight, contentHeight:node.scrollHeight, clamp:style.webkitLineClamp };
          });
          const compact = viewport.width < 360 && scenario === 'action-error';
          if (compact && !oldHeader) {
            assert.equal(header.clamp, '2');
            assert.ok(header.contentHeight <= header.height + 1, 'workspace name should fit on two lines');
          } else if (compact) {
            assert.ok(header.contentWidth > header.width, 'single-line baseline truncates the workspace name');
          }
        }
        const visible = async id => {
          const element = page.getByText(label(id), { exact:true }).first();
          await element.waitFor();
          await element.scrollIntoViewIfNeeded();
          const fits = await element.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1);
          assert.ok(fits, `${id} overflowed its rendered box`);
          return id;
        };
        const ids = scenario === 'setup' ? ['vendor_register_business', 'vendor_register', 'vendor_sales_hint', 'vendor_features_hint', 'vendor_explore_features'] :
          scenario === 'active' ? ['vendor_longer_range', 'vendor_physical_products', 'vendor_latest_updates', 'vendor_activity_hint'] :
            ['vendor_update_registration', 'vendor_financial_summary_unavailable'];
        for (const id of ids) {
          if (baseline && id === 'vendor_financial_summary_unavailable') {
            await page.getByText('Could not complete this request. Please try again.', { exact:true }).first().waitFor();
            assert.equal(await page.getByText(label(id), { exact:true }).count(), 0);
          } else await visible(id);
        }
        if (process.env.VISUAL_CAPTURE === '1') {
          const target = scenario === 'action-error' && !baseline ? ids.at(-1) : ids[0];
          await visible(target);
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path:path.join(output, 'vendor-' + scenario + '-' + code + '-' + mode + '.png') });
        }
        if (scenario === 'action-error') {
          const retry = button('Retry').first();
          await retry.focus();
          await retry.press('Enter');
          await visible('vendor_sales_hint');
          assert.ok(financialReads > 1);
        }
        const palette = mode === 'dark' ? 'rgb(14, 20, 36)' : 'rgb(245, 247, 252)';
        await page.waitForFunction(color => Array.from(document.querySelectorAll('[class]')).some(node => {
          const bounds = node.getBoundingClientRect();
          return getComputedStyle(node).backgroundColor === color && bounds.width >= innerWidth - 1 && bounds.height >= innerHeight - 1;
        }), palette);
        assert.ok(cmsReads.has('en'));
        if (code !== 'en') assert.ok(cmsReads.has(code));
        assert.deepEqual(fixture.sideEffects, []);
        if (checkHeader && !oldHeader) {
          const switcher = button(business.name);
          await switcher.focus();
          await switcher.press('Enter');
          await page.getByText('Switch business', { exact:true }).first().waitFor();
        }
        console.log(JSON.stringify({scenario, code, mode, viewport, ids, baseline, header, cmsReads:[...cmsReads], financialReads}));
      },
    });
  } finally {
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
