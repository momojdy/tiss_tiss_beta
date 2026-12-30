'use strict';
// Runs against the actual exported original screen, not a replacement game.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out='/tmp/frenzies-original-evidence';
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},recordVideo:{dir:path.join(out,'motion'),size:{width:390,height:844}}});
 const page=await context.newPage();page.setDefaultTimeout(30000);
 const errors=[],requests=[],combinations=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*.supabase.co/**',route=>{requests.push(route.request().url());return route.abort();});
 await context.addInitScript(()=>{window.__rpsRandom=0.1;Math.random=()=>window.__rpsRandom;});
 const hands=()=>page.locator('[data-testid="rps-computer"],[data-testid="rps-player"]');
 const art=()=>hands().locator('[data-expoimage]').evaluateAll(nodes=>nodes.map(({style})=>{
  const row=Math.round(-parseFloat(style.top)/parseFloat(style.height)*5);
  const column=Math.round(-parseFloat(style.left)/parseFloat(style.width)*5);
  return row*5+column;
 }));
 const sample=()=>hands().evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).transform));
 async function moving(label){
  const frames=[];
  for(let i=0;i<5;i++){frames.push(await sample());await page.waitForTimeout(140);}
  assert.ok(frames.every(f=>f.length===2),label+': both animated hands must be mounted');
  for(let i=0;i<2;i++)assert.ok(new Set(frames.map(f=>f[i])).size>1,label+': hand '+i+' is static');
  return frames;
 }
 try{
  await page.goto('http://127.0.0.1:8765/?screen=game');await page.getByTestId('restored-game').waitFor();
  await hands().nth(1).waitFor();assert.equal(await hands().count(),2,'Two illustrated arena hands must exist before selection');
  const idle=await moving('Initial idle');
  await page.screenshot({path:path.join(out,'restored-rps-idle.png')});
  const moves=['Rock','Paper','Scissors'];
  const expected=[['TIE','YOU LOST','YOU WIN'],['YOU WIN','TIE','YOU LOST'],['YOU LOST','YOU WIN','TIE']];
  let replay;
  for(let player=0;player<3;player++)for(let opponent=0;opponent<3;opponent++){
   await page.evaluate(v=>{window.__rpsRandom=v;},[0.1,0.45,0.8][opponent]);
   const resting=await art();
   assert.deepEqual(resting,[0,0]);
   await page.getByText(moves[player],{exact:true}).click();
   await page.waitForTimeout(100);
   assert.deepEqual(await art(),resting,'Selection must not reveal either gesture early');
   if(player===1 && opponent===2){
    // Sample in-page so a delayed Playwright round trip cannot miss a beat.
    const beats=await hands().evaluateAll(async nodes=>{
     const samples=new Map();
     const initial=nodes.map(el=>new DOMMatrix(getComputedStyle(el).transform));
     const start=performance.now();
     do {
      const count=document.body.innerText.split('\n').find(line=>/^[321]$/.test(line));
      if(count){
       if(!samples.has(count))samples.set(count,[]);
       const heights=nodes.map((el,i)=>{
        const image=el.querySelector('[data-expoimage]');
        if(parseFloat(image.style.left)!==0 || parseFloat(image.style.top)!==-2)throw Error('Early reveal');
        const matrix=new DOMMatrix(getComputedStyle(el).transform);
        if(Math.abs(matrix.m41-initial[i].m41)>.01 || Math.abs(matrix.m11-initial[i].m11)>.001)
         throw Error('Horizontal drift or wrist rotation during shake');
        return matrix.m42;
       });
       if(Math.abs(heights[0]-heights[1])>1)throw Error('Fists must rise and fall together');
       samples.get(count).push(heights);
      }else if(samples.size)break;
      await new Promise(requestAnimationFrame);
     }while(performance.now()-start<8000);
     return Array.from(samples,([count,values])=>({count,travel:nodes.map((_,i)=>
       Math.max(...values.map(v=>v[i]))-Math.min(...values.map(v=>v[i])))}));
    });
    assert.deepEqual(beats.map(b=>b.count),['3','2','1']);
    for(const {count,travel} of beats)
     assert.ok(travel.every(distance=>distance>15),'Both hands must move on beat '+count+' '+travel);
   }
   await page.getByText(expected[player][opponent],{exact:true}).waitFor();
   assert.deepEqual(await art(),[12*opponent,12*player]);
   const resultChoices=await page.locator('[data-expoimage]').count();
   assert.equal(resultChoices,4,'Result must keep arena hands and display both choices');
   combinations.push({player:moves[player],opponent:moves[opponent],result:expected[player][opponent]});
   if(player===1&&opponent===0)await page.screenshot({path:path.join(out,'restored-rps-win.png')});
   await page.getByText('Play again',{exact:true}).click();
   await page.getByText('1:30',{exact:true}).waitFor();
   assert.equal(await hands().count(),2,'Replay removes result hands only');
   assert.deepEqual(await art(),resting,'Replay restores the exact original resting artwork');
   if(!replay)replay=await moving('Replay idle');
  }
  // Use the original 90-second timer, accelerated only inside this test browser.
  await page.clock.install();await page.clock.fastForward(91000);
  await page.getByText('You lost by forfeit.',{exact:true}).waitFor();
  assert.ok(await page.getByText('YOU LOST',{exact:true}).count());
  await page.getByText('Play again',{exact:true}).click();await page.getByText('1:30',{exact:true}).waitFor();
  assert.equal(await hands().count(),2);
  // Leave while the reveal delay is pending; no delayed result should leak into the next screen.
  await page.getByText('Paper',{exact:true}).click();
  await page.getByTestId('restored-game').getByRole('button',{name:/back/i}).first().click();
  await page.getByTestId('restored-demo').waitFor();
  await page.waitForTimeout(2300);assert.equal(await page.getByText('YOU WIN',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  const result={passed:true,originalHandCount:2,initialIdleTransforms:idle,replayIdleTransforms:replay,allNineCombinations:combinations,choicesHiddenUntilReveal:true,replayRestoresOriginalPose:true,timeoutVerified:true,noBackendRequests:true,browserErrors:errors,nativeDeviceVerified:false};
  fs.writeFileSync(path.join(out,'rps-motion.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }catch(e){await page.screenshot({path:path.join(out,'rps-motion-failure.png')});fs.writeFileSync(path.join(out,'rps-motion-failure.json'),JSON.stringify({error:String(e),errors,combinations,body:await page.locator('body').innerText()},null,2));throw e;}
 finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
