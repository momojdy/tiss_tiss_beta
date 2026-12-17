const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

test('captured Wallet details enforce owner scope and preserve posted money and point values', async () => {
  const capturePath = process.env.WANTISS_WALLET_DETAIL_CAPTURE;
  assert.ok(capturePath, 'Set WANTISS_WALLET_DETAIL_CAPTURE to the authorized query output');
  const [detail, ...others] = JSON.parse(readFileSync(capturePath, 'utf8'));
  assert.equal(others.length, 0);
  assert.equal(detail.authenticated, true);
  assert.equal(detail.anonymous, false);
  await isolatedPostgres(async (db, open) => {
    await db.query(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid stable language sql as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
    `);
    await db.query(readFileSync(path.join(__dirname, 'activity-fixture.sql'), 'utf8'));
    await db.query(detail.definition);
    await db.query(`
      revoke all on function public.get_my_wallet_activity_detail(text,uuid) from public, anon;
      grant execute on function public.get_my_wallet_activity_detail(text,uuid) to authenticated;
      update public.wallet_transactions set reference_id='synthetic-reference', status='completed'
        where id='00000000-0000-4000-8000-000000000016';
    `);

    const session = await open();
    const switchTo = account => session.query("select set_config('request.jwt.claim.sub',$1,false)", [account]);
    const read = async (category, key) => (await session.query(
      'select * from public.get_my_wallet_activity_detail($1,$2)', [category, key],
    )).rows;

    await session.query('set role anon');
    await assert.rejects(read('money', id(16)), { code: '42501' });
    await session.query('set role authenticated');
    await assert.rejects(read('money', id(16)), /Not authenticated/);
    await switchTo(id(1));
    await assert.rejects(read('unsupported', id(16)), /Invalid activity category/);
    assert.deepEqual(await read('money', id(99)), []);

    const [money] = await read('money', id(16));
    assert.deepEqual(
      [money.money_amount, money.money_currency, money.transaction_type, money.direction, money.status, money.reference_id],
      ['9.93', 'USD', 'money_request', 'debit', 'completed', 'synthetic-reference'],
    );
    const [points] = await read('points', id(16));
    assert.deepEqual([points.activity_category, points.points_amount, points.money_currency], ['points', 42, null]);

    await switchTo(id(2));
    assert.deepEqual(await read('money', id(16)), []);
    assert.deepEqual(await read('points', id(16)), []);
    await switchTo(id(1));
    assert.deepEqual(await read('money', id(16)), [money]);
    assert.deepEqual(await read('points', id(16)), [points]);
    console.log('PASS: exact USD wallet amount, same-ID points category, detail ACL, wrong account, invalid category and retry after account change.');
  });
});
