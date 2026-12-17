const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { PGlite } = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const read = name => readFileSync(path.join(consumer, 'supabase/migrations', name), 'utf8');
const id = number => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');
const requestId = id(801), member = id(802), foreign = id(803), support = id(804), operations = id(805), merchant = id(806);
const requestMessage = 'Please review my data export request. Business reference: ' + merchant;

function definition(file, name, delimiter) {
  const sql = read(file);
  const start = sql.toLowerCase().indexOf(`create or replace function public.${name}(`);
  const body = sql.indexOf(delimiter, start);
  const end = sql.indexOf(delimiter + ';', body + delimiter.length);
  assert(start >= 0 && body > start && end > body);
  return sql.slice(start, end + delimiter.length + 1);
}

async function actor(db, user) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? '']);
  await db.exec(user ? 'set role authenticated' : 'set role anon');
}

test('the exact synthetic export intake remains member-owned and the Admin snapshot requires support permission', async () => {
  const db = await PGlite.create();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated;
      create table public.wantiss_admin_staff(user_id uuid, status text, role text, invited_at timestamptz, invitation_expires_at timestamptz);
      create table public.wantiss_admin_permission_grants(staff_user_id uuid, permission_key text, access_level text,
        expires_at timestamptz, revoked_at timestamptz);`);
    await db.exec(definition('20261117155800_goodies_admin_invitation_accepted_server_side.sql', 'wantiss_has_permission', '$body$'));
    await db.exec(read('20261012172018_add_settings_support_requests.sql'));
    await db.exec(read('20261029154939_goodies_support_ticket_staff_access.sql'));
    await db.exec(definition('20261101073830_business_application_business_link_and_verification_state.sql', 'wantiss_admin_dashboard_snapshot', '$function$'));
    await db.exec('revoke all on function public.wantiss_admin_dashboard_snapshot(text) from public,anon; grant execute on function public.wantiss_admin_dashboard_snapshot(text) to authenticated;');
    await db.query('insert into auth.users values ($1,now()),($2,now()),($3,now()),($4,now())', [member, foreign, support, operations]);
    await db.query("insert into public.wantiss_admin_staff(user_id,status,role) values ($1,'active','staff'),($2,'active','staff')", [support, operations]);
    await db.query("insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level) values ($1,'support','view'),($2,'operations','view')", [support, operations]);
    await actor(db, member);
    const insert = `insert into public.settings_support_requests(id,user_id,email,subject,message)
      values($1,$2,'synthetic@example.test','Business data export request',$3)
      returning id,user_id,subject,message`;
    const keys = [requestId, member, requestMessage];
    const [confirmed] = (await db.query(insert, keys)).rows;
    assert.deepEqual(confirmed, {id: requestId, user_id: member, subject: 'Business data export request', message: requestMessage});
    await assert.rejects(db.query(insert, keys), {code: '23505'});
    assert.deepEqual((await db.query(`select id,user_id,subject,message from public.settings_support_requests
      where id=$1 and user_id=$2`, [requestId, member])).rows, [confirmed]);
    const snapshot = "select public.wantiss_admin_dashboard_snapshot('support') as result";
    await assert.rejects(db.query(snapshot), { code: '42501' });
    await actor(db, foreign);
    assert.deepEqual((await db.query('select id from public.settings_support_requests where id=$1', [requestId])).rows, []);
    await assert.rejects(db.query(snapshot), { code: '42501' });
    await actor(db, operations);
    await assert.rejects(db.query(snapshot), { code: '42501' });
    await actor(db, null);
    await assert.rejects(db.query(snapshot), { code: '42501' });
    await actor(db, support);
    const [record] = (await db.query(snapshot)).rows[0].result.items;
    assert.deepEqual([record.id, record.user_id, record.subject, record.status, record.message],
      [requestId, member, 'Business data export request', 'open', requestMessage]);
    await db.exec('reset role');
    await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1', [support]);
    await actor(db, support);
    await assert.rejects(db.query(snapshot), { code: '42501' });
  } finally {
    await db.close();
  }
});
