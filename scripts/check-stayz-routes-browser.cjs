const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('./serve-census-export.cjs');
const [web, output] = process.argv.slice(2);
fs.mkdirSync(output, { recursive: true });
const server = serve(web);
const report = { observedAt: new Date().toISOString(), viewport: '390×852', cases: [], screenshots: {}, externalRequestsBlocked: 0, productionContacted: false };
(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium',args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    if (route.request().url().startsWith(origin+'/')||route.request().url().startsWith('data:')) return route.continue();
    report.externalRequestsBlocked++;
    return route.abort();
  });
  const exact = label => page.getByText(label,{exact:true});
  const button = label => page.getByRole('button',{name:label,exact:true});
  const capture = async name => {
    const file = await page.screenshot({path:path.join(output,name+'.png')});
    report.screenshots[name]=createHash('sha256').update(file).digest('hex');
  };
  try {
    await page.goto(origin);
    await button('Open Stayz fixture').tap();
    await exact('Find your kind of stay').waitFor();
    await exact('Hotels').tap();
    await exact('Results').waitFor();
    await exact('Marina Suites').last().waitFor();
    await page.getByText(/^Filters · 1$/).tap();
    await exact('Property type').waitFor();
    await page.getByPlaceholder('No limit',{exact:true}).fill('not-a-number');
    await exact('Show stays').tap();
    await exact('Enter a valid maximum price.').waitFor({timeout:2500});
    await capture('stayz-invalid-filter');
    await page.getByRole('textbox',{name:'Maximum',exact:true}).fill('');
    await exact('Show stays').tap();
    await exact('Results').waitFor();
    await exact('Marina Suites').last().waitFor();
    await capture('stayz-results-restored');
    report.cases.push('Invalid price stays in Filters and correcting the input returns to the original hotel results');
    await exact('Marina Suites').last().tap();
    await page.getByLabel('Open photos',{exact:true}).waitFor();
    await capture('stayz-property');
    await page.getByLabel('Open photos',{exact:true}).tap();
    await exact('No photos yet').waitFor();
    await capture('stayz-photos-empty');
    await button('Back').last().tap();
    await page.getByLabel('Open photos',{exact:true}).waitFor();
    await page.getByRole('button',{name:/4\.7.*190 reviews/}).tap();
    await page.getByText(/reviews from guests who completed a stay/).waitFor();
    await exact('Synthetic reviewer').last().waitFor();
    await exact('Quiet room near the waterfront.').last().waitFor();
    await capture('stayz-reviews');
    await button('Back').last().tap();
    await page.getByLabel('Open photos',{exact:true}).waitFor();
    report.cases.push('Property photos handle an empty catalogue and reviews read the selected listing before returning');
    await page.getByLabel('Back',{exact:true}).last().tap();
    await exact('Results').waitFor();
    await exact('Marina Suites').last().waitFor();
    await button('Back').last().tap();
    await exact('Find your kind of stay').waitFor();
    report.cases.push('A property opens from Results and returns through Results to the Stayz home');
    const tabs = page.getByRole('tab');
    assert.equal(await tabs.count(),5);
    for (const name of ['Saved','My stays','Messages','Profile','Home']) {
      const tab = page.getByRole('tab',{name,exact:false});
      await tab.tap();
      assert.equal(await tab.getAttribute('aria-selected'),'true');
      if (name === 'My stays') {
        await exact('Synthetic Marina stay').tap();
        await exact('Booking').waitFor();
        await exact('Your door code appears 2 hours before check-in.').waitFor();
        await capture('stayz-booking-detail');
        await button('Back').last().tap();
        await exact('Synthetic Marina stay').waitFor();
        assert.equal(await tab.getAttribute('aria-selected'),'true');
        report.cases.push('The read-only synthetic booking returns to My stays');
      }
    }
    await button('Back').tap();
    await button('Open Stayz fixture').waitFor();
    report.cases.push('Five nested tabs select their own destinations and the Stayz home returns to the host');
    assert.deepEqual(errors,[]);
    report.classification='PASS';
  } catch (error) {
    report.classification='FAIL'; report.error=String(error);
    await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});
    throw error;
  } finally {
    fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close(); server.closeAllConnections(); await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
