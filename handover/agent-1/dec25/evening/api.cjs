const {setup,id,read,op,denied,isolatedPostgres}=require('./operators.cjs');
const {catalogue}=require('../../../agent-4/dec25-hybrid/hybrid-catalogue.cjs');
const assert=require('node:assert/strict');
isolatedPostgres(async(db,open)=>{
 const {a,actor}=await setup(db,open);
 await db.query(read('glowz.unversioned.sql'));
 await db.query(read('gatherz.unversioned.sql'));
 await db.query(read('api.unversioned.sql'));
 for(const f of ['glowz','gatherz']){
  for(const {actors,contexts} of catalogue(f).examples){
   const dual=actors['dual-role'],employee=actors['authorized-employee'];
   const {business:business,dualIndependent:ind}=contexts;
   await db.query('insert into auth.users(id) values($1),($2) on conflict do nothing',[dual,employee]);
   const workspace=business.workspaceId;
   await db.query("insert into businesses values($1,'verified') on conflict do nothing",[workspace]);
   await db.query("insert into business_features values($1,$2,'active')",[workspace,f]);
   for(const user of [dual,employee])await db.query('insert into business_members values(gen_random_uuid(),$1,$2) on conflict do nothing',[user,workspace]);
   for(const c of [business,ind]){
    await db.query('insert into '+op+'operators values($1,$2,$3,$4)',[c.operatorId,f,c.workspaceId,c===ind?dual:null]);
    await db.query('insert into '+op+'drafts(id,operator_id,feature,title) values($1,$2,$3,$4)',[c.draftId,c.operatorId,f,c.title]);
    await db.query('insert into synthetic.reviews values($1,$2,true)',[c.operatorId,c.reviewId]);
    for(const user of c===ind?[dual]:[dual,employee]){
     await db.query("insert into synthetic.grants select $1,$2,(select id from business_members where business_id=$3 and user_id=$2),act,true from unnest(array['view','edit']) act",[c.operatorId,user,c.workspaceId]);
    }
   }
   const as=user=>a.query("select set_config('test.uid',$1,false)",[user]);
   await as(dual);
   await denied(a.query('select * from wantiss_operator_save_v1($1,$2,$3,null,null,$4)',[dual,f,business.operatorId,'Denied creation']));
   const list=(await a.query('select * from wantiss_operator_list_v1($1)',[f])).rows;
   assert.equal(list.length,2);assert.ok(list.every(r=>r.actor_id===dual&&r.feature===f));
   const fetch=(user,c,key=c.draftId)=>a.query('select * from wantiss_operator_drafts_v1($1,$2,$3,$4)',[user,f,c.operatorId,key]);
   const edit=(user,c,rev)=>a.query('select * from wantiss_operator_save_v1($1,$2,$3,$4,$5,$6)',[user,f,c.operatorId,c.draftId,rev,'Updated']);
   await denied(fetch(dual,business,ind.draftId));
   await denied(a.query('select * from wantiss_operator_contexts($1)',[f]));
   for(const c of [business,ind]){
    const expected={actor_id:dual,feature:f,operator_id:c.operatorId,resource_id:c.draftId,revision:'2'};
    assert.deepEqual((await edit(dual,c,1)).rows,[expected]);
    assert.deepEqual((await fetch(dual,c)).rows,[{...expected,title:'Updated'}]);
    await assert.rejects(edit(dual,c,1),{code:'PT409'});
   }
   await as(employee);
   await denied(edit(dual,business,2));await denied(fetch(dual,business));await denied(fetch(employee,ind));
   assert.equal((await edit(employee,business,2)).rows[0].revision,'3');
   await db.query("update synthetic.grants set active=false where op=$1 and actor=$2 and action='edit'",[business.operatorId,employee]);
   await denied(edit(employee,business,3));assert.equal((await fetch(employee,business)).rows[0].revision,'3');
  }
  console.log('PASS '+f+' three Agent 4 examples, versioned projections, dual role, session switch, separate view/edit, stale denial');
 }
 for(const role of ['anon','service_role'])await denied((await actor(id(1),role)).query("select * from wantiss_operator_list_v1('glowz')"));
 console.log('PASS combined operators, Glowz and Gatherz installation, no legacy projection or anonymous/service client access');
}).catch(e=>{console.error(e.message,e.code,e.stack.split('\n').filter(x=>x.includes('api.cjs')));process.exitCode=1;});
