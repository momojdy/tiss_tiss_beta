const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const read = file => fs.readFileSync('supabase/migrations/' + file, 'utf8');

function section(sql, start, end) {
  const first = sql.indexOf(start), last = end ? sql.indexOf(end, first + start.length) : sql.length;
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
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
    create table public.businesses(id uuid primary key, verification text, address text, city text, country text);
    create table public.business_members(business_id uuid, user_id uuid, role text);
    create table public.business_features(business_id uuid, feature text, status text);
    create table public.wantiss_shopping_markets(market_id uuid primary key, country_code text, is_listed boolean);
    create table public.user_addresses(id uuid primary key, user_id uuid, country text, department text, city text);
    create table public.wantiss_admin_account_restrictions(target_user_id uuid, status text, scope text, starts_at timestamptz, ends_at timestamptz);
    create table wantiss_import_private.general_catalogue(id uuid primary key, business_id uuid, market_id uuid, currency text, status text);
    create table wantiss_import_private.general_orders(market_id uuid,business_id uuid,currency text,customer_id uuid,
      address_snapshot jsonb,state text,payment_state text,fulfillment_method text,created_at timestamptz,delivered_at timestamptz);
    create function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid,p_actor uuid)
    returns boolean language sql stable set search_path='' as $$
      select exists(select 1 from wantiss_import_private.general_catalogue
        where id=p_product and market_id=p_market and status='published')
    $$;
  `);
  // Catalogue availability is seeded. The fulfillment, service and account routines come from tracked migrations.
  await db.query(section(read('20261217101239_wantiss_product_import_phase1_foundation.sql'),
    'create function wantiss_import_private.account_allowed(', '-- Merchant capability/status'));
  await db.query(section(read('20261217110401_wantiss_general_phase4_drafts.sql'),
    'create function wantiss_import_private.general_member(', 'create function wantiss_import_private.array_or_empty('));
  await db.query(section(read('20261218063854_wantiss_general_community_and_preferences.sql'),
    'create function wantiss_import_private.general_engagement_actor(', 'create function public.wantiss_general_community('));
  await db.query(section(read('20261218194032_wantiss_general_favs_live.sql'),
    'create function wantiss_import_private.general_favs_actor(', 'create function wantiss_import_private.general_favs_blocked('));
  await db.query(section(read('20261217111353_wantiss_general_phase7_multi_merchant_quotes.sql'),
    'create table wantiss_import_private.general_delivery_areas(', 'create function wantiss_import_private.country_matches('));
  await db.query(`revoke all on function public.wantiss_general_set_delivery_area(uuid,uuid,text,text,text,bigint,boolean),
    public.wantiss_general_set_store_pickup(uuid,uuid,boolean),public.wantiss_general_fulfillment_settings(uuid) from public,anon,authenticated,service_role;
    grant execute on function public.wantiss_general_set_delivery_area(uuid,uuid,text,text,text,bigint,boolean),
    public.wantiss_general_set_store_pickup(uuid,uuid,boolean),public.wantiss_general_fulfillment_settings(uuid) to authenticated;`);
  await db.query(section(read('20261217213830_wantiss_general_additional_listing_markets.sql'),
    'create function wantiss_import_private.general_has_delivery_rate(', 'create function public.wantiss_general_listing_markets('));
  await db.query(read('20261218085753_wantiss_general_fulfillment_preview.sql'));
  await db.query(section(read('20261219034753_wantiss_general_favs_service_completion.sql'),
    'create table wantiss_import_private.general_shop_service_profiles(', 'create or replace function public.wantiss_general_product_cards('));
}

async function call(db, name, args) {
  const query = await db.query('select public.' + name + '(' + args.map((_, index) => '$' + (index + 1)).join(',') + ') as value', args);
  return query.rows[0].value;
}

test('General delivery, pickup and shop service follow existing workspace and Buyer authorities', async () => {
  await isolatedPostgres(async (db, open) => {
    await setup(db);
    const [owner, other, buyer, buyer2, buyer3, shop, otherShop, market, foreignMarket, product, address, foreignAddress] =
      [1, 2, 3, 4, 5, 10, 11, 12, 13, 21, 31, 32].map(id);

    await db.query('insert into auth.users select unnest($1::uuid[])', [[owner, other, buyer, buyer2, buyer3]]);
    await db.query("insert into public.businesses values($1,'verified','Synthetic shop address','Delmas','Ayiti'),($2,'verified','Synthetic second address','Cap-Haitien','Haiti')", [shop, otherShop]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [shop, owner, otherShop, other]);
    await db.query("insert into public.business_features select unnest($1::uuid[]),'general','active'", [[shop, otherShop]]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'HT',true),($2,'CA',true)", [market, foreignMarket]);
    await db.query("insert into wantiss_import_private.general_catalogue values($1,$2,$3,'USD','published')", [product, shop, market]);
    await db.query("insert into public.user_addresses values($1,$2,'Haiti',' Ouest ','Delmas'),($3,$4,'Haiti','Ouest','Delmas')", [address, buyer, foreignAddress, buyer2]);

    async function as(subject, role = 'authenticated') {
      const client = await open();
      await client.query('set role ' + role);
      await client.query("select set_config('request.jwt.claim.sub',$1,false)", [subject ?? '']);
      return client;
    }
    const [merchant, unrelated, customer, anon] = await Promise.all([as(owner), as(other), as(buyer), as(null, 'anon')]);
    const settings = (actor = merchant, business = shop) => call(actor, 'wantiss_general_fulfillment_settings', [business]);
    const saveArea = (fee, enabled, actor = merchant) => call(actor, 'wantiss_general_set_delivery_area',
      [shop, market, 'USD', ' Ouest ', 'Delmas', fee, enabled]);
    const pickup = (enabled, selectedMarket = market) => call(merchant, 'wantiss_general_set_store_pickup', [shop, selectedMarket, enabled]);
    const preview = (selectedAddress = address, actor = customer) =>
      call(actor, 'wantiss_general_fulfillment_preview', [market, product, selectedAddress]);
    const service = (actor = merchant) => call(actor, 'wantiss_general_shop_service_settings', [shop, market]);
    const hours = {1: {open: '20:00', close: '02:00'}};
    const saveService = (until, minutes = 30, actor = merchant, zone = 'UTC') =>
      call(actor, 'wantiss_general_set_shop_service', [shop, market, zone, JSON.stringify(hours), until, minutes]);

    assert.deepEqual(await settings(), {areas: [], pickup: [], wantiss_collection_enabled: false});
    assert.deepEqual(await settings(unrelated, otherShop), await settings());
    await assert.rejects(settings(unrelated), {code: '42501'});
    await assert.rejects(saveArea(925, true, unrelated), {code: '42501'});
    await assert.rejects(preview(address, anon), {code: '42501'});
    assert.equal((await preview()).delivery_state, 'unavailable');
    assert.equal(await saveArea(725, true), true);
    assert.deepEqual((await settings()).areas, [
      {market_id: market, currency: 'USD', department: 'ouest', city: 'delmas', fee_minor: 725, enabled: true},
    ]);
    assert.equal((await preview()).fee_minor, 725);
    assert.equal((await preview(foreignAddress)).delivery_state, 'invalid_address');

    assert.equal(await saveArea(925, false), false);
    assert.equal((await settings()).areas[0].fee_minor, 925);
    assert.equal((await settings()).areas[0].enabled, false);
    assert.equal((await preview()).delivery_state, 'unavailable');
    await assert.rejects(pickup(true, foreignMarket), {code: '22023'});
    assert.equal(await pickup(true), true);
    assert.deepEqual((await preview()).pickup, {address: 'Synthetic shop address', city: 'Delmas', country: 'Ayiti'});
    assert.equal(await pickup(false), false);
    assert.deepEqual((await settings()).pickup, [{market_id: market, enabled: false}]);
    assert.equal((await preview()).pickup, null);
    console.log('PASS exact area fee, successful false disable receipts, pickup market and address scope, and Buyer preview');

    assert.equal(await service(), null);
    await assert.rejects(service(unrelated), {code: '42501'});
    await assert.rejects(saveService(null, 30, unrelated), {code: '42501'});
    await assert.rejects(saveService(null), /GENERAL_INVALID_FAST_DELIVERY/);
    await saveArea(925, true);
    await assert.rejects(saveService(null, 30, merchant, 'Invalid/Zone'), /GENERAL_INVALID_TIME_ZONE/);
    const until = new Date(Date.now() + 3600_000);
    assert.equal(await saveService(until), true);
    const closed = await service();
    assert.equal(closed.status, 'temporarily_closed');
    assert.equal(Date.parse(closed.closed_until), until.getTime());
    assert.deepEqual(closed.hours, hours);
    assert.equal(closed.fast_delivery_minutes, 30);
    assert.equal(await saveService(null), true);
    assert.equal((await service()).closed_until, null);
    const nextDay = await db.query("select wantiss_import_private.general_service_open_status('UTC',$1,null,'2026-12-22 01:00Z') as status", [JSON.stringify(hours)]);
    assert.equal(nextDay.rows[0].status, 'open');
    console.log('PASS verified service settings, exact closure, reopening, overnight hours, and foreign workspace denial');

    const fast = () => db.query('select * from wantiss_import_private.general_verified_fast_areas($1)', [market]);
    assert.equal((await fast()).rowCount, 0);
    const deliver = (buyers, duration) => db.query(`insert into wantiss_import_private.general_orders
      select $1,$2,'USD',unnest($3::uuid[]),'{"department":"Ouest","city":"Delmas"}','delivered','paid','delivery',
      now()-$4*interval '1 minute',now()`, [market, shop, buyers, duration]);
    await deliver([buyer, buyer2], 20);
    assert.equal((await fast()).rowCount, 0);
    await deliver([buyer3], 25);
    assert.deepEqual((await fast()).rows, [{business_id: shop, currency: 'USD', department: 'ouest', city: 'delmas', minutes: 30}]);
    await deliver([buyer], 45);
    assert.equal((await fast()).rowCount, 0);
    console.log('PASS fast-delivery evidence requires three distinct paid buyers and excludes a failed target');
  });
});
