const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const patched = process.env.EXPECT_GENERAL_PILOT_CONTROLS === '1';
const denied = process.env.GENERAL_PILOT_DENIED === '1';
const mode = process.env.VISUAL_MODE || 'light';
const dark = mode === 'dark';
const code = process.env.VISUAL_LOCALE || (dark ? 'fr' : 'en');
const languages = {en:'English',ht:'Kreyòl Ayisyen',fr:'Français',es:'Español','zh-Hans':'简体中文'};
assert(code in languages);
const viewport = dark ? { width:320, height:740 } : { width:390, height:844 };
const market = '10000000-0000-4000-8000-000000000302';
const product = { id:'10000000-0000-4000-8000-000000000442', business_id:'10000000-0000-4000-8000-000000000440',
  merchant_name:'QA Pilot Shop', title:'QA Pilot Canvas Bag', description:'Synthetic visual fixture.', currency:'USD', price_minor:1250,
  skus:[{id:'10000000-0000-4000-8000-000000000443',name:'Small',price_minor:1250,available:true},
    {id:'10000000-0000-4000-8000-000000000444',name:'Large',price_minor:1550,available:true}] };
const source = color => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="160" viewBox="0 0 200 160"><rect width="200" height="160" fill="${color}"/><path d="M65 61h70l9 69H56z M84 61V50a16 16 0 0 1 32 0v11" fill="none" stroke="#645766" stroke-width="4"/></svg>`);
const photos = [{id:'qa-cream',url:source('#f1e5dc')},{id:'qa-lilac',url:source('#e0dbf0')}];
const reads = {state:0,browse:0,storefront:0,cart:0,media:0};
const attemptedWrites = [];
const server = serve(root);

async function run() {
  fs.mkdirSync(output,{recursive:true});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  try {
    await visit({ origin:`http://127.0.0.1:${server.address().port}`, viewport, language:languages[code], reducedMotion:'reduce',
      async setupPage(page) {
        await page.addInitScript(main => localStorage.setItem('wantiss.manual-appearance.v1', JSON.stringify({version:1,main,allFeatures:null,features:{}})),mode);
      },
      async handle({ method, endpoint, route, respond }) {
        if (method !== 'POST') return false;
        const rpc = endpoint.split('/').at(-1);
        if (!rpc.startsWith('wantiss_general_') && rpc !== 'wantiss-general-media' && rpc !== 'wantiss-general-payments') return false;
        const body = route.request().postDataJSON();
        if (rpc === 'wantiss-general-media') {
          assert.deepEqual(body, {action:'buyer',market_id:market,product_id:product.id});
          reads.media++;
          await respond({assets:photos});
        } else {
          assert.equal(body.p_market_id, market);
          switch (rpc) {
            case 'wantiss_general_catalogue_state':
              reads.state++;
              await respond({catalogue_enabled:!denied,checkout_enabled:false,wallet_enabled:false,card_enabled:false});
              break;
            case 'wantiss_general_browse':
              reads.browse++;
              await respond([product]);
              break;
            case 'wantiss_general_storefront':
              assert.equal(body.p_business_id,product.business_id);
              reads.storefront++;
              await respond([product]);
              break;
            case 'wantiss_general_cart':
              reads.cart++;
              await respond([]);
              break;
            default:
              attemptedWrites.push(rpc);
              await respond({message:'Unexpected fixture request'},403);
          }
        }
        return true;
      },
      async exercise({page,button}) {
        if (!reads.state) await page.waitForResponse(response => response.url().endsWith('/wantiss_general_catalogue_state'));
        if (denied) {
          assert.equal(await button('Cart (0)').count(),0);
          assert.deepEqual({...reads,state:0},{state:0,browse:0,storefront:0,cart:0,media:0});
          console.log(JSON.stringify({mode,code,viewport,denied,reads,attemptedWrites}));
          return;
        }
        const tile = page.getByText(product.title,{exact:true}).first();
        const productButton = button(new RegExp(product.title));
        await tile.waitFor();
        const catalogButton = await productButton.count();
        if (patched) { assert.equal(catalogButton,1); await productButton.press('Enter'); }
        else { assert.equal(catalogButton,0); await tile.click(); }
        const back = button('Back');
        const small = button('Small · USD 12.50');
        const large = button('Large · USD 15.50');
        await small.waitFor();
        const backButton = await back.count();
        const initial = await small.getAttribute('aria-pressed');
        await large.press('Enter');
        const selected = await large.getAttribute('aria-pressed');
        const cleared = await small.getAttribute('aria-pressed');
        assert.deepEqual([initial,selected,cleared], patched ? ['true','true','false'] : [null,null,null]);
        assert.equal(backButton,patched ? 1 : 0);
        await page.waitForFunction(urls => urls.every(url => [...document.images].some(img => img.src === url && img.naturalWidth > 0)),photos.map(photo=>photo.url));
        if (process.env.VISUAL_CAPTURE === '1') {
          await large.scrollIntoViewIfNeeded();
          await page.screenshot({path:path.join(output,'general-pilot-variant-'+mode+'.png')});
        }
        await button(product.merchant_name).press('Enter');
        await page.getByText(product.title,{exact:true}).last().waitFor();
        const storefront = button(new RegExp(product.title)).last();
        await storefront.press('Enter');
        await small.waitFor();
        const leave = async () => patched ? back.press('Enter') : page.getByLabel('Back',{exact:true}).click();
        await leave();
        await small.waitFor({state:'hidden'});
        await leave();
        await button('Cart (0)').click();
        await page.getByText('General checkout is not available yet.',{exact:true}).waitFor();
        assert.equal(await button('Get checkout total').count(),0);
        assert.deepEqual(attemptedWrites,[]);
        console.log(JSON.stringify({mode,code,viewport,denied,reads,catalogButton,backButton,initial,selected,cleared,checkoutGuard:true,attemptedWrites}));
      },
    });
  } finally {
    server.close();
  }
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
