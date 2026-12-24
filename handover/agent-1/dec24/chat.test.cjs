const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {id,isolatedPostgres}=require('../delivery3/tests/native-postgres.cjs');
const read=p=>fs.readFileSync(p,'utf8');
const local=file=>read(__dirname+'/'+file);
function migration(version){
 const root='supabase/migrations/';
 const files=fs.readdirSync(root).filter(f=>f.startsWith(version+'_'));
 assert.equal(files.length,1);
 return read(root+files[0]);
}
test('private messaging, support review and Storage metadata with isolated PostgreSQL',async()=>{
 await isolatedPostgres(async(db,open)=>{
  await db.query(local('chat.fixture.sql'));
  await db.query(local('../next/messaging/canonical-inbox.fixture.sql'));
  const permissions=migration('20261117155800');
  await db.query(permissions.slice(permissions.indexOf('create or replace function public.wantiss_has_permission(')));
  await db.query(local('chat.scopes.sql'));
  const base=migration('20261221152603');
  await db.query(base.slice(base.indexOf('CREATE OR REPLACE FUNCTION public.wantiss_secure_messages'),base.indexOf('CREATE OR REPLACE FUNCTION public.wantiss_unread_message_counts')).split('\n').filter(line=>!line.includes('message_hidden_for_user')).join('\n'));
  for(const t of ['135225','135250','151725','152603','153640','160111','163813','164039']){
   await db.query(migration('20261221'+t));
  }
  await db.query('revoke all on function public.wantiss_secure_messages(uuid),public.wantiss_unread_message_counts() from public;grant execute on function public.wantiss_secure_messages(uuid),public.wantiss_unread_message_counts() to authenticated,service_role');
  const [buyer,seller,outside,reviewer,biz,group,store]=[1,2,3,4,5,6,7].map(id);
  await db.query("insert into auth.users select unnest($1::uuid[]),now()",[[buyer,seller,outside,reviewer]]);
  await db.query("insert into wantiss_admin_staff values($1,'active','super_admin')",[reviewer]);
  await db.query('insert into business_members values($1,$2)',[biz,seller]);
  await db.query("insert into user_friendships values($1,$2,'accepted')",[buyer,outside]);
  await db.query(`insert into conversations(id,participant_ids,customer_id,business_id,feature,status) values
   ($1,array[$3::uuid],$3,$4,'general','active'),(gen_random_uuid(),array[$3],$3,$4,'goodies','active'),
   ($2,array[$3,$5::uuid],null,null,'group','active')`,[store,group,buyer,biz,seller]);
  for(const file of ['message-interactions-db','message-forward-delete-db','voice-notes-audit-db']){
   await db.query(read('tests/'+file+'.sql'));
   assert.equal((await db.query('select * from messages')).rowCount,0);
   console.log('PASS',file,'including rollback');
  }
  async function actor(uid){
   const c=await open();
   await c.query("set role authenticated;set request.jwt.claim.sub='"+uid+"';set statement_timeout='5s'");
   return c;
  }
  const a=await actor(buyer),retry=await actor(buyer),b=await actor(seller),x=await actor(outside),support=await actor(reviewer);
  const path=(thread,k)=>thread+'/'+buyer+'/'+id(k)+'.ogg';
  const upload=(client,thread,k,size=1024,mime='audio/ogg')=>client.query(
    "insert into storage.objects values ('wantiss-voice-notes',$1,$2)",[path(thread,k),{size,mimetype:mime}]);
  const send=(client,thread,k,ms=400)=>client.query(
    "select wantiss_send_voice_message($1,$2,'audio/ogg',$3,null) as sent",[thread,id(k),ms]);
  const visible=async(client,thread,k)=>(await client.query("select name from storage.objects where name=$1",[path(thread,k)])).rowCount;
  const hide=(client,thread,k)=>client.query('select wantiss_hide_messages($1,array[$2::uuid])',[thread,id(k)]);
  const current=async()=> (await db.query("select prosrc from pg_proc where proname='wantiss_send_voice_message'")).rows[0].prosrc;
  const original=await current();
  await upload(a,group,10);await send(a,group,10);await hide(a,group,10);
  assert.equal(await visible(a,group,10),1);
  await db.query(local('forward/voice.unversioned.sql'));
  assert.equal(await visible(a,group,10),0);
  assert.equal(await visible(b,group,10),1);
  await assert.rejects(send(a,group,10),{code:'42501'});
  await assert.rejects(upload(b,group,11),{code:'42501'});
  await assert.rejects(upload(x,group,11),{code:'42501'});
  for(const [k,size,mime] of [[12,0],[13,6291457],[14,123,'audio/mp4'],[15,'invalid']]){
   await upload(a,group,k,size,mime);
   await assert.rejects(send(a,group,k),{code:'22023'});
   assert.equal(await visible(b,group,k),0);
  }
  await upload(a,group,16,6291456);
  await assert.rejects(send(a,group,16,60001),{code:'22023'});
  await a.query('begin');
  await send(a,group,16,60000);
  const concurrent=send(retry,group,16,60000);
  let blocked=false;
  for(let i=0;i<100;i++){
   if((await db.query("select $1=any(pg_blocking_pids($2)) as blocked",[a.processID,retry.processID])).rows[0].blocked){blocked=true;break;}
   await new Promise(r=>setTimeout(r,5));
  }
  await a.query('commit');
  assert.equal((await concurrent).rows[0].sent,id(16));assert.ok(blocked);
  await assert.rejects(send(retry,group,16),{code:'22023'});
  await assert.rejects(b.query('select wantiss_recall_message($1,$2)',[group,id(16)]),{code:'42501'});
  await assert.rejects(a.query('select wantiss_recall_message($1,$2)',[group,id(16)]),{code:'22023'});
  assert.equal(await visible(x,group,16),0);
  assert.equal(await visible(b,group,16),1);
  await hide(b,group,16);
  assert.equal(await visible(b,group,16),0);
  await assert.rejects(b.query("select wantiss_send_quoted_message($1,'hidden',$2)",[group,id(16)]),{code:'22023'});
  await assert.rejects(b.query("select wantiss_report_chat_message($1,$2)",[group,id(16)]),{code:'42501'});
  await assert.rejects(b.query("select * from wantiss_unread_message_counts($1)",[buyer]),{code:'42501'});
  await db.query('update conversations set participant_ids=array[$1::uuid] where id=$2',[buyer,group]);
  assert.equal(await visible(b,group,10),0);
  assert.equal((await b.query('select * from wantiss_secure_messages_v2($1)',[group])).rowCount,0);
  await upload(a,store,17);await send(a,store,17);
  const report=(await b.query('select wantiss_report_chat_message($1,$2) code',[store,id(17)])).rows[0].code;
  const ticket=async c=>c.query('select message from settings_support_requests where ticket_code=$1',[report]);
  assert.ok(!(await ticket(support)).rows[0].message.includes(path(store,17)));
  await db.query("update wantiss_admin_staff set status='inactive'");
  assert.equal((await ticket(support)).rowCount,0);
  assert.equal(await visible(b,store,17),1);
  await db.query('delete from business_members where user_id=$1',[seller]);
  assert.equal(await visible(b,store,17),0);
  await assert.rejects(b.query('select wantiss_report_chat_message($1,$2)',[store,id(17)]),{code:'42501'});
  await assert.rejects(b.query("select wantiss_send_quoted_message($1,'revoked',$2)",[store,id(17)]),{code:'42501'});
  await db.query(local('voice.rollback.sql'));assert.equal(await current(),original);
  assert.equal(await visible(a,group,10),1);
  console.log('PASS private hide, staged isolation, MIME/size limits, group and merchant removal, staff revocation, concurrent retry and rollback');
 });
});
