const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const compatibilityMigration = '202610100001_business_space_compatibility.sql';
const membershipPolicyMigration = '20261210173000_retire_superseded_business_members_policy.sql';
const migrations = [
  '20261010101709_business_access_and_auth_hardening.sql',
  '20261010104513_separate_account_modes.sql',
  '20261023164527_goodies_scheduled_orders.sql',
  '20261023171154_scheduled_order_start_minutes.sql',
  '202610240002_business_info_fields.sql',
];
const storeLinkMigration = '20261029140929_goodies_store_chat_and_schedule_canonical.sql';
const storePublication = '20261101065111_goodies_self_service_restaurant_publication.sql';
const storeNaming = '20261102210000_goodies_store_public_name_and_thumbnail.sql';
const vendorPreferencesMigration = '20261106081225_goodies_reviews_preferences_and_store_link.sql';
const accountRestrictions = '20261024112351_server_account_restrictions.sql';
const merchantRestrictions = '20261101111833_goodies_merchant_restrictions.sql';
const goodiesStaff = '20261118033451_goodies_scoped_staff_permissions.sql';
const ingredientWorkflow = '20261031120000_goodies_ingredient_request_workflow.sql';
const vendorRequestContracts = '20261118033204_goodies_vendor_builder_and_request_contracts.sql';
const storeProjectionMigrations = [
  '20261024140000_goodies_catalog.sql',
  '20261031190000_goodies_geoapify_delivery_pricing_foundation.sql',
  '20261031200000_goodies_courier_dispatch_live_tracking_and_cod_policy.sql',
  '20261102100000_goodies_merchant_self_service_and_ingredient_notifications.sql',
  '20261102180000_goodies_schedule_minimum_clock_time.sql',
  '20261102195000_goodies_schedule_timezone_and_server_minimum_time.sql',
  '20261103130947_goodies_stable_public_assets_and_store_geocoding.sql',
];
const staffFoundation = '20261024000600_wantiss_admin_cms_security_foundation.sql';
const invitePermission = '20261117155800_goodies_admin_invitation_accepted_server_side.sql';
const applicationMigrations = [
  '20261025114226_persist_final_business_application_rejection.sql',
  '20261025124925_require_verified_business_application_documents.sql',
  '20261101073830_business_application_business_link_and_verification_state.sql',
  '20261101074344_business_application_active_scope_per_business.sql',
  '20261101075109_business_application_review_states.sql',
  '20261101075247_business_application_document_state_consistency.sql',
  '20261101160000_allow_business_application_resubmission.sql',
  '20261101162000_prevent_final_rejection_application_bypass.sql',
  '20261209113000_require_approval_for_first_business_workspace.sql',
];
const readMigration = file => fs.readFileSync(path.join(root, 'supabase/migrations', file), 'utf8');

