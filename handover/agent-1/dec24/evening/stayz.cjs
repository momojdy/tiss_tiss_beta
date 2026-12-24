const {isolatedPostgres,id}=require('../../delivery3/tests/native-postgres.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
const local=p=>read(__dirname+'/'+p);
const input=JSON.parse(read(process.argv[2]));
const [owner,staff,b,l,other,market]=[1,2,3,4,5,6].map(id);
isolatedPostgres(async(db,open)=>{
 const run=text=>db.query(text);
 const one=async(client,text)=>Object.values((await client.query(text)).rows[0])[0];
 await run(local('../../dec17/merchant/stayz-workspace.fixture.sql'));
 await run(local('../../../agent-4/fixtures/stayz-publication-extension.sql'));
 await run(`alter table stayz_listings add type text,add hourly_price numeric,add day_price numeric,add extended_price numeric,add tax_percent numeric;
 alter table businesses add verification text;
 create table stayz_notices(user_id uuid,business_id uuid,title text,body text);
 drop function stayz_admin_property_decision(uuid,boolean),stayz_merchant_property(uuid),is_business_member(uuid);
 insert into businesses values('${b}','verified'),('${other}','verified');
 insert into business_members values('${b}','${owner}','owner'),('${b}','${staff}','employee');
 insert into stayz_listings(id,business_id,name,published,moderation_status) values
 ('${l}','${b}','Synthetic',true,'published'),('${other}','${other}','Foreign',false,'draft');
 insert into wantiss_shopping_markets values('${market}','CA','Synthetic',true);
 insert into private.fixture_stayz_permissions values('${staff}','ecosystem','edit');`);
 for(const name of ['is_business_member','stayz_merchant_property','stayz_admin_property_decision']){
  const f=require('./catalog.json').functions.find(r=>r.proname===name);
  const body=input.find(r=>r.proname===name).prosrc;
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'),f.body);
  await run(`create function public.${name}(${f.args}) returns ${f.result} language ${name==='is_business_member'?'sql':'plpgsql'}
    security definer set search_path='' as $fixture$${body}$fixture$;
    revoke all on function public.${name} from public;
    grant execute on function public.${name} to authenticated,service_role;`);
 }
 for(const v of ['20261206161132','20261206170826']){
  const file=fs.readdirSync('supabase/migrations').find(p=>p.startsWith(v));
  await run('begin;'+read('supabase/migrations/'+file)+'\ncommit;');
 }
 await run('begin;'+local('../../dec21/manager-lock.unversioned.sql')+'\ncommit;');
 await run(local('../forward/stayz.unversioned.sql'));
 const a=await open(),as=u=>a.query(`set role authenticated;set request.jwt.claim.sub='${u}';set statement_timeout='6s'`);
 const workspace=x=>`select wantiss_stayz_vendor_workspace_v1('${b}','${x}')`;
 const status=`select wantiss_stayz_merchant_discovery_status_v1('${b}')`;
 await as(owner);
 const result=await one(a,workspace(l));
 assert.equal(result.fields.title,'Synthetic');assert.equal(result.status,'published');assert.ok(result.version);
 await assert.rejects(a.query(workspace(other)),{code:'P0002'});
 await as(staff);assert.deepEqual((await one(a,status)).map(x=>x.id),[l]);
 await assert.rejects(a.query(workspace(l)),{code:'42501'});
 await run(`delete from business_members where user_id='${staff}'`);
 await assert.rejects(a.query(status),{code:'42501'});
 await a.query('set role anon');
 for(const q of [workspace(l),status])await assert.rejects(a.query(q),{code:'42501'});
 console.log('PASS pinned core bodies, adapter dependencies, workspace fields, tenant, employee, revoked and anonymous');
 await as(staff);
 const version=await one(db,`select wantiss_discovery_private.stayz_location_version(l) from stayz_listings l where id='${l}'`);
 const calls=[`select wantiss_stayz_verify_country_v1('${l}','${version}',null,'${market}')`,`select stayz_admin_property_decision('${l}',false)`];
 const check=async(patched)=>{
  for(const q of calls){
   await run(`insert into private.fixture_stayz_permissions values('${staff}','content.publish','manage');`);await run(`
    begin;select * from stayz_listings where id='${l}' for update`);
   const pending=a.query(q).then(()=>true,e=>e.code);
   let blocked=false;
   for(let i=0;i<150&&!blocked;i++){
    blocked=await one(db,`select pg_backend_pid()=any(pg_blocking_pids(${a.processID}))`);
    if(!blocked)await new Promise(r=>setTimeout(r,15));
   }
   await run("delete from private.fixture_stayz_permissions where capability='content.publish';commit");
   assert.ok(blocked);assert.equal(await pending,patched?'42501':true);
  }
  assert.equal(await one(db,'select count(*) from wantiss_discovery_private.stayz_country_verifications'),patched?'0':'1');
  assert.equal(await one(db,'select count(*) from stayz_notices'),patched?'0':'1');
  assert.equal(await one(db,`select published from stayz_listings where id='${l}'`),patched);
 };
 const patch=local('review.unversioned.sql');
 const snapshot=async()=> (await run("select proname,prosrc,proacl,proowner from pg_proc where proname in ('stayz_admin_property_decision','wantiss_stayz_verify_country_v1') order by oid")).rows;
 const before=await snapshot();
 await run(patch);await check(true);
 console.log('PASS post-wait revocation on both writes, unchanged country, status and notices');
 await run(`insert into private.fixture_stayz_permissions values('${staff}','content.publish','manage')`);
 await a.query('begin');for(const q of calls)await a.query(q);await a.query('rollback');
 await run("delete from private.fixture_stayz_permissions where capability='content.publish'");
 await run(patch.replace('boolean := false','boolean := true'));
 assert.deepEqual(await snapshot(),before);await check(false);
 console.log('PASS authorized controls and exact rollback, reproduced both stale writes only after rollback');
}).catch(e=>{console.error(e.message,e.code,e.stack.split('\n').filter(x=>x.includes('stayz.cjs')));process.exitCode=1;});
