const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync}=require('node:fs');
const path=require('node:path');
const {id,isolatedPostgres}=require('../../agent-1/delivery3/tests/native-postgres.cjs');

const agent1=path.resolve(__dirname,'../../agent-1');
const read=file=>readFileSync(file,'utf8');
const fixture=file=>read(path.join(agent1,file));
function migration(version){
 const root='supabase/migrations';
 const name=readdirSync(root).filter(file=>file.startsWith(version+'_'));
 assert.equal(name.length,1,version);
 return read(path.join(root,name[0]));
}

const subject='Wantiss chat message report';
const report=(actor,thread,message)=>actor.query(
 'select public.wantiss_report_chat_message($1,$2) as ticket',[thread,message],
).then(result=>result.rows[0].ticket);
const queue=(actor,offset=0)=>actor.query(
 'select id,ticket_code,message,status,created_at from public.settings_support_requests where subject=$1 order by created_at desc,id desc limit 51 offset $2',
 [subject,offset],
).then(result=>result.rows);
const change=(actor,row,previous,next)=>actor.query(
 'update public.settings_support_requests set status=$1 where id=$2 and subject=$3 and status=$4 returning id,status',
 [next,row.id,subject,previous],
);

test('The tracked support policy authorizes exact Buyer and merchant report receipts and staff decisions',async()=>{
 await isolatedPostgres(async(db,open)=>{
  await db.query(fixture('dec24/chat.fixture.sql'));
  await db.query('drop table public.settings_support_requests');
  await db.query(fixture('next/messaging/canonical-inbox.fixture.sql'));
  const permissions=migration('20261117155800');
  await db.query(permissions.slice(permissions.indexOf('create or replace function public.wantiss_has_permission(')));
  await db.query(migration('20261012172018'));
  await db.query(migration('20261029154939'));
  const scopes=fixture('dec24/chat.scopes.sql');
  await db.query(scopes.split('\n').filter(line=>!line.includes('settings_support_requests')).join('\n'));
  const base=migration('20261221152603');
  await db.query(base.slice(base.indexOf('CREATE OR REPLACE FUNCTION public.wantiss_secure_messages'),base.indexOf('CREATE OR REPLACE FUNCTION public.wantiss_unread_message_counts')).split('\n').filter(line=>!line.includes('message_hidden_for_user')).join('\n'));
  for(const version of ['135225','135250','151725','152603','153640','160111','163813','164039']){
   await db.query(migration('20261221'+version));
  }

  const [buyer,seller,outsider,reader,editor,otherStaff,workspace,thread,fromBuyer,fromSeller]=
   [310,311,312,313,314,315,316,317,318,319].map(id);
  await db.query('insert into auth.users select unnest($1::uuid[]),now()',[[buyer,seller,outsider,reader,editor,otherStaff]]);
  await db.query("insert into wantiss_admin_staff(user_id,status,role) select unnest($1::uuid[]),'active','staff'",[[reader,editor,otherStaff]]);
  await db.query("insert into wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values ($1,'operations','view'),($2,'operations','edit'),($3,'finance','manage')",[reader,editor,otherStaff]);
  await db.query('insert into business_members values($1,$2)',[workspace,seller]);
  await db.query("insert into conversations(id,participant_ids,customer_id,business_id,feature,status) values ($1,array[$2::uuid],$2,$3,'general','active')",[thread,buyer,workspace]);
  await db.query("insert into messages(id,conversation_id,sender_id,body) values ($1,$2,$3,'Synthetic Buyer message'),($4,$2,$5,'[wantiss-voice-v1]synthetic/private/object.ogg')",[fromBuyer,thread,buyer,fromSeller,seller]);

  async function as(actor,role='authenticated'){
   const client=await open();
   await client.query('set role '+role);
   await client.query("select set_config('request.jwt.claim.sub',$1,false)",[actor??'']);
   return client;
  }
  const [b,s,x,v,e,f,anonymous]=await Promise.all([buyer,seller,outsider,reader,editor,otherStaff,null].map(actor=>as(actor,actor?'authenticated':'anon')));
  const buyerTicket=await report(b,thread,fromSeller);
  const merchantTicket=await report(s,thread,fromBuyer);
  assert.notEqual(buyerTicket,merchantTicket);
  assert.equal(await report(b,thread,fromSeller),buyerTicket);
  assert.equal(await report(s,thread,fromBuyer),merchantTicket);
  assert.deepEqual((await queue(b)).map(row=>row.ticket_code),[buyerTicket]);
  assert.deepEqual((await queue(s)).map(row=>row.ticket_code),[merchantTicket]);
  assert.equal((await queue(x)).length,0);
  await assert.rejects(report(x,thread,fromSeller),{code:'42501'});
  await assert.rejects(report(b,thread,fromBuyer),{code:'42501'});
  await assert.rejects(queue(anonymous),{code:'42501'});
  await assert.rejects(report(anonymous,thread,fromBuyer),{code:'42501'});
  console.log('PASS Buyer and merchant stable receipts, owner readback, unrelated and anonymous denial');

  await db.query(
   "insert into settings_support_requests(user_id,subject,message,created_at) select $1,$2,'Synthetic queue item',now()-interval '1 day' from generate_series(1,49)",
   [outsider,subject],
  );
  await db.query("insert into settings_support_requests(user_id,subject,message) values($1,'Other support request','Synthetic excluded ticket')",[outsider]);
  const page=await queue(v),last=await queue(v,50);
  assert.equal(page.length,51);
  assert.equal(last.length,1);
  assert.equal(last[0].id,page[50].id);
  assert.equal(new Set(page.map(row=>row.id)).size,51);
  const bRow=page.find(row=>row.ticket_code===buyerTicket);
  const sRow=page.find(row=>row.ticket_code===merchantTicket);
  assert.ok(bRow.message.includes('Shared item'));
  assert.ok(!bRow.message.includes('synthetic/private/object.ogg'));
  assert.ok(sRow.message.includes('Synthetic Buyer message'));
  assert.deepEqual(Object.keys(bRow),['id','ticket_code','message','status','created_at']);
  assert.equal((await queue(f)).length,0);
  assert.equal((await change(f,bRow,'open','resolved')).rowCount,0);
  assert.equal((await change(v,bRow,'open','resolved')).rowCount,0);
  assert.equal((await change(b,bRow,'open','resolved')).rowCount,0);
  console.log('PASS Operations projection, stable page boundary, media reference privacy, and view-only or unrelated write denial');

  assert.deepEqual((await change(e,bRow,'open','in_progress')).rows,[{id:bRow.id,status:'in_progress'}]);
  assert.equal((await change(e,bRow,'open','resolved')).rowCount,0);
  assert.equal((await queue(b))[0].status,'in_progress');
  assert.equal((await change(e,bRow,'in_progress','resolved')).rowCount,1);
  assert.equal((await change(e,bRow,'resolved','open')).rowCount,1);
  await assert.rejects(e.query('update public.settings_support_requests set user_id=$1 where id=$2',[editor,bRow.id]),{code:'42501'});
  await db.query("update wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1 and permission_key='operations'",[editor]);
  assert.equal((await queue(e)).length,0);
  assert.equal((await change(e,bRow,'open','in_progress')).rowCount,0);
  await db.query("update wantiss_admin_staff set status='inactive' where user_id=$1",[reader]);
  assert.equal((await queue(v)).length,0);
  assert.equal((await queue(b))[0].ticket_code,buyerTicket);
  console.log('PASS confirmed status and stale receipt handling, field permissions, grant revocation and staff suspension');
 });
});
