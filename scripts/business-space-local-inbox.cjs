const assert = require('node:assert/strict');

const ownedThread = '70000000-0000-4000-8000-000000000021';
const foreignThread = '70000000-0000-4000-8000-000000000022';
const closedThread = '70000000-0000-4000-8000-000000000023';
const primaryMessage = 'Census message about the market basket';
const otherMessage = 'Census message for the other workspace';

async function verifyBusinessInbox({ actors, businesses, pg, scenario, signIn, withPage, evidence }) {
  const { owner, foreignOwner, businessSignup } = actors;
  const { ownerBusiness, foreignBusiness } = businesses;
  for (const { id } of [owner, foreignOwner, businessSignup]) assert.match(id, /^[a-f0-9-]{36}$/i);

  pg(`
    insert into public.conversations(id,participant_ids,title,created_at,updated_at,business_id,customer_id,customer_name,feature,ref_label,last_body,unread_business,unread_customer,status)
    values ('${ownedThread}', array['${businessSignup.id}'::uuid], 'Census owned thread', now(), now(), '${foreignBusiness}', '${businessSignup.id}', 'Census buyer Marise', 'goodies', 'Market basket', '${primaryMessage}', 1, 0, 'pending_vendor'),
      ('${foreignThread}', array['${businessSignup.id}'::uuid], 'Census unrelated thread', now(), now(), '${ownerBusiness}', '${businessSignup.id}', 'Census buyer Eli', 'stayz', 'Other workspace listing', '${otherMessage}', 1, 0, 'pending_vendor'),
      ('${closedThread}', array['${businessSignup.id}'::uuid], 'Census closed thread', now(), now() - interval '1 day', '${foreignBusiness}', '${businessSignup.id}', 'Census buyer Karl', 'goodies', 'Closed inquiry', 'Previous request', 0, 0, 'closed');
    insert into public.messages(id,conversation_id,sender_id,body,created_at)
    values (gen_random_uuid(), '${ownedThread}', '${businessSignup.id}', '${primaryMessage}', now()),
      (gen_random_uuid(), '${foreignThread}', '${businessSignup.id}', '${otherMessage}', now());
  `);

  await scenario('Tracked Business Space inbox policies authorize the merchant and customer while hiding an unrelated workspace', async () => {
    for (const actor of [foreignOwner, businessSignup]) {
      const conversation = await actor.sdk.from('conversations').select('id').eq('id', ownedThread);
      assert.equal(conversation.error, null, conversation.error?.message);
      assert.deepEqual(conversation.data, [{ id: ownedThread }]);
      const messages = await actor.sdk.from('messages').select('body').eq('conversation_id', ownedThread);
      assert.equal(messages.error, null, messages.error?.message);
      assert.deepEqual(messages.data, [{ body: primaryMessage }]);
    }
    const forbidden = await owner.sdk.from('messages').select('body').eq('conversation_id', ownedThread);
    assert.equal(forbidden.error, null, forbidden.error?.message);
    assert.deepEqual(forbidden.data, []);
    const foreign = await foreignOwner.sdk.from('conversations').select('id').eq('id', foreignThread);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
  });

  await scenario('Business Messages filters owned threads and returns from the selected customer conversation', () =>
    withPage({}, async ({ button, fill, label, text, screenshot }) => {
      await signIn({ button, fill }, foreignOwner);
      await text(businesses.foreignName).waitFor();
      await label('Messages').tap();
      const inbox = text('Messages').locator('xpath=../../..');
      const row = name => inbox.getByText(name, { exact: true });
      await row('Census buyer Marise').waitFor();
      await row('Census buyer Karl').waitFor();
      assert.equal(await row('Census buyer Eli').count(), 0);
      await row('Needs reply').tap();
      await row('Census buyer Karl').waitFor({ state: 'hidden' });
      await screenshot('business-messages-needs-reply');
      await row('Census buyer Marise').tap();
      await text(primaryMessage).waitFor();
      assert.equal(await text(otherMessage).count(), 0);
      await screenshot('business-message-owned-conversation');
      await text('Back').tap();
      await row('Census buyer Marise').waitFor();
      await text('Back').tap();
      await text(businesses.foreignName).waitFor();
      evidence.cases.push({ name: 'business-messages-owned-conversation', workspaceScoped: true, filter: 'Needs reply', returnTarget: 'Messages' });
    }));
}

module.exports = verifyBusinessInbox;
