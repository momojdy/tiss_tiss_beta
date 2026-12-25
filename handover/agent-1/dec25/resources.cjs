const {id,isolatedPostgres}=require('../delivery3/tests/native-postgres.cjs');
const read=p=>require('node:fs').readFileSync(__dirname+'/'+p,'utf8');
const assert=require('node:assert/strict');
isolatedPostgres(async(db,open)=>{
 const [u,e,x,y,z]=[1,2,3,4,5].map(id);
 await db.query(`create role authenticated;create role service_role;create role anon;
 create schema auth;create schema private;grant usage on schema private to authenticated;
 create function auth.uid() returns uuid stable language sql as $$select current_setting('fixture.uid')::uuid$$;
 create table private.synthetic(id uuid primary key,approved boolean,remaining bigint,calendars uuid[]);
 insert into private.synthetic values('${e}',true,5,array['${x}','${y}']::uuid[]);`);
 for(const p of ['../dec24/vertical-preconditions.sql','../dec24/evening/resource.unversioned.sql','resources.unversioned.sql'])await db.query(read(p));
 await db.query(`create function private.try_fixture(actor uuid,event_id uuid,ids uuid[],units bigint[]) returns bigint
 language plpgsql security definer set search_path='' as $$
 declare locked private.synthetic; n bigint;
 begin
  perform private.wantiss_lock_glowz_calendars(ids);
  select * into locked from private.synthetic where id=event_id for update;
  perform private.wantiss_check_resource_binding(event_id,locked.id,event_id,locked.id,1,1,locked.approved);
  perform private.wantiss_check_glowz_calendar_set(ids,locked.calendars);
  n:=private.wantiss_check_gatherz_demand(actor,event_id,locked.id,locked.approved,units,locked.remaining);
  update private.synthetic set remaining=remaining-n where id=locked.id;
  return n;
 end $$;`);
 const a=await open(),b=await open();
 for(const c of [a,b])await c.query("set role authenticated;set fixture.uid='"+u+"';set statement_timeout='5s'");
 const demand=(c,units,ids=[x,y],actor=u)=>c.query('select private.try_fixture($1,$2,$3,$4) n',[actor,e,ids,units]);
 const count=async()=> (await db.query('select remaining from private.synthetic')).rows[0].remaining;
 for(const units of [null,[],[0],[-1,1],[1,null],[3,3],['9223372036854775807',1],[[1,2]]])
   await assert.rejects(demand(a,units),{code:'PT409'});
 for(const ids of [[x],[x,z],[x,y,z]])await assert.rejects(demand(a,[1],ids),{code:'PT409'});
 await assert.rejects(demand(a,[1],[x,y],z),{code:'42501'});
 await assert.rejects(a.query('select private.wantiss_check_glowz_calendar_set(null,null)'),{code:'42501'});
 assert.equal(await count(),'5');
 console.log('PASS changed resource sets, foreign buyer, missing and invalid counts, overflow and aggregate overbooking denial');
 for(const [change,code] of [["calendars=array['"+x+"','"+z+"']::uuid[]",'PT409'],['remaining=3','PT409'],['approved=false','42501']]){
   await db.query('begin');await db.query('update private.synthetic set '+change);
   const denied=assert.rejects(demand(b,[2,2]),{code});
   let blocked=false;
   for(let i=0;i<150&&!blocked;i++){
    blocked=(await db.query('select pg_backend_pid()=any(pg_blocking_pids($1)) as waiting',[b.processID])).rows[0].waiting;
    if(!blocked)await new Promise(r=>setTimeout(r,10));
   }
   await db.query('commit');assert.ok(blocked);await denied;
   assert.equal(await count(),change==='remaining=3'?'3':'5');
   await db.query('update private.synthetic set remaining=5,approved=true,calendars=$1',[[x,y]]);
 }
 const results=await Promise.allSettled([demand(a,[1,2],[y,x,x]),demand(b,[2,1])]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.find(r=>r.status==='rejected').reason.code,'PT409');
 assert.equal(await count(),'2');
 console.log('PASS observed assignment, capacity and access changes during lock waits, one competing aggregate admitted');
}).catch(e=>{console.error(e.message,e.code);process.exitCode=1;});
