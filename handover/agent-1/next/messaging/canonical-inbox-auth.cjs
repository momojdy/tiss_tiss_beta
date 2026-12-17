const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

module.exports = async ({
  capturedPath, root, pg, startService, http, waitFor, jwtSecret, serviceToken, group, postgresAddress,
}) => {
  const expected = ['wantiss_secure_messages','mark_conversation_read',
    'wantiss_mark_messages_read','wantiss_mark_friend_conversation_read'];
  const captured = JSON.parse(readFileSync(capturedPath,'utf8'));
  assert.deepEqual(captured.map(row=>row.name).sort(),expected.sort());
  pg(readFileSync(path.join(__dirname,'canonical-inbox.fixture.sql'),'utf8'));
  for (const routine of captured) {
    assert.equal(routine.authenticated,true);
    assert.equal(routine.anonymous,false);
    const name = 'public.'+routine.name+'(uuid)';
    pg(routine.definition+'; revoke all on function '+name+' from public,anon; '+
      'grant execute on function '+name+' to authenticated;');
  }
  pg(readFileSync(path.join(root,'group-unread-counts.unversioned.sql'),'utf8')+
    'revoke all on function public.wantiss_unread_message_counts() from public,anon; '+
    'grant execute on function public.wantiss_unread_message_counts() to authenticated,service_role;');
  pg(readFileSync(path.join(root,'../dec14/group-unread-owner-bind.sql'),'utf8'));

  startService('auth-fixture', {
    GOTRUE_API_HOST:'0.0.0.0',GOTRUE_API_PORT:'9999',API_EXTERNAL_URL:'http://auth-fixture:9999',
    GOTRUE_DB_DRIVER:'postgres',
    GOTRUE_DB_DATABASE_URL:'postgres://postgres:local_fixture_only@'+postgresAddress+'/postgres?search_path=auth',
    GOTRUE_SITE_URL:'http://auth-fixture:9999',GOTRUE_JWT_SECRET:jwtSecret,GOTRUE_JWT_AUD:'authenticated',
    GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_ADMIN_ROLES:'service_role',GOTRUE_JWT_EXP:'3600',
    GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_MAILER_AUTOCONFIRM:'true',
  });
  await waitFor(()=>{try { return http('auth-fixture',9999,'/health').status===200; } catch { return false; }},
    'Local GoTrue',35000);
  startService('rest-fixture', {
    PGRST_DB_URI:'postgres://postgres:local_fixture_only@db/postgres',PGRST_DB_SCHEMAS:'public',
    PGRST_DB_ANON_ROLE:'anon',PGRST_JWT_SECRET:jwtSecret,PGRST_SERVER_PORT:'3000',
  });
  await waitFor(()=>{try { return http('rest-fixture',3000,'/').status===200; } catch { return false; }},
    'Local PostgREST',30000);

  const password = randomBytes(20).toString('hex');
  const signIn = name => {
    const result=http('auth-fixture',9999,'/token?grant_type=password',{email:name+'@example.com',password});
    assert.equal(result.status,200,'Local Auth sign-in failed: '+(result.json?.error_code??'unknown'));
    return result.json;
  };
  for (const name of ['buyer','peer','foreign']) {
    const result=http('auth-fixture',9999,'/admin/users',
      {email:name+'@example.com',password,email_confirm:true},serviceToken);
    assert.ok([200,201].includes(result.status),
      'Local Auth account creation returned HTTP '+result.status+' '+(result.json?.error_code??''));
  }
  const first=signIn('buyer'), second=signIn('buyer'), peer=signIn('peer'), foreign=signIn('foreign');
  const sessionId = token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url')).session_id;
  assert.ok(sessionId(first.access_token));
  assert.ok(sessionId(second.access_token));
  assert.notEqual(sessionId(first.access_token),sessionId(second.access_token));
  assert.equal(second.user.id,first.user.id);

  const buyer=first.user.id, other=peer.user.id;
  const friend = '00000000-0000-4000-8000-000000000004';
  const business = '00000000-0000-4000-8000-000000000005';
  const store = '00000000-0000-4000-8000-000000000006';
  for (const account of [buyer,other,foreign.user.id]) assert.match(account,/^[a-f0-9-]{36}$/);
  pg(`insert into public.conversations(id,participant_ids,feature,business_id) values
    ('${group}',array['${buyer}','${other}']::uuid[],'group',null),
    ('${friend}',array['${buyer}','${other}']::uuid[],'friends',null),
    ('${store}',array['${other}']::uuid[],'goodies','${business}');
    insert into public.business_members values('${business}','${buyer}');
    insert into public.messages values
      ('00000000-0000-4000-8000-000000000010','${group}','${other}','synthetic group message',now()-interval '2 seconds',null),
      ('00000000-0000-4000-8000-000000000011','${friend}','${buyer}','synthetic friend message',now()-interval '2 seconds',now()),
      ('00000000-0000-4000-8000-000000000012','${store}','${other}','synthetic workspace message',now()-interval '2 seconds',null);
    insert into public.user_profile_visibility values ('${other}',false);`);
  return {
    buyer,other,friend,store, first:first.access_token,second:second.access_token,
    peer:peer.access_token,foreign:foreign.access_token,
  };
};
