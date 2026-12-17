const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const rpc = 'wantiss_unread_message_counts';
const group = 'a0000000-0000-4000-8000-000000000001';
const personal = 'a0000000-0000-4000-8000-000000000002';
const hidden = 'a0000000-0000-4000-8000-000000000003';
const override = (source, modules) => {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(module, module.exports, id => {
    assert.ok(Object.hasOwn(modules, id), 'Unexpected fixture module ' + id);
    return modules[id];
  });
  return module.exports;
};

module.exports = async ({ pg, actors, anonymous, scenario }) => {
  const { owner, foreignOwner: peer, eligibleEmpty: unrelated } = actors;
  for (const actor of [owner, peer, unrelated]) assert.match(actor.id, /^[0-9a-f-]{36}$/i);
  pg(`
    create table public.conversations(id uuid primary key, feature text, participant_ids uuid[] not null);
    create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid not null,
      sender_id uuid not null,created_at timestamptz not null,read_at timestamptz);
    create table public.message_participant_state(conversation_id uuid,user_id uuid,last_read_at timestamptz,
      primary key(conversation_id,user_id));
    alter table public.messages enable row level security;
    alter table public.message_participant_state enable row level security;
    grant select(id,conversation_id,sender_id,created_at) on public.messages to authenticated;
    create policy tenant_messages on public.messages for select to authenticated using (
      exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid()=any(c.participant_ids)));
    grant select on public.conversations to authenticated;
    alter table public.conversations enable row level security;
    create policy participant_threads on public.conversations for select to authenticated using (auth.uid()=any(participant_ids));
    grant select,insert,update on public.message_participant_state to authenticated;
    create policy owner_cursor on public.message_participant_state to authenticated using
      (user_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id))
      with check (user_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id));
    insert into public.conversations(id,feature,participant_ids) values
      ('${group}','group',array['${owner.id}','${peer.id}']::uuid[]),
      ('${personal}','friends',array['${owner.id}','${peer.id}']::uuid[]),
      ('${hidden}','friends',array['${unrelated.id}','${peer.id}']::uuid[]);
    insert into public.messages(conversation_id,sender_id,created_at,read_at) values
      ('${group}','${peer.id}','2026-01-01T02:00:00Z',null),
      ('${group}','${peer.id}','2026-01-01T03:00:00Z',null),
      ('${group}','${owner.id}','2026-01-01T04:00:00Z',null),
      ('${personal}','${peer.id}','2026-01-01T05:00:00Z',null),
      ('${personal}','${peer.id}','2026-01-01T06:00:00Z','2026-01-01T07:00:00Z'),
      ('${hidden}','${peer.id}','2026-01-01T08:00:00Z',null);
    insert into public.message_participant_state values ('${group}','${owner.id}','2026-01-01T02:00:00Z');`);
  pg(read('handover/agent-1/delivery3/group-unread-counts.unversioned.sql'));
  pg(`revoke all on function public.${rpc}() from public, anon;
       grant execute on function public.${rpc}() to authenticated, service_role;`);
  const legacyFingerprint = () => pg(`select md5(pg_get_functiondef(oid) || proacl::text)
    from pg_proc where oid = 'public.${rpc}()'::regprocedure;`);
  const previousLegacy = legacyFingerprint();
  assert.match(previousLegacy, /^[0-9a-f]{32}$/);
  pg(read('supabase/migrations/20261217143801_wp05_inbox_unread_owner.sql'));
  pg("notify pgrst, 'reload schema'");
  const paging = override(read('src/shared/inbox/unread.ts'), {});
  const load = actor => override(read('src/services/inboxReadState.ts'), {
    '../lib/supabase': { supabase: actor.sdk }, '../shared/inbox/unread': paging,
  }).loadMessageUnreadCounts;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!(await owner.sdk.rpc(rpc, { p_expected_owner: owner.id })).error) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await scenario('Staged inbox uses group cursors and private receipts without exposing their columns', async () => {
    assert.deepEqual([...await load(owner)(owner.id)], [[group, 1], [personal, 1]]);
    const legacy = await owner.sdk.rpc(rpc);
    assert.equal(legacy.error, null);
    assert.deepEqual(legacy.data.sort((a,b)=>a.conversation_id.localeCompare(b.conversation_id)),
      [{ conversation_id: group, unread_count: 1 }, { conversation_id: personal, unread_count: 1 }]);
    assert.equal((await owner.sdk.from('messages').select('read_at')).status, 403);
    assert.deepEqual([...await load(unrelated)(unrelated.id)], [[hidden, 1]]);
    assert.equal((await unrelated.sdk.rpc(rpc, { p_expected_owner: owner.id })).status, 403);
    assert.ok(!(await anonymous.rpc(rpc)).data);
    assert.ok(!(await anonymous.rpc(rpc, { p_expected_owner: owner.id })).data);
    await assert.rejects(load(owner)(unrelated.id), /Inbox session changed/);
  });

  await scenario('Owner-only cursor update changes the group result and keeps the personal count', async () => {
    const body = { conversation_id: group, user_id: owner.id, last_read_at: '2026-01-01T03:00:00Z' };
    const update = actor => actor.sdk.from('message_participant_state').upsert(body, { onConflict: 'conversation_id,user_id' });
    assert.equal((await update(peer)).status, 403);
    assert.equal((await update(owner)).error, null);
    assert.deepEqual([...await load(owner)(owner.id)], [[personal, 1]]);
    assert.deepEqual([...await load(peer)(peer.id)], [[group, 1]]);
  });
  await scenario('Removing the new unread overload preserves the original routine and grants', async () => {
    assert.equal(legacyFingerprint(), previousLegacy);
    pg(`drop function public.${rpc}(uuid);`);
    assert.equal(pg(`select to_regprocedure('public.${rpc}(uuid)') is null;`), 'true');
    assert.equal(legacyFingerprint(), previousLegacy);
    const legacy = await owner.sdk.rpc(rpc);
    assert.equal(legacy.error, null);
    assert.deepEqual(legacy.data, [{ conversation_id: personal, unread_count: 1 }]);
  });
};
