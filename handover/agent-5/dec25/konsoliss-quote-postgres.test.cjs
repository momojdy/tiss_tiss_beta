const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {id,isolatedPostgres} = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const consumer = process.env.HOME_CONSUMER_ROOT || path.resolve(__dirname,'../../..');
const admin = process.env.TISS_ADMIN_ROOT;

test('Konsoliss Buyer and Super Admin read the same quote with payment still closed',async()=>{
  await isolatedPostgres(async(db,open)=>{
    await db.query(fs.readFileSync(path.join(__dirname,'../../agent-4/fixtures/general-import-boundary.sql'),'utf8'));
    await db.query('grant select on public.wantiss_admin_staff to authenticated');
    for(const file of [
      '20261125061340_konsoliss_booking_quoted_lifecycle_foundations.sql',
      '20261125062517_konsoliss_scoped_quote_acknowledgement_no_payment.sql',
      '20261125062757_konsoliss_idempotent_quote_request_advisory_lock.sql',
    ]){
      const relative=path.join('supabase/migrations',file);
      const migration=fs.readFileSync(path.join(consumer,relative),'utf8');
      assert.equal(migration,fs.readFileSync(path.join(admin,relative),'utf8'));
      await db.query(migration);
    }
    const buyer=id(1901),unrelated=id(1902),operator=id(1903);
    await db.query('insert into auth.users(id) select unnest($1::uuid[])',[[buyer,unrelated,operator]]);
    await db.query("insert into public.wantiss_admin_staff(user_id,status,role) values($1,'active','super_admin')",[operator]);
    async function user(id){
      const session=await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
      return session;
    }
    const [customer,foreign,staff]=await Promise.all([buyer,unrelated,operator].map(user));
    const submit=async()=>(await customer.query(`select public.konsoliss_booking_request($1,
      'HT-PAP-LCL-PICKUP',0.1,12,null,'general','Synthetic quote cargo',50,null,'[]') result`,[id(1910)])).rows[0].result;
    const attempt=await submit();
    assert.equal(attempt.status,'submitted');
    assert.equal(attempt.checkout_enabled,false);
    assert.equal((await submit()).id,attempt.id);
    const queue=async(session)=>(await session.query('select * from public.konsoliss_booking_quotes where id=$1',[attempt.id])).rows;
    const [initial]=await queue(staff);
    assert.deepEqual((await queue(customer))[0],initial);
    assert.deepEqual(await queue(foreign),[]);
    const act=async(session,action,amount=null,scope=null)=>(await session.query(
      "select public.konsoliss_admin_quote_action($1,$2,$3,$4,'Synthetic operational check') result",
      [attempt.id,action,amount,scope],
    )).rows[0].result;
    await assert.rejects(act(foreign,'review'),{code:'42501'});
    const receipt=await act(staff,'review');
    assert.deepEqual(receipt,{id:attempt.id,status:'in_review',quote_version:1,checkout_enabled:false});
    const [reviewed]=await queue(customer);
    assert.equal(reviewed.status,receipt.status);
    const scope={services_included:['Fixture route'],services_excluded:['Fixture exclusions'],customs_treatment:'Fixture',
      delivery_commitment:'Fixture',cargo_review:'Fixture',commercial_approval:'Fixture'};
    const approved=await act(staff,'approve',13425,scope);
    assert.deepEqual(approved,{id:attempt.id,status:'approved',quote_version:2,checkout_enabled:false});
    const acknowledge=async(session,version)=>(await session.query(
      'select public.konsoliss_customer_acknowledge_quote($1,$2) result',[attempt.id,version])).rows[0].result;
    await assert.rejects(acknowledge(customer,1),{code:'40001'});
    await assert.rejects(acknowledge(foreign,2),{code:'P0002'});
    const first=await acknowledge(customer,2);
    assert.equal(first.amount_cents,13425);
    assert.equal(first.payment_taken,false);
    assert.equal(first.space_reserved,false);
    assert.equal((await acknowledge(customer,2)).id,first.id);
    await assert.rejects(act(staff,'expire'),{code:'55000'});
    await db.query("update public.wantiss_admin_staff set status='suspended' where user_id=$1",[operator]);
    await assert.rejects(act(staff,'review'),{code:'42501'});
    assert.deepEqual(await queue(staff),[]);
    assert.equal((await db.query('select count(*)::int total from public.konsoliss_booking_orders')).rows[0].total,0);
    assert.equal((await db.query('select count(*)::int total from public.konsoliss_booking_financial_events')).rows[0].total,0);
    if(process.env.WANTISS_KONSOLISS_QUOTE_FIXTURE)fs.writeFileSync(process.env.WANTISS_KONSOLISS_QUOTE_FIXTURE,
      JSON.stringify({initial,receipt,reviewed},null,2)+'\n');
    console.log('PASS exact Buyer and Admin quote, foreign reader and revoked staff denial, scoped approval and acknowledgement without payment');
  });
});
