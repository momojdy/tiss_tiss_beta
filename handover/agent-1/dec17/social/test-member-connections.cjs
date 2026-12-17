const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../delivery3/tests/native-postgres.cjs');

const read = name => readFileSync(path.join(__dirname,name),'utf8');
const source = name => readFileSync(path.join(process.env.WANTISS_CONSUMER_ROOT,'supabase/migrations',name),'utf8');

test('both Connections readers hide blocked peers and preserve follow and request semantics', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(read('member-connections.fixture.sql'));
    await db.query(source('20261214073641_wantiss_my_member_connections.sql'));
    await db.query(source('20261214082200_wantiss_profile_connections.sql'));
    const sourceProjection = source('20261214112223_wantiss_profile_display_names.sql').match(
      /create or replace function private\.wantiss_my_member_connections\([\s\S]*?\n\$\$;/,
    );
    assert.ok(sourceProjection);
    await db.query(sourceProjection[0]);

    const [owner, peer, stranger] = [1,2,3].map(id);
    for (const account of [owner,peer,stranger]) {
      await db.query(
        'insert into public.profiles(id,profile_nickname,full_name,wantiss_number,membership_tier) values($1,$2,$3,$4,$5)',
        [account, 'Display ' + account.slice(-1), 'Legal ' + account.slice(-1), 'number ' + account.slice(-1), 'test-tier'],
      );
    }
    await db.query("insert into public.user_profile_visibility values($1,false,'public',false)",[peer]);

    async function actor(account, role = 'authenticated') {
      const session = await open();
      await session.query('set role ' + role);
      await session.query("select set_config('request.jwt.claim.sub',$1,false)",[account]);
      return session;
    }
    const first = await actor(owner), second = await actor(peer), third = await actor(stranger), anon = await actor('', 'anon');
    const action = (session, person, choice) => session.query('select public.wantiss_connection_action($1,$2)',[person,choice]);
    const legacy = async (session, kind, time = null, after = null) => (await session.query(
      'select * from public.wantiss_my_member_connections($1,$2,$3)',[kind,time,after],
    )).rows;
    const current = async (session, kind, person = null) => (await session.query(
      'select public.wantiss_connections($1,$2,0) as result',[kind,person],
    )).rows[0].result;
    const notices = async session => (await session.query(
      'select public.wantiss_connection_notifications(0,true) as result',
    )).rows[0].result;

    await Promise.all([action(first,peer,'request'),action(second,owner,'request')]);
    const requests = (await db.query('select requester_id,recipient_id from public.user_friendships')).rows;
    assert.equal(requests.length,1);
    assert.equal((await current(third,'friends')).people.length,0);
    await action(third,owner,'accept');
    assert.equal((await db.query("select count(*)::int n from public.user_friendships where status='accepted'")).rows[0].n,0);
    const receiver = requests[0].recipient_id === owner ? first : second;
    await action(receiver,requests[0].requester_id,'accept');
    await action(receiver,requests[0].requester_id,'accept');
    assert.equal((await db.query('select count(*)::int n from public.wantiss_follows')).rows[0].n,2);
    assert.equal((await notices(first)).unread + (await notices(second)).unread,0);

    await action(first,peer,'unfollow');
    assert.equal((await current(first,'friends')).people.length,1);
    await action(first,peer,'follow');
    await action(first,peer,'follow');
    assert.equal((await notices(second)).unread,1);
    assert.equal((await notices(third)).unread,0);
    const [observable] = (await current(first,'friends')).people;
    assert.deepEqual([observable.name,observable.wantiss_number,observable.membership_tier],['Display 2',null,null]);

    await db.query("update public.user_friendships set status='blocked'");
    await assert.rejects(action(first,peer,'follow'),{code:'42501'});
    assert.deepEqual((await current(first,'following')).people,[]);
    assert.deepEqual((await current(second,'followers')).people,[]);
    assert.deepEqual((await legacy(first,'following')).map(row=>row.member_id),[peer]);
    console.log('PASS: tracked legacy fallback reproduced a blocked peer escaping the server filter.');

    await db.query(read('member-connections-blocked.unversioned.sql'));
    await assert.rejects(legacy(anon,'following'),{code:'42501'});
    await assert.rejects(legacy(first,'following',new Date(),null),{code:'22023'});
    assert.deepEqual(await legacy(first,'following'),[]);
    assert.deepEqual(await legacy(second,'followers'),[]);
    assert.deepEqual(await legacy(third,'followers'),[]);
    assert.equal((await db.query('select count(*)::int n from public.wantiss_follows')).rows[0].n,2);

    for (const number of [4,5,6]) {
      await db.query('insert into public.profiles(id,full_name) values ($1,$2)',[id(number),'Synthetic peer']);
      await db.query(
        "insert into public.wantiss_follows(follower_id,followed_id,created_at) values($1,$2,date_trunc('milliseconds',now()))",
        [owner,id(number)],
      );
    }
    const visible = await legacy(first,'following');
    assert.equal(visible.length,3);
    assert.deepEqual((await legacy(first,'following',visible[0].connected_at,visible[0].member_id)).map(row=>row.member_id),
      visible.slice(1).map(row=>row.member_id));
    await first.query("select set_config('request.jwt.claims','{\"is_anonymous\":true}',false)");
    await assert.rejects(legacy(first,'following'),{code:'42501'});
    await first.query("select set_config('request.jwt.claims','{}',false)");
    await db.query(sourceProjection[0]);
    assert.ok((await legacy(first,'following')).some(row=>row.member_id===peer));
    console.log('PASS: canonical and fallback block behavior, concurrent requests, owned notifications, consent projection, ACL and rollback.');
  });
});
