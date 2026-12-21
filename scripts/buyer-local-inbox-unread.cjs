const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const olderGroup = 'a1000000-0000-4000-8000-000000000001';
const newerGroup = 'a1000000-0000-4000-8000-000000000002';
const foreignGroup = 'a1000000-0000-4000-8000-000000000003';
const olderName = 'Census Earlier Group';
const foreignName = 'Census Unrelated Group';

module.exports = async ({ actors, pg, scenario, withPage, evidence }) => {
  const { owner, foreignOwner, eligibleEmpty: unrelated } = actors;
  for (const actor of [owner, foreignOwner, unrelated]) assert.match(actor.id, /^[0-9a-f-]{36}$/i);
  pg(`
    insert into public.account_modes(user_id,mode) values ('${owner.id}','buyer'),('${unrelated.id}','buyer') on conflict do nothing;
    alter table public.notifications add column if not exists vendor_id uuid, add column if not exists notification_type text;
    revoke select on public.messages from authenticated;
    grant select(id,conversation_id,sender_id,body,created_at) on public.messages to authenticated;
    create table public.message_participant_state(conversation_id uuid,user_id uuid,last_read_at timestamptz,
      primary key(conversation_id,user_id));
    alter table public.message_participant_state enable row level security;
    grant select,insert,update on public.message_participant_state to authenticated;
    create policy census_owned_cursor on public.message_participant_state to authenticated using
      (user_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid()=any(c.participant_ids)))
      with check (user_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid()=any(c.participant_ids)));
    insert into public.conversations(id,participant_ids,title,feature,created_at,updated_at,unread_business,unread_customer,status)
      values ('${olderGroup}',array['${owner.id}','${foreignOwner.id}']::uuid[],'${olderName}','group','2026-01-01','2026-01-02',0,0,'active'),
        ('${newerGroup}',array['${owner.id}','${foreignOwner.id}']::uuid[],'Census Later Activity','group','2026-03-01','2026-03-02',0,0,'active'),
        ('${foreignGroup}',array['${unrelated.id}','${foreignOwner.id}']::uuid[],'${foreignName}','group','2026-02-01','2026-02-02',0,0,'active');
    insert into public.messages(id,conversation_id,sender_id,body,created_at) values
      (gen_random_uuid(),'${olderGroup}','${foreignOwner.id}','Earlier unread message 1','2026-01-02'),
      (gen_random_uuid(),'${olderGroup}','${foreignOwner.id}','Earlier unread message 2','2026-01-02T01:00:00Z');
    insert into public.messages(id,conversation_id,sender_id,body,created_at)
      select gen_random_uuid(),'${newerGroup}','${owner.id}','Synthetic later message '||n,
        '2026-03-01'::timestamptz + n*interval '1 second' from generate_series(1,1001) n;
  `);
  pg(readFileSync(join(__dirname, '../supabase/migrations/20261221135225_wp05_inbox_unread_owner.sql'), 'utf8'));
  pg("notify pgrst,'reload schema';");
  const rest = actor => actor.sdk.rpc('wantiss_unread_message_counts', { p_expected_owner: actor.id });
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!(await rest(owner)).error) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const openInbox = async (ui, actor, unread = 0) => {
    await ui.fill('Email', actor.email);
    await ui.fill('Password', actor.password);
    await ui.button('Sign in').tap();
    const dock = ui.page.getByTestId('home-dock-messages');
    await dock.waitFor();
    if (unread) await dock.getByText(String(unread), { exact: true }).waitFor();
    await dock.tap();
    await ui.page.getByTestId('activity-messages-tab').waitFor();
    return dock;
  };

  await scenario('Main Inbox shows account-bound unread counts for a group outside its preview batch', () => withPage({}, async ui => {
    const initial = await rest(owner);
    assert.equal(initial.error, null);
    assert.deepEqual(initial.data, [{ conversation_id: olderGroup, unread_count: 2 }]);
    const dock = await openInbox(ui, owner, 2);
    const older = ui.page.getByTestId('main-inbox-thread-' + olderGroup);
    await older.getByText('2', { exact: true }).waitFor();
    await ui.page.getByRole('tab', { name: 'Messages, 2 unread', exact: true }).waitFor();
    assert.equal(await older.getByText(/Earlier unread message/).count(), 0);
    assert.equal(await ui.text(foreignName).count(), 0);
    await ui.screenshot('buyer-inbox-outside-preview-window');
    const ownCursor = await owner.sdk.from('message_participant_state')
      .upsert({ conversation_id: olderGroup, user_id: owner.id, last_read_at: '2026-01-02T01:00:00Z' });
    assert.equal(ownCursor.error, null);
    await ui.button('Back').tap();
    await dock.tap();
    await older.waitFor();
    assert.equal(await older.getByText('2', { exact: true }).count(), 0);
    assert.deepEqual((await rest(owner)).data, []);
    const queries = ui.requests.filter(row => row.path.endsWith('/rpc/wantiss_unread_message_counts'));
    assert.ok(queries.some(row => row.status === 200));
    assert.ok(!ui.requests.some(row => row.path === '/rest/v1/message_participant_state' && row.method === 'POST'));
  }));

  await scenario('An unrelated Buyer can read their own inbox and cannot see the other group', () => withPage({}, async ui => {
    await openInbox(ui, unrelated);
    await ui.text(foreignName).waitFor();
    assert.equal(await ui.text(olderName).count(), 0);
    assert.equal((await unrelated.sdk.rpc('wantiss_unread_message_counts', { p_expected_owner: owner.id })).status, 403);
    evidence.cases.push({ name: 'buyer-inbox-bound-unread', beyondPreviewLimit: true, currentCursorReadback: true,
      dockBadge: true, accessibleHubBadge: true, foreignDenied: true, browserCursorWrites: 0 });
  }));
};
