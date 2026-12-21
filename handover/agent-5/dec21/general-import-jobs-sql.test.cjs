const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { PGlite } = require(process.env.WANTISS_PGLITE_MODULE || '@electric-sql/pglite');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const readMigration = (root, file) => readFileSync(path.join(root, 'supabase/migrations', file), 'utf8');
function trackedRoutine(sql, name) {
  const signature = 'function ' + name + '(';
  const start = sql.lastIndexOf('create ', sql.indexOf(signature));
  const end = sql.indexOf('$$;', sql.indexOf(signature));
  assert(start >= 0 && end > start, name);
  return sql.slice(start, end + 3);
}

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [business, job, merchant, foreign, staff, reservation] = [601, 611, 621, 622, 623, 624].map(id);
const value = async (db, query, params = []) => (await db.query(query, params)).rows[0].result;
const actor = (db, uid) => db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);

test('A5-GENERAL-JOB-06 tracked merchant and Admin routines read the same running job and retained reservation', async () => {
  const db = await PGlite.create();
  try {
    await db.exec(`
      create role authenticated;
      create schema auth;
      create schema wantiss_import_private;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table public.businesses (id uuid primary key, name text, verification text);
      create table public.business_members (business_id uuid, user_id uuid, role text);
      create table public.wantiss_admin_account_restrictions (target_user_id uuid, status text, starts_at timestamptz, ends_at timestamptz, scope text);
      create table public.fixture_staff (user_id uuid, key text, level text);
      create function public.wantiss_has_permission(p_key text, p_level text) returns boolean
        language sql stable security definer set search_path='' as
        $$select exists(select 1 from public.fixture_staff where user_id=auth.uid() and key=p_key and level=p_level)$$;
      create table wantiss_import_private.settings (singleton boolean primary key);
      create table wantiss_import_private.reservations (id uuid primary key, cost_cap_microusd bigint, actual_cost_microusd bigint, state text);
      create table wantiss_import_private.jobs (id uuid primary key, business_id uuid, platform text, source_product_id text,
        destination_feature text, refresh_draft_id uuid, state text, cache_hit boolean, cancellation_requested boolean,
        error_code text, created_at timestamptz, updated_at timestamptz, next_action_at timestamptz, attempt_no int, reservation_id uuid);
      create table wantiss_import_private.attempts (job_id uuid, actual_cost_microusd bigint);
      create function wantiss_import_private.settle(uuid, int, int, bigint) returns void language plpgsql as
        $$begin raise exception 'Fixture cannot settle costs'; end$$;
      revoke all on schema auth, wantiss_import_private from public, authenticated;
      grant usage on schema public to authenticated;
    `);
    const foundation = readMigration(admin, '20261217101239_wantiss_product_import_phase1_foundation.sql');
    const permissions = readMigration(admin, '20261217103003_wantiss_general_import_phase2_admin.sql');
    const jobs = readMigration(admin, '20261217104743_wantiss_product_import_phase3_jobs.sql');
    const refresh = readMigration(consumer, '20261217152642_wantiss_general_refresh_saved_cart_republication.sql');
    for (const [source, name] of [
      [foundation, 'wantiss_import_private.account_allowed'],
      [foundation, 'wantiss_import_private.member_allowed'],
      [permissions, 'wantiss_import_private.require_admin'],
      [refresh, 'wantiss_import_private.job_view'],
      [jobs, 'public.wantiss_import_list_jobs'],
      [jobs, 'public.wantiss_import_cancel_job'],
      [jobs, 'public.wantiss_import_admin_jobs'],
    ]) await db.exec(trackedRoutine(source, name));

    await db.exec(`
      revoke execute on function public.wantiss_import_list_jobs(uuid,integer,integer),
        public.wantiss_import_cancel_job(uuid,uuid), public.wantiss_import_admin_jobs(integer,integer) from public;
      grant execute on function public.wantiss_import_list_jobs(uuid,integer,integer),
        public.wantiss_import_cancel_job(uuid,uuid), public.wantiss_import_admin_jobs(integer,integer) to authenticated;
      insert into auth.users values ('${merchant}'), ('${foreign}'), ('${staff}');
      insert into public.businesses values ('${business}', 'Synthetic merchant', 'verified');
      insert into public.business_members values ('${business}', '${merchant}', 'owner');
      insert into public.fixture_staff values ('${staff}', 'importer.provider.manage', 'view');
      insert into wantiss_import_private.settings values (true);
      insert into wantiss_import_private.reservations values ('${reservation}', 100, null, 'reserved');
      insert into wantiss_import_private.jobs values ('${job}', '${business}', 'taobao', '123456',
        'general', null, 'running', false, false, null, now(), now(), now(), 1, '${reservation}');
      set role authenticated;
    `);
    const own = () => value(db, 'select public.wantiss_import_list_jobs($1) result', [business]);
    const monitor = () => value(db, 'select public.wantiss_import_admin_jobs() result');
    await actor(db, merchant);
    assert.equal((await own())[0].id, job);
    await assert.rejects(monitor(), { code: '42501' });
    const receipt = await value(db, 'select public.wantiss_import_cancel_job($1,$2) result', [business, job]);
    assert.equal(receipt.id, job);
    assert.equal(receipt.state, 'running');
    assert.equal(receipt.cancellation_requested, true);
    assert.deepEqual((await own())[0], receipt);
    await actor(db, foreign);
    await assert.rejects(own(), { code: '42501' });
    await assert.rejects(value(db, 'select public.wantiss_import_cancel_job($1,$2) result', [business, job]), { code: '42501' });
    await actor(db, staff);
    const row = (await monitor())[0];
    assert.equal(row.id, receipt.id);
    assert.equal(row.business_id, business);
    assert.equal(row.cancellation_requested, true);
    assert.equal(row.reservation_state, 'reserved');
    assert.equal(row.actual_cost_microusd, null);
  } finally {
    await db.close();
  }
});
