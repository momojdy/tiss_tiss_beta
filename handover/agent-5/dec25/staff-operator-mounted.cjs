// Mounted read-only projection controls. The staff API and review decisions are not deployed.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const {rows}=require('../evidence/dec25-hybrid/scoped-records.json');
const [web,out,mode]=process.argv.slice(2);
assert(['control','fixed'].includes(mode));
const fixed=mode==='fixed';
const log=(...args)=>console.log(fixed?'PASS':'CONTROL',...args);
const failure='Could not confirm the review record. Refresh the queue.';
async function main(){
  const server=serve(web);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const errors=[];
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const origin='http://127.0.0.1:'+server.address().port;
    for(const feature of ['glowz','gatherz']){
      const records=rows.filter(r=>r.feature===feature);
      const business=records.find(r=>r.context.owner==='business');
      const individual=records.find(r=>r.context.owner==='independent');
      const {actor}=business.context;
      assert.equal(actor,individual.context.actor);
      const page=await browser.newPage({viewport:{width:414,height:860},serviceWorkers:'block'});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.routeWebSocket('**/*',socket=>socket.close());
      await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      await page.addInitScript(s=>{globalThis.session=s;},{feature,actor,epoch:'1',grant:true});
      let queue=records,readOverride,held,started,requests=0;
      const title=row=>'Fixture '+row.feature+' '+row.context.owner+' detail';
      await page.exposeFunction('queueForReview',f=>{
        assert.equal(f,feature);
        return {actor,feature,rows:queue};
      });
      await page.exposeFunction('readForReview',async target=>{
        const row=records.find(r=>r.resource===target.resource);
        assert.deepEqual(target,{feature,resource:row.resource,kind:row.kind,operator:row.operator});
        requests++;
        if(held){started();await held;}
        return {...row,title:title(row),...readOverride};
      });
      await page.goto(origin);
      const refresh=page.getByRole('button',{name:'Refresh review queue'});
      const button=row=>page.getByRole('button').filter({hasText:row.resource});
      const text=value=>page.getByText(value,{exact:true});
      const capture=tag=>page.screenshot({path:path.join(out,[mode,feature,tag].join('-')+'.png'),fullPage:true});
      const rotate=patch=>page.evaluate(async patch=>{
        globalThis.rotate({...globalThis.session,...patch});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      },patch);
      const visible=async()=>page.locator('body').innerText();
      const empty=async()=>{
        const body=await visible();
        for(const row of records)for(const value of [row.resource,row.operator,title(row)])assert(!body.includes(value));
      };
      const open=feature==='glowz'?business:individual;
      const keep=open===business?individual:business;
      await refresh.click();
      await button(open).click();
      await text(title(open)).waitFor();
      queue=[keep];
      await rotate({}); // same staff, epoch and vertical, replacement access projection
      if(fixed){await empty();await refresh.waitFor();}
      else {await text(title(open)).waitFor();assert((await visible()).includes(open.resource));}
      await capture('access-refresh');
      log(feature,fixed?'removed scope and detail cleared before another read':'removed context and open detail remained after replacement scope');
      await refresh.click();
      await button(keep).waitFor();
      assert.equal(await button(open).count(),0);
      assert.equal(requests,1);
      const collision=async(list,description)=>{
        queue=list;
        await refresh.click();
        if(fixed){await text(failure).waitFor();await empty();}
        else {await page.waitForFunction(()=>document.body.innerText.includes('Independent operator')&&document.body.innerText.includes('Business workspace'));}
        assert.equal(requests,1);
        log(feature,fixed?'rejected':'displayed',description);
      };
      await collision([business,{...individual,resource:business.resource}],'one resource under two operators');
      await capture('collision');
      await collision([business,{...individual,operator:business.operator,context:{...individual.context,operator:business.operator}}],'one operator under conflicting ownership');
      if(fixed){
        queue=[business,{...business,resource:individual.resource,context:{...business.context,workspace:individual.operator}}];
        await refresh.click();await text(failure).waitFor();await empty();
        queue=[business,{...business,operator:individual.operator,resource:individual.resource,context:{...business.context,operator:individual.operator}}];
        await refresh.click();await text(failure).waitFor();await empty();
        queue=[business,{...business,resource:individual.resource}];
        await refresh.click();await button(business).waitFor();await button(individual).waitFor();
        log(feature,'rejected workspace contradictions and accepted distinct resources of one operator');
        queue=records;
        await refresh.click();await button(keep).waitFor();
        readOverride={context:{...keep.context,actor:open.operator}};
        await button(keep).click();await text(failure).waitFor();await empty();
        readOverride=undefined;
        await refresh.click();await button(keep).click();await text(title(keep)).waitFor();
        await capture('retained-context');
        let release;
        held=new Promise(resolve=>{release=resolve;});
        const waiting=new Promise(resolve=>{started=resolve;});
        await button(open).click();await waiting;
        await rotate({});
        await empty();
        queue=[keep];
        await refresh.click();await button(keep).waitFor();
        held=null;release();
        await button(keep).click();await text(title(keep)).waitFor();
        assert(!(await visible()).includes(title(open)));
        await rotate({grant:false});await refresh.waitFor({state:'detached'});await empty();
        await rotate({grant:true});await refresh.waitFor();await empty();
        await refresh.click();await button(keep).click();await text(title(keep)).waitFor();
        await rotate({actor:open.operator});await empty();
        await refresh.click();await text(failure).waitFor();await empty();
        log(feature,'foreign detail, late result, grant removal, restored access and different staff response isolated');
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
