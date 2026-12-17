const assert = require('node:assert/strict');
const sync = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the Expo preview export and an evidence directory.');
const server = serve(root);
const mode = process.env.VISUAL_MODE || 'light';
const viewport = { width: 390, height: 844 };

(async () => {
  sync.mkdirSync(out,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    await visit({ origin:'http://127.0.0.1:'+server.address().port,viewport,reducedMotion:'reduce',
      exercise: async ({page,button,label}) => {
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
