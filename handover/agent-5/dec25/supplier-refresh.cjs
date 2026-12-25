// Disposable, socket-only cluster from the existing General commerce runner. No provider dispatch.
const assert=require('node:assert/strict');
const {id}=require('../../agent-1/delivery3/tests/native-postgres.cjs');

module.exports=async function supplierRefresh({db,open,setup,scalar,rpc}){
  await setup(db);
  const [owner,other,business,request,snapshot,grant,originalOperation,draftId]=[1701,1703,1710,1810,1811,1812,1813,1814].map(id);
  const staff='10100000-0000-4000-8000-000000000001';
  const source='123456';
  const actor=async user=>{
    const c=await open();await c.query('set role authenticated');
    await c.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);return c;
  };
  await db.query('insert into auth.users(id) select unnest($1::uuid[])',[[owner,other]]);
  await db.query('insert into public.profiles select unnest($1::uuid[])',[[owner,other]]);
  await db.query("insert into public.businesses(id,name,verification) values($1,'Fixture merchant','verified')",[business]);
  await db.query("insert into public.business_members values($1,$2,'owner')",[business,owner]);
  await db.query("insert into public.business_features(business_id,feature,status) values($1,'general','active')",[business]);
  const [merchant,outsider,admin]=await Promise.all([owner,other,staff].map(actor));
  await db.query(`insert into wantiss_import_private.access_requests
    (id,business_id,requested_by,request_key,platforms,purpose,estimated_monthly_imports,rights_acknowledged,status,decision_at,decision_reason)
    values($1,$2,$3,$1,'{taobao}','Synthetic quota test',1,true,'approved',now(),'Fixture decision')`,[request,business,owner]);
  await db.query(`insert into wantiss_import_private.access(business_id,request_id,status,platforms,reason)
    values($1,$2,'approved','{taobao}','Fixture access')`,[business,request]);
  await db.query(`insert into wantiss_import_private.quota_periods
    (business_id,source,grant_key,grant_reason,starts_at,ends_at,import_limit,refresh_limit,upload_limit,bytes_limit,attempt_limit,concurrency_limit)
    values($1,'trial',$2,'Synthetic only',now()-interval '1 hour',now()+interval '1 hour',1,1,0,0,3,1)`,[business,grant]);
  await db.query(`insert into wantiss_import_private.provider_budgets(kind,period_start,cap_microusd)
    values('day',timezone('UTC',now())::date,10000),('month',date_trunc('month',timezone('UTC',now()))::date,10000);
    update wantiss_import_private.settings set pilot_enabled=true,imports_enabled=true,taobao_enabled=true,max_operation_cost_microusd=10000;
    alter table wantiss_import_private.general_drafts alter column id set default '${draftId}'::uuid;`);
  await db.query("insert into wantiss_import_private.pilot_allowlist(business_id,enabled,reason) values($1,true,'Fixture only')",[business]);
  const payload={platform:'taobao',adapter:'taobao_v1',data:{title:'Fixture supplier jacket',price:48,variants:[{skuId:'fixture-blue',name:'Blue',stock:30}]}};
  await db.query(`insert into wantiss_import_private.source_snapshots
    (id,platform,source_product_id,adapter,provider_run_id,provider_build_id,payload,expires_at)
    values($1,'taobao',$2,'taobao_v1','FixtureRun01','FixtureBuild01',$3,now()+interval '1 hour')`,[snapshot,source,payload]);
  const imported=await scalar(merchant,"public.wantiss_import_start_job($1,$2,'taobao',$3)",[business,originalOperation,source]);
  assert.equal(imported.state,'ready');assert.equal(imported.cache_hit,true);
  const draft=await rpc(merchant,'get_draft',business,draftId);
  assert.equal(draft.job_id,imported.id);assert.equal(draft.source_product_id,source);
  assert.equal(draft.sku_rows[0].stock,null);assert.equal(draft.sku_rows[0].price_minor,null);
  const start=(c,key)=>scalar(c,'public.wantiss_import_start_refresh($1,$2,$3)',[business,draftId,key]);
  const jobs=(c,limit=100)=>scalar(c,'public.wantiss_import_list_jobs($1,0,$2)',[business,limit]);
  const monitor=c=>scalar(c,'public.wantiss_import_admin_jobs(0,100)');
  const quota=()=>scalar(db,'(select refresh_reserved from wantiss_import_private.quota_periods where business_id=$1)',[business]);
  const cancel=job=>scalar(merchant,'public.wantiss_import_cancel_job($1,$2)',[business,job]);
  await assert.rejects(start(outsider,id(1815)),{code:'42501'});
  await assert.rejects(jobs(outsider),{code:'42501'});
  await assert.rejects(monitor(merchant),{code:'42501'});
  await assert.rejects(start(merchant,originalOperation),/IMPORT_IDEMPOTENCY_CONFLICT/);
  assert.equal(await quota(),'0');
  console.log('PASS synthetic cached source, no merchant stock or retail price inferred, merchant and staff access separated');
  const inputs={owner,business,draft,merchant,start,cancel,jobs,monitor,admin,quota,
    revoke:()=>db.query('delete from public.business_members where business_id=$1 and user_id=$2',[business,owner]),
    restore:()=>db.query("insert into public.business_members values($1,$2,'owner')",[business,owner]),
    readDraft:()=>rpc(merchant,'get_draft',business,draftId),
  };
  if(process.env.WANTISS_REFRESH_BASELINE)await require('./supplier-refresh-mounted.cjs')(inputs);
  else {
    const key=id(1816);
    const receipt=await start(merchant,key);
    assert.deepEqual(await start(merchant,key),receipt);
    assert.equal(receipt.refresh_draft_id,draft.id);
    assert.equal(await quota(),'1');
    const stopped=await cancel(receipt.id);
    assert.equal(stopped.state,'cancelled');
    assert.deepEqual(await start(merchant,key),stopped);
    assert.equal(await quota(),'0');
  }
  if(process.env.WANTISS_REFRESH_BASELINE){
    assert.equal(await scalar(db,'(select attempt_used from wantiss_import_private.quota_periods where business_id=$1)',[business]),'3');
    assert.equal(await scalar(db,'(select count(*) from wantiss_import_private.jobs where refresh_draft_id=$1)',[draftId]),'2');
  }
  assert.deepEqual(await rpc(merchant,'get_draft',business,draftId),draft);
  assert.equal(await scalar(db,'(select count(*) from wantiss_import_private.attempts)'),'0');
  assert.equal(await scalar(db,'(select count(*) from wantiss_import_private.general_catalogue)'),'0');
  console.log('PASS exact imported draft unchanged, no provider attempts, catalogue publications or inventory mutations');
};
