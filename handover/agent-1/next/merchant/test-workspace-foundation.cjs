const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

const read = file => readFileSync(path.join(__dirname,file),'utf8');
const tracked = file => readFileSync(path.join(process.env.WANTISS_CONSUMER_ROOT,'supabase/migrations',file),'utf8');
const extract = (source,begin,end) => {
  const from = source.indexOf(begin);
  const to = source.indexOf(end,from);
  assert.ok(from>=0&&to>from,begin);
  return source.slice(from,to);
};

test('merchant context uses current tenant and Operations roles and delegates only authorized scoped reports', () =>
  isolatedPostgres(async (db,open) => {
    await db.query(read('workspace-foundation.fixture.sql'));
    const approvals = tracked('20261101073830_business_application_business_link_and_verification_state.sql');
    await db.query(extract(approvals,'CREATE OR REPLACE FUNCTION public.wantiss_admin_application_businesses(',
      'CREATE OR REPLACE FUNCTION public.wantiss_admin_assign_business_application('));
    const finance = tracked('20261107021612_goodies_vendor_settlement.sql');
    await db.query(extract(finance,'create function private.goodies_settlement_assert(',
      'create function private.goodies_finance_assert('));
    await db.query(extract(finance,'create function public.goodies_vendor_dashboard_range(',
      'create function public.goodies_admin_set_bank_calendar('));
    await db.query(read('workspace-foundation.unversioned.sql'));

    const [first,second,reviewer,outsider,business,foreign,application] = [1,2,3,4,5,6,7].map(id);
    await db.query("insert into public.businesses values($1,'First store','HT','restricted',false,now()),($2,'Other store','PH','verified',true,now())",
      [business,foreign]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'admin')",[business,first,foreign,second]);
    await db.query("insert into public.business_applications values($1,$2,$3,'in_review')",[application,first,business]);
    await db.query('insert into private.fixture_operations_reviewers values($1)',[reviewer]);
    await db.query('insert into private.goodies_settlement_config values(now(),false)');
    await db.query("insert into public.goodies_orders values($1,'completed',now(),8,2,10,1),($2,'completed',now(),999,0,999,4)",
      [business,foreign]);

    async function actor(role,user='') {
      const conn = await open();
      await conn.query('set role '+role);
      await conn.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
      return conn;
    }
    const owner=await actor('authenticated',first), other=await actor('authenticated',second);
    const staff=await actor('authenticated',reviewer), unknown=await actor('authenticated',outsider);
    const anon=await actor('anon'), service=await actor('service_role');
    const scalar = async (conn,query,params) => (await conn.query(query,params)).rows[0].value;
    const workspace = (conn,key) => scalar(conn,'select public.wantiss_my_merchant_workspace_context($1) as value',[key]);
    const review = (conn,key) => scalar(conn,'select public.wantiss_admin_application_merchant_context($1,$2) as value',[application,key]);
    const report = (conn,key,feature) => scalar(conn,
      "select public.wantiss_merchant_financial_report($1,$2,now()-interval '1 hour',now()) as value",[key,feature]);
    assert.deepEqual(await workspace(owner,business),{business_id:business,name:'First store',country:'HT',
      verification:'restricted',is_live:false,member_role:'owner'});
    for (const conn of [other,unknown,anon,service]) await assert.rejects(workspace(conn,business),{code:'42501'});
    await assert.rejects(workspace(owner,foreign),{code:'42501'});
    await assert.rejects(review(owner,business),{code:'42501'});
    assert.equal((await review(staff,business)).member_role,null);
    await assert.rejects(review(staff,foreign),{code:'P0002'});
    assert.equal((await report(owner,business,'goodies')).revenue,6.4);
    await assert.rejects(report(owner,business,'stayz'),{code:'0A000'});
    await assert.rejects(report(owner,business,null),{code:'0A000'});
    await assert.rejects(report(owner,foreign,'goodies'),{code:'42501'});
    await assert.rejects(report(staff,business,'goodies'),{code:'42501'});
    await db.query('delete from private.goodies_settlement_config');
    await assert.rejects(report(owner,business,'goodies'),{code:'55000'});
    await db.query('delete from public.business_members where user_id=$1',[first]);
    await db.query('delete from private.fixture_operations_reviewers');
    await assert.rejects(workspace(owner,business),{code:'42501'});
    await assert.rejects(review(staff,business),{code:'42501'});
    await db.query(read('workspace-foundation.rollback.sql'));
    assert.equal(await scalar(db,"select to_regprocedure('public.wantiss_my_merchant_workspace_context(uuid)') is null value"),true);
    console.log('PASS: owned and reviewer projections, no foreign/anonymous access, immediate revocation, Goodies reporting and explicit unavailability.');
  }));
