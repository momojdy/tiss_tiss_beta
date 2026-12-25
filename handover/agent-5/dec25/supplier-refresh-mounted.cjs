const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');

module.exports=async({business,draft,merchant,start,cancel,jobs,monitor,admin,quota,revoke,restore,readDraft})=>{
  const results=process.env.WANTISS_REFRESH_RESULTS;
  const copy=JSON.parse(fs.readFileSync(path.join(results,'copy.json'),'utf8'));
  const text=copy.find(row=>row.locale==='en').payload;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[
    '--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  try {
    for(const baseline of [true,false]){
      const server=serve(process.env[baseline?'WANTISS_REFRESH_BASELINE':'WANTISS_REFRESH_CANDIDATE']);
      await new Promise(r=>server.listen(0,'127.0.0.1',r));
      const origin='http://127.0.0.1:'+server.address().port;
      const page=await browser.newPage({viewport:{width:430,height:910},serviceWorkers:'block'});
      page.setDefaultTimeout(8000);
      const failures=[],keys=[];
      let last,checked=0,release,signalStarted,revoked=false;
      const waitForRelease=new Promise(r=>{release=r;});
      const started=new Promise(r=>{signalStarted=r;});
      page.on('pageerror',error=>failures.push(error.message));
      await page.routeWebSocket('**/*',socket=>socket.close());
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
        if(url.origin!=='https://ycbirmgppwavorwudlrv.supabase.co')return route.abort();
        const reply=(json,status=200)=>route.fulfill({json,status}).catch(()=>undefined);
        try {
          if(url.pathname==='/functions/v1/wantiss-public-content')return reply({content:copy,assets:[]});
          if(url.pathname==='/functions/v1/wantiss-general-media')return reply({assets:[]});
          const rpc=url.pathname.replace('/rest/v1/rpc/','');
          const args=req.postDataJSON();
          if(rpc==='wantiss_general_categories'||rpc==='wantiss_general_markets'||rpc==='wantiss_general_voucher_drafts')return reply([]);
          assert.equal(args.p_business_id,business);
          if(rpc==='wantiss_general_list_drafts')return reply(revoked?[]:[draft]);
          if(rpc==='wantiss_general_get_draft'){
            assert.equal(args.p_draft_id,draft.id);
            return reply(await readDraft());
          }
          if(rpc==='wantiss_import_list_jobs'){
            assert.equal(args.p_offset,0);
            const list=await jobs(merchant,args.p_limit);
            if(args.p_limit===25)return reply(list);
            assert.equal(args.p_limit,100);
            checked++;
            if(checked===1)return reply(list.map(job=>job.id===last.id?{...job,source_product_id:'000000'}:job));
            return reply(list);
          }
          assert.equal(rpc,'wantiss_import_start_refresh');
          assert.deepEqual(Object.keys(args).sort(),['p_business_id','p_draft_id','p_operation_key']);
          assert.equal(args.p_draft_id,draft.id);
          keys.push(args.p_operation_key);
          if(baseline)return reply({});
          last=await start(merchant,args.p_operation_key);
          if(keys.length===1)return reply({...last,refresh_draft_id:draft.job_id});
          if(keys.length===3){signalStarted();await waitForRelease;}
          return reply(last);
        } catch(error) {
          if(keys.length===4&&error.code==='55000'&&error.message==='IMPORT_QUOTA_EXHAUSTED')return reply({code:error.code,message:error.message},409);
          if(!revoked||error.code!=='42501')failures.push(error.message);
          return reply({code:error.code,message:'Fixture request denied'},403);
        }
      });
      const button=name=>page.getByRole('button',{name,exact:true});
      const label=text=>page.getByText(text,{exact:true});
      const run=button(baseline?'Refresh supplier facts':text.copy_refresh_start),retry=button(text.copy_refresh_retry),check=button(text.copy_refresh_check);
      const queued=label('Refresh queued. Check import jobs, then reopen this product.');
      try {
        await page.goto(origin);
        await page.getByRole('button').filter({hasText:draft.title}).click();
        await page.getByText('Supplier',{exact:true}).click();
        await run.click();
        if(baseline){
          await queued.waitFor();
          assert.equal(keys.length,1);
          assert.equal(await quota(),'0');
          assert.deepEqual(failures,[]);
          console.log('CONTROL original Supplier tab displayed queued with an empty receipt and zero reservations');
          continue;
        }
        await retry.waitFor();
        assert.equal(await queued.count(),0);assert.equal(await quota(),'1');
        await retry.click();
        await check.waitFor();
        assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
        await page.getByRole('alert').filter({hasText:'Refresh status could not be confirmed'}).waitFor();
        assert.equal(await label(text.copy_import_job_queued).count(),0);
        await check.click();
        await label(text.copy_import_job_queued).waitFor();
        await label(text.copy_import_job_reference+' · '+last.id).waitFor();
        assert.equal(keys.length,2);assert.equal(await quota(),'1');
        const queuedJob=last;
        const staffJob=(await monitor(admin)).find(j=>j.id===queuedJob.id);
        assert.deepEqual([staffJob.business_id,staffJob.refresh_draft_id,staffJob.source_product_id,staffJob.reservation_state],
          [business,draft.id,draft.source_product_id,'reserved']);
        await page.screenshot({path:path.join(results,'supplier-refresh.png'),fullPage:true});
        const stopped=await cancel(queuedJob.id);
        await check.click();
        await label(text.copy_import_job_cancelled).waitFor();
        await run.waitFor();
        assert.equal(await quota(),'0');assert.equal(keys.length,2);
        assert.deepEqual(await start(merchant,keys[0]),stopped);
        assert.equal((await monitor(admin)).find(j=>j.id===queuedJob.id).state,'cancelled');
        console.log('PASS published label readback, wrong draft and mismatched listing denied, identical retry key, one reservation, scoped staff read and cancelled replay');
        await run.click();
        await Promise.race([started,new Promise((_,reject)=>setTimeout(()=>reject(Error('Timed out waiting for new job')),5000).unref())]);
        assert.notEqual(keys[0],keys[2]);
        const before=checked;
        await revoke();revoked=true;
        await page.evaluate(()=>globalThis.revokeGeneralMarketFixture());
        await label('Could not load this product draft.').waitFor();
        release();
        await page.waitForLoadState('networkidle');
        assert.equal(checked,before);
        assert.equal(await queued.count(),0);assert.equal(await check.count(),0);
        assert.equal(await label(text.copy_import_job_queued).count(),0);
        assert.deepEqual(failures,[]);
        await restore();
        await cancel(last.id);assert.equal(await quota(),'0');
        revoked=false;
        await page.reload();
        await page.getByRole('button').filter({hasText:draft.title}).click();
        await page.getByText('Supplier',{exact:true}).click();
        await run.click();
        await label('Your allowance is exhausted.').waitFor();
        assert.equal(await retry.count(),0);
        assert.equal(await quota(),'0');
        assert.equal(keys.length,4);
        assert.deepEqual(failures,[]);
        console.log('PASS server attempt limit shown after cancellation without another reservation or ambiguous retry');
        const receipt={business,draft:draft.id,original:draft.job_id,refresh:queuedJob.id,staff:staffJob.id,
          source:draft.source_product_id,serverStates:[queuedJob.state,stopped.state],requests:keys.length,
          distinctOperations:new Set(keys).size,merchantReads:checked,afterRevocation:checked-before};
        fs.writeFileSync(path.join(results,'supplier-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
        console.log('PASS new deliberate action used a distinct key, revoked workspace ignored delayed receipt');
      } catch(error){
        console.error(keys.length,checked,failures,(await page.locator('body').innerText()).slice(-800));
        throw error;
      } finally {
        release();await page.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
      }
    }
  }finally{await browser.close();}
};
