const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {PGlite} = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');

const repo = path.resolve(process.env.HOME_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const read = relative => readFileSync(path.join(repo, 'supabase', relative), 'utf8');
const migration = file => read('migrations/' + file);
const id = number => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');
// Match Agent 4's sender, recipient, staff and Wallet fixture identities.
const buyer = id(401), foreign = id(402), supervisor = id(404), reviewer = id(405), wallet = id(411);

function definition(file, name, tag) {
  const sql = migration(file);
  const start = sql.toLowerCase().indexOf('create or replace function public.' + name + '(');
  const body = sql.indexOf(tag, start);
  const end = sql.indexOf(tag + ';', body + tag.length);
  assert(start >= 0 && body > start && end > body);
  return sql.slice(start, end + tag.length + 1);
}

async function actor(db, user) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? '']);
  await db.exec(user ? 'set role authenticated' : 'set role anon');
}

test('canonical Admin restriction rows and audit match Buyer Wallet access for the same synthetic owner', async () => {
  const db = await PGlite.create();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage; create schema private;
      create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated, anon;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text);
      create function storage.foldername(name text) returns text[] language sql as $$select string_to_array(name,'/')$$;
      create table public.wallets(id uuid primary key, user_id uuid not null, balance numeric not null);
    `);
    await db.exec(migration('20261024000600_wantiss_admin_cms_security_foundation.sql'));
    await db.exec(`alter table public.wantiss_admin_staff add column if not exists invited_at timestamptz,
      add column if not exists invitation_expires_at timestamptz`);
    await db.exec(migration('20261117155800_goodies_admin_invitation_accepted_server_side.sql'));
    await db.exec(migration('20261024112351_server_account_restrictions.sql'));
    await db.exec(migration('20261024112548_persist_account_restriction_edits.sql'));
    await db.exec(definition('20261101111833_goodies_merchant_restrictions.sql', 'wantiss_admin_apply_account_restriction', '$function$'));
    await db.exec(definition('20261106024100_goodies_admin_restriction_appeals.sql', 'wantiss_admin_lift_account_restriction', '$lift$'));
    await db.exec(read('operations/wallet_account_controls_candidate.sql'));

    for (const user of [buyer, foreign, supervisor, reviewer]) await db.query('insert into auth.users values ($1,now())', [user]);
    await db.query('insert into wallets values ($1,$2,100)', [wallet, buyer]);
    await db.query(`insert into wantiss_admin_staff(user_id,display_name,status,role)
      values ($1,'Synthetic reviewer','active','staff'),($2,'Synthetic supervisor','active','super_admin')`, [reviewer, supervisor]);
    await db.query(`insert into wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason)
      values ($1,'accounts.restrict','manage',$2,'Synthetic test grant')`, [reviewer, supervisor]);

    const impose = async (kind, until = null) => (await db.query(`select public.wantiss_admin_apply_wallet_restriction(
      $1,$2,'Synthetic policy reason','Synthetic evidence',$3) as ref`, [buyer, kind, until])).rows[0].ref;
    const receipt = (ref, user = buyer) => db.query(`select id,target_user_id,scope,kind,status,ends_at,notify_user
      from public.wantiss_admin_account_restrictions where id=$1 and target_user_id=$2 and scope='Wallet'`, [ref, user]);
    const access = async () => (await db.query('select public.get_my_wallet_access_status() as status')).rows[0].status;
    const release = ref => db.query("select public.wantiss_admin_lift_account_restriction($1,'Synthetic release')", [ref]);

    await actor(db, reviewer);
    await assert.rejects(impose('Ban'), {code: '42501'});
    const active = await impose('Suspension');
    const [receiptRow] = (await receipt(active)).rows;
    assert.deepEqual(receiptRow, {id: active, target_user_id: buyer, scope: 'Wallet',
      kind: 'Suspension', status: 'active', ends_at: null, notify_user: false});
    assert.deepEqual((await receipt(active, foreign)).rows, []);
    const extended = (await db.query("select now() + interval '2 days' as date")).rows[0].date;
    await db.query("select public.wantiss_admin_update_account_restriction($1,$2,'Synthetic review extended')", [active, extended]);
    assert.equal((await receipt(active)).rows[0].ends_at.toISOString(), extended.toISOString());

    await actor(db, buyer);
    assert.equal(await access(), 'under_review');
    assert.deepEqual((await receipt(active)).rows, []);
    await actor(db, foreign);
    assert.equal(await access(), 'active');
    assert.deepEqual((await receipt(active)).rows, []);
    await actor(db, reviewer);
    await release(active);
    assert.equal((await receipt(active)).rows[0].status, 'lifted');
    await actor(db, buyer);
    assert.equal(await access(), 'active');

    await actor(db, supervisor);
    const block = await impose('Ban');
    assert.equal((await receipt(block)).rows[0].kind, 'Ban');
    await actor(db, buyer);
    assert.equal(await access(), 'blocked');
    await actor(db, reviewer);
    await assert.rejects(release(block), {code: '42501'});
    await actor(db, supervisor);
    await release(block);
    await actor(db, buyer);
    assert.equal(await access(), 'active');

    await db.exec('reset role');
    const actions = await db.query(`select action from public.wantiss_admin_audit_log where resource_id=$1 order by action`, [active]);
    assert.deepEqual(actions.rows.map(row => row.action), [
      'account_restriction_applied', 'account_restriction_lifted', 'account_restriction_updated',
    ]);
    assert.equal((await db.query('select balance::int as value from wallets where id=$1', [wallet])).rows[0].value, 100);
  } finally {
    await db.close();
  }
});
