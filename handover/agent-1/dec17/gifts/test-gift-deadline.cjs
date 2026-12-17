const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { test } = require('node:test');
const { isolatedPostgres } = require(process.env.WANTISS_NATIVE_TEST_HELPER || '../../delivery3/tests/native-postgres.cjs');

const repo = process.env.WANTISS_CONSUMER_ROOT;
const oldSource = fs.readFileSync(path.join(repo, 'supabase/migrations/20261215093727_wantiss_expiring_goodies_wishes.sql'), 'utf8');
const start = oldSource.indexOf('create or replace function public.wantiss_buy_goodies_wish');
const end = oldSource.indexOf('end;$$;', start);
assert.ok(start >= 0 && end >= 0);
const original = oldSource.slice(start, end + 'end;$$;'.length);
const local = filename => fs.readFileSync(path.join(__dirname, filename), 'utf8');
const buyer = '00000000-0000-4000-8000-000000000001';
const recipient = '00000000-0000-4000-8000-000000000002';
const outsider = '00000000-0000-4000-8000-000000000003';
const synthetic = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('gift settlement checks live eligibility after a real wait for the delivery quote', async () => {
  await isolatedPostgres(async (admin, open) => {
    await admin.query(local('gift-deadline-fixture.sql'));
    await admin.query(original);
    await admin.query('revoke all on function public.wantiss_buy_goodies_wish(uuid) from public,anon; grant execute on function public.wantiss_buy_goodies_wish(uuid) to authenticated;');
    const lock = await open();
    const payer = await open();
    const other = await open();
    const enable = (client, user) => client.query(
      "select set_config('request.jwt.claim.sub',$1,false);", [user]);
    await payer.query('set role authenticated');
    await other.query('set role authenticated');
    await enable(payer, buyer);
    await enable(other, outsider);
    const counts = async () => (await admin.query(`
      select (select count(*) from private.fixture_debits)::int as debits,
        (select count(*) from public.goodies_orders)::int as orders
    `)).rows[0];
    const place = (client, quote) => client.query('select * from public.wantiss_buy_goodies_wish($1)', [quote]);
    const pid = async client => (await client.query('select pg_backend_pid() as pid')).rows[0].pid;
    const lockerPid = await pid(lock);
    const buyerPid = await pid(payer);
    const waitForLock = async () => {
      for (let attempts = 0; attempts < 100; attempts++) {
        const row = (await admin.query('select $1=any(pg_blocking_pids($2)) as waiting', [lockerPid, buyerPid])).rows[0];
        if (row.waiting) return;
        await delay(25);
      }
      throw new Error('The synthetic purchase never waited for the held delivery quote');
    };

    async function fixtures(base, seconds) {
      const [wish, delivery, quote] = [base, base + 1, base + 2].map(synthetic);
      await admin.query("insert into private.goodies_wishes values($1,$2,$3,'fixture-store',clock_timestamp()+interval '1 hour',false)",
        [wish, recipient, synthetic(4)]);
      await admin.query(`insert into public.goodies_delivery_quotes values($1,$2,'fixture-store',
        '{"t":"fixture destination"}',clock_timestamp()+interval '1 hour',null)`, [delivery, buyer]);
      await admin.query(`insert into private.goodies_wish_quotes values ($1,$2,$3,$4,
        clock_timestamp()+make_interval(secs=>$5),$1,10,2,1)`, [quote, buyer, wish, delivery, seconds]);
      return {wish, delivery, quote};
    }

    async function settleAfterWait(testCase, whileWaiting) {
      await lock.query('begin');
      try {
        await lock.query('select id from public.goodies_delivery_quotes where id=$1 for update', [testCase.delivery]);
        const pending = place(payer, testCase.quote).then(result => ({result}), error => ({error}));
        await waitForLock();
        await whileWaiting();
        await lock.query('commit');
        return await pending;
      } catch (error) {
        await lock.query('rollback');
        throw error;
      }
    }

    const untilExpiry = ({quote}) => admin.query(`
      select pg_sleep(greatest(0,extract(epoch from (expires_at-clock_timestamp())))+0.03)
      from private.goodies_wish_quotes where id=$1`, [quote]);
    const stale = await fixtures(10, 3);
    const originalResult = await settleAfterWait(stale, () => untilExpiry(stale));
    assert.equal(originalResult.error, undefined);
    assert.equal(Number(originalResult.result.rows[0].total), 13);
    assert.deepEqual(await counts(), { debits: 1, orders: 1 });
    console.log('PASS: the tracked purchase reproduced a debit after expiring while waiting on the delivery quote.');

    const acl = async () => (await admin.query("select proacl::text as acl from pg_proc where oid='public.wantiss_buy_goodies_wish(uuid)'::regprocedure")).rows[0].acl;
    const previousAcl = await acl();
    await admin.query(local('goodies-wish-settlement-deadline.unversioned.sql'));
    assert.equal(await acl(), previousAcl);

    const expired = await fixtures(20, 3);
    const denied = await settleAfterWait(expired, () => untilExpiry(expired));
    assert.equal(denied.error?.code, '22023');
    assert.match(denied.error?.message || '', /Refresh the gift quote/);
    assert.deepEqual(await counts(), { debits: 1, orders: 1 });
    const untouched = (await admin.query('select consumed_at from public.goodies_delivery_quotes where id=$1',[expired.delivery])).rows[0];
    assert.equal(untouched.consumed_at, null);

    const blocked = await fixtures(30, 20);
    await assert.rejects(place(other, blocked.quote), { code: '22023' });
    // A relationship can be revoked during the lock wait without moving the wish row.
    await admin.query('create table private.fixture_relationship_revocations(wish_id uuid primary key)');
    await admin.query(`create or replace function private.goodies_wish_destination(p_buyer uuid,p_wish uuid)
      returns table(store_id text,address jsonb,phone text,price numeric,category text,name text)
      language sql stable as $$
        select w.store_id,'{"t":"fixture destination"}'::jsonb,'5550100',10::numeric,'groceries','fixture gift'
        from private.goodies_wishes w where w.id=p_wish and w.owner_id<>p_buyer and not w.blocked
          and not exists(select 1 from private.fixture_relationship_revocations r where r.wish_id=w.id)
      $$;`);
    const noLongerEligible = await settleAfterWait(blocked,
      () => admin.query('insert into private.fixture_relationship_revocations values ($1)', [blocked.wish]));
    assert.equal(noLongerEligible.error?.code, '22023');
    assert.match(noLongerEligible.error?.message || '', /wish changed/);
    assert.deepEqual(await counts(), { debits: 1, orders: 1 });

    const valid = await fixtures(40, 20);
    const paid = (await place(payer, valid.quote)).rows[0];
    const retry = (await place(payer, valid.quote)).rows[0];
    assert.deepEqual(retry, paid);
    assert.equal(Number(paid.total), 13);
    assert.deepEqual(await counts(), { debits: 2, orders: 2 });
    const consumed = (await admin.query('select consumed_at from public.goodies_delivery_quotes where id=$1',[valid.delivery])).rows[0];
    assert.ok(consumed.consumed_at);
    await admin.query(original);
    assert.equal(await acl(), previousAcl);
    console.log('PASS: after-lock expiry and revocation fail without debit or quote consumption; an eligible purchase and retry debit once, and rollback preserves the tracked ACL.');
  });
});
