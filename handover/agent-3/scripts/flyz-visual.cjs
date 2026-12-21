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
const after = process.env.EXPECT_FLYZ_AIRPORT_CONTROLS === '1';
const cancelProbe = process.env.FLYZ_CANCEL_PROBE === '1';
assert(!cancelProbe || after);
const airportUrl = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat';
const rows = '1,"QA Port-au-Prince Airport","Port-au-Prince","Haiti","PAP"\n2,"QA Miami Airport","Miami","United States","MIA"\n3,"QA Toronto Airport","Toronto","Canada","YYZ"\n';
const server = serve(root);
let requests = 0;
let releaseFirst;
const first = new Promise(resolve => {releaseFirst = resolve;});
let finishFirst;
const firstFinished = new Promise(resolve => {finishFirst = resolve;});

async function run() {
  fs.mkdirSync(output,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    await visit({origin:`http://127.0.0.1:${server.address().port}`,viewport,language:languages[code],reducedMotion:'reduce',
      async handle({method,endpoint,respond}) {
        if (method !== 'POST' || !endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return false;
        await respond(homeFeatureRegistry(['flyz']));
        return true;
      },
      async setupPage(page) {
        await page.addInitScript(main=>localStorage.setItem('wantiss.manual-appearance.v1',JSON.stringify({version:1,main,allFeatures:null,features:{}})),mode);
        await page.route(airportUrl,async route=>{
          requests++;
          if (requests === 1) {
            await first;
            try {
              await route.fulfill({status:503,contentType:'text/plain',body:'Synthetic directory interruption'});
            } catch (error) {
              if (!cancelProbe) throw error;
            } finally {
              finishFirst();
            }
          } else await route.fulfill({status:200,contentType:'text/plain',body:rows});
        });
      },
      async exercise({page,context,button,label,fixture}) {
        const homeSearch = page.getByTestId('home-search-input');
        const mainPreference=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wantiss.manual-appearance.v1')).main);
        assert.equal(await mainPreference(),mode);
        await expandCarousel(page,context);
        await button('Flyz', page.getByTestId('home-category-carousel')).press('Enter');
        await homeSearch.waitFor({state:'hidden'});
        await label('Flyz.').waitFor();
        const hero=await label('Where to next?').evaluate(node=>getComputedStyle(node).color);
        const tab=name=>page.getByRole('tab',{name,exact:true});
        const current=await tab('Round trip').getAttribute('aria-selected',{timeout:1000}).catch(()=>null);
        assert.equal(current,after?'true':null);
        const dock=tab('Home');
        const dockSelection=await dock.getAttribute('aria-selected',{timeout:1000}).catch(()=>null);
        assert.equal(dockSelection,after?'true':null);
        if (after) {
          await tab('One way').press('Enter');
          assert.equal(await tab('One way').getAttribute('aria-selected'),'true');
          assert.equal(await tab('Round trip').getAttribute('aria-selected'),'false');
          await tab('Round trip').press('Enter');
        }
        const openTo=async()=>after ? button(/^To, Miami, MIA$/).press('Enter') : label('To').click();
        const search=page.getByPlaceholder('Search city, airport or code');
        const close=button('Close airport picker');
        await openTo();
        await search.waitFor();
        await label('Loading airports worldwide…').waitFor();
        const inputLabel=await search.getAttribute('aria-label');
        assert.equal(inputLabel,after?'Search city, airport or code':null);
        assert.equal(await close.count(),after?1:0);
        if (cancelProbe) {
          await close.press('Enter');
          await search.waitFor({state:'hidden'});
          await openTo();
          await page.getByText('QA Toronto Airport · Canada',{exact:true}).waitFor();
          releaseFirst();
          await firstFinished;
          await page.getByText('QA Toronto Airport · Canada',{exact:true}).waitFor();
          assert.equal(await page.getByRole('alert').count(),0);
        } else if (after) {
          releaseFirst();
          await page.getByRole('alert').getByText('Could not load airports.',{exact:true}).waitFor();
          const retry=button('Retry');
          if (process.env.VISUAL_CAPTURE==='1') {
            await retry.scrollIntoViewIfNeeded();
            await page.screenshot({path:path.join(output,`flyz-airport-error-${code}-${mode}.png`),animations:'disabled'});
          }
          await retry.press('Enter');
        } else {
          releaseFirst();
          await label('Loading airports worldwide…').waitFor({state:'hidden'});
          assert.equal(await button('Retry').count(),0);
          const sheet=page.getByRole('dialog').last();
          await sheet.getByText('Where are you flying to?',{exact:true}).waitFor();
          await sheet.getByText('Where are you flying to?',{exact:true}).locator('../..').locator('[tabindex="0"]').first().click();
          await search.waitFor({state:'hidden'});
          await openTo();
        }
        await page.getByText('QA Toronto Airport · Canada',{exact:true}).waitFor();
        await search.fill('QA No Such Airport');
        assert.equal(await page.getByText('QA Toronto Airport · Canada',{exact:true}).count(),0);
        if (after) {
          await label('No airports match your search.').waitFor();
          await button('Clear airport search').press('Enter');
          assert.equal(await search.inputValue(),'');
        }
        await search.fill('YYZ');
        if (after) await button('Toronto, YYZ, QA Toronto Airport, Canada').press('Enter');
        else await label('QA Toronto Airport · Canada').click();
        await search.waitFor({state:'hidden'});
        await label('Toronto').waitFor();
        if (after) {
          await button('To, Toronto, YYZ').press('Enter');
          await close.press('Enter');
          await search.waitFor({state:'hidden'});
          if (process.env.VISUAL_CAPTURE==='1') {
            await button('To, Toronto, YYZ').press('Enter');
            await search.fill('YYZ');
            const result = button('Toronto, YYZ, QA Toronto Airport, Canada');
            await result.scrollIntoViewIfNeeded();
            const box = await result.boundingBox();
            assert.ok(box && box.y >= 0 && box.y+box.height <= viewport.height+1);
            await page.screenshot({path:path.join(output,`flyz-airport-${code}-${mode}.png`),animations:'disabled'});
            await close.press('Enter');
          }
        }
        await search.waitFor({state:'hidden'});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
        await button('Back to Wantiss').press('Enter');
        await homeSearch.waitFor();
        assert.equal(await mainPreference(),mode);
        assert.equal(requests,2);
        assert.deepEqual(fixture.sideEffects,[]);
        console.log(JSON.stringify({mode,code,viewport,current,dockSelection,inputLabel,hero,requests,returnedToMain:true,
          expectedControls:after,cancelledPendingRead:cancelProbe,syntheticAirport:'YYZ',mainAppearancePreserved:true,sideEffects:fixture.sideEffects}));
      },
    });
  } finally {
    releaseFirst();
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
