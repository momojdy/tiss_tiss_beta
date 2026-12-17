const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

const read = name => readFileSync(path.join(__dirname, name), 'utf8');
const tracked = name => readFileSync(path.join(process.env.WANTISS_CONSUMER_ROOT, 'supabase/migrations', name), 'utf8');
const forward = read('quote-lock.unversioned.sql');
const rollback = read('quote-lock.pre-traffic.rollback.sql');

test('approved quotes stay exact across Wallet debit, card capture, retries and uncredited refunds', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(read('fixture.sql'));
    await db.query(tracked('20261216082649_standardize_wantiss_exchange_margin.sql'));
    await db.query(tracked('20261216083120_allow_php_and_cad_exchange_quotes.sql'));
    const scalar = async (conn, query, params) => (await conn.query(query,params)).rows[0]?.value;
    await db.query(forward);
    await db.query(rollback);
    assert.equal(await scalar(db,"select has_function_privilege('service_role','public.settle_card_money_request(uuid,text)','execute') as value"),true);
    assert.equal(await scalar(db,"select to_regclass('private.money_request_quotes') is null as value"),true);
    await db.query(forward);

    const [payer, recipient, stranger] = [1,2,3].map(id);
    await db.query('insert into public.wallets(user_id,balance) values ($1,1000),($2,0),($3,1000)',[payer,recipient,stranger]);
    async function actor(role, user = '') {
      const conn = await open();
      await conn.query('set role ' + role);
      await conn.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
      return conn;
    }
    const wallet = await actor('authenticated',payer);
    const peer = await actor('authenticated',recipient);
    const anonymous = await actor('anon');
    const rotating = await actor('authenticated',stranger);
    const service = await actor('service_role');
    const callback = await actor('service_role');
    const publish = async (currency,rate,expires = "clock_timestamp()+interval '4 days'") =>
      scalar(db,`insert into public.exchange_rates(from_currency,to_currency,market_rate,wantiss_rate,expires_at)
        values('USD',$1,$2,999,${expires}) returning id as value`,[currency,rate]);
    const request = async (n,currency,amount) => scalar(db,
      'insert into public.money_requests(id,requester_id,payer_id,currency,amount) values($1,$2,$3,$4,$5) returning id as value',
      [id(n),recipient,payer,currency,amount]);
    const preview = (conn,r) => scalar(conn,'select public.preview_money_request_quote($1) as value',[r]);
    const pay = (conn,r,q) => scalar(conn,'select public.pay_money_request_with_quote($1,$2) as value',[r,q]);
    const reserve = (conn,owner,r,q) => scalar(conn,'select public.reserve_money_request_checkout($1,$2,$3) as value',[owner,r,q]);
    const attach = (conn,p,session) => scalar(conn,'select public.attach_money_request_checkout($1,$2) as value',[p,session]);
    const expire = (conn,p,session) => scalar(conn,'select public.expire_money_request_checkout($1,$2) as value',[p,session]);
    const capture = (conn,p,intent,session,amount,currency,refunded=0) => scalar(conn,
      'select public.record_money_request_capture($1,$2,$3,$4,$5,$6) as value',[p,intent,session,amount,currency,refunded]);
    const balance = user => scalar(db,'select balance as value from public.wallets where user_id=$1',[user]);
    const count = (relation,r) => scalar(db,`select count(*)::int as value from ${relation} where reference_id=$1`,[r]);

    await publish('HTG',130);
    const dopRate = await publish('DOP',60);
    await publish('CAD',1.4);
    await publish('PHP',57);
    for (const [n,currency,amount,rate,recipientUsd] of [
      [10,'USD',10,1,10],[11,'HTG',1300,131.001,9.92],[12,'DOP',600,60.462,9.92],
      [13,'CAD',14,1.41078,9.92],[14,'PHP',570,57.4389,9.92],
    ]) {
      const r = await request(n,currency,amount);
      const q = await preview(wallet,r);
      assert.deepEqual([q.status,q.amount,q.currency,q.rate,q.recipient_usd],['quoted',amount,currency,rate,recipientUsd]);
      assert.equal((await preview(wallet,r)).quote_id,q.quote_id);
      await assert.rejects(preview(peer,r),{code:'42501'});
      await assert.rejects(preview(anonymous,r),{code:'42501'});
      await assert.rejects(pay(rotating,r,q.quote_id),{code:'42501'});
      await assert.rejects(reserve(wallet,payer,r,q.quote_id),{code:'42501'});
      await assert.rejects(reserve(service,stranger,r,q.quote_id),{code:'42501'});
    }
    assert.equal(await scalar(db,"select has_table_privilege('authenticated','private.money_request_quotes','select') value"),false);

    const rWallet = id(12);
    const qWallet = await preview(wallet,rWallet);
    const results = await Promise.all([
      pay(wallet,rWallet,qWallet.quote_id).catch(error=>error.code),
      reserve(service,payer,rWallet,qWallet.quote_id),
    ]);
    if (results[0] === true) {
      assert.equal(results[1].status,'resolved');
      assert.equal(await pay(wallet,rWallet,qWallet.quote_id),true);
      assert.equal(await balance(recipient),'9.92');
    } else {
      assert.deepEqual([results[0],results[1].status],['55000','reserved']);
      assert.equal(await attach(service,results[1].payment_id,'cs_race'),true);
      assert.equal(await expire(service,results[1].payment_id,'cs_race'),true);
      const retry = await preview(wallet,rWallet);
      assert.equal(await pay(wallet,rWallet,retry.quote_id),true);
      assert.equal(await balance(recipient),'9.92');
    }
    assert.equal(await count('public.wallet_transactions',rWallet),2);
    assert.equal(await balance(payer),'990.08');

    const staleRequest = await request(20,'DOP',600);
    const stale = await preview(wallet,staleRequest);
    const walletBlocker = await open();
    await walletBlocker.query('begin');
    await walletBlocker.query('select 1 from public.wallets where user_id=$1 for update',[payer]);
    try {
      const pid = await scalar(wallet,'select pg_backend_pid() as value');
      const pending = pay(wallet,staleRequest,stale.quote_id).catch(error=>error.code);
      let waiting = false;
      for (let n=0;n<50 && !waiting;n++) {
        waiting = await scalar(db,'select cardinality(pg_blocking_pids($1))>0 as value',[pid]);
        if (!waiting) await delay(20);
      }
      assert.equal(waiting,true);
      await db.query("update public.exchange_rates set expires_at=clock_timestamp()-interval '1 second' where id=$1",[dopRate]);
      await walletBlocker.query('commit');
      assert.equal(await pending,'40001');
      assert.equal((await preview(wallet,staleRequest)).status,'rate_unavailable');
      assert.equal(await count('public.wallet_transactions',staleRequest),0);
    } finally {
      await walletBlocker.query('rollback');
    }

    const cardRequest = id(13);
    const card = await preview(wallet,cardRequest);
    const [a,b] = await Promise.all([reserve(service,payer,cardRequest,card.quote_id),reserve(callback,payer,cardRequest,card.quote_id)]);
    assert.deepEqual(a,b);
    assert.deepEqual([a.amount_minor,a.currency],[1400,'CAD']);
    assert.equal(await attach(service,a.payment_id,'cs_locked'),true);
    assert.equal(await attach(callback,a.payment_id,'cs_other'),false);
    assert.equal(await expire(callback,a.payment_id,'cs_other'),false);
    await assert.rejects(pay(wallet,cardRequest,card.quote_id),{code:'55000'});
    await assert.rejects(capture(wallet,a.payment_id,'pi_card','cs_locked',1400,'CAD'),{code:'42501'});
    await assert.rejects(capture(service,a.payment_id,'pi_card','cs_locked',1399,'CAD'),{code:'22023'});
    await assert.rejects(capture(service,a.payment_id,'pi_card','cs_locked',1400,'USD'),{code:'22023'});
    await assert.rejects(capture(service,a.payment_id,'pi_card','cs_other',1400,'CAD'),{code:'22023'});
    await db.query("update public.exchange_rates set expires_at=clock_timestamp()-interval '1 second' where to_currency='CAD'");
    await publish('CAD',2.8);
    const settled = await Promise.all([
      capture(service,a.payment_id,'pi_card','cs_locked',1400,'cad'),
      capture(callback,a.payment_id,'pi_card','cs_locked',1400,'CAD'),
    ]);
    assert.deepEqual(settled.map(x=>x.status),['credited','credited']);
    assert.equal(await expire(service,a.payment_id,'cs_locked'),false);
    const [posted] = (await db.query(`select amount,wallet_currency,original_amount,original_currency
      from public.wallet_transactions where reference_id=$1`,[cardRequest])).rows;
    assert.deepEqual(posted,{amount:'9.92',wallet_currency:'USD',original_amount:'14.00',original_currency:'CAD'});
    assert.equal(await balance(recipient),'19.84');
    assert.equal(await balance(payer),'990.08');
    await assert.rejects(capture(service,a.payment_id,'pi_alternate','cs_locked',1400,'CAD'),{code:'22023'});
    assert.equal((await capture(service,a.payment_id,'pi_card','cs_locked',1400,'CAD',1400)).status,'credited_refund_review');
    assert.equal((await capture(callback,a.payment_id,'pi_card','cs_locked',1400,'CAD')).status,'credited_refund_review');
    assert.equal(await scalar(db,'select credited_refund_review_minor::int as value from private.money_request_card_captures where payment_id=$1',
      [a.payment_id]),1400);
    assert.equal(await balance(recipient),'19.84');

    // A previously opened Checkout can complete after another rail wins.
    const legacyDuplicate = await scalar(db,`insert into public.wallet_payments(user_id,money_request_id,amount,currency,payment_method,status,metadata)
      values($1,$2,600,'DOP','card','pending','{"stripe_checkout_session_id":"cs_old"}') returning id as value`,[payer,rWallet]);
    const competing = await Promise.all([
      capture(service,legacyDuplicate,'pi_old','cs_old',60000,'DOP'),
      capture(callback,legacyDuplicate,'pi_old','cs_old',60000,'DOP'),
    ]);
    assert.deepEqual(competing,[{status:'refund_required',remaining_minor:60000},{status:'refund_required',remaining_minor:60000}]);
    assert.deepEqual(await capture(service,legacyDuplicate,'pi_old','cs_old',60000,'DOP',10000),{status:'refund_required',remaining_minor:50000});
    assert.deepEqual(await capture(callback,legacyDuplicate,'pi_old','cs_old',60000,'DOP',60000),{status:'refunded',remaining_minor:0});
    assert.deepEqual(await capture(service,legacyDuplicate,'pi_old','cs_old',60000,'DOP',10000),{status:'refunded',remaining_minor:0});
    assert.equal(await count('public.wallet_transactions',rWallet),2);

    for (const winner of ['wallet','card']) {
      const r = await request(winner==='wallet' ? 30 : 31,'USD',10);
      const q = await preview(wallet,r);
      const legacy = await scalar(db,`insert into public.wallet_payments
        (user_id,money_request_id,amount,currency,payment_method,status,metadata)
        values($1,$2,10,'USD','card','pending',jsonb_build_object('stripe_checkout_session_id','cs_'||$3::text)) returning id as value`,
        [payer,r,winner]);
      const first = winner==='wallet' ? wallet : service;
      const second = winner==='wallet' ? service : wallet;
      const useWallet = () => pay(wallet,r,q.quote_id);
      const useCard = () => capture(service,legacy,'pi_race_'+winner,'cs_'+winner,1000,'USD');
      const runFirst = winner==='wallet' ? useWallet : useCard;
      const runSecond = winner==='wallet' ? useCard : useWallet;
      const pid = await scalar(second,'select pg_backend_pid() as value');
      const balanceCents = async user => Math.round(Number(await balance(user))*100);
      const beforeRecipient = await balanceCents(recipient);
      const beforePayer = await balanceCents(payer);
      await first.query('begin');
      try {
        const initial = await runFirst();
        assert.equal(winner==='wallet' ? initial : initial.status,winner==='wallet' ? true : 'credited');
        const running = runSecond().then(value=>({value}),error=>({error}));
        let waiting = false;
        for (let n=0;n<50 && !waiting;n++) {
          waiting = await scalar(db,'select cardinality(pg_blocking_pids($1))>0 as value',[pid]);
          if (!waiting) await delay(20);
        }
        assert.equal(waiting,true);
        await first.query('commit');
        const result = await running;
        assert.equal(result.error,undefined);
        assert.equal(winner==='wallet' ? result.value.status : result.value,winner==='wallet' ? 'refund_required' : false);
        assert.equal(await balanceCents(recipient),beforeRecipient+1000);
        assert.equal(await balanceCents(payer),beforePayer-(winner==='wallet'?1000:0));
        assert.equal(await count('public.wallet_transactions',r),winner==='wallet'?2:1);
      } finally {
        await first.query('rollback');
      }
    }

    const failure = id(14);
    const before = await balance(payer);
    const beforeRecipient = await balance(recipient);
    const qFailure = await preview(wallet,failure);
    await db.query(`create function private.synthetic_abort_money() returns trigger language plpgsql as $$
      begin if new.direction='credit' then raise exception 'synthetic ledger failure'; end if;return new;end;$$;
      create trigger synthetic_abort_money before insert on public.wallet_transactions
      for each row execute function private.synthetic_abort_money();`);
    await assert.rejects(pay(wallet,failure,qFailure.quote_id),/synthetic ledger failure/);
    assert.equal(await balance(payer),before);
    assert.equal(await balance(recipient),beforeRecipient);
    assert.equal(await count('public.wallet_transactions',failure),0);
    await db.query('drop trigger synthetic_abort_money on public.wallet_transactions');
    assert.equal(await pay(wallet,failure,qFailure.quote_id),true);
    const legacyUsd = id(10);
    const direct = await scalar(db,`insert into public.wallet_payments
      (user_id,money_request_id,amount,currency,payment_method,status,stripe_payment_intent_id)
      values($1,$2,10,'USD','card','pending','pi_direct') returning id as value`,[payer,legacyUsd]);
    await assert.rejects(capture(service,direct,'pi_unbound',null,1000,'USD'),{code:'22023'});
    assert.equal((await capture(service,direct,'pi_direct',null,1000,'USD')).status,'credited');
    assert.equal((await preview(wallet,legacyUsd)).status,'paid');
    await assert.rejects(db.query(rollback),/Cannot remove money request quote and capture history/);
    await db.query('rollback');
    assert.equal(await count('public.wallet_transactions',failure),2);
    console.log('PASS: five currencies at the published rate, expiry after lock wait, USD cents, card and Wallet races, verified capture, refunds and rollback.');
  });
});
