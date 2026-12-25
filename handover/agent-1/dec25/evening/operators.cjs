const {id,isolatedPostgres}=require('../../delivery3/tests/native-postgres.cjs');
const read=f=>require('node:fs').readFileSync(__dirname+'/'+f,'utf8');
const assert=require('node:assert/strict');
const op='wantiss_operator_private.';
const denied=p=>assert.rejects(p,{code:'42501'});
const [u,peer,b,m,g,w,t,v]=[1,2,3,4,5,6,7,8].map(id);
const value=async(c,q,args=[])=>Object.values((await c.query(q,args)).rows[0])[0];
async function wait(db,c){
 for(let i=0;i<200;i++){
  if(await value(db,'select pg_backend_pid()=any(pg_blocking_pids($1))',[c.processID]))return;
  await new Promise(r=>setTimeout(r,10));
 }
 throw Error('Missing lock wait');
}
async function setup(db,open){
 for(const f of ['fixture.sql','../../dec24/vertical-preconditions.sql','../../dec24/evening/resource.unversioned.sql','../resources.unversioned.sql','operators.unversioned.sql'])await db.query(read(f));
 await db.query(`insert into auth.users(id) values('${u}'),('${peer}');
 insert into businesses values('${b}','verified');
 insert into business_members values('${m}','${u}','${b}');
 insert into business_features values('${b}','glowz','active'),('${b}','gatherz','active');
 insert into ${op}operators values('${g}','glowz',null,'${u}'),('${w}','glowz','${b}',null),
 ('${t}','gatherz',null,'${u}'),('${v}','gatherz','${b}',null);`);
 const actor=async(user=u,role='authenticated')=>{const c=await open();await c.query("set role "+role+";set test.uid='"+user+"';set statement_timeout='6s'");return c;};
 const a=await actor(),other=await actor(peer);
 const save=(client,o,f,d=null,r=null)=>client.query('select * from wantiss_operator_save_draft($1,$2,$3,$4,$5)',[o,f,d,r,'Synthetic']);
 const list=async(c,f)=>(await c.query('select * from wantiss_operator_contexts($1)',[f])).rows;
 assert.deepEqual(await list(a,'glowz'),[]);await denied(save(a,g,'glowz'));
 await db.query(read('decisions.fixture.sql'));
 await db.query(`insert into synthetic.reviews select id,id,true from ${op}operators;
 insert into synthetic.grants select id,'${u}',case when business_id is not null then '${m}'::uuid end,act,true
 from ${op}operators cross join unnest(array['view','create','edit','schedule','capacity','allocate','availability']) act;`);
 return {a,other,actor,save,list};
}
module.exports={setup,id,wait,value,read,op,denied,u,peer,b,m,g,w,t,v,isolatedPostgres};
if(require.main===module)isolatedPostgres(async(db,open)=>{
 const {a,other,actor,save,list}=await setup(db,open);
 for(const [f,individual,business] of [['glowz',g,w],['gatherz',t,v]]){
  const contexts=await list(a,f);
  assert.equal(contexts.length,2);assert.deepEqual(contexts.map(x=>x.workspace),[null,b]);
  assert.deepEqual(await list(other,f),[]);
  const d=(await save(a,individual,f)).rows[0].record_id;
  const d2=(await save(a,business,f)).rows[0].record_id;
  await denied(save(a,business,f,d,1));await denied(save(a,individual,f,d2,1));
  await denied(save(other,individual,f,d,1));
  await denied(save(a,individual,f==='glowz'?'gatherz':'glowz'));
  await assert.rejects(save(a,individual,f,d,0),{code:'PT409'});
  await denied(db.query('update '+op+'drafts set operator_id=$1 where id=$2',[individual,d2]));
  await db.query("begin;update synthetic.reviews set approved=false where op='"+business+"'");
  const pending=denied(save(a,business,f,d2,1));await wait(db,a);await db.query('commit');await pending;
  assert.equal((await list(a,f)).length,1);
  assert.equal((await save(a,individual,f,d,1)).rows[0].version,'2');
  await db.query('update synthetic.reviews set approved=true');
 }
 console.log('PASS no adapter denies, both dual contexts, stale revision, wrong actor, immutable ownership, post-wait withdrawal');
 await assert.rejects(db.query('insert into '+op+'operators(feature,business_id,individual_id) values($1,$2,$3)',['glowz',b,peer]),{code:'23514'});
 for(const r of ['anon','authenticated','service_role']){
  const c=await actor(u,r);await denied(c.query('select * from '+op+'history'));
  if(r!=='authenticated')await denied(save(c,g,'glowz'));
 }
 await db.query('update business_members set id=$1',[id(27)]);
 await denied(save(a,w,'glowz'));
 await db.query("update synthetic.grants set active=false where action='create' and op='"+g+"'");
 await denied(save(a,g,'glowz'));
 await a.query("set test.guest='true'");await denied(save(a,t,'gatherz'));
 await a.query("set test.guest='false'");
 await db.query("update auth.users set banned_until=now()+interval '1 day'");
 await denied(save(a,t,'gatherz'));
 assert.equal(await value(db,'select count(*) from '+op+'history where actor=$1 and operator_id=decision_id',[u]),'6');
 console.log('PASS exclusive scope, stale membership identity, revoked grant, guest, banned user, private ACL and six audit rows');
}).catch(e=>{console.error(e.message,e.code,e.stack.split('\n').filter(x=>x.includes('operators.cjs')));process.exitCode=1;});
