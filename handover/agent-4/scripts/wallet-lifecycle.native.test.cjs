const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const repo = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const source = relative => readFileSync(path.join(repo, 'supabase', relative), 'utf8');
const fixture = readFileSync(path.join(__dirname, '../fixtures/wallet-lifecycle.sql'), 'utf8');
const sender = id(401), recipient = id(402), closing = id(403), staff = id(404);
const senderWallet = id(411), recipientWallet = id(412), oldWallet = id(413);

async function value(db, statement, params = []) {
  return (await db.query(statement, params)).rows[0].result;
}

async function actor(open, user, claims = {}, role = 'authenticated') {
  const db = await open();
  await db.query(role === 'anon' ? 'set role anon' : 'set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [user, JSON.stringify(claims)]);
  return db;
}

test('Wallet candidates verify transfer replay, holds, identity, closure, replacement and refunds on a disposable cluster', async t => {
  await isolatedPostgres(async (db, open) => {
    await db.query(fixture);
    await db.query(`insert into auth.users(id,email,email_confirmed_at) values
      ($1,'wallet-sender@example.test',now()),($2,'wallet-recipient@example.test',now()),
      ($3,'wallet-closure@example.test',now()),($4,'wallet-staff@example.test',now())`, [sender,recipient,closing,staff]);
    await db.query(`insert into public.profiles(id,wantiss_number,full_name) values
      ($1,'9000000000000401','Synthetic Sender'),($2,'9000000000000402','Synthetic Recipient'),($3,'9000000000000403','Synthetic Closure')`, [sender,recipient,closing]);
    await db.query(`insert into public.wallets(id,user_id,balance) values ($1,$2,100),($3,$4,0),($5,$6,0)`,
      [senderWallet,sender,recipientWallet,recipient,oldWallet,closing]);
    await db.query("insert into public.exchange_rates(from_currency,to_currency,market_rate,is_active,created_at) values ('USD','HTG',100,true,now()-interval '1 day')");
    await db.query("insert into public.wantiss_admin_staff values($1,'super_admin','active',null)", [staff]);
    await db.query(`insert into public.wallet_transactions(id,user_id,amount,wallet_amount,wallet_currency,status,activity_type,direction)
      values($1,$2,0.50,0.50,'USD','completed','wallet_refund','credit')`, [id(420),closing]);
    for (const relative of [
      'migrations/20261012200220_harden_wallet_transfer_idempotency.sql',
      'migrations/20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql',
      'migrations/20261216121925_wallet_activity_read_filters.sql',
      'operations/wallet_account_controls_candidate.sql',
      'operations/wallet_closure_and_reopening_candidate.sql',
      'operations/wallet_identity_budget_candidate.sql',
    ]) await db.query(source(relative));

    const payer = await actor(open,sender), retry = await actor(open,sender);
    const payee = await actor(open,recipient), owner = await actor(open,closing);
    const guest = await actor(open,'',{},'anon');
    const receiving = (client, wallet) => value(client,'select public.get_my_wallet_receive_qr($1) result',[wallet]);
    const qr = await receiving(payee,recipientWallet);
    const transfer = (client, amount, request = id(421), token = qr.token) =>
      value(client,'select public.transfer_wallet_by_qr($1,$2,$3) result',[token,amount,request]);
    const balance = wallet => value(db,'select balance::text result from public.wallets where id=$1',[wallet]);
    const readiness = (client,wallet = oldWallet) => value(client,'select public.get_my_wallet_closure_readiness($1) result',[wallet]);

    await t.test('receiving credentials stay stable and are never issued to another account', async () => {
      assert.equal((await receiving(payee,recipientWallet)).token,qr.token);
      await assert.rejects(receiving(payer,recipientWallet),{code:'42501'});
      await assert.rejects(receiving(guest,recipientWallet),{code:'42501'});
      await assert.rejects(payee.query('select public.revoke_qr_identity($1)',[qr.id]),/Active QR not found or access denied/);
    });
    await t.test('concurrent transfer retries debit and credit once and hide activity from a third account', async () => {
      const results = await Promise.all([transfer(payer,2),transfer(retry,2)]);
      assert.deepEqual(results.map(result => result.duplicate).sort(),[false,true]);
      await assert.rejects(transfer(payee,2),/request ID has already been used/);
      assert.equal(Number(await balance(senderWallet)),98);
      assert.equal(Number(await balance(recipientWallet)),2);
      assert.equal(await value(db,'select count(*)::int result from public.wallet_transactions where reference_id=$1',[id(421)]),2);
      const rows = await payer.query("select direction,money_amount::text,id from public.get_my_wallet_activity('transfers',7,0)");
      assert.deepEqual(rows.rows.map(row=>[row.direction,Number(row.money_amount)]),[['debit',2]]);
      assert.equal((await owner.query("select * from public.get_my_wallet_activity('transfers',7,0)")).rowCount,0);
    });
    await t.test('active holds and blocks deny debits, allow posted credits, and preserve rollback', async () => {
      for (const [kind,status] of [['Suspension','under_review'],['Ban','blocked']]) {
        const restriction = await value(db,`insert into public.wantiss_admin_account_restrictions(target_user_id,kind,scope,status,starts_at)
          values($1,$2,'Wallet','active',now()-interval '10 seconds') returning id result`,[sender,kind]);
        assert.equal(await value(payer,'select public.get_my_wallet_access_status() result'),status);
        const before = await balance(senderWallet);
        await assert.rejects(transfer(payer,1,id(422)),new RegExp('wallet_'+status));
        assert.equal(await balance(senderWallet),before);
        await db.query('begin');
        await db.query('update public.wallets set balance=balance+1 where id=$1',[senderWallet]);
        await db.query('rollback');
        assert.equal(await balance(senderWallet),before);
        await db.query("update public.wantiss_admin_account_restrictions set status='lifted' where id=$1",[restriction]);
      }
    });
    await t.test('unverified identity allows exactly 1000 HTG and atomically refuses a further transfer', async () => {
      assert.equal((await transfer(payer,8,id(423))).ok,true);
      const before = [await balance(senderWallet),await balance(recipientWallet)];
      await assert.rejects(transfer(payer,0.01,id(424)),/wallet_identity_verification_required/);
      assert.deepEqual([await balance(senderWallet),await balance(recipientWallet)],before);
      assert.equal(await value(db,'select sum(amount_htg)::int result from private.wallet_identity_exposure where user_id=$1',[sender]),1000);
      assert.equal(await value(db,'select count(*)::int result from public.wallet_transactions where reference_id=$1',[id(424)]),0);
      const draft = await value(payer,'select public.start_wallet_identity() result');
      assert.equal(draft.status,'draft');
      await assert.rejects(payee.query('select public.submit_wallet_identity($1)',[draft.id]),{code:'42501'});
      await assert.rejects(payer.query('select public.submit_wallet_identity($1)',[draft.id]),/government ID and a selfie are required/);
      await assert.rejects(payee.query('select * from public.list_wallet_identity_reviews()'),/reviewer permission required/);
    });
    await t.test('closure requires eligibility and recent TOTP, then replacement isolates old activity and queues one manual refund', async () => {
      const issued = await receiving(owner,oldWallet);
      const close = client => value(client,"select public.close_my_wallet($1,'no_longer_needed') result",[oldWallet]);
      const reopen = client => value(client,'select public.open_new_wallet($1) result',[oldWallet]);
      assert.equal(await readiness(owner),'ready');
      assert.equal(await readiness(payer),'wallet_changed');
      await assert.rejects(readiness(guest),{code:'42501'});
      await db.query("insert into public.money_requests(requester_id,payer_id,status) values($1,$2,'pending')",[closing,sender]);
      assert.equal(await readiness(owner),'pending_activity');
      await db.query("update public.money_requests set status='cancelled' where requester_id=$1",[closing]);
      assert.equal((await close(owner)).status,'authenticator_verification_required');
      await db.query("insert into auth.mfa_factors values($1,'totp','verified')",[closing]);
      const verified = await actor(open,closing,{aal:'aal2',amr:[{method:'totp',timestamp:Math.floor(Date.now()/1000)}]});
      assert.equal((await close(verified)).status,'closed');
      assert.equal((await close(verified)).status,'closed');
      await assert.rejects(receiving(owner,oldWallet),{code:'42501'});
      await assert.rejects(transfer(payer,1,id(425),issued.token),/wallet no longer exists/);
      assert.equal((await reopen(verified)).status,'active');
      assert.equal((await reopen(verified)).status,'active');
      const replacement = await value(db,'select id result from public.wallets where user_id=$1 and replacement_of=$2',[closing,oldWallet]);
      assert.notEqual(replacement,oldWallet);
      assert.equal(await readiness(owner,replacement),'closure_limit');
      assert.notEqual((await receiving(owner,replacement)).token,issued.token);
      assert.equal((await owner.query("select * from public.get_my_wallet_activity('all',7,0)")).rowCount,0);
      const routeRefund = () => value(db,"select private.route_closed_wallet_refund($1,0.5,'Wallet','fixture',$2,$3,now()) result",[closing,id(426),id(420)]);
      assert.equal(await routeRefund(),true);
      assert.equal(await routeRefund(),true);
      assert.equal(await value(db,'select count(*)::int result from private.closed_wallet_refund_cases'),1);
      assert.equal(await value(db,'select count(*)::int result from public.settings_support_requests'),1);
      assert.equal(await value(db,'select count(*)::int result from public.notifications'),1);
      assert.equal(Number(await balance(replacement)),0);
    });
  });
});
