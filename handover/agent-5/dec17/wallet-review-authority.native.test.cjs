const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const lifecycle = readFileSync(path.join(__dirname, '../../agent-4/fixtures/wallet-lifecycle.sql'), 'utf8');
const member = id(401), foreign = id(402), reviewer = id(404), pricingManager = id(405);
const identity = id(461), withdrawal = id(460);
const evidence = `${member}/${withdrawal}/source-of-funds`;

async function authenticated(open, user, aal) {
  const account = await open();
  await account.query('set role authenticated');
  await account.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",
    [user, JSON.stringify({ aal })]);
  return account;
}

async function read(account, sql, args = []) {
  return (await account.query(sql, args)).rows;
}

test('Wallet review candidate reuses member and reviewer IDs across document intake, policy, approval and readback', async t => {
  await isolatedPostgres(async (database, open) => {
    await database.query(lifecycle);
    await database.query(`
      create table private.fixture_wallet_pricing_managers(id uuid primary key);
      create table public.wantiss_admin_audit_log(actor_user_id uuid, action text, resource_type text, resource_id text,
        reason text, before_state jsonb, after_state jsonb);
      create or replace function public.wantiss_has_permission(p_key text,p_access text) returns boolean stable language sql as $$
        select p_access='manage' and (
          (p_key='wallet.policy.manage' and exists(select from private.fixture_wallet_pricing_managers where id=auth.uid())) or
          (p_key='wallet.kyc.review' and exists(select from public.wantiss_admin_staff
            where user_id=auth.uid() and status='active' and role='super_admin')))
      $$;
    `);
    await database.query("insert into public.profiles(id,wantiss_number,full_name) values ($1,'9000000000000401','Synthetic member'),($2,'9000000000000402','Synthetic other')", [member, foreign]);
    await database.query("insert into public.wantiss_admin_staff values($1,'super_admin','active',null)", [reviewer]);
    await database.query('insert into private.fixture_wallet_pricing_managers values ($1)', [pricingManager]);
    for (const relative of [
      'migrations/20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql',
      'migrations/20261216121925_wallet_activity_read_filters.sql',
      'operations/wallet_account_controls_candidate.sql',
      'operations/wallet_closure_and_reopening_candidate.sql',
      'operations/wallet_identity_budget_candidate.sql',
      'migrations/20261217033353_wallet_pricing_policy.sql',
      'operations/wallet_withdrawal_limits_candidate.sql',
    ]) await database.query(readFileSync(path.join(root, 'supabase', relative), 'utf8'));
    await database.query(`alter table private.wallet_identity_cases alter column id set default '${identity}';
      alter table private.wallet_withdrawal_reviews alter column id set default '${withdrawal}'`);

    const owner = await authenticated(open, member, 'aal1');
    const unrelated = await authenticated(open, foreign, 'aal2');
    const reviewerAal1 = await authenticated(open, reviewer, 'aal1');
    const reviewerAal2 = await authenticated(open, reviewer, 'aal2');
    const policyStaff = await authenticated(open, pricingManager, 'aal2');

    await t.test('submitted identity documents are available only to the authorized AAL2 reviewer', async () => {
      assert.equal((await read(owner, 'select public.start_wallet_identity() as result'))[0].result.id, identity);
      const files = [`${member}/${identity}/id-front.jpg`, `${member}/${identity}/selfie.jpg`];
      for (const file of files) await owner.query("insert into storage.objects values('wallet-identity-documents',$1)", [file]);
      await assert.rejects(unrelated.query('select public.submit_wallet_identity($1)', [identity]), { code: '42501' });
      assert.equal((await read(owner, 'select public.submit_wallet_identity($1) as result', [identity]))[0].result.status, 'submitted');
      for (const denied of [reviewerAal1, unrelated, policyStaff]) {
        await assert.rejects(denied.query('select * from public.list_wallet_identity_reviews()'), { code: '42501' });
        assert.equal((await read(denied, 'select name from storage.objects')).length, 0);
      }
      const [record] = await read(reviewerAal2, 'select * from public.list_wallet_identity_reviews()');
      assert.deepEqual([record.case_id, record.member_id, record.files], [identity, member, files]);
      await reviewerAal2.query("select public.decide_wallet_identity($1,'approved','Synthetic authenticated review')", [identity]);
      assert.equal((await read(owner, 'select public.get_my_wallet_identity() as result'))[0].result.status, 'approved');
      assert.equal((await read(reviewerAal2, 'select name from storage.objects')).length, 0);
    });

    await t.test('withdrawal approval reads the latest protected policy and preserves document scope and review identity', async () => {
      assert.equal((await read(owner, 'select public.start_wallet_withdrawal_review() as result'))[0].result.id, withdrawal);
      await owner.query("insert into storage.objects values('wallet-source-of-funds',$1)", [evidence]);
      assert.equal((await read(owner, 'select public.submit_wallet_withdrawal_review($1) as result', [withdrawal]))[0].result.status, 'submitted');
      const state = await read(reviewerAal2, 'select * from public.list_wallet_withdrawal_reviews()');
      assert.deepEqual([state[0].review_id, state[0].member_id, state[0].document_path], [withdrawal, member, evidence]);
      assert.deepEqual(await read(reviewerAal2, 'select name from storage.objects'), [{ name: evidence }]);
      for (const denied of [reviewerAal1, unrelated, policyStaff]) {
        await assert.rejects(denied.query('select * from public.list_wallet_withdrawal_reviews()'), { code: '42501' });
        await assert.rejects(denied.query("select public.decide_wallet_withdrawal_review($1,'approved','Synthetic denial')", [withdrawal]), { code: '42501' });
        assert.equal((await read(denied, 'select name from storage.objects')).length, 0);
      }
      const policySql = "select public.update_wallet_pricing_policy(1,50000,550000,200,5000,5000,1000,1000,0,0,0,0,'Synthetic policy revision') as result";
      await assert.rejects(reviewerAal2.query(policySql), { code: '42501' });
      assert.equal((await read(policyStaff, policySql))[0].result.version, 2);
      await reviewerAal2.query("select public.decide_wallet_withdrawal_review($1,'approved','Synthetic funds review')", [withdrawal]);
      const [row] = await read(owner, 'select public.get_my_wallet_withdrawal_review() as result');
      assert.deepEqual([row.result.id, row.result.status, row.result.limit_htg], [withdrawal, 'approved', 550000]);
      assert.equal((await read(database, 'select actor_user_id from public.wantiss_admin_audit_log'))[0].actor_user_id, pricingManager);
      assert.equal((await read(database, 'select reviewer_id from private.wallet_withdrawal_reviews where id=$1', [withdrawal]))[0].reviewer_id, reviewer);
      assert.equal((await read(reviewerAal2, 'select name from storage.objects')).length, 0);
      await assert.rejects(reviewerAal2.query("select public.decide_wallet_withdrawal_review($1,'approved','Synthetic duplicate')", [withdrawal]), { code: '55000' });
      await database.query("update public.wantiss_admin_staff set status='revoked' where user_id=$1", [reviewer]);
      await assert.rejects(reviewerAal2.query('select * from public.list_wallet_withdrawal_reviews()'), { code: '42501' });
    });
  });
});
