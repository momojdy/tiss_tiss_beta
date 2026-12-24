const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const read = file => fs.readFileSync('supabase/migrations/' + file, 'utf8');
function between(sql, start, end) {
  const first = sql.indexOf(start), last = sql.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, start);
  return sql.slice(first, last);
}

async function setup(db) {
  await db.query(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema wantiss_import_private;
    create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    grant usage on schema auth to authenticated;
    create table public.businesses(id uuid primary key, verification text);
    create table public.business_members(business_id uuid, user_id uuid, role text);
    create table public.business_features(business_id uuid, feature text, status text);
    create table public.wantiss_shopping_markets(market_id uuid primary key, display_name text, country_code text, is_listed boolean, sort_order int);
    create table public.wantiss_admin_staff(user_id uuid, status text, role text, invitation_expires_at timestamptz, invited_at timestamptz);
    create table public.wantiss_admin_permission_grants(staff_user_id uuid, permission_key text, revoked_at timestamptz, expires_at timestamptz, access_level text);
    create table public.wantiss_admin_account_restrictions(target_user_id uuid, status text, scope text, starts_at timestamptz, ends_at timestamptz);
    create table public.wantiss_admin_audit_log(actor_user_id uuid, action text, resource_type text, resource_id text, reason text, after_state jsonb);
    create table wantiss_import_private.settings(singleton boolean primary key, catalogue_enabled boolean, checkout_enabled boolean);
    create table wantiss_import_private.general_market_order_policy(market_id uuid primary key, checkout_ready boolean);
    create table wantiss_import_private.general_catalogue(id uuid primary key, business_id uuid, currency text, market_id uuid, status text);
    create table wantiss_import_private.general_checkout_parents(id uuid primary key, cancelled_at timestamptz);
    create function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
    returns boolean language sql stable set search_path='' as $$
      select exists(select 1 from wantiss_import_private.general_catalogue
        where id=p_product and market_id=p_market and status='published')
    $$;
    create function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid)
    returns boolean language sql stable set search_path='' as $$
      select wantiss_import_private.catalogue_visible(p_product,p_market,auth.uid())
    $$;
  `);
  // Catalogue visibility is seeded narrowly. Account, staff and voucher authorities use the tracked definitions.
  const auth = read('20261117155800_goodies_admin_invitation_accepted_server_side.sql');
  await db.query(auth.slice(auth.indexOf('create or replace function public.wantiss_has_permission(')));
  const importer = read('20261217101239_wantiss_product_import_phase1_foundation.sql');
  await db.query(between(importer, 'create function wantiss_import_private.account_allowed(', 'create function wantiss_import_private.member_allowed('));
  const admin = read('20261217103003_wantiss_general_import_phase2_admin.sql');
  await db.query(between(admin, 'create function wantiss_import_private.require_admin(', '-- Existing notifications feed'));
  const drafts = read('20261217110401_wantiss_general_phase4_drafts.sql');
  await db.query(between(drafts, 'create function wantiss_import_private.general_member(', 'create function wantiss_import_private.array_or_empty('));
  const engagement = read('20261218063854_wantiss_general_community_and_preferences.sql');
  await db.query(between(engagement, 'create function wantiss_import_private.general_engagement_actor(', 'create function wantiss_import_private.general_engagement_visible('));
  await db.query(read('20261218064551_wantiss_general_voucher_campaign_drafts.sql'));
  const redemption = read('20261218072547_wantiss_general_voucher_redemption.sql');
  await db.query(between(redemption, 'alter table wantiss_import_private.settings add column', 'alter table wantiss_import_private.general_order_lines'));
  await db.query(between(redemption, 'create function public.wantiss_general_activate_voucher(', '-- Compute an exact minor-unit voucher amount'));
  // The tracked redemption migration grants the activation routine as part of a larger signature list.
  await db.query(`revoke all on function public.wantiss_general_activate_voucher(uuid,text) from public,anon,authenticated,service_role;
    grant execute on function public.wantiss_general_activate_voucher(uuid,text) to authenticated;`);
  await db.query(redemption.slice(redemption.indexOf('create function public.wantiss_general_available_vouchers(')));
}

async function result(db, fn, args) {
  const query = await db.query(
    'select public.' + fn + '(' + args.map((_, index) => '$' + (index + 1)).join(',') + ') as value', args,
  );
  return query.rows[0].value;
}

test('A merchant voucher keeps the exact UUID across its lifecycle and Buyer visibility; Admin funding stays separate', async () => {
  await isolatedPostgres(async (db, open) => {
    await setup(db);
    const [merchant, other, buyer, staff, reader, shop, otherShop, market] = [1, 2, 3, 4, 5, 10, 11, 12].map(id);
    await db.query('insert into auth.users select unnest($1::uuid[]),now()', [[merchant, other, buyer, staff, reader]]);
    await db.query("insert into public.businesses select unnest($1::uuid[]),'verified'", [[shop, otherShop]]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [shop, merchant, otherShop, other]);
    await db.query("insert into public.business_features select unnest($1::uuid[]),'general','active'", [[shop, otherShop]]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'Voucher fixture market','HT',true,0)", [market]);
    await db.query("insert into wantiss_import_private.general_catalogue values ($1,$2,'USD',$3,'published'),($4,$5,'USD',$3,'published')",
      [id(20), shop, market, id(21), otherShop]);
    await db.query('insert into wantiss_import_private.settings(singleton,catalogue_enabled,checkout_enabled) values(true,true,true)');
    await db.query('insert into wantiss_import_private.general_market_order_policy values($1,true)', [market]);
    await db.query("insert into public.wantiss_admin_staff values($1,'active','staff',null,null),($2,'active','staff',null,null)", [staff, reader]);
    await db.query("insert into public.wantiss_admin_permission_grants values($1,'general.promotions.manage',null,null,'manage'),($2,'general.promotions.manage',null,null,'view')", [staff, reader]);

    async function as(subject, role = 'authenticated') {
      const client = await open();
      await client.query('set role ' + role);
      await client.query("select set_config('request.jwt.claim.sub',$1,false)", [subject ?? '']);
      return client;
    }

    const [a, b, consumer, admin, readOnly, anon] = await Promise.all([
      as(merchant), as(other), as(buyer), as(staff), as(reader), as(null, 'anon'),
    ]);
    const create = (session, business, code, reason = null) => result(session, 'wantiss_general_create_voucher_draft', [
      business, market, 'USD', code, 'fixed', 850, 1000, null, 90, 1,
      new Date(Date.now() - 60_000), new Date(Date.now() + 604_800_000), reason,
    ]);
    const rows = (session, business) => result(session, 'wantiss_general_voucher_drafts', [business, 0]);
    const buyerRows = (business, currency = 'USD') => result(consumer, 'wantiss_general_available_vouchers', [market, business, currency]);
    const status = (session, voucher, action, reason = null) => result(session, 'wantiss_general_' + action, [voucher, reason]);
    assert.deepEqual(await rows(a, shop), []);
    await assert.rejects(create(b, shop, 'FOREIGN'), { code: '42501' });
    await assert.rejects(rows(b, shop), { code: '42501' });
    await assert.rejects(rows(anon, shop), { code: '42501' });
    assert.deepEqual(await rows(b, otherShop), []);

    const voucher = await create(a, shop, 'fixture-a');
    const [draft] = await rows(a, shop);
    assert.equal(draft.id, voucher);
    assert.equal(draft.code, 'FIXTURE-A');
    assert.equal(draft.discount_value, 850);
    assert.equal(draft.state, 'draft');
    assert.equal(draft.funding, 'merchant');
    assert.deepEqual(await buyerRows(shop), []);
    assert.deepEqual(await rows(readOnly, null), []);
    await assert.rejects(rows(admin, shop), { code: '42501' });
    await assert.rejects(status(b, voucher, 'activate_voucher'), { code: '42501' });
    await assert.rejects(status(admin, voucher, 'archive_voucher_draft', 'Synthetic review'), { code: '42501' });
    console.log('PASS same merchant draft UUID, exact minor units, and Buyer, foreign merchant and staff scope');

    assert.equal(await status(a, voucher, 'activate_voucher'), true);
    assert.equal((await rows(a, shop))[0].state, 'active');
    assert.deepEqual(await buyerRows(shop), [], 'Activation does not enable coupon checkout');
    await db.query('update wantiss_import_private.settings set general_voucher_checkout_enabled=true');
    assert.deepEqual((await buyerRows(shop)).map(row => row.id), [voucher]);
    assert.deepEqual(await buyerRows(shop, 'HTG'), []);
    assert.deepEqual(await buyerRows(otherShop), []);
    await db.query('update wantiss_import_private.general_market_order_policy set checkout_ready=false where market_id=$1', [market]);
    assert.deepEqual(await buyerRows(shop), []);
    await db.query('update wantiss_import_private.general_market_order_policy set checkout_ready=true where market_id=$1', [market]);

    await db.query("insert into public.wantiss_admin_account_restrictions values($1,'active','merchant',now(),null)", [merchant]);
    await assert.rejects(rows(a, shop), { code: '42501' });
    await assert.rejects(status(a, voucher, 'archive_voucher_draft'), { code: '42501' });
    await db.query('delete from public.wantiss_admin_account_restrictions where target_user_id=$1', [merchant]);
    assert.equal(await status(a, voucher, 'archive_voucher_draft'), true);
    const [archived] = await rows(a, shop);
    assert.equal(archived.id, voucher);
    assert.equal(archived.state, 'archived');
    assert.deepEqual(await buyerRows(shop), []);
    console.log('PASS activation and market gates, revoked merchant access, and archive readback');

    await assert.rejects(create(readOnly, null, 'PLAT-READ'), { code: '42501' });
    await assert.rejects(create(admin, null, 'PLAT-REASON'), { code: '22023' });
    const platform = await create(admin, null, 'PLAT-A', 'Synthetic platform review');
    assert.deepEqual((await rows(readOnly, null)).map(row => [row.id, row.funding]), [[platform, 'wantiss']]);
    assert.deepEqual((await rows(a, shop)).map(row => row.id), [voucher]);
    assert.deepEqual((await db.query('select action,resource_id from public.wantiss_admin_audit_log')).rows,
      [{action: 'general_voucher_drafted', resource_id: platform}]);
    console.log('PASS platform staff read and reasoned draft audit without merchant scope expansion');
  });
});
