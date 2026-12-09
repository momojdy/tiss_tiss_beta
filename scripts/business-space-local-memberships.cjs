const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const compatibilityMigration = '202610100001_business_space_compatibility.sql';
const migrations = [
  '20261010101709_business_access_and_auth_hardening.sql',
  '20261010104513_separate_account_modes.sql',
  '20261023164527_goodies_scheduled_orders.sql',
  '20261023171154_scheduled_order_start_minutes.sql',
  '202610240002_business_info_fields.sql',
];
const storeLinkMigration = '20261029140929_goodies_store_chat_and_schedule_canonical.sql';
const readMigration = file => fs.readFileSync(path.join(root, 'supabase/migrations', file), 'utf8');

function buildSchema({ browser = false } = {}) {
  const compatibility = readMigration(compatibilityMigration);
  function compatibilitySection(start, end) {
    const first = compatibility.indexOf(start);
    const last = compatibility.indexOf(end);
    assert.ok(first >= 0 && last > first, 'Reconcile the compatibility migration excerpts');
    return compatibility.slice(first, last);
  }
  // Use the later hardening policies for membership reads. Replaying the
  // historical owner-management policy alongside them causes RLS recursion.
  const membershipTables = compatibilitySection('create table if not exists public.businesses', 'create table if not exists public.business_features');
  const businessActivity = compatibilitySection('create table if not exists public.business_activity', 'create table if not exists public.listings');
  const createBusiness = compatibilitySection('create or replace function public.create_business', 'create or replace function public.dashboard_summary');
  const storeLink = readMigration(storeLinkMigration).match(/alter table public\.businesses\s+add column if not exists goodies_store_id text;/);
  assert.ok(storeLink, 'Reconcile the membership projection with the tracked store link migration');

  // GoTrue owns auth.users. Supply only the shared profile prerequisites and
  // the legacy vendor_id column recorded by the repository's captured schema.
  const prerequisites = `
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    grant usage on schema auth to anon, authenticated, service_role;
    create or replace function auth.uid() returns uuid language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid
    $$;
    create table public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      email text, role text, full_name text, business_name text,
      preferred_currency text not null default 'USD', phone_number text, avatar_url text
    );
  `;
  const bindings = `
    alter table public.businesses add column vendor_id text;
    alter table public.business_activity enable row level security;
    create trigger on_auth_user_created after insert on auth.users
      for each row execute function public.handle_new_user();
  `;
  const browserReads = browser ? [
    compatibilitySection('create table if not exists public.business_features', 'create table if not exists public.business_activity'),
    compatibilitySection('create table if not exists public.listings', 'create table if not exists public.feature_orders'),
    ...['goodies_products', 'goodies_builder_configs'].map(table => {
      const capture = fs.readFileSync(path.join(root, 'supabase/functions/goodies-tests/fixtures/goodies-core.sql'), 'utf8');
      const ddl = capture.split('\n').find(line => line.startsWith(`create table public."${table}"(`));
      assert.ok(ddl, `Reconcile the captured ${table} definition`);
      return ddl;
    }),
    // Empty, read-only prerequisites for the host's roster and workspace header.
    // Financial RPCs, CMS and Realtime are outside this verification.
    `
      create table public.goodies_courier_roster (courier_id uuid primary key, is_approved boolean);
      create table public.notifications (user_id uuid, feature_name text, metadata jsonb, read boolean);
      create table public.conversations (business_id uuid, unread_business integer, feature text);
      create table public.payout_methods (business_id uuid, created_at timestamptz, status text, last4 text);
      create table public.payout_rules (sort integer);
      create table public.goodies_store_schedules (business_id uuid, is_live boolean);
      alter table public.listings add column photos text[] not null default '{}';
      alter table public.profiles enable row level security;
      create policy census_profile_read on public.profiles for select to authenticated using (id = auth.uid());
      alter table public.goodies_courier_roster enable row level security;
      create policy census_courier_read on public.goodies_courier_roster for select to authenticated using (courier_id = auth.uid());
      alter table public.notifications enable row level security;
      create policy census_notification_read on public.notifications for select to authenticated using (user_id = auth.uid());
      grant select on public.profiles, public.goodies_courier_roster, public.notifications to authenticated;
      grant select on public.business_features, public.listings, public.conversations, public.payout_methods, public.payout_rules,
        public.goodies_products, public.goodies_builder_configs, public.goodies_store_schedules to authenticated;
    `,
    ...['business_features', 'listings', 'conversations', 'payout_methods', 'goodies_products', 'goodies_builder_configs', 'goodies_store_schedules'].map(table => `
      alter table public.${table} enable row level security;
      create policy census_business_read on public.${table} for select to authenticated using (
        business_id in (select business_id from public.business_members where user_id = auth.uid())
      );
    `),
  ] : [];
  return {
    bootstrap: [prerequisites, membershipTables, businessActivity, ...migrations.map(readMigration), createBusiness, storeLink[0], bindings, ...browserReads].join('\n'),
    migrations,
    excerpts: [compatibilityMigration, storeLinkMigration],
  };
}

