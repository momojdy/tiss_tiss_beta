const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {id,isolatedPostgres}=require('../delivery3/tests/native-postgres.cjs');
test('internal Glowz and Gatherz preconditions only, no live booking authority',async()=>{
 await isolatedPostgres(async(db,open)=>{
  const [buyer,foreign,resource]=[1,2,3].map(id);
  await db.query(`create role anon; create role authenticated;create role service_role;create schema auth;create schema private;
    grant usage on schema private to authenticated;
    create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
    create table private.calendar_fixture(id uuid primary key,version bigint,allowed boolean,available tstzmultirange,taken tstzmultirange);
    insert into private.calendar_fixture values('${resource}',1,true,'{[2030-01-01 09:00Z,2030-01-01 14:00Z)}','{}');
    create table private.event_fixture(id uuid primary key,remaining bigint);
    insert into private.event_fixture values('${resource}',5);`);
  await db.query(readFileSync(__dirname+'/vertical-preconditions.sql','utf8'));
  await db.query(`
    create function private.slot_fixture(c uuid,b uuid,v bigint,slot tstzrange) returns void language plpgsql security definer set search_path='' as $$
    declare row_ private.calendar_fixture;
    begin
      perform private.wantiss_lock_glowz_calendar(c);
      select * into row_ from private.calendar_fixture where id=c for update;
      perform private.wantiss_check_glowz_slot(b,v,row_.version,row_.allowed,row_.available,row_.taken,slot);
      update private.calendar_fixture set taken=taken+tstzmultirange(slot),version=version+1 where id=c;
    end $$;
    create function private.event_fixture_write(e uuid,b uuid,n bigint) returns void language plpgsql security definer set search_path='' as $$
    declare row_ private.event_fixture;
    begin
      select * into row_ from private.event_fixture where id=e for update;
      perform private.wantiss_check_gatherz_capacity(b,e,row_.id,true,n,row_.remaining);
      update private.event_fixture set remaining=remaining-n where id=e;
    end $$;`);
  const a=await open(),b=await open();
  for(const c of [a,b])await c.query("set role authenticated;set test.uid='"+buyer+"';set statement_timeout='5s'");
  const slot=(c,v,range,owner=buyer)=>c.query('select private.slot_fixture($1,$2,$3,$4)',[resource,owner,v,range]);
  const capacity=(c,n,owner=buyer)=>c.query('select private.event_fixture_write($1,$2,$3)',[resource,owner,n]);
  const time='[2030-01-01 10:00Z,2030-01-01 11:00Z)';
  await assert.rejects(a.query('select private.wantiss_lock_glowz_calendar($1)',[resource]),{code:'42501'});
  await assert.rejects(slot(a,1,time,foreign),{code:'42501'});
  for(const range of [null,'empty','[2030-01-01 09:00Z,)','[2030-01-01 08:00Z,2030-01-01 11:00Z)'])
    await assert.rejects(slot(a,1,range),{code:'PT409'});
  const race=async calls=>{
    const results=await Promise.allSettled(calls);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(results.find(r=>r.status==='rejected').reason.code,'PT409');
  };
  await race([slot(a,1,time),slot(b,1,time)]);
  await assert.rejects(slot(a,2,'[2030-01-01 10:30Z,2030-01-01 11:30Z)'),{code:'PT409'});
  await db.query('begin;update private.calendar_fixture set allowed=false');
  const waiting=assert.rejects(slot(b,2,'[2030-01-01 11:00Z,2030-01-01 12:00Z)'),{code:'42501'});
  let blocked=false;
  for(let n=0;n<100;n++){
    if((await db.query('select pg_backend_pid()=any(pg_blocking_pids($1)) as blocked',[b.processID])).rows[0].blocked){blocked=true;break;}
    await new Promise(r=>setTimeout(r,5));
  }
  await db.query('commit');await waiting;assert.ok(blocked);
  await assert.rejects(capacity(a,1,foreign),{code:'42501'});
  for(const n of [null,-1,0,6])await assert.rejects(capacity(a,n),{code:'PT409'});
  await race([capacity(a,5),capacity(b,5)]);
  assert.equal((await db.query('select remaining from private.event_fixture')).rows[0].remaining,'0');
  assert.equal((await db.query('select version from private.calendar_fixture')).rows[0].version,'2');
  console.log('PASS stale and overlapping availability, blocked revocation, account isolation and concurrent final capacity');
 });
});
