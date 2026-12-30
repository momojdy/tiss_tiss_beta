'use strict';
// Temporary harness renders the real restored screens; never shipped as the app entry.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),backup='/tmp/frenzies-original-review-backup.json',entry='.frenzies-original-review.tsx';
const names={home:'FrenziesHomeScreen',lobby:'FrenziesRpsLobbyScreen',demo:'FrenziesDemoScreen',game:'FrenziesRpsGameScreen',players:'FrenziesOnlinePlayersScreen',inbox:'FrenziesChallengeInboxScreen',status:'FrenziesChallengeStatusScreen',rankings:'FrenziesRankingScreen',shield:'FrenziesStreakShieldScreen',packages:'FrenziesGetStreakShieldScreen',checkout:'FrenziesStreakShieldCheckoutScreen'};
if(process.argv[2]==='prepare'){
 assert.ok(!fs.existsSync(backup),'A review backup already exists; clean it up first');
 fs.writeFileSync(backup,JSON.stringify({package:fs.readFileSync(path.join(root,'package.json'),'utf8'),supabase:fs.readFileSync(path.join(root,'src/lib/supabase.ts'),'utf8')}));
 const p=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));p.main=entry;fs.writeFileSync(path.join(root,'package.json'),JSON.stringify(p,null,2));
 fs.writeFileSync(path.join(root,'src/lib/supabase.ts'),`const stats={lifetime_points:Number(new URLSearchParams(window.location.search).get('points')||1500),current_win_streak:4,streak_shield_owned:false,streak_shield_active:false,streak_shield_available:true};
 export const supabase={auth:{getUser:async()=>({data:{user:{id:'review-user'}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:stats,error:null})})})}),rpc:async(name:string)=>({error:null,data:name==='frenzies_get_leaderboard'?Array.from({length:20},(_,i)=>({rank:i+1,name:i===18?'You':'Review player '+(i+1),wins:20-i,lifetime_points:1000-i,avatar_url:null,is_you:i===18})):['t1','t5','t20','t50','t100','ultimate'].map((tier_key,i)=>({tier_key,capacity:32,entry_fee:[1,5,20,50,100,500][i],prize_pool:[1,5,20,50,100,500][i]*32,joined:12,active_matches:0}))})};`);
 let code=`import React,{useState} from 'react';\nimport {View} from 'react-native';\nimport {registerRootComponent} from 'expo';\nimport {useFonts} from 'expo-font';\nimport {SafeAreaProvider} from 'react-native-safe-area-context';\n`;
 for(const [key,name] of Object.entries(names))code+=`import ${key}Screen from './src/screens/Frenzies/${name}';\n`;
 code+="import RpsPractice from './src/features/frenzies/rps/RpsPractice';\n";
 code+="import RpsReview from './src/features/frenzies/flow/RpsReview';\n";
 code+=`function Review(){const [credits,setCredits]=useState(10);const [simulated,setSimulated]=useState(false);const [screen,setScreen]=useState(()=>new URLSearchParams(window.location.search).get('screen')||'home');const [purchase,setPurchase]=useState({quantity:5,total:1});const [loaded,error]=useFonts({Inter_400Regular:require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),Inter_500Medium:require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),Inter_600SemiBold:require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),Inter_700Bold:require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf')});if(error)throw error;if(!loaded)return null;const go=(s:string)=>()=>setScreen(s);let content;switch(screen){
case 'home':content=React.createElement(homeScreen,{inbox:{messages:0,notifications:0,status:'ready',notificationColor:'#173A12',messageColor:'#173A12',retry:()=>{}},onQuickMenuAction:(action:string)=>document.body.dataset.menuAction=action,onBack:go('home'),onPlayGame:go('lobby'),onOpenRankings:go('rankings'),onOpenStreakShield:go('shield')});break;
case 'lobby':content=React.createElement(lobbyScreen,{onBack:go('home'),onDemoPress:go('demo')});break;
case 'demo':content=React.createElement(demoScreen,{onBack:go('lobby'),credits,onCreditsChange:setCredits,onPlayRps:(peer:boolean)=>{setSimulated(peer);setScreen('stake')},onViewOnlinePlayers:go('players')});break;
case 'stake':content=React.createElement(RpsPractice,{credits,onCreditsChange:setCredits,simulated,onBack:go('demo')});break;
case 'pair':content=React.createElement(RpsReview,{onBack:go('demo')});break;
case 'game':content=React.createElement(gameScreen,{practiceCredits:10,onBack:go('demo')});break;
case 'players':content=React.createElement(playersScreen,{onBack:go('demo'),onChallengesPress:go('inbox')});break;
case 'inbox':content=React.createElement(inboxScreen,{onBack:go('home'),onAccept:go('status'),onDecline:()=>{}});break;
case 'status':case 'ready':content=React.createElement(statusScreen,{onBack:go('home'),ready:screen==='ready'});break;
case 'rankings':content=React.createElement(rankingsScreen,{onBack:go('home')});break;
case 'shield':content=React.createElement(shieldScreen,{onBack:go('home'),onGetShield:go('packages')});break;
case 'packages':content=React.createElement(packagesScreen,{onBack:go('shield'),onCheckout:(quantity:number,total:number)=>{setPurchase({quantity,total});setScreen('checkout');}});break;
case 'checkout':content=React.createElement(checkoutScreen,{onBack:go('packages'),...purchase});break;
default:throw new Error('Unknown review screen');}return <SafeAreaProvider><View testID={'restored-'+screen} style={{flex:1}}>{content}</View></SafeAreaProvider>;}registerRootComponent(Review);`;
 fs.writeFileSync(path.join(root,entry),code);console.log('Prepared isolated original-screen review with read fixtures; no production data.');
}else if(process.argv[2]==='cleanup'){
 if(fs.existsSync(backup)){const data=JSON.parse(fs.readFileSync(backup,'utf8'));fs.writeFileSync(path.join(root,'package.json'),data.package);fs.writeFileSync(path.join(root,'src/lib/supabase.ts'),data.supabase);fs.rmSync(backup);}
 fs.rmSync(path.join(root,entry),{force:true});
}else{
 (async()=>{const {chromium}=require('playwright'),out='/tmp/frenzies-original-evidence';fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[],requests=[],visited=[];
 page.on('pageerror',e=>errors.push(e.message));await context.route('**/*.supabase.co/**',route=>{requests.push(route.request().url());return route.abort();});
 await context.route('https://raw.githubusercontent.com/momojdy/tiss_icons_assets/**',route=>{const file=path.join('/tmp/frenzies-original-web/review-art',new URL(route.request().url()).pathname.split('/').pop());return fs.existsSync(file)?route.fulfill({path:file}):route.abort();});
 await context.addInitScript(()=>{Math.random=()=>0.1;});
 const open=async screen=>{await page.goto('http://127.0.0.1:8765/?screen='+screen);await page.getByTestId('restored-'+screen.split('&')[0]).waitFor();await page.waitForTimeout(300);visited.push(screen.split('&')[0]);};
 try{
 for(const screen of [...Object.keys(names),'ready']){await open(screen);assert.equal(await page.getByText('Flow preview - example data only. No real payments or rewards.',{exact:true}).count(),0);await page.screenshot({path:path.join(out,screen+'.png')});}
 await open('home');const heading=page.getByText('Frenzies',{exact:true}).first();const style=await heading.evaluate(e=>({size:getComputedStyle(e).fontSize,family:getComputedStyle(e).fontFamily}));assert.equal(style.size,'17px');assert.match(style.family,/Inter_600SemiBold/);
 const menu=page.getByTestId('frenzies-quick-menu'),box=await menu.boundingBox();
 assert.deepEqual(box,{x:323,y:48,width:49,height:42});
 assert.equal((await page.getByTestId('frenzies-title').boundingBox()).x,64);
 assert.equal((await page.getByTestId('frenzies-header').boundingBox()).height,100);
 await menu.click();await page.getByRole('button',{name:'Cancel'}).click();
 await menu.click();await page.getByTestId('frenzies-menu-wallet').click();
 assert.equal(await page.locator('body').getAttribute('data-menu-action'),'wallet');
 const scrollPage=async y=>page.getByTestId('frenzies-page').evaluate((el,offset)=>{
   el.scrollTop=offset;
   return el.scrollTop;
 },y);
 const header=page.getByTestId('frenzies-header');
 const startY=(await header.boundingBox()).y;
 const pointsY=(await page.getByTestId('frenzies-points').boundingBox()).y;
 assert.equal(await scrollPage(160),160);
 assert.equal((await header.boundingBox()).y,startY-160);
 assert.equal((await page.getByTestId('frenzies-points').boundingBox()).y,pointsY-160);
 await page.screenshot({path:path.join(out,'home-scrolled.png')});
 await menu.click();await page.getByRole('button',{name:'Cancel'}).click();
 assert.equal((await header.boundingBox()).y,startY-160);
 assert.equal(await scrollPage(0),0);
 assert.equal((await header.boundingBox()).y,startY);
 await page.getByText('Tournaments',{exact:true}).scrollIntoViewIfNeeded();
 assert.deepEqual(await menu.boundingBox(),box);
 await page.setViewportSize({width:320,height:640});await open('home&points=1234567');
 const pill=page.getByTestId('frenzies-points');await pill.getByText('1,234,567',{exact:true}).waitFor();
 const profile=await page.getByRole('button',{name:'Profile',exact:true}).boundingBox();
 assert.ok(profile.x+profile.width<=320-14,'Profile must fit inside the small-screen dock');
 const pointsBox=await pill.boundingBox();assert.equal((await menu.boundingBox()).x-pointsBox.x-pointsBox.width,10);
 await page.getByText('Play',{exact:true}).first().click();await page.getByTestId('restored-lobby').waitFor();
 assert.equal((await page.getByTestId('frenzies-stripe').boundingBox()).height,20);
 assert.equal(await menu.count(),0);
 const stripe=page.getByTestId('frenzies-stripe');
 const stripeY=(await stripe.boundingBox()).y;
 assert.equal(await scrollPage(160),160);
 assert.equal((await header.boundingBox()).y,-160);
 assert.equal((await stripe.boundingBox()).y,stripeY-160);
 await page.screenshot({path:path.join(out,'lobby-scrolled.png')});
 await page.setViewportSize({width:390,height:844});await open('home');
 await page.getByText('Play',{exact:true}).first().click();await page.getByTestId('restored-lobby').waitFor();await page.getByText('Start practice',{exact:true}).click();await page.getByTestId('restored-demo').waitFor();const intro=page.getByText('Practice your game.',{exact:true});assert.equal(await intro.evaluate(e=>getComputedStyle(e).fontSize),'19.5px');await page.getByText('Play',{exact:true}).first().click();await page.getByTestId('restored-stake').waitFor();
 const popup=page.getByTestId('stake-popup');
 await popup.waitFor();
 assert.equal(await page.getByText('1:30',{exact:true}).count(),0);
 assert.equal(await page.getByTestId('rps-player').count(),1);
 await popup.getByText('2',{exact:true}).click();
 await popup.getByText('4.00',{exact:true}).waitFor();
 await popup.getByLabel('Increase stake').click();
 assert.equal(await popup.getByLabel('Your stake').inputValue(),'3');
 await popup.getByLabel('Your stake').fill('2.50');await page.getByText('Confirm and play').click();assert.ok(await page.getByText('1:30',{exact:true}).count());await page.getByText('Paper',{exact:true}).click();await page.getByText('YOU WIN',{exact:true}).waitFor();await page.screenshot({path:path.join(out,'original-rps-result.png')});await page.getByText('Back to practice',{exact:true}).click();await page.getByTestId('restored-demo').waitFor();
 await open('pair');
 const click = text => page.getByText(text,{exact:true}).click();
 const visible = text => page.getByText(text,{exact:true}).waitFor();
 await click('Scissors'); // Opponent is fixed to Rock in this harness.
 await visible('You need $5.00 more.');
 assert.equal(await page.getByText('Request rematch').count(),0);
 await click('Cash in (simulation) · $100.00');
 await click('Request rematch');
 await visible('Available $100.00');
 await click('Cancel request');
 await click('Request rematch');
 await click('Simulate acceptance');
 await visible('Available $100.00');
 await click('Confirm rematch · $5.00');
 await page.getByText(/Available \$95\.00/).waitFor();
 await click('Paper');
 await visible('Available $104.00');
 await click('Request rematch');
 await click('Simulate decline');
 await visible('Maya declined');
 await open('shield');await page.getByText('Get Streak Shield',{exact:true}).click();await page.getByTestId('restored-packages').waitFor();await page.getByText('Get 5 Shields',{exact:true}).click();await page.getByTestId('restored-checkout').waitFor();
 assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(requests.length,0,JSON.stringify(requests));const result={passed:true,renderedScreens:[...new Set(visited)],viewport:[390,844],originalLayoutsRestored:true,headingSize:style.size,headingFont:style.family,errors,backendRequests:requests,nativeDeviceVerified:false};fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }catch(e){await page.screenshot({path:path.join(out,'failure.png')});fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),errors,visited,body:await page.locator('body').innerText()},null,2));throw e;}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
}
