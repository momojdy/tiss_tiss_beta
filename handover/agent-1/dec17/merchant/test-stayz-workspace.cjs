const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

test('tracked Stayz workspace delegates to the scoped authorities and serializes retries and stale decisions', async () => {
  await isolatedPostgres(async (db, open) => {
    const migration = path.join(process.env.WANTISS_CONSUMER_ROOT,
      'supabase/migrations/20261206170826_wantiss_stayz_publication_workspace.sql');
    await db.query(readFileSync(path.join(__dirname,'stayz-workspace.fixture.sql'),'utf8'));
    await db.query('begin');
    await db.query(readFileSync(migration,'utf8'));
    await db.query('commit');

    const [business, foreignBusiness, owner, former, reviewer, limited, request] = [1,2,3,4,5,6,7].map(id);
    await db.query('insert into public.businesses values($1),($2)',[business,foreignBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'admin'),($1,$5,'staff')",
      [business,owner,foreignBusiness,former,limited]);
    await db.query("insert into private.fixture_stayz_permissions values($1,'ecosystem','edit'),($1,'content.publish','manage'),($2,'ecosystem','edit')",
      [reviewer,limited]);
    async function actor(account,role='authenticated') {
      const session = await open();
      await session.query('set role ' + role);
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[account]);
      return session;
    }
    const first = await actor(owner), retry = await actor(owner), outside = await actor(former);
    const staff = await actor(reviewer), editor = await actor(limited), anon = await actor('','anon');
    const save = async (session, tenant, listing, key, version, name, submit=false) => (await session.query(
      'select public.wantiss_stayz_vendor_save_v1($1,$2,$3,$4,$5::jsonb,$6) as result',
      [tenant,listing,key,version,JSON.stringify({name}),submit],
    )).rows[0].result;
    const detail = async (session, tenant, listing) => (await session.query(
      'select public.wantiss_stayz_vendor_workspace_v1($1,$2) as result',[tenant,listing],
    )).rows[0].result;
    const decision = (session, listing, version, publish) => session.query(
      'select public.wantiss_stayz_review_decision_v1($1,$2,$3)', [listing,version,publish],
    );
    await assert.rejects(save(anon,business,null,request,null,'Anonymous'),{code:'42501'});
    await assert.rejects(save(editor,business,null,request,null,'Staff'),{code:'42501'});
    await assert.rejects(save(outside,business,null,request,null,'Foreign'),{code:'42501'});
    await assert.rejects(save(first,business,null,request,null,'No direct publish',true),{code:'22023'});
    const [draft, replay] = await Promise.all([
      save(first,business,null,request,null,'First draft'),save(retry,business,null,request,null,'First draft'),
    ]);
    assert.deepEqual(replay,draft);
    assert.equal(draft.status,'draft');
    assert.equal((await db.query('select count(*)::int as n from public.stayz_listings')).rows[0].n,1);
    assert.equal((await detail(first,business,draft.id)).fields.name,'First draft');
    await assert.rejects(detail(outside,foreignBusiness,draft.id),{code:'P0002'});
    const [submitted, stale] = await Promise.all([
      save(first,business,draft.id,null,draft.version,'Updated property',true),
      save(retry,business,draft.id,null,draft.version,'Updated property',true),
    ].map(pending=>pending.then(result=>({result}),error=>({error}))));
    const outcomes = [submitted,stale];
    const [winner] = outcomes.filter(entry=>entry.result);
    assert.equal(outcomes.filter(entry=>entry.result).length,1);
    assert.equal(outcomes.find(entry=>entry.error).error.code,'40001');
    assert.equal(winner.result.status,'in_review');
    const version = async () => (await db.query(
      'select wantiss_discovery_private.stayz_location_version(l) as version from public.stayz_listings l where id=$1',
      [draft.id],
    )).rows[0].version;
    const current = await version();
    await assert.rejects(decision(editor,draft.id,current,true),{code:'42501'});
    await assert.rejects(decision(staff,draft.id,'stale',true),{code:'40001'});
    await decision(staff,draft.id,current,true);
    await assert.rejects(decision(staff,draft.id,current,true),{code:'40001'});
    assert.equal((await detail(first,business,draft.id)).status,'published');
    await db.query('delete from public.business_members where user_id=$1',[owner]);
    await assert.rejects(detail(first,business,draft.id),{code:'42501'});
    console.log('PASS: Stayz workspace adapter isolates workspaces, deduplicates drafts, rejects stale saves and reviews, and honors role revocation.');
  });
});
