const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

const read = filename => readFileSync(path.join(__dirname,filename),'utf8');

test('Wallet finance reviewers see only authorized unresolved card exceptions with stable pagination', async () => {
  await isolatedPostgres(async (db,open) => {
    await db.query(read('../money-request/fixture.sql'));
    await db.query(read('../money-request/quote-lock.unversioned.sql'));
    await db.query(`
      create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
      create table public.wantiss_admin_staff(user_id uuid primary key,status text,role text,
        invitation_expires_at timestamptz,invited_at timestamptz);
      create table public.wantiss_admin_permission_grants(staff_user_id uuid,permission_key text,
        revoked_at timestamptz,expires_at timestamptz,access_level text);
    `);
    const permissionFile=path.join(process.env.WANTISS_CONSUMER_ROOT,'supabase/migrations',
      '20261117155800_goodies_admin_invitation_accepted_server_side.sql');
    const source=readFileSync(permissionFile,'utf8');
    const start=source.indexOf('create or replace function public.wantiss_has_permission(');
    assert.ok(start>=0);
    await db.query(source.slice(start));
    await db.query(read('money-request-review.unversioned.sql'));

    const [reviewer, outsider, invited, operations, recipient] = [1,2,3,4,5].map(id);
    await db.query('insert into auth.users values ($1,now()),($2,now()),($3,null)',[reviewer,operations,invited]);
    await db.query("insert into public.wantiss_admin_staff(user_id,status,role) values($1,'active','staff'),($2,'active','staff'),($3,'active','staff')",
      [reviewer,operations,invited]);
    await db.query(`insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level)
      values($1,'finance.view','view'),($2,'operations','manage'),($3,'finance.view','manage')`,[reviewer,operations,invited]);
    for (const [serial,status] of [[11,'processing'],[12,'succeeded'],[13,'cancelled'],[14,'pending'],[15,'pending']]) {
      await db.query("insert into public.money_requests(id,requester_id,payer_id,amount,currency) values($1,$2,$3,10,'USD')",
        [id(serial+100),recipient,outsider]);
      await db.query(`insert into public.wallet_payments(id,user_id,money_request_id,amount,currency,payment_method,status,metadata)
        values($1,$2,$3,10,'USD','card',$4,'{"fixture_only":"withheld"}')`,[id(serial),outsider,id(serial+100),status]);
    }
    await db.query(`insert into private.money_request_card_captures
      (payment_id,intent,amount_minor,currency,disposition,refunded_minor,credited_refund_review_minor)
      values($1,'pi_fixture_one',1000,'USD','refund_required',200,0),
        ($2,'pi_fixture_review',1000,'USD','credited',0,300),($3,'pi_fixture_completed',1000,'USD','refunded',1000,0)`,
      [id(11),id(12),id(13)]);
    await db.query(`insert into private.money_request_quotes(request_id,payer_id,recipient_id,local_amount,currency,wantiss_rate,
      usd_amount,card_payment_id,confirmed_at,state)
      values($1,$2,$3,10,'USD',1,10,$4,now()-interval '24 hours','card_pending'),
        ($5,$2,$3,10,'USD',1,10,$6,now()-interval '10 minutes','card_pending')`,
      [id(114),outsider,recipient,id(14),id(115),id(15)]);

    async function actor(role,account='') {
      const conn=await open();
      await conn.query('set role '+role);
      await conn.query("select set_config('request.jwt.claim.sub',$1,false)",[account]);
      return conn;
    }
    const finance=await actor('authenticated',reviewer);
    const foreign=await actor('authenticated',outsider);
    const staff=await actor('authenticated',operations);
    const pending=await actor('authenticated',invited);
    const anon=await actor('anon'),service=await actor('service_role');
    const page=async (conn,after=null,limit=50)=>(await conn.query(
      'select * from public.wantiss_admin_money_request_reviews($1,$2)',[after,limit])).rows;
    for (const conn of [foreign,staff,pending,anon,service]) await assert.rejects(page(conn),{code:'42501'});
    await assert.rejects(page(finance,null,101),{code:'22023'});
    const rows=await page(finance);
    assert.deepEqual(rows.map(row=>[row.payment_id,row.review_state,row.captured_minor,row.refund_remaining_minor,row.refunded_after_credit_minor]),
      [[id(11),'uncredited_refund','1000','800','0'],[id(12),'credited_refund_review','1000','0','300'],
        [id(14),'unattached_checkout',null,null,null]]);
    assert.deepEqual(Object.keys(rows[0]),['payment_id','request_id','review_state','currency','captured_minor',
      'refund_remaining_minor','refunded_after_credit_minor']);
    assert.deepEqual(await page(finance,null,1),rows.slice(0,1));
    assert.deepEqual(await page(finance,id(11),2),rows.slice(1));
    await assert.rejects(finance.query('select intent from private.money_request_card_captures'),{code:'42501'});
    await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1',[reviewer]);
    await assert.rejects(page(finance),{code:'42501'});
    await db.query(read('money-request-review.rollback.sql'));
    const survivors=await db.query('select count(*)::int as n from private.money_request_card_captures');
    assert.equal(survivors.rows[0].n,3);
    console.log('PASS: scoped Finance access, open exception states, stable pagination, provider privacy, revoked grant and non-destructive rollback.');
  });
});
