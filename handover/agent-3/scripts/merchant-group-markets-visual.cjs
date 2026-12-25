const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Merchant fixture web export and evidence directory.');
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const server = serve(root);
const baseMarket = { active_campaign_id: null, group_price_minor: null, minimum_buyers: null, campaign_ends_at: null };
const markets = [
  { ...baseMarket, market_id: id(310), name: 'Eligible draft market', eligible: true },
  { ...baseMarket, market_id: id(311), name: 'Ineligible market', eligible: false },
  { ...baseMarket, market_id: id(312), name: 'Live campaign market', eligible: true,
    active_campaign_id: id(313), group_price_minor: 900, minimum_buyers: 3, campaign_ends_at: '2099-01-01T12:00:00Z' },
];
async function main() {
  fs.mkdirSync(output, {recursive:true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args:['--no-sandbox']});
  try {
    for (const [width,height] of [[320,740],[430,932]]) {
      const page = await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
      const reads = [], writes = [], errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.routeWebSocket('**/*', socket => socket.close());
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        if (url.origin !== 'https://ycbirmgppwavorwudlrv.supabase.co') return route.abort();
        if (!url.pathname.endsWith('/wantiss_general_group_campaign_markets')) {
          if (/publish_group_campaign|end_group_campaign|checkout/.test(url.pathname)) writes.push(url.pathname);
          return route.abort();
        }
        const input = route.request().postDataJSON();
        reads.push(input);
        if (reads.length === 1) return route.fulfill({status:503,json:{message:'Synthetic failed campaign read'}});
        return route.fulfill({json:input.p_sku_id === id(443) ? markets : []});
      });
      try {
        await page.goto(origin);
        const button = (name, within = page) => within.getByRole('button',{name,exact:true});
        await page.getByRole('alert').getByText('Could not load campaigns.', {exact:true}).waitFor();
        await button('Retry').press('Enter');
        await page.getByText('Eligible draft market', {exact:true}).waitFor();
        assert.equal(await button('Publish campaign', page.getByText('Eligible draft market',{exact:true}).locator('../..')).isEnabled(), true);
        assert.equal(await button('Publish campaign', page.getByText('Ineligible market',{exact:true}).locator('../..')).isDisabled(), true);
        await page.getByText('Live · USD 9.00 · Buyers required: 3', {exact:true}).waitFor();
        assert.equal(await button('End campaign').isEnabled(), true);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        if (process.env.VISUAL_CAPTURE === '1' && width === 320) {
          await page.screenshot({path:path.join(output,'merchant-group-markets-320.png'),animations:'disabled'});
        }
        await button('Switch fixture SKU').press('Enter');
        await page.getByText('No eligible published markets.', {exact:true}).waitFor();
        assert.equal(await button('Publish campaign').count(),0);
        assert.deepEqual(reads, [id(443),id(443),id(444)].map(sku => ({p_product_id:id(442),p_sku_id:sku})));
        assert.deepEqual(writes,[]);
        assert.deepEqual(errors,[]);
        console.log(JSON.stringify({ width,height,readOnly:true,retry:true,eligibleAndIneligible:true,liveCampaignPrice:'USD 9.00',
          switchedSkuClearedPreviousMarkets:true,writes:0 }));
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => {console.error(error);process.exitCode=1;})
  .finally(() => {server.closeAllConnections();server.close();});
