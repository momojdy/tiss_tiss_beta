const {setup,id,wait,value,read,op,denied,u,peer,t,v,isolatedPostgres}=require('./operators.cjs');
const assert=require('node:assert/strict');
isolatedPostgres(async(db,open)=>{
 const {a,save}=await setup(db,open);
 await db.query(read('gatherz.unversioned.sql'));
 const clients=await Promise.all([open(),open()]);
 for(const c of [db,...clients])await c.query("set test.uid='"+u+"';set statement_timeout='6s'");
 const [x,y]=clients;
 const ev=(await save(a,t,'gatherz')).rows[0].record_id, ev2=(await save(a,v,'gatherz')).rows[0].record_id;
 for(const [pool,o,event,n] of [[21,t,ev,5],[22,t,ev,1],[23,v,ev2,3]])
  await db.query('insert into '+op+'pools(id,operator_id,event_id,capacity) values($1,$2,$3,$4)',[id(pool),o,event,n]);
 const demand=async(n,o,event,lines)=>{
  await db.query('insert into '+op+'requests(id,operator_id,event_id,actor,event_version) values($1,$2,$3,$4,1)',[id(n),o,event,u]);
  for(const [i,[pool,units]] of lines.entries())await db.query('insert into '+op+'demand values($1,$2,$3,$4,$5,$6)',[o,event,id(n),id(pool),id(100+i),units]);
 };
 await demand(30,t,ev,[[21,2],[22,2]]);
 await demand(31,t,ev,[[21,1],[21,2]]);
 await demand(32,t,ev,[[21,3]]);
 await demand(33,v,ev2,[[23,1]]);
 await assert.rejects(demand(34,v,ev2,[[21,1]]),{code:'23503'});
 const issue=(c,n,o=t,event=ev)=>value(c,'select '+op+'allocate_event($1,$2,$3)',[o,event,id(n)]);
 const used=()=>value(db,'select array_agg(used order by id) from '+op+'pools');
 await denied(issue(db,31));await denied(issue(a,31));
 await db.query(`create table synthetic.publication(op uuid,event uuid,rev bigint,active boolean);
 insert into synthetic.publication values('${t}','${ev}',1,true),('${v}','${ev2}',1,true);
 create or replace function ${op}publication(op uuid,event uuid,rev bigint) returns uuid language sql volatile set search_path='' as $$
 select p.event from synthetic.publication p where p.op=$1 and p.event=$2 and p.rev=$3 and p.active for share$$;`);
 await denied(issue(db,31,v,ev2));
 await assert.rejects(issue(db,30),{code:'PT409'});assert.deepEqual(await used(),['0','0','0']);
 await db.query('begin;select * from '+op+'pools for update');
 const failed=denied(issue(x,31));await wait(db,x);
 await db.query("update synthetic.publication set active=false;commit");await failed;
 await db.query('update synthetic.publication set active=true');
 console.log('PASS missing publication, cross-scope request and pool, client denial, atomic multi-pool failure and withdrawn publication after wait');
 const settled=await Promise.allSettled([issue(x,31),issue(y,32)]);
 const i=settled.findIndex(r=>r.status==='fulfilled');assert.ok(i>=0);assert.equal(settled[1-i].reason.code,'PT409');
 await Promise.all([issue(x,31+i),issue(y,31+i)]);assert.deepEqual(await used(),['3','0','0']);
 await denied(db.query('insert into '+op+'demand values($1,$2,$3,$4,$5,1)',[t,ev,id(31+i),id(21),id(105)]));
 await assert.rejects(value(db,'select '+op+'resize_pool($1,$2,$3,2,2)',[t,ev,id(21)]),{code:'PT409'});
 await issue(db,33,v,ev2);assert.deepEqual(await used(),['3','0','1']);
 await save(a,t,'gatherz',ev,1);await assert.rejects(issue(db,30),{code:'PT409'});
 await db.query("update synthetic.grants set active=false where action='allocate'");
 await denied(issue(db,31+i));
 assert.equal(await value(db,'select count(*) from '+op+'allocations'),'2');
 console.log('PASS capacity race, duplicate replay, frozen lines, minimum inventory, business and independent isolation, stale event and revoked retry');
}).catch(e=>{console.error(e.message,e.code,e.stack.split('\n').filter(x=>x.includes('gatherz.cjs')));process.exitCode=1;});
