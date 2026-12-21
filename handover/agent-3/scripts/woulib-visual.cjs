const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const dark = mode === 'dark';
const viewport = dark ? {width:320,height:740} : {width:390,height:844};
const code = process.env.VISUAL_LOCALE || (dark ? 'fr' : 'en');
const languages = {en:'English',ht:'Kreyòl Ayisyen',fr:'Français',es:'Español','zh-Hans':'简体中文'};
assert(code in languages);
const after = process.env.EXPECT_WOULIB_ACCESSIBILITY === '1';
const server = serve(root);

async function run() {
  fs.mkdirSync(output,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    await visit({origin:`http://127.0.0.1:${server.address().port}`,viewport,language:languages[code],reducedMotion:'reduce',
      async handle({method,endpoint,respond}) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['woulib']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(main=>{
          if (!localStorage.getItem('wantiss.manual-appearance.v1')) {
            localStorage.setItem('wantiss.manual-appearance.v1',JSON.stringify({version:1,main,allFeatures:null,features:{}}));
          }
        },mode);
      },
      async exercise({page,context,button,label,signIn,login,fixture}) {
        const home = page.getByTestId('home-search-input');
        const brand = label('Woulib');
        const preference=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')));
        const open=async()=>{
          await expandCarousel(page,context);
          await button('Woulib', page.getByTestId('home-category-carousel')).press('Enter');
          await home.waitFor({state:'hidden'});
          await brand.waitFor();
        };
        const color=()=>brand.evaluate(node=>getComputedStyle(node).color);
        await page.emulateMedia({colorScheme:dark ? 'light' : 'dark'});
        await open();
        assert.equal(await color(),'rgb(17, 17, 17)');
        const header=brand.locator('../../..');
        assert.equal(await header.evaluate(node=>node.getBoundingClientRect().height),100);
        const theme=page.getByRole('switch',{name:'Dark mode',exact:true});
        assert.equal(await theme.count(),after?1:0);
        if (after) assert.equal(await theme.getAttribute('aria-checked'),'false');
        const turnOnDark=async()=>{
          if (after) {
            await theme.press('Enter');
            assert.equal(await theme.getAttribute('aria-checked'),'true');
          } else await header.locator('[tabindex="0"]').nth(1).click();
          assert.equal(await color(),'rgb(255, 255, 255)');
          assert.equal((await preference()).main,mode);
          assert.equal((await preference()).features.woulib,'dark');
        };
        if (dark) await turnOnDark();
        const share=button('Share a ride');
        const offer=button('Offer a Ride');
        assert.equal(await share.count(),after?1:0);
        assert.equal(await offer.count(),after?1:0);
        if (after) await offer.press('Enter');
        else await label('Offer a Ride').click();
        const offerHeading=label('Offer a ride');
        await offerHeading.waitFor();
        const offerInk=await offerHeading.evaluate(node=>getComputedStyle(node).color);
        assert.equal(offerInk,dark?'rgb(255, 255, 255)':'rgb(17, 17, 17)');
        const formButton=button('Pickup, Current location');
        assert.equal(await formButton.count(),after?1:0);
        if (after) await formButton.press('Enter');
        else await label('Current location').click();
        const invalid=label('Pickup and destination must be different.');
        await invalid.waitFor();
        const publish=button('Publish ride');
        assert.equal(await publish.count(),after?1:0);
        if (after) {
          assert.equal(await publish.isDisabled(),true);
          assert.equal(await page.getByRole('alert').count(),1);
          if (process.env.VISUAL_CAPTURE==='1' && dark) {
            await invalid.scrollIntoViewIfNeeded();
            await page.screenshot({path:path.join(output,`woulib-invalid-route-${code}-${mode}.png`),animations:'disabled'});
          }
          await button('Destination, City Center').press('Enter');
          assert.equal(await publish.isEnabled(),true);
          await button('Increase seats').press('Enter');
          await label('4').waitFor();
          await button('Decrease price per seat').press('Enter');
          await label('$9.00').waitFor();
          await button('When, In 1 hour').press('Enter');
          await button('When, Tonight · 7:00 PM').waitFor();
          if (process.env.VISUAL_CAPTURE==='1') {
            await button('Decrease price per seat').scrollIntoViewIfNeeded();
            await page.screenshot({path:path.join(output,`woulib-offer-${code}-${mode}.png`),animations:'disabled'});
          }
        }
        await button('Back').press('Enter');
        await brand.waitFor();
        if (!dark) await turnOnDark();
        await button('Back to Wantiss').press('Enter');
        await home.waitFor();
        await page.reload();
        await home.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await open();
        assert.equal(await color(),'rgb(255, 255, 255)');
        assert.equal((await preference()).main,mode);
        assert.equal((await preference()).features.woulib,'dark');
        if (after) assert.equal(await theme.getAttribute('aria-checked'),'true');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
        assert.deepEqual(fixture.sideEffects,[]);
        console.log(JSON.stringify({mode,code,viewport,after,offerInk,offerValidation:true,woulibDarkAfterReload:true,
          mainModePreserved:true,offerPublished:false,sideEffects:fixture.sideEffects}));
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