async function verifyMemberships({ actors, anonymous, pg, scenario, report }) {
  const screen = fs.readFileSync(path.join(root, 'src/screens/businessSpace/BusinessSpaceScreen.tsx'), 'utf8');
  const columns = screen.match(/const BIZ_COLS = '([^']+)';/)?.[1];
  assert.ok(columns, 'Read the Business Space gate projection from its source');
  const projection = `role,businesses(${columns})`;
  const membership = (actor, userId = actor.id) => actor.sdk.from('business_members').select(projection).eq('user_id', userId);
  const create = (actor, name) => actor.sdk.rpc('create_business', { p_name: name });
  const data = result => {
    assert.equal(result.error, null, result.error?.message);
    return result.data;
  };
  const { owner, foreignOwner, eligibleEmpty, businessSignup } = actors;
  const actorId = actor => {
    assert.match(actor.id, /^[a-f0-9-]{36}$/i);
    return `'${actor.id}'::uuid`;
  };
  const vendorIds = [owner, foreignOwner, eligibleEmpty].map(actorId);
  assert.equal(pg(`with promoted as (
    update public.profiles set role = 'vendor' where id in (${vendorIds.join(', ')}) returning id
  ) select count(*) from promoted`), '3', 'Only the trusted local fixture grants the vendor profile role');
  const ownerName = 'Local Owned Workspace', foreignName = 'Local Foreign Workspace';
  const ownerBusiness = data(await create(owner, ownerName));
  const foreignBusiness = data(await create(foreignOwner, foreignName));
  assert.notEqual(ownerBusiness, foreignBusiness);

  await scenario('Owned membership returns one owner row with the app’s business projection', async () => {
    const rows = data(await membership(owner));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].role, 'owner');
    assert.equal(rows[0].businesses.id, ownerBusiness);
    assert.equal(rows[0].businesses.name, ownerName);
    assert.deepEqual(Object.keys(rows[0].businesses).sort(), columns.split(',').sort());
  });

  await scenario('Foreign membership and business are excluded by RLS even without the app’s filter', async () => {
    assert.deepEqual(data(await membership(owner, foreignOwner.id)), []);
    const visible = data(await owner.sdk.from('business_members').select(projection));
    assert.deepEqual(visible.map(row => row.businesses.id), [ownerBusiness]);
    assert.deepEqual(data(await owner.sdk.from('businesses').select('id').eq('id', foreignBusiness)), []);
    assert.deepEqual(data(await membership(foreignOwner, owner.id)), []);
  });

  await scenario('An authorized vendor with confirmed empty membership creates one workspace and owner row', async () => {
    assert.deepEqual(data(await eligibleEmpty.sdk.rpc('get_my_account_modes')), { buyer: false, business: true });
    assert.deepEqual(data(await membership(eligibleEmpty)), []);
    const counts = () => pg('select (select count(*) from public.businesses), (select count(*) from public.business_members), (select count(*) from public.business_activity)');
    const before = counts().split('|').map(Number);
    const businessId = data(await create(eligibleEmpty, 'Local First Workspace'));
    assert.deepEqual(counts().split('|').map(Number), before.map(count => count + 1));
    const rows = data(await membership(eligibleEmpty));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].role, 'owner');
    assert.equal(rows[0].businesses.id, businessId);
    assert.equal(rows[0].businesses.name, 'Local First Workspace');
    assert.deepEqual(data(await membership(owner, eligibleEmpty.id)), []);
  });

  await scenario('Business signup mode alone cannot turn empty membership into a workspace', async () => {
    assert.deepEqual(data(await businessSignup.sdk.rpc('get_my_account_modes')), { buyer: false, business: true });
    assert.deepEqual(data(await membership(businessSignup)), []);
    assert.equal(pg(`select role from public.profiles where id = ${actorId(businessSignup)}`), 'buyer');
    const before = pg('select count(*) from public.businesses');
    const denied = await create(businessSignup, 'Unauthorized Workspace');
    assert.equal(denied.error?.code, 'P0001');
    assert.match(denied.error.message, /A vendor account is required/);
    assert.equal(pg('select count(*) from public.businesses'), before);
    assert.deepEqual(data(await membership(businessSignup)), []);
    report.businessSignupBoundary = 'A fresh Business-mode account retains the default buyer profile and cannot call create_business without an authorized vendor profile.';
  });

  await scenario('Anonymous sessions cannot read memberships or create businesses', async () => {
    assert.ok((await anonymous.from('business_members').select(projection)).error);
    assert.ok((await anonymous.rpc('create_business', { p_name: 'Anonymous Workspace' })).error);
  });

  return { ownerName, foreignName, ownerBusiness, foreignBusiness };
}

module.exports = { buildSchema, verifyMemberships };
