const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const { id, sql, isolatedPostgres } = require(path.join(process.env.WANTISS_DELIVERY3_ROOT, 'tests/native-postgres.cjs'));
const localSQL = name => readFileSync(path.join(__dirname, '..', name), 'utf8');

test('the bound unread overload delegates to the existing count and denies account changes', () =>
  isolatedPostgres(async pg => {
    await pg.query(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      grant usage on schema auth to authenticated,service_role;
      create table public.conversations(id uuid primary key,feature text,participant_ids uuid[]);
      create table public.messages(id uuid primary key,conversation_id uuid,sender_id uuid,created_at timestamptz,read_at timestamptz);
      create table public.message_participant_state(conversation_id uuid,user_id uuid,last_read_at timestamptz);
    `);
    await pg.query(sql('group-unread-counts.unversioned.sql'));
    await pg.query(`revoke all on function public.wantiss_unread_message_counts() from public,anon;
      grant execute on function public.wantiss_unread_message_counts() to authenticated,service_role`);
    await pg.query(localSQL('group-unread-owner-bind.sql'));
    const [owner, peer, unrelated, group, msg] = [1, 2, 3, 4, 5].map(id);
    await pg.query("insert into public.conversations values ($1,'group',array[$2,$3]::uuid[])", [group, owner, peer]);
    await pg.query('insert into public.messages values ($1,$2,$3,now(),null)', [msg, group, peer]);
    const session = async (role, userId = '') => {
      await pg.query('reset role');
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [userId]);
      await pg.query('set role ' + role);
    };
    const pinned = async who => (await pg.query('select * from public.wantiss_unread_message_counts($1::uuid)', [who])).rows;
    const legacy = async () => (await pg.query('select * from public.wantiss_unread_message_counts()')).rows;
    await session('authenticated', owner);
    assert.deepEqual(await pinned(owner), [{ conversation_id: group, unread_count: '1' }]);
    assert.deepEqual(await pinned(owner), await legacy());
    await assert.rejects(pinned(null), { code: '42501' });

    await session('authenticated', unrelated);
    await assert.rejects(pinned(owner), { code: '42501', message: 'Inbox session changed' });
    assert.deepEqual(await pinned(unrelated), []);
    await session('authenticated');
    await assert.rejects(pinned(owner), { code: '42501' });
    await session('anon', owner);
    await assert.rejects(pinned(owner), { code: '42501', message: /permission denied/ });

    await pg.query('reset role');
    await pg.query(localSQL('group-unread-owner-bind.rollback.sql'));
    await session('authenticated', owner);
    assert.deepEqual(await legacy(), [{ conversation_id: group, unread_count: '1' }]);
    await assert.rejects(pinned(owner), { code: '42883' });
  }));
