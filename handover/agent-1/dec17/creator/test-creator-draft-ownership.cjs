const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { isolatedPostgres, id } = require(process.env.WANTISS_NATIVE_TEST_HELPER || '../../delivery3/tests/native-postgres.cjs');
const root = process.env.WANTISS_CONSUMER_ROOT;
const read = name => fs.readFileSync(path.join(root, 'supabase/migrations', name), 'utf8');
const fixture = name => fs.readFileSync(path.join(__dirname,name),'utf8');

function section(sql, first, following) {
  const start = sql.indexOf(first);
  const end = sql.indexOf(following,start+first.length);
  assert.ok(start>=0 && end>start, first);
  return sql.slice(start,end);
}

test('Creator draft IDs stay with their owner across the draft and legacy publication paths', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(fixture('creator-fixture.sql'));
    const activity=read('20261215113554_wantiss_server_profile_activity.sql');
    await db.query(section(activity,'create function private.wantiss_profile_activity_actor','create function private.wantiss_get_profile_activity'));
    await db.query(read('20261215135500_wantiss_work_editor.sql'));
    await db.query(read('20261215170000_wantiss_work_reaction_emojis.sql'));
    const drafts=read('20261215200000_wantiss_creator_drafts_and_privacy.sql');
    await db.query(section(drafts,'create table private.wantiss_work_drafts','alter table public.wantiss_moments'));
    await db.query(`
      revoke all on function public.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean) from public,anon;
      grant execute on function public.wantiss_save_unpublished_work(uuid,uuid,uuid,text,text,boolean,boolean,text,text,boolean,boolean) to authenticated;
    `);
    const [author, foreign, collision, oldDraft, raced, artifact] = [1,2,3,4,5,6].map(id);
    await db.query('insert into auth.users values($1),($2)',[author,foreign]);
    const identity=async subject=>{
      const session=await open();
      await session.query('set role authenticated');
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);
      return session;
    };
    const owner=await identity(author), attacker=await identity(foreign);
    const draft=async (session,work,request,publish=false,expected=null,makePrivate=false) =>
      (await session.query(`select public.wantiss_save_unpublished_work($1,$2,$3,'Fixture caption',null,$4,false,'auto',null,false,$5) as work`,
        [work,request,expected,makePrivate,publish])).rows[0].work;
    const legacy=async (session,ownerId,work,request) =>
      (await session.query(`select public.wantiss_save_work_artwork($1,$2,$3,null,false,'Synthetic work',null,false,false,'auto',null) as work`,
      [ownerId,work,request])).rows[0].work;
    await draft(owner,collision,id(30));
    assert.equal((await legacy(attacker,foreign,collision,id(31))).user_id,foreign);
    await assert.rejects(draft(owner,collision,id(32),true,id(30)),{code:'40001'});
    console.log('PASS: the tracked legacy publisher reproduced a conflicting owner for one synthetic draft ID.');
    await assert.rejects(db.query(fixture('creator-work-draft-ownership.unversioned.sql')),{code:'23514'});
    await db.query('rollback');
    await db.query('delete from private.wantiss_profile_targets where id=$1',[collision]);
    await draft(owner,oldDraft,id(33));
    await db.query(fixture('creator-work-draft-ownership.unversioned.sql'));
    assert.equal((await db.query('select work_owner from private.wantiss_profile_targets where id=$1',[oldDraft])).rows[0].work_owner,author);
    const reaction=async (session,user,work,emoji) =>
      (await session.query('select public.wantiss_set_work_reaction($1,$2,$3) as result',[user,work,emoji])).rows[0].result;
    assert.equal(await reaction(attacker,foreign,oldDraft,null),null);
    assert.equal(await reaction(attacker,foreign,id(89),null),null);
    assert.equal((await db.query('select count(*)::int as n from private.wantiss_profile_selections')).rows[0].n,0);
    await assert.rejects(reaction(attacker,foreign,oldDraft,'heart'),{code:'22023'});
    await assert.rejects(legacy(attacker,foreign,collision,id(34)),{code:'42501'});
    await assert.rejects(draft(attacker,oldDraft,id(35),true),{code:'42501'});

    await owner.query('begin');
    await draft(owner,raced,id(36));
    const pending=legacy(attacker,foreign,raced,id(37)).then(value=>({value}),error=>({error}));
    const ownerPid=(await owner.query('select pg_backend_pid() as pid')).rows[0].pid;
    const sessions=(await db.query("select pid from pg_stat_activity where $1=any(pg_blocking_pids(pid))",[ownerPid])).rows;
    let observed=sessions.length>0;
    try {
      for(let attempt=0;!observed&&attempt<100;attempt++){
        const waits=(await db.query("select pid from pg_stat_activity where $1=any(pg_blocking_pids(pid))",[ownerPid])).rows;
        observed=waits.length>0;
        if(!observed) await delay(25);
      }
      assert.equal(observed,true,'competing legacy publisher did not wait on the reserved target');
    } finally {
      await owner.query('commit');
    }
    assert.equal((await pending).error?.code,'42501');

    const posted=await draft(owner,oldDraft,id(40),true,id(33),true);
    assert.equal(posted.user_id,author);
    assert.equal(posted.private_work,true);
    assert.deepEqual(await draft(owner,oldDraft,id(40),true,id(33),true),posted);
    assert.equal((await db.query('select count(*)::int as n from private.wantiss_work_drafts where id=$1',[oldDraft])).rows[0].n,0);
    await assert.rejects(legacy(attacker,foreign,oldDraft,id(41)),{code:'42501'});
    await assert.rejects(reaction(attacker,foreign,oldDraft,'heart'),{code:'22023'});
    await legacy(owner,author,artifact,id(45));
    assert.equal(await reaction(attacker,foreign,artifact,'heart'),'heart');
    assert.equal(await reaction(attacker,foreign,artifact,null),null);
    assert.deepEqual((await db.query('select selected,reaction from private.wantiss_profile_selections')).rows,
      [{selected:false,reaction:null}]);
    await assert.rejects(draft(attacker,id(77),id(42),false,id(59)),{code:'40001'});
    console.log('PASS: existing ownership conflicts stop the upgrade; accepted drafts reserve ownership and only their owner can publish or replay.');
  });
});
