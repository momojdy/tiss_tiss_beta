const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { assertObservation, catalogue, variantNames } = require('./hybrid-catalogue.cjs');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const read = file => fs.readFileSync(path.join(__dirname, '../../agent-1', file), 'utf8');
const primitives = ['dec24/vertical-preconditions.sql', 'dec24/evening/resource.unversioned.sql', 'dec25/resources.unversioned.sql'];

function projection(record) {
  return { operatorId: record.operatorId, recordId: record.recordId };
}

async function untilBlocked(db, holder, waiting) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await db.query('select $1::integer=any(pg_blocking_pids($2)) as blocked', [holder.processID, waiting.processID]);
    if (result.rows[0].blocked) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail('Expected the candidate to wait on the fixture authority row');
}

for (const feature of ['glowz', 'gatherz']) {
  const fixture = catalogue(feature);

  test(`${feature} catalogue has distinct identities and rejects stale cross-context evidence`, () => {
    assert.deepEqual(fixture, catalogue(feature));
    for (const variant of variantNames) assert.equal(new Set(fixture.examples.map(row => row.actors[variant])).size, 3);
    const contexts = fixture.examples.flatMap(row => Object.values(row.contexts));
    for (const field of ['operatorId', 'recordId', 'draftId']) assert.equal(new Set(contexts.map(row => row[field])).size, 24);
    for (const example of fixture.examples) {
      const { business, dualIndependent } = example.contexts;
      const actor = example.actors['dual-role'];
      assert.ok(business.grants.includes(actor) && dualIndependent.grants.includes(actor));
      assert.deepEqual(business.resources.filter(resource => dualIndependent.resources.includes(resource)), []);
      assertObservation(projection(business), business, 'buyer');
      assertObservation(projection(dualIndependent), dualIndependent, 'staff-receipt');
      assertObservation(dualIndependent, dualIndependent, 'operator');
      assert.throws(() => assertObservation(business, dualIndependent, 'operator'));
      assert.throws(() => assertObservation({ ...projection(dualIndependent), draftId: business.draftId }, dualIndependent, 'buyer'));
      assert.throws(() => assertObservation({ ...dualIndependent, resources: business.resources }, dualIndependent, 'operator'));
    }
  });

  test(`${feature} isolated candidate rechecks exact authority after locking and rejects foreign scope and stale resources`, async () => {
    await isolatedPostgres(async (db, open) => {
      await db.query(`
        create role authenticated; create role anon; create role service_role;
        create schema auth; create schema private;
        create function auth.uid() returns uuid language sql stable as
          $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
        create table private.fixture_authority (id uuid primary key, record_id uuid not null,
          revision bigint not null, approved boolean not null, grants uuid[] not null,
          resources uuid[] not null, capacity bigint not null);
      `);
      for (const file of primitives) await db.query(read(file));
      await db.query(`create function private.fixture_attempt(expected_scope uuid, requested_scope uuid,
        expected_record uuid, expected_revision bigint, expected_resources uuid[]) returns bigint
        language plpgsql set search_path='' as $$
        declare authority private.fixture_authority; units bigint;
        begin
          if '${feature}'='glowz' then perform private.wantiss_lock_glowz_calendars(expected_resources); end if;
          select * into authority from private.fixture_authority where id=requested_scope for update;
          perform private.wantiss_check_resource_binding(expected_scope,authority.id,expected_record,
            authority.record_id,expected_revision,authority.revision,
            authority.approved and auth.uid()=any(authority.grants));
          if '${feature}'='glowz' then
            perform private.wantiss_check_glowz_calendar_set(expected_resources,authority.resources);
            return 1;
          end if;
          units:=private.wantiss_check_gatherz_demand(auth.uid(),expected_record,authority.record_id,
            authority.approved,array[1,1]::bigint[],authority.capacity);
          update private.fixture_authority set capacity=capacity-units where id=authority.id;
          return units;
        end $$;`);
      const client = await open();
      const parallel = await open();
      for (const connection of [client, parallel]) await connection.query("set statement_timeout='5s'");
      const act = async (connection, actor, expected, locked = expected, revision = 1, resources = expected.resources) => {
        await connection.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
        return connection.query('select private.fixture_attempt($1,$2,$3,$4,$5) as units',
          [expected.operatorId, locked.operatorId, expected.recordId, revision, resources]);
      };
      for (const { actors, contexts } of fixture.examples) {
        for (const context of Object.values(contexts)) {
          await db.query('insert into private.fixture_authority values($1,$2,1,$3,$4,$5,2)',
            [context.operatorId, context.recordId, context.state === 'approved', context.grants, context.resources]);
        }
        const { business, independent, dualIndependent } = contexts;
        for (const role of ['restricted-employee', 'unrelated', 'revoked-workspace-member', 'restricted-staff', 'authorized-staff']) {
          await assert.rejects(act(client, actors[role], business), { code: '42501' });
        }
        for (const [role, context] of [['revoked-independent', contexts.revokedIndependent],
          ['pending-independent', contexts.pendingIndependent], ['rejected-independent', contexts.rejectedIndependent],
          ['pending-business', contexts.pendingBusiness], ['rejected-business', contexts.rejectedBusiness]]) {
          await assert.rejects(act(client, actors[role], context), { code: '42501' });
        }
        await assert.rejects(act(client, actors['dual-role'], business, dualIndependent), { code: '42501' });
        await assert.rejects(act(client, actors['approved-independent'], business), { code: '42501' });
        await assert.rejects(act(client, actors['business-owner'], business, business, 0), { code: 'PT409' });
        if (feature === 'glowz') {
          await assert.rejects(act(client, actors['dual-role'], dualIndependent, dualIndependent, 1, business.resources), { code: 'PT409' });
        }
        const holder = await open();
        await holder.query('begin');
        try {
          await holder.query('update private.fixture_authority set approved=false where id=$1', [business.operatorId]);
          const rejected = assert.rejects(act(client, actors['authorized-employee'], business), { code: '42501' });
          await untilBlocked(db, holder, client);
          await holder.query('commit');
          await rejected;
        } finally {
          await holder.query('rollback');
        }
        await db.query('update private.fixture_authority set approved=true where id=$1', [business.operatorId]);
        assert.equal((await act(client, actors['business-owner'], business)).rows[0].units, feature === 'glowz' ? '1' : '2');
        assert.equal((await act(client, actors['approved-independent'], independent)).rows[0].units, feature === 'glowz' ? '1' : '2');
        if (feature === 'gatherz') {
          const results = await Promise.allSettled([act(client, actors['dual-role'], dualIndependent), act(parallel, actors['dual-role'], dualIndependent)]);
          assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
          assert.equal(results.find(result => result.status === 'rejected').reason.code, 'PT409');
          assert.equal((await db.query('select capacity from private.fixture_authority where id=$1', [dualIndependent.operatorId])).rows[0].capacity, '0');
        }
      }
    });
  });
}
