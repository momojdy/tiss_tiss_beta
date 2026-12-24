const {isolatedPostgres,id}=require('../../delivery3/tests/native-postgres.cjs');
const read=p=>require('node:fs').readFileSync(__dirname+'/'+p,'utf8');
const assert=require('node:assert/strict');
isolatedPostgres(async(db,open)=>{
 const [u,x,y,event,scope,another]=[1,2,3,4,5,6].map(id);
 await db.query(`create role anon;create role authenticated;create role service_role;
 create schema auth;create schema private;grant usage on schema private to authenticated;
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create table private.fixture(resource uuid primary key, authority uuid, revision bigint default 1,
 allowed boolean default true, capacity bigint default 2);
 insert into private.fixture(resource,authority) values ('${x}','${scope}'),('${y}','${scope}'),('${event}','${scope}');`);
 await db.query(read('../vertical-preconditions.sql'));await db.query(read('resource.unversioned.sql'));
 await db.query(`create function private.exercise(ids uuid[],expected uuid,is_event boolean) returns void
 language plpgsql security definer set search_path='' as $$
 declare r private.fixture; k uuid;
 begin
  if not is_event then perform private.wantiss_lock_glowz_calendars(ids);end if;
  for k in select distinct t.id from unnest(ids) t(id) order by t.id loop
   select * into r from private.fixture where resource=k for update;
   perform private.wantiss_check_resource_binding(expected,r.authority,k,r.resource,1,r.revision,r.allowed);
   if is_event then
    perform private.wantiss_check_gatherz_capacity(auth.uid(),k,r.resource,r.allowed,2,r.capacity);
   else
    perform private.wantiss_check_glowz_slot(auth.uid(),1,r.revision,r.allowed,
     '{[2032-01-01 09:00Z,2032-01-01 11:00Z)}','{}','[2032-01-01 09:00Z,2032-01-01 10:00Z)');
   end if;
   update private.fixture set revision=revision+1,capacity=capacity-case when is_event then 2 else 0 end where resource=k;
  end loop;
 end $$;`);
 const a=await open(),b=await open();
 for(const c of [a,b])await c.query("set role authenticated;set test.uid='"+u+"';set statement_timeout='5s'");
 const run=(c,ids,ev=false,s=scope)=>c.query('select private.exercise($1,$2,$3)',[ids,s,ev]);
 const blocked=async c=>{
  for(let i=0;i<150;i++){
   if((await db.query('select cardinality(pg_blocking_pids($1))>0 waiting',[c.processID])).rows[0].waiting)return;
   await new Promise(r=>setTimeout(r,10));
  }
  throw Error('No lock wait');
 };
 const rows=async()=> (await db.query('select * from private.fixture order by resource')).rows;
 const initial=await rows();
 for(const n of [null,[],[x,null]])await assert.rejects(run(a,n),{code:'22023'});
 await assert.rejects(run(a,[x,y],false,another),{code:'42501'});
 await assert.rejects(run(a,[x,another]),{code:'42501'});
 assert.deepEqual(await rows(),initial);
 assert.equal((await db.query(`select count(*) from pg_proc cross join unnest(array['authenticated','anon','service_role']) roles(r)
 where proname in ('wantiss_check_resource_binding','wantiss_lock_glowz_calendars') and has_function_privilege(r,oid,'EXECUTE')`)).rows[0].count,'0');
 console.log('PASS internal grants, incomplete and foreign resource sets, rollback of partial changes');
 await a.query('begin');await run(a,[y,x,x]);
 const p=assert.rejects(run(b,[x,y]),{code:'PT409'});await blocked(b);await a.query('commit');await p;
 assert.deepEqual((await rows()).map(r=>r.revision),['2','2','1']);
 console.log('PASS reverse ordering, duplicate resource, observed wait and stale revision');
 await db.query('update private.fixture set revision=1');
 for(const ev of [false,true]){
  for(const [change,code] of [['allowed=false','42501'],['authority=$2','42501'],['revision=2','PT409'],...(ev?[['capacity=1','PT409']]:[])]){
   await db.query('begin');
   await db.query('update private.fixture set '+change+' where resource=$1',[ev?event:y,...(change.includes('$2')?[another]:[])]);
   const expected=await rows();
   const denied=assert.rejects(run(b,ev?[event]:[x,y],ev),{code});
   await blocked(b);await db.query('commit');await denied;
   assert.deepEqual(await rows(),expected);
   await db.query('update private.fixture set authority=$1,allowed=true,revision=1,capacity=2',[scope]);
  }
  console.log('PASS '+(ev?'Gatherz capacity, ':'Glowz multi-calendar, ')+'revocation, transfer and revision after observed row wait');
 }
 await a.query('begin');await run(a,[event],true);
 const waiting=run(b,[event],true);await blocked(b);await a.query('rollback');await waiting;
 assert.equal((await rows())[2].capacity,'0');
 console.log('PASS first writer rollback, waiting event check consumes synthetic capacity once');
}).catch(e=>{console.error(e.message,e.code);process.exitCode=1;});
