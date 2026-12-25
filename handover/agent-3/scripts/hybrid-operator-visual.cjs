const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the OperatorWorkspace web export and evidence directory.');
const candidate = process.env.EXPECT_OPERATOR_PRESENTATION === '1';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12,'0');
const actor = id(101), owners = {business:id(102), independent:id(103)};
const server = serve(root);
const cases = [
  {feature:'glowz',mode:'dark',width:320,height:740,color:'rgb(30, 25, 23)'},
  {feature:'glowz',mode:'light',width:430,height:932,color:'rgb(255, 247, 240)'},
  {feature:'gatherz',mode:'dark',width:320,height:740,color:'rgb(14, 11, 29)'},
  {feature:'gatherz',mode:'light',width:430,height:932,color:'rgb(246, 244, 251)'},
];

async function main() {
  fs.mkdirSync(output,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',args:['--no-sandbox']});
  try {
    for (const entry of cases) {
      const {feature,mode,width,height,color}=entry;
      const brand=feature==='glowz'?'Glowz':'Gatherz';
      const session={actor,feature,epoch:'initial',grants:{}};
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:true,serviceWorkers:'block'});
      let state='failed', hold;
      const errors=[], writes=[], reads=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(({session,mode})=>{
        globalThis.session=session;
        localStorage.setItem('wantiss.manual-appearance.v1',JSON.stringify({
          version:1,main:mode==='dark'?'light':'dark',allFeatures:null,features:{[session.feature]:mode},
        }));
      },{session,mode});
      await page.routeWebSocket('**/*',socket=>socket.close());
      await page.route('**/*',async route=>{
        const request=route.request(), url=new URL(request.url());
        if (url.origin===origin || ['blob:','data:'].includes(url.protocol)) return route.continue();
        if (url.origin!=='https://ycbirmgppwavorwudlrv.supabase.co') return route.abort();
        const send=(json,status=200)=>route.fulfill({json,status});
        const endpoint=url.pathname;
        const input=request.postDataJSON() || {};
        if (endpoint==='/functions/v1/wantiss-public-content') return send({content:[],assets:[]});
        if (endpoint.endsWith('/wantiss_operator_save_v1')) {writes.push(input);return route.abort();}
        if (endpoint.endsWith('/wantiss_operator_list_v1')) {
          assert.equal(input.p_feature,feature);
          if (state==='failed') return send({code:'XX000',message:'Synthetic temporary failure'},503);
          if (state==='empty') return send([]);
          return send(Object.entries(owners).filter(([kind])=>{
            if (state==='revoked') return kind==='business';
            if (state==='independent-only') return kind==='independent';
            return true;
          }).map(([kind,operator])=>({
            actor_id:actor,feature,operator_id:operator,scope:kind,workspace:kind==='business'?id(120):null,
          })));
        }
        if (endpoint.endsWith('/wantiss_operator_drafts_v1')) {
          assert.equal(input.p_expected_actor,actor);
          assert.equal(input.p_feature,feature);
          reads.push(input.p_operator);
          if (input.p_operator===owners.business && hold) await hold;
          if (state==='revoked' && input.p_operator===owners.independent) return send({code:'42501',message:'Synthetic revoked grant'},403);
          return send(input.p_operator===owners.independent?[{
            actor_id:actor,feature,operator_id:owners.independent,resource_id:id(131),revision:'4',
            title:'Synthetic independent draft',
          }]:[]);
        }
        return route.abort();
      });
      const role=(name)=>page.getByRole('button',{name,exact:true});
      const status=text=>page.getByText(text,{exact:true});
      const business=role('Business workspace · '+brand+' · '+owners.business);
      const independent=role('Independent operator · '+brand+' · '+owners.independent);
      const reload=role('Reload operators');
      let release;
      try {
        await page.goto(origin);
        const unavailable=status('Could not load operator records.');
        await unavailable.waitFor();
        assert.equal(await unavailable.getAttribute('role'),candidate?'alert':null);
        state='empty';
        await reload.press('Enter');
        await status('No approved operators available.').waitFor();
        state='available';
        await reload.press('Enter');
        await business.waitFor();
        await independent.waitFor();
        assert.equal(await business.getAttribute('aria-pressed'),candidate?'false':null);
        if (candidate) {
          const surface=page.getByTestId('operator-workspace');
          await page.waitForFunction(({color})=>{
            const node=document.querySelector('[data-testid="operator-workspace"]');
            return node && getComputedStyle(node).backgroundColor===color;
          },entry);
          assert.equal(await surface.getByRole('heading',{name:brand,exact:true}).count(),1);
        }

        hold=new Promise(resolve=>{release=resolve;});
        await business.press('Enter');
        await status('Checking operator access…').waitFor();
        const abortedBusiness=page.waitForEvent('requestfailed',request=>
          request.url().endsWith('/wantiss_operator_drafts_v1') && request.postDataJSON()?.p_operator===owners.business);
        await independent.press('Space');
        await page.getByText(/Synthetic independent draft/).waitFor();
        release();
        await abortedBusiness;
        assert.equal(await independent.getAttribute('aria-pressed'),candidate?'true':null);
        assert.equal(await business.getAttribute('aria-pressed'),candidate?'false':null);
        assert.equal(await page.getByRole('button',{name:/^New (service|event) draft$/}).count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        if (candidate && mode==='dark') await page.screenshot({path:path.join(output,feature+'-independent-320-dark.png'),animations:'disabled'});

        hold=undefined;
        await business.press('Enter');
        await status('No records for this operator.').waitFor();
        assert.equal(await page.getByText(/Synthetic independent draft/).count(),0);
        state='revoked';
        await independent.press('Enter');
        await status('Access changed. Select an authorized operator again.').waitFor();
        assert.equal(await independent.count(),0);
        assert.equal(await page.getByText(/Synthetic independent draft/).count(),0);
        await reload.press('Enter');
        await business.waitFor();
        assert.equal(await independent.count(),0);
        state='independent-only';
        await page.evaluate(() => globalThis.rotate({...globalThis.session,epoch:'independent-only'}));
        await independent.waitFor();
        assert.equal(await business.count(),0);
        await independent.press('Enter');
        await page.getByText(/Synthetic independent draft/).waitFor();
        assert.deepEqual(reads,[owners.business,owners.independent,owners.business,owners.independent,owners.independent]);
        assert.deepEqual(errors,[]);
        assert.deepEqual(writes,[]);
        console.log(JSON.stringify({feature,mode,viewport:{width,height},candidate,failedReadAndRetry:true,
          confirmedEmpty:true,loadingAndLateRead:true,keyboardSwitch:true,separateBusinessAndIndependent:true,
          selectedStateExposed:candidate,revokedContextCleared:true,independentWithoutWorkspace:true,writes:0}));
      } finally {
        release?.();
        await page.close();
      }
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;})
  .finally(()=>{server.closeAllConnections();server.close();});
