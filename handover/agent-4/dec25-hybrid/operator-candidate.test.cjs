const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { catalogue } = require('./hybrid-catalogue.cjs');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const root = path.join(__dirname, '../../agent-1/dec25/evening');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const schema = 'wantiss_operator_private';
const denied = promise => assert.rejects(promise, { code: '42501' });
const independentVariants = {
  independent: 'approved-independent', dualIndependent: 'dual-role',
  revokedIndependent: 'revoked-independent', pendingIndependent: 'pending-independent', rejectedIndependent: 'rejected-independent',
};

async function seed(db, feature, { actors, contexts }) {
  for (const actor of Object.values(actors)) await db.query('insert into auth.users(id) values($1)', [actor]);
  for (const [key, context] of Object.entries(contexts)) {
    const { operatorId, workspaceId, state, grants, draftId, title, reviewId } = context;
    if (workspaceId) {
      await db.query("insert into public.businesses values($1,'verified')", [workspaceId]);
      await db.query("insert into public.business_features values($1,$2,'active')", [workspaceId, feature]);
    }
    await db.query(`insert into ${schema}.operators values($1,$2,$3,$4)`,
      [operatorId, feature, workspaceId, actors[independentVariants[key]] ?? null]);
    await db.query(`insert into ${schema}.drafts(id,operator_id,feature,title) values($1,$2,$3,$4)`,
      [draftId, operatorId, feature, title]);
    await db.query('insert into synthetic.reviews values($1,$2,$3)', [operatorId, reviewId, state === 'approved']);
    const eligibilityControls = {
      pendingBusiness: actors['pending-business'], rejectedBusiness: actors['rejected-business'],
      pendingIndependent: actors['pending-independent'], rejectedIndependent: actors['rejected-independent'],
    };
    const permissions = eligibilityControls[key] ? [eligibilityControls[key]] : grants;
    const members = key === 'business' ? [...permissions, actors['restricted-employee'], actors['revoked-workspace-member']]
      : workspaceId ? permissions : [];
    for (const actor of members) {
      await db.query('insert into public.business_members values(gen_random_uuid(),$1,$2)', [actor, workspaceId]);
    }
    for (const actor of permissions) {
      await db.query(`insert into synthetic.grants
        select $1,$2,(select id from public.business_members where user_id=$2 and business_id=$3),action,true
        from unnest(array['view','edit']) action`, [operatorId, actor, workspaceId]);
    }
    if (key === 'business') {
      await db.query(`insert into synthetic.grants
        select $1,user_id,id,action,false from public.business_members cross join unnest(array['view','edit']) action
        where business_id=$2 and user_id=$3`, [operatorId, workspaceId, actors['revoked-workspace-member']]);
    }
  }
}

test('Agent 1 candidate reconciles three drafts per hybrid context and rejects stale or foreign identities', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(read('fixture.sql'));
    await db.query(read('operators.unversioned.sql'));
    const session = await open();
    await session.query('set role authenticated');
    const act = actor => session.query("select set_config('test.uid',$1,false)", [actor]);
    const list = async feature => (await session.query('select * from wantiss_operator_contexts($1)', [feature])).rows;
    const save = (feature, context, draft = context.draftId, revision = 1) => session.query(
      'select * from wantiss_operator_save_draft($1,$2,$3,$4,$5)', [context.operatorId, feature, draft, revision, context.title + ' / reviewed draft']);

    const [first] = catalogue('glowz').examples;
    await db.query('insert into auth.users(id) values($1)', [first.actors['approved-independent']]);
    await db.query(`insert into ${schema}.operators values($1,'glowz',null,$2)`,
      [first.contexts.independent.operatorId, first.actors['approved-independent']]);
    await act(first.actors['approved-independent']);
    assert.deepEqual(await list('glowz'), []);
    await denied(save('glowz', first.contexts.independent, null, null));
  });

  await isolatedPostgres(async (db, open) => {
    for (const file of ['fixture.sql', 'operators.unversioned.sql', 'decisions.fixture.sql']) await db.query(read(file));
    const session = await open();
    await session.query('set role authenticated');
    const act = actor => session.query("select set_config('test.uid',$1,false)", [actor]);
    const list = async feature => (await session.query('select * from wantiss_operator_contexts($1)', [feature])).rows;
    const save = (feature, context, draft = context.draftId, revision = 1) => session.query(
      'select * from wantiss_operator_save_draft($1,$2,$3,$4,$5)', [context.operatorId, feature, draft, revision, context.title + ' / reviewed draft']);
    for (const feature of ['glowz', 'gatherz']) {
      for (const example of catalogue(feature).examples) {
        const { actors, contexts } = example;
        const { business, dualIndependent, independent } = contexts;
        await seed(db, feature, example);
        await act(actors['dual-role']);
        assert.deepEqual(await list(feature), [
          { operator_id: business.operatorId, scope: 'business', workspace: business.workspaceId },
          { operator_id: dualIndependent.operatorId, scope: 'independent', workspace: null },
        ]);
        await denied(save(feature, dualIndependent, business.draftId));
        await denied(save(feature, business, dualIndependent.draftId));
        await denied(save(feature === 'glowz' ? 'gatherz' : 'glowz', dualIndependent));
        await assert.rejects(save(feature, dualIndependent, dualIndependent.draftId, 0), { code: 'PT409' });
        for (const [role, context] of [ ['business-owner', business], ['approved-independent', independent], ['dual-role', dualIndependent] ]) {
          await act(actors[role]);
          assert.deepEqual((await save(feature, context)).rows, [{ record_id: context.draftId, version: '2' }]);
        }
        await act(actors['authorized-employee']);
        assert.deepEqual((await save(feature, business, business.draftId, 2)).rows, [{ record_id: business.draftId, version: '3' }]);
        for (const role of ['restricted-employee', 'revoked-workspace-member', 'revoked-independent', 'pending-independent',
          'rejected-independent', 'pending-business', 'rejected-business', 'unrelated', 'authorized-staff', 'restricted-staff']) {
          await act(actors[role]);
          assert.deepEqual(await list(feature), []);
          const independentKey = Object.keys(independentVariants).find(key => independentVariants[key] === role);
          const scoped = independentKey ? contexts[independentKey] : role === 'pending-business' ? contexts.pendingBusiness
            : role === 'rejected-business' ? contexts.rejectedBusiness : business;
          await denied(save(feature, scoped));
        }
        const ledger = (await db.query(`select operator_id,record_id,decision_id,revision from ${schema}.history
          where operator_id=any($1) order by seq`, [[business.operatorId, independent.operatorId, dualIndependent.operatorId]])).rows;
        assert.deepEqual(ledger, [business, independent, dualIndependent, business].map((row, index) => ({
          operator_id: row.operatorId, record_id: row.draftId, decision_id: row.reviewId, revision: index === 3 ? '3' : '2',
        })));
      }
    }
    await denied(session.query(`select * from ${schema}.history`));
  });
});