function buildSchema({ browser = false, storage = false } = {}) {
  const compatibility = readMigration(compatibilityMigration);
  function section(source, start, end) {
    const first = source.indexOf(start);
    const last = end ? source.indexOf(end, first + start.length) : source.length;
    assert.ok(first >= 0 && last > first, `Reconcile the migration excerpt beginning ${start}`);
    return source.slice(first, last);
  }
  const compatibilitySection = (start, end) => section(compatibility, start, end);
  // Use the later hardening policies for membership reads. Replaying the
  // historical owner-management policy alongside them causes RLS recursion.
  const membershipTables = compatibilitySection('create table if not exists public.businesses', 'create table if not exists public.business_features');
  const businessActivity = compatibilitySection('create table if not exists public.business_activity', 'create table if not exists public.listings');
  const createBusiness = compatibilitySection('create or replace function public.create_business', 'create or replace function public.dashboard_summary');
  const storeLink = readMigration(storeLinkMigration).match(/alter table public\.businesses\s+add column if not exists goodies_store_id text;/);
  assert.ok(storeLink, 'Reconcile the membership projection with the tracked store link migration');
  const catalogueOnboardingMigration = '20261217203133_wantiss_general_goodies_catalogue_onboarding.sql';
  const catalogueOnboardingColumn = readMigration(catalogueOnboardingMigration)
    .match(/alter table public\.businesses\s+add column catalogue_onboarding boolean not null default false;/);
  assert.ok(catalogueOnboardingColumn, 'Use the tracked catalogue onboarding column in the Business Space projection');

  // GoTrue owns auth.users. Supply only the shared profile prerequisites and
  // the legacy vendor_id column recorded by the repository's captured schema.
  const storagePrerequisites = `
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    grant usage on schema auth to anon, authenticated, service_role;
    create schema extensions;
  `;
  const prerequisites = `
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
  const staff = readMigration(staffFoundation);
  const applicationPrerequisites = [
    section(staff, 'create table if not exists public.wantiss_admin_staff', 'create table if not exists public.wantiss_cms_content'),
    section(staff, 'create table if not exists public.wantiss_admin_audit_log', 'create index if not exists wantiss_admin_audit_resource_time_idx'),
    `alter table public.wantiss_admin_staff add column invited_at timestamptz, add column invitation_expires_at timestamptz;
     create table public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid, vendor_id text, title text, body text, notification_type text, feature_name text, destination text, metadata jsonb, read boolean default false, created_at timestamptz not null default now());`,
    section(readMigration(invitePermission), 'create or replace function public.wantiss_has_permission'),
    storage ? `grant usage on schema storage to anon, authenticated, service_role;` : `
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text);
      alter table storage.objects enable row level security;
    `,
  ];
  const capturedSchema = browser ? fs.readFileSync(path.join(root, 'supabase/functions/goodies-tests/fixtures/goodies-core.sql'), 'utf8') : '';
  const chatSchema = browser ? readMigration(storeLinkMigration) : '';
  const accountSettings = browser ? readMigration('20261012171655_complete_me_settings_storage_and_security.sql') : '';
  const vendorPreferences = browser ? readMigration(vendorPreferencesMigration) : '';
  const capturedLines = capturedSchema.split('\n');
  const scheduleReadPolicy = capturedSchema.match(/create policy "Business members can view their Goodies schedules"[^;]+;/)?.[0];
  const builderReadPolicy = capturedSchema.match(/create policy "Live Goodies builders are readable"[^;]+;/)?.[0];
  if (browser) assert.ok(scheduleReadPolicy && builderReadPolicy, 'Use the captured Goodies schedule and builder read policies');
  const browserReads = browser ? [
    compatibilitySection('create table if not exists public.business_features', 'create table if not exists public.business_activity'),
    compatibilitySection('create table if not exists public.listings', 'create table if not exists public.feature_orders'),
    section(accountSettings, 'create table if not exists public.user_settings', 'create table if not exists public.user_addresses'),
    section(vendorPreferences, 'create or replace function public.goodies_set_vendor_notification_preferences', '-- Promotions remain server-managed.'),
    section(chatSchema, 'create table if not exists public.goodies_store_schedules', 'alter table public.goodies_store_schedules enable row level security;'),
    section(readMigration(storeNaming), 'alter table public.goodies_store_schedules', 'create or replace function public.goodies_save_store_setup'),
    ...storeProjectionMigrations.map(file => {
      const alter = readMigration(file).match(/alter table public\.goodies_store_schedules\s+add column[^;]+;/)?.[0];
      assert.ok(alter, `Reconcile the Goodies store projection in ${file}`);
      return alter;
    }),
    section(readMigration(storePublication), 'create or replace function public.goodies_sync_store_from_business', 'create or replace function public.goodies_admin_set_merchant_status'),
    section(vendorPreferences, 'create or replace function public.update_my_business_info', '\ncommit;'),
    ...['goodies_products', 'goodies_builder_configs', 'goodies_orders', 'goodies_ingredient_requests', 'goodies_ingredient_rules', 'conversations', 'messages'].map(table => {
      const ddl = capturedLines.find(line => line.startsWith(`create table public."${table}"(`));
      assert.ok(ddl, `Reconcile the captured ${table} definition`);
      return ddl;
    }),
    ...capturedLines.filter(line => line.startsWith('alter table public."goodies_orders" alter column ')),
    'alter table public.goodies_orders add primary key (id); create schema if not exists private;',
    section(readMigration(accountRestrictions), 'create table if not exists public.wantiss_admin_account_restrictions', 'create or replace function public.wantiss_admin_apply_account_restriction'),
    section(readMigration(merchantRestrictions), 'create or replace function private.goodies_merchant_can_operate', 'create or replace function public.goodies_save_store_setup'),
    section(readMigration(goodiesStaff), 'create function private.goodies_has_staff_permission', 'do $read_permissions$'),
    section(vendorPreferences, 'create table if not exists public.goodies_order_reviews', 'create or replace function public.goodies_submit_order_review'),
    section(readMigration(vendorRequestContracts), 'create function public.goodies_list_ingredient_requests_page', '-- The operational queue filters waiting requests'),
    section(readMigration(ingredientWorkflow), 'create or replace function public.goodies_get_ingredient_rules', '-- Admin: list requests with photos.'),
    'revoke all on function public.goodies_get_ingredient_rules() from public, anon; grant execute on function public.goodies_get_ingredient_rules() to authenticated;',
    // Supporting read fixtures for the workspace header and linked private schedule.
    // Finance, public storefront admission, CMS and Realtime are out of scope.
    `
      create table public.goodies_courier_roster (courier_id uuid primary key, is_approved boolean);
      create table public.payout_methods (business_id uuid, created_at timestamptz, status text, last4 text);
      create table public.payout_rules (sort integer);
      alter table public.listings add column photos text[] not null default '{}';
      alter table public.profiles enable row level security;
      alter table public.conversations enable row level security;
      alter table public.messages enable row level security;
      create policy census_profile_read on public.profiles for select to authenticated using (id = auth.uid());
      alter table public.goodies_courier_roster enable row level security;
      create policy census_courier_read on public.goodies_courier_roster for select to authenticated using (courier_id = auth.uid());
      alter table public.notifications enable row level security;
      create policy census_notification_read on public.notifications for select to authenticated using (user_id = auth.uid());
      create policy census_notification_mark_read on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
      grant select on public.profiles, public.goodies_courier_roster, public.notifications to authenticated;
      grant update (read) on public.notifications to authenticated;
      grant select on public.user_settings to authenticated;
      grant select on public.business_features, public.listings, public.conversations, public.messages, public.payout_methods, public.payout_rules,
        public.goodies_products, public.goodies_builder_configs, public.goodies_store_schedules to authenticated;
    `,
    section(chatSchema, 'create policy "Conversation participants and business members can read conversations"', 'drop policy if exists "Users can create conversations they participate in"'),
    section(chatSchema, 'create policy "Conversation participants and business members can read messages"', 'drop policy if exists "Participants can send messages"'),
    'alter table public.goodies_store_schedules enable row level security;',
    scheduleReadPolicy,
    'alter table public.goodies_builder_configs enable row level security;',
    builderReadPolicy,
    ...['business_features', 'listings', 'payout_methods', 'goodies_products'].map(table => `
      alter table public.${table} enable row level security;
      create policy census_business_read on public.${table} for select to authenticated using (
        business_id in (select business_id from public.business_members where user_id = auth.uid())
      );
    `),
  ] : [];
  return {
    bootstrap: [storage ? '' : storagePrerequisites, prerequisites, membershipTables, businessActivity, ...migrations.map(readMigration), createBusiness, storeLink[0], catalogueOnboardingColumn[0], bindings, ...applicationPrerequisites, ...applicationMigrations.map(readMigration), ...browserReads].join('\n'),
    storagePrerequisites,
    migrations: [...migrations, ...applicationMigrations],
    excerpts: [compatibilityMigration, storeLinkMigration, catalogueOnboardingMigration, staffFoundation, invitePermission,
      ...(browser ? [storePublication, storeNaming, vendorPreferencesMigration, accountRestrictions, merchantRestrictions, goodiesStaff, ingredientWorkflow, vendorRequestContracts, ...storeProjectionMigrations] : [])],
  };
}

async function verifyMemberships({ actors, anonymous, pg, scenario, storage }) {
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
  const { owner, foreignOwner, eligibleEmpty, businessSignup, reviewer } = actors;
  const actorId = actor => {
    assert.match(actor.id, /^[a-f0-9-]{36}$/i);
    return `'${actor.id}'::uuid`;
  };
  const vendorIds = [owner, foreignOwner, eligibleEmpty].map(actorId);
  assert.equal(pg(`with promoted as (
    update public.profiles set role = 'vendor' where id in (${vendorIds.join(', ')}) returning id
  ) select count(*) from promoted`), '3', 'Only the trusted local fixture grants the vendor profile role');
  pg(`
    insert into public.wantiss_admin_staff(user_id, display_name) values (${actorId(reviewer)}, 'Local Operations Reviewer');
    insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason)
    values (${actorId(reviewer)}, 'operations', 'edit', ${actorId(reviewer)}, 'Local reviewer permission');
  `);
  const seedBusiness = (actor, name) => pg(`
    with business as (
      insert into public.businesses(name, owner_user_id) values ('${name}', ${actorId(actor)}) returning id
    )
    insert into public.business_members(business_id, user_id, role)
    select id, ${actorId(actor)}, 'owner' from business returning business_id;
  `);
  const ownerName = 'Local Owned Workspace', foreignName = 'Local Foreign Workspace';
  const ownerBusiness = seedBusiness(owner, ownerName);
  const foreignBusiness = seedBusiness(foreignOwner, foreignName);
  assert.notEqual(ownerBusiness, foreignBusiness);

  await scenario('A transactional upgrade removes the superseded membership policy and preserves client read-only grants', async () => {
    const legacy = readMigration(compatibilityMigration).match(/create policy business_members_owner_manage[\s\S]*?;(?=\s*\n\s*drop policy)/)?.[0];
    assert.ok(legacy, 'Load the actual historical owner management policy');
    pg(legacy);
    assert.equal((await membership(owner)).error?.code, '42P17');
    const migration = readMigration(membershipPolicyMigration);
    pg(`begin; ${migration} rollback;`);
    assert.equal((await membership(owner)).error?.code, '42P17');
    pg(migration);
    pg(migration);
    assert.equal(data(await membership(owner))[0]?.businesses.id, ownerBusiness);
    assert.deepEqual(data(await membership(owner, foreignOwner.id)), []);
    assert.deepEqual(data(await membership(eligibleEmpty)), []);
    assert.equal((await owner.sdk.from('business_members').insert({
      business_id: ownerBusiness, user_id: eligibleEmpty.id, role: 'owner',
    })).error?.code, '42501');
  });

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

  await scenario('A legacy vendor without access needs approval and an existing vendor can still add a business', async () => {
    assert.deepEqual(data(await eligibleEmpty.sdk.rpc('get_my_account_modes')), { buyer: false, business: true });
    assert.deepEqual(data(await membership(eligibleEmpty)), []);
    const counts = () => pg('select (select count(*) from public.businesses) as businesses, (select count(*) from public.business_members) as members, (select count(*) from public.business_activity) as activity');
    const before = counts().split('|').map(Number);
    assert.equal((await create(eligibleEmpty, 'Local First Workspace')).error?.code, '42501');
    assert.deepEqual(counts().split('|').map(Number), before);
    seedBusiness(eligibleEmpty, 'Local Existing Workspace');
    const businessId = data(await create(eligibleEmpty, 'Local Additional Workspace'));
    assert.deepEqual(counts().split('|').map(Number), [before[0] + 2, before[1] + 2, before[2] + 1]);
    const rows = data(await membership(eligibleEmpty));
    assert.equal(rows.length, 2);
    const added = rows.find(row => row.businesses.id === businessId);
    assert.equal(added?.role, 'owner');
    assert.equal(added?.businesses.name, 'Local Additional Workspace');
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
  });

  await scenario('Only staff approval of the reviewed application creates the first workspace', async () => {
    const name = 'Local application for ' + 'a'.repeat(120);
    const application = data(await businessSignup.sdk.rpc('submit_business_application', { p_business_name: name }));
    assert.equal(application.status, 'pending');
    assert.equal(data(await businessSignup.sdk.rpc('submit_business_application', { p_business_name: name })).id, application.id);
    assert.deepEqual(data(await owner.sdk.from('business_applications').select('id').eq('id', application.id)), []);
    const review = (actor, status, reviewNote = '') => actor.sdk.rpc('wantiss_admin_review_business_application', {
      p_application_id: application.id, p_status: status, p_review_note: reviewNote, p_final_rejection: false,
    });
    assert.equal((await review(businessSignup, 'approved')).error?.code, '42501');
    assert.equal((await review(reviewer, 'approved')).error?.code, 'P0001');
    assert.deepEqual(data(await membership(businessSignup)), []);
    data(await review(reviewer, 'in_review'));
    data(await review(reviewer, 'needs_info', 'Add your required documents.'));
    assert.equal((await businessSignup.sdk.rpc('resubmit_business_application', { p_application_id: application.id })).error?.code, 'P0001');

    const docs = [];
    for (const type of ['business_licence', 'tax_id', 'owner_id']) {
      const filePath = `${application.id}/${type}/synthetic.pdf`;
      if (storage) {
        const bucket = 'business-application-documents';
        const bytes = Buffer.from('%PDF-1.4\n% Synthetic local test document\n%%EOF');
        assert.ok((await owner.sdk.storage.from(bucket).upload(filePath, bytes, { contentType: 'application/pdf' })).error);
        data(await businessSignup.sdk.storage.from(bucket).upload(filePath, bytes, { contentType: 'application/pdf' }));
        assert.ok((await owner.sdk.storage.from(bucket).download(filePath)).error);
        assert.deepEqual(Buffer.from(await data(await reviewer.sdk.storage.from(bucket).download(filePath)).arrayBuffer()), bytes);
      }
      docs.push(data(await businessSignup.sdk.rpc('submit_business_application_document', {
        p_application_id: application.id, p_document_type: type, p_storage_path: filePath,
      })));
    }
    assert.equal(data(await businessSignup.sdk.rpc('resubmit_business_application', { p_application_id: application.id })).status, 'pending');
    assert.equal((await review(reviewer, 'approved')).error?.code, 'P0001');
    for (const documentId of docs) data(await reviewer.sdk.rpc('wantiss_admin_set_application_document_status', { p_document_id: documentId, p_status: 'verified' }));
    assert.deepEqual(data(await membership(businessSignup)), []);
    data(await review(reviewer, 'approved'));
    const rows = data(await membership(businessSignup));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].role, 'owner');
    assert.equal(rows[0].businesses.name, name);
    assert.equal(rows[0].businesses.verification, 'verified');
    assert.equal(rows[0].businesses.is_live, false);
    data(await review(reviewer, 'approved'));
    assert.deepEqual(data(await membership(businessSignup)), rows);
    const stored = data(await businessSignup.sdk.from('business_applications').select('status,business_id').eq('id', application.id).single());
    assert.deepEqual(stored, { status: 'approved', business_id: rows[0].businesses.id });
  });

  await scenario('Anonymous sessions cannot read memberships or create businesses', async () => {
    assert.ok((await anonymous.from('business_members').select(projection)).error);
    assert.ok((await anonymous.rpc('create_business', { p_name: 'Anonymous Workspace' })).error);
  });

  return { ownerName, foreignName, ownerBusiness, foreignBusiness };
}

module.exports = { buildSchema, verifyMemberships };
