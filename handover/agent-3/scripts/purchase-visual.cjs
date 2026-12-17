const assert = require('node:assert/strict');
const sync = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the Expo preview export and an evidence directory.');
const server = serve(root);
const mode = process.env.VISUAL_MODE || 'light';
const verifyGuards = process.env.PURCHASE_CASE === 'guards';
const viewport = { width: 390, height: 844 };

(async () => {
  sync.mkdirSync(out,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    let balance = 50;
    let hasCurrentRate = false;
    const handle = verifyGuards ? async ({ method, endpoint, url, respond }) => {
      if (method !== 'GET') return false;
      if (endpoint === '/rest/v1/wallets') {
        await respond({ balance });
        return true;
      }
      if (endpoint !== '/rest/v1/exchange_rates') return false;
      assert.equal(url.searchParams.get('select'), 'wantiss_rate,expires_at');
      await respond([{ wantiss_rate: 50, market_rate: 68, expires_at: hasCurrentRate ? null : '2000-01-01T00:00:00Z' }]);
      return true;
    } : undefined;
    await visit({ handle, origin:'http://127.0.0.1:'+server.address().port,viewport,reducedMotion:'reduce',
      exercise: async ({page,button,label,fixture}) => {
        const id = name => page.getByTestId(name);
        if(mode==='dark'){
          await id('home-dock-me').click();
          await label('Settings').click();
          await id('main-appearance-open').click();
          await id('main-appearance-dark').click();
          await id('main-appearance-save').click();
          await id('main-appearance-save').waitFor({state:'hidden'});
          await button('Back').first().click();
          await id('home-dock-home').click();
        }
        if (verifyGuards) {
          const showcase = id('preview-discovery-screen');
          const offers = id('preview-merchant-offers-screen');
          const home = id('home-search-input');
          await id('home-dock-showcase').click();
          await showcase.waitFor();
          assert.equal(await offers.count(), 0);
          await showcase.getByTestId('preview-immersive-back').click();
          await showcase.waitFor({ state: 'hidden' });
          await home.waitFor();
          await button(/^Compare sellers for /).first().click();
          await offers.waitFor();
          assert.equal(await showcase.count(), 0);
          await offers.getByTestId('preview-immersive-back').click();
          await offers.waitFor({ state: 'hidden' });
          await home.waitFor();

          await button(/^Open featured product,/).first().tap();
          const group = id('preview-wallet-group-section');
          await group.waitFor();
          const join = button('Join group', group).first();
          await join.click();
          const sheet = id('preview-wallet-group-join-sheet');
          const confirm = id('preview-wallet-group-confirm');
          await sheet.getByText('No current USD to PHP exchange rate is available.', { exact: true }).waitFor();
          assert.equal(await confirm.isDisabled(), true);
          hasCurrentRate = true;
          await id('preview-wallet-group-retry').click();
          await label('Sufficient Wallet balance').waitFor();
          const groupPrice = await sheet.getByText(/^₱[\d,.]+$/).first().innerText();
          const php = Number(groupPrice.replace(/[^0-9.]/g, ''));
          const expectedUsd = (Math.ceil(php * 100 / 50) / 100).toFixed(2);
          await sheet.getByText('Required: US$' + expectedUsd, { exact: true }).waitFor();
          balance = 0;
          await confirm.click();
          await sheet.getByText('Insufficient Wallet funds. Cards are not permitted.', { exact: true }).waitFor();
          assert.equal(await confirm.isDisabled(), true);
          await id('preview-wallet-group-close').click();
          balance = 50;
          await join.click();
          await label('Sufficient Wallet balance').waitFor();
          await confirm.click();
          await sheet.waitFor({ state: 'hidden' });
          await button('Already joined group', group).first().waitFor();
          assert.equal(await button('Already joined group', group).first().isDisabled(), true);
          assert.deepEqual(fixture.blocked.filter(route => /wallet|payment|stripe/i.test(route)), []);
          console.log(JSON.stringify({ theme: mode, viewport, showcaseAndOffersDistinct: true, groupPrice,
            expectedUsd, expiredRateDenied: true, insufficientAtConfirmDenied: true, previewJoin: true, financialWritesAttempted: 0 }));
          return;
        }
        await button(/^Open featured product,/).first().tap();
        await id('preview-product-dock').waitFor();
        const media = id('preview-product-detail-image-0');
        const pixels=await media.locator('img').first().evaluate(async node=>{
          await node.decode();
          return {width:node.naturalWidth,height:node.naturalHeight};
        });
        assert(pixels.width>0&&pixels.height>0);
        await id('preview-product-shop-voucher').click();
        const shopVoucher=page.getByRole('checkbox',{name:/ shop voucher$/i}).first();
        await shopVoucher.click();
        assert.equal(await shopVoucher.getAttribute('aria-checked'),'true');
        await id('preview-disclosure-close').click();
        await id('preview-product-buy').click();
        const purchase=id('preview-purchase-vouchers');
        await purchase.waitFor();
        assert.match(await purchase.innerText(),/−[₱$]/);
        await id('preview-purchase-note').click();
        const notes=id('preview-purchase-remark-draft');
        await notes.fill('Synthetic purchase note');
        await id('preview-purchase-notes-confirm').click();
        await id('preview-purchase-saved-note').getByText('Synthetic purchase note',{exact:true}).waitFor();
        const info={theme:mode,viewport,platform:'Chromium / Expo web',product:'WTX-MARKETPLACE-C-1e0b1a3e2687',
          checkout:'WTX-MARKETPLACE-C-9c31fe7ee94d',pixels,credit:await purchase.innerText(),
          fixture:'Synthetic buyer and design-preview catalog',savedNote:true};
        sync.writeFileSync(path.join(out,'purchase-'+mode+'.json'),JSON.stringify(info,null,2)+'\n');
        console.log(JSON.stringify(info));
      }});
  }finally{
    server.closeAllConnections();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
