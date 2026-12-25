const {isolatedPostgres,read,id,op}=require('../../agent-1/dec25/evening/operators.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const {rows}=require('../evidence/dec25-hybrid/scoped-records.json');
const [web,out]=process.argv.slice(2);
isolatedPostgres(async(db,open)=>{
 for(const f of ['fixture.sql','operators.unversioned.sql','api.unversioned.sql','operations/staff.fixture.sql'])await db.query(read(f));
 // Synthetic effective-permission check. No private staff function bodies.
 await db.query(`create function public.wantiss_has_permission(text,text) returns boolean language sql as $$
 select exists(select from public.wantiss_admin_permission_grants where staff_user_id=auth.uid()
 and permission_key=$1 and access_level=$2 and revoked_at is null and (expires_at is null or expires_at>now()))$$`);
 await db.query(read('operations/operations.unversioned.sql'));
 const actor=rows[0].context.actor;
 await db.query('insert into auth.users(id) values($1),($2)',[actor,id(200)]);
 await db.query("insert into wantiss_admin_staff(user_id,status,role) values($1,'active','staff')",[actor]);
 for(const row of rows){
  const w=row.context.workspace;
  if(w)await db.query("insert into businesses(id,name) values($1,'Fixture workspace') on conflict do nothing",[w]);
  await db.query('insert into '+op+'operators values($1,$2,$3,$4)',[row.operator,row.feature,w,w?null:id(200)]);
  await db.query('insert into '+op+'drafts(id,operator_id,feature,title,revision) values($1,$2,$3,$4,$5)',[row.resource,row.operator,row.feature,'Synthetic '+row.resource,row.revision]);
 }
 const user=await open();await user.query("set role authenticated;set test.uid='"+actor+"'");
 const call=async args=>(await user.query('select public.wantiss_operator_review_v1($1,$2,$3,$4,$5,$6) as result',
   [args.p_actor,args.p_feature,args.p_action,args.p_operator,args.p_kind,args.p_resource])).rows[0].result;
 const server=serve(web),errors=[];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage({viewport:{width:430,height:940},serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket('**/*',s=>s.close());
  let count=0,denied=0;
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   if(url.pathname!=='/rest/v1/rpc/wantiss_operator_review_v1')return route.abort();
   count++;
   try{
    const args=req.postDataJSON();
    assert.equal(args.p_actor,actor);
    assert.equal(Object.keys(args).length,args.p_resource?6:3);
    return await route.fulfill({json:await call(args)});
   }catch(e){
    if(e.code!=='42501')errors.push(e.message);else denied++;
    return route.fulfill({status:403,json:{code:e.code,message:'Review denied'}});
   }
  });
  const state=(feature,action)=>({actor,feature,epoch:'1',action,key:feature+'.operators.'+action});
  await page.addInitScript(s=>{globalThis.session=s;},state('glowz','approve'));
  await page.goto(origin);
  const rotate=s=>page.evaluate(v=>globalThis.rotate(v),s);
  const refresh=page.getByRole('button',{name:'Refresh review queue'});
  const target=resource=>page.getByRole('button').filter({hasText:resource});
  const failure=page.getByText('Could not confirm the review record. Refresh the queue.',{exact:true});
  for(const [feature,action] of [['glowz','approve'],['gatherz','suspend']]){
   const selected=state(feature,action),pair=rows.filter(r=>r.feature===feature);
   await db.query("insert into wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values($1,$2,'manage')",[actor,selected.key]);
   await rotate(selected);await refresh.click();
   for(const row of pair){
    await target(row.operator).filter({hasText:'application'}).click();
    await page.getByText(/pending · Revision 1/).waitFor();
    await target(row.resource).click();
    await page.getByText('Synthetic '+row.resource,{exact:true}).waitFor();
   }
   await page.screenshot({path:path.join(out,feature+'.png')});
   await assert.rejects(call({p_actor:id(201),p_feature:feature,p_action:action}),{code:'42501'});
   await assert.rejects(call({p_actor:actor,p_feature:feature,p_action:'revoke'}),{code:'42501'});
   await assert.rejects(call({p_actor:actor,p_feature:feature==='glowz'?'gatherz':'glowz',p_action:action}),{code:'42501'});
   await db.query('update wantiss_admin_permission_grants set revoked_at=now() where permission_key=$1',[selected.key]);
   await target(pair[0].resource).click();await failure.waitFor();
   assert(!(await page.locator('body').innerText()).includes(pair[1].resource));
   await rotate({...selected,action:'revoke'});await refresh.waitFor({state:'detached'});
   console.log('PASS',feature,action,'business and independent applications and exact drafts, foreign actor, unrelated action, other feature and revoked grant denied');
  }
  assert.equal(count,12);assert.equal(denied,2);assert.deepEqual(errors,[]);
  assert.equal((await db.query('select * from '+op+'review_state')).rowCount,0);
  console.log('PASS 12 review calls, two server denials in mounted UI, no decision rows');
 } finally {await browser.close();await new Promise(r=>server.close(r));}
}).catch(e=>{console.error(e);process.exitCode=1;});
