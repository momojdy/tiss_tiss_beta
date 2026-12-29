'use strict';
// Actual Expo web bundle, never a rewritten HTML approximation.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await context.newPage();page.setDefaultTimeout(12000);
 const errors=[],requests=[],visited=new Set(),out=process.env.FRENZIES_EVIDENCE||'/tmp/frenzies-evidence';fs.mkdirSync(out,{recursive:true});
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*.supabase.co/**',route=>{requests.push(route.request().url());return route.abort();});
 await context.route('https://raw.githubusercontent.com/momojdy/tiss_icons_assets/**',route=>{const name=new URL(route.request().url()).pathname.split('/').pop(),file=path.join(process.env.FRENZIES_WEB_DIR||'/tmp/frenzies-web','review-art',name);return fs.existsSync(file)?route.fulfill({path:file}):route.abort();});
 const btn=name=>page.getByRole('button',{name,exact:true});
 const click=async name=>{await btn(name).click();await page.waitForTimeout(80);};
 const screen=async name=>{await page.getByTestId('frenzies-flow-'+name).waitFor();visited.add(name);};
 const dismiss=async()=>{if(await btn('Continue').count())await click('Continue');};
 const tab=async name=>{await page.getByRole('tab',{name,exact:true}).click();await page.waitForTimeout(80);};
 const home=async()=>{await page.goto('http://127.0.0.1:8765');await screen('home');};
 const snap=async name=>page.screenshot({path:path.join(out,name+'.png')});
 const overflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Horizontal overflow');
 try{
  await home();await snap('home-light');await overflow();
  await click('View all');await screen('games');await click('Rock Paper Scissors');await screen('lobby');await click('Continue to Demo');await screen('practice');await click('Add Demo Funds');await dismiss();await click('Play Computer');await screen('confirm');await click('Start preview match');await screen('match');
  assert.ok(await page.getByText('1:30',{exact:true}).count());await click('Example opponent choice: random');await click('Paper');await page.getByText('You win',{exact:true}).waitFor();await snap('rps-result');await click('Back to lobby');await screen('practice');await click('Practice history');await screen('history');await page.getByRole('button',{name:'Computer - win',exact:true}).first().click();await screen('matchDetail');await click('Open game lobby');await screen('lobby');
  await home();await click('View all');await click('Load Lock Ship');await screen('lobby');await click('Continue to Demo');await click('Play Computer');await click('Start preview match');await screen('match');await click('Preview a win');await page.getByText('You win',{exact:true}).waitFor();await click('Back to lobby');
  await home();await click('View all');await click('Koridò');await screen('lobby');await click('Tournament');await click('View Tournaments');await screen('tournaments');
  await home();await tab('Contacts');await screen('players');await page.getByRole('textbox',{name:'Search players'}).fill('Maya');await click('Challenge Maya');await screen('create');await click('Review challenge');await screen('confirm');await click('Go back');await screen('create');
  await home();await tab('Wallet');await screen('wallet');await click('Add example Wallet funds');await dismiss();await snap('wallet');await tab('Profile');await screen('profile');await click('Frenzies appearance: Light');await tab('Home');await screen('home');await snap('home-dark');await overflow();await tab('Profile');await click('Frenzies appearance: Dark');await tab('Battle');await screen('battle');await click('Challenges');await screen('inbox');await page.getByRole('button',{name:/Maya - incoming/}).click();await screen('challenge');await click('Accept challenge');await click('Simulate opponent ready');await click('Open match');await screen('confirm');
  await home();await click('View all');await click('Rock Paper Scissors');await click('Live Challenge');await click('Find a Challenge');await screen('live');await click('Create an open challenge');await screen('create');await page.getByRole('textbox',{name:'Preview stake - USD example'}).fill('0');await click('Create preview challenge');assert.ok(await page.getByRole('alert').count());await page.getByRole('textbox',{name:'Preview stake - USD example'}).fill('5');await click('Create preview challenge');await screen('challenge');await click('Preview seven-day expiration');await dismiss();assert.ok(await page.getByText('expired',{exact:true}).count());
  await home();await click('Compete');await screen('tournaments');await click('$1.00 tournament');await screen('tournament');await click('Join preview for $1.00');await dismiss();await click('Preview all 32 places filled');await click('Preview a scheduled start');await click('Preview everyone online');await screen('vote');await click('Yes, start early');await click('Simulate 31 other YES votes');await snap('unanimous-32-vote');await click('View tournament rounds');await screen('bracket');assert.equal(await page.getByRole('button',{name:/^Round \d, match \d+$/}).count(),31);
  for(let round=1;round<=5;round++){await click(`Play round ${round} preview`);await click('Start preview match');await screen('match');await click('Example opponent choice: random');await click('Paper');await page.getByText('You win',{exact:true}).waitFor();await click('View tournament');await screen('bracket');}
  assert.ok(await page.getByText('Example champion - $28.80',{exact:true}).count());await snap('champion');
  await home();await click('Get Frenzies Pass');await screen('pass');await click('Get Frenzies Pass');await screen('checkout');await click('Use payment-failure scenario');await click('Simulate payment $3.99');assert.ok(await page.getByRole('alert').count());await click('Switch to success and retry');await click('Simulate payment $3.99');await screen('receipt');await click('View Pass benefits');await screen('pass');
  await home();await click('Streak Shield');await screen('shield');await click('Get Streak Shield');await screen('checkout');await click('Simulate payment $0.25');await screen('receipt');await click('View Shield');await click('Activate preview Shield');await dismiss();
  await home();await click('See more');await screen('rankings');await page.getByRole('textbox',{name:'Search rankings'}).fill('no-such-player');assert.ok(await page.getByText('No matching example rankings.',{exact:true}).count());await click('Ranking rules');await screen('decisions');
  await home();await page.setViewportSize({width:320,height:740});await overflow();await snap('home-320');await tab('Profile');await click('Reset preview data');await click('Reset examples');await screen('home');
  assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(requests.length,0,'Unexpected backend transport');assert.equal(visited.size,26,JSON.stringify([...visited]));
  const result={passed:true,viewport:[390,844],narrowViewport:[320,740],visited:[...visited],errors,backendRequests:requests};fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }catch(e){await snap('failure');fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),errors,visited:[...visited],body:await page.locator('body').innerText()},null,2));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
