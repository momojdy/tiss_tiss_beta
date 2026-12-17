const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { PGlite } = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const migration = file => readFileSync(path.join(consumer, 'supabase/migrations', file), 'utf8');
const owner = '10000000-0000-4000-8000-000000000061';
const other = '10000000-0000-4000-8000-000000000062';
const manager = '10000000-0000-4000-8000-000000000063';

function section(source, from, through) {
  const start = source.indexOf(from);
  const end = source.indexOf(through, start + from.length);
  assert(start >= 0 && end > start, from);
  return source.slice(start, end + through.length);
}

test('tracked staff-grant policy permits owner reads and keeps ordinary staff and anonymous access scoped', async t => {
  const db = await PGlite.create();
  try {
    const foundation = migration('20261024000600_wantiss_admin_cms_security_foundation.sql');
    const permissions = migration('20261117155800_goodies_admin_invitation_accepted_server_side.sql');
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable
        as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      insert into auth.users values ('${owner}',now()), ('${other}',now()), ('${manager}',now());
    `);
    await db.exec(section(foundation, 'create table if not exists public.wantiss_admin_staff (', 'where revoked_at is null;'));
    await db.exec('alter table public.wantiss_admin_staff add column invited_at timestamptz, add column invitation_expires_at timestamptz;');
    await db.exec(section(permissions, 'create or replace function public.wantiss_has_permission(', '$body$;'));
    await db.exec([
      'alter table public.wantiss_admin_permission_grants enable row level security;',
      section(foundation, 'create policy wantiss_admin_grants_select', "or public.wantiss_has_permission('staff.manage', 'manage'));"),
      'revoke all on public.wantiss_admin_permission_grants from anon, authenticated;',
      'grant select on public.wantiss_admin_staff, public.wantiss_admin_permission_grants to authenticated;',
    ].join('\n'));
    await db.exec(`
      insert into public.wantiss_admin_staff(user_id,display_name,role) values
        ('${owner}','Fixture owner','staff'), ('${other}','Fixture peer','staff'), ('${manager}','Fixture administrator','super_admin');
      insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason) values
        ('${owner}','finance.view','view','${manager}','Fixture owner grant'),
        ('${other}','content.manage','edit','${manager}','Fixture peer grant'),
        ('${manager}','staff.manage','manage','${manager}','Fixture administrator grant');
    `);
    async function actor(id) {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
      await db.exec(id ? 'set role authenticated' : 'set role anon');
    }
    const grants = async () => (await db.query(
      'select staff_user_id,permission_key from public.wantiss_admin_permission_grants order by staff_user_id',
    )).rows;

    await t.test('each ordinary staff actor sees their own exact row', async () => {
      await actor(owner);
      assert.deepEqual(await grants(), [{ staff_user_id: owner, permission_key: 'finance.view' }]);
      assert.deepEqual((await db.query('select id from public.wantiss_admin_permission_grants where staff_user_id=$1', [other])).rows, []);
      await actor(other);
      assert.deepEqual(await grants(), [{ staff_user_id: other, permission_key: 'content.manage' }]);
    });

    await t.test('the existing administrator directory can read all grants and explicitly select its own row', async () => {
      await actor(manager);
      assert.equal((await grants()).length, 3);
      assert.deepEqual((await db.query('select staff_user_id,permission_key from public.wantiss_admin_permission_grants where staff_user_id=$1', [manager])).rows,
        [{ staff_user_id: manager, permission_key: 'staff.manage' }]);
    });

    await t.test('anonymous reads and direct ordinary-staff mutations are denied', async () => {
      await actor(null);
      await assert.rejects(grants(), { code: '42501' });
      await actor(owner);
      await assert.rejects(db.query("update public.wantiss_admin_permission_grants set reason = 'Synthetic change' where staff_user_id=$1", [owner]),
        { code: '42501' });
    });
  } finally {
    await db.close();
  }
});
