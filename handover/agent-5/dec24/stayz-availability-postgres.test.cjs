const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const {test} = require('node:test');
const {id, isolatedPostgres} = require('../../agent-1/delivery3/tests/native-postgres.cjs');
const {properties} = require('../../agent-4/manifests/stayz-publication-fixtures.json');

const migration = name => fs.readFileSync(path.join('supabase/migrations', name), 'utf8');
const fixture = file => fs.readFileSync(path.join(__dirname, file), 'utf8');

async function call(connection, expression, args = []) {
  return (await connection.query('select ' + expression + ' as result', args)).rows[0].result;
}

test('Stayz merchant and guest availability read the same exact property and reservation windows', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(fixture('../../agent-1/dec17/merchant/stayz-workspace.fixture.sql'));
    await db.query(fixture('../../agent-4/fixtures/stayz-publication-extension.sql'));
    for (const name of [
      '20261206161132_wantiss_stayz_property_country_verification.sql',
      '20261206162320_wantiss_stayz_discovery_buyer.sql',
      '20261206170826_wantiss_stayz_publication_workspace.sql',
      '20261206172247_wantiss_stayz_discovery_card_media_pricing.sql',
    ]) await db.query(migration(name));

    await db.query(`
      create table public.stayz_reservations(
        id uuid primary key, listing_id uuid not null references public.stayz_listings(id),
        user_id uuid not null, status text not null, mode text not null,
        start_at timestamptz not null, end_at timestamptz not null
      );
      alter table public.stayz_reservations enable row level security;
      revoke all on public.stayz_reservations from anon,authenticated,service_role;
    `);
    const current = process.env.WANTISS_STAYZ_AVAILABILITY_CATALOG;
    assert(current, 'Supply the approved catalog receipt from stayz-availability-catalog.sql');
    const catalog = JSON.parse(fs.readFileSync(current, 'utf8'));
    const functions = [
      {name: 'stayz_busy_hours', signature: 'p_listing uuid, p_date date', args: 'uuid,date', language: 'plpgsql', returns: 'text[]', hash: 'ffa9295c1e276dd2fb61563d65764ff3'},
      {name: 'stayz_unavailable_dates', signature: 'p_listing uuid, p_mode text', args: 'uuid,text', language: 'plpgsql', returns: 'text[]', hash: '0296ccf30490ca0bc4351cbea553254a'},
      {name: 'stayz_unavailable_dates', signature: 'p_listing uuid', args: 'uuid', language: 'sql', returns: 'text[]', hash: 'b9e43c509a60cf393497e779326dae31'},
      {name: 'stayz_unavailable_listings', signature: 'p_mode text, p_start date, p_end date', args: 'text,date,date', language: 'plpgsql', returns: 'uuid[]', hash: 'e75d8be0af1238cd65c8d42d4c337ca7'},
    ];
    await db.query("alter table public.businesses add column verification text not null default 'verified'");
    for (const entry of functions) {
      const saved = catalog.find(row => row.routine === entry.name && row.signature === entry.signature);
      assert(saved, entry.signature);
      assert.equal(createHash('md5').update(saved.body).digest('hex'), entry.hash, entry.name);
      await db.query(`create function public.${entry.name}(${entry.signature}) returns ${entry.returns}
        language ${entry.language} stable security ${entry.language === 'sql' ? 'invoker' : 'definer'} set search_path='' as $availability$${saved.body}$availability$;
        revoke all on function public.${entry.name}(${entry.args}) from public,anon,authenticated;
        grant execute on function public.${entry.name}(${entry.args}) to authenticated;`);
    }
    const [business, anotherBusiness, owner, staff, guest, outsider, market] = [810, 811, 812, 813, 814, 815, 816].map(id);
    const [property, other] = properties;
    await db.query('insert into public.businesses values ($1),($2)', [business, anotherBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [business, owner, anotherBusiness, outsider]);
    await db.query("insert into private.fixture_stayz_permissions values($1,'ecosystem','view'),($1,'ecosystem','edit'),($1,'content.publish','manage')", [staff]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'HT','Haiti',true)", [market]);
    for (const row of properties) {
      await db.query(`insert into public.stayz_listings(id,business_id,name,overnight_price,published,moderation_status)
        values($1,$2,$3,$4,$5,$6)`, [row.id, business, row.title, row.usdNightly, row.state === 'published', row.state]);
    }
    await db.query("update public.stayz_listings set details=jsonb_build_object('timezone','UTC') where business_id=$1", [business]);
    await db.query("update public.stayz_listings set details=details||jsonb_build_object('blocked',jsonb_build_array('2026-12-30'::text)) where id=$1", [property.id]);
    const reservations = [
      [id(830), property.id, guest, 'confirmed', 'day_use', '2026-12-26 12:00Z', '2026-12-26 15:00Z'],
      [id(831), property.id, guest, 'pending', 'overnight', '2026-12-27 22:00Z', '2026-12-28 02:00Z'],
      [id(832), property.id, guest, 'cancelled', 'overnight', '2026-12-29 10:00Z', '2026-12-29 13:00Z'],
      [id(833), other.id, guest, 'extension_requested', 'overnight', '2027-01-03 16:00Z', '2027-01-03 20:00Z'],
    ];
    for (const row of reservations) await db.query('insert into public.stayz_reservations values($1,$2,$3,$4,$5,$6,$7)', row);

    async function as(account, role = 'authenticated') {
      const connection = await open();
      await connection.query('set role ' + role);
      await connection.query("set time zone 'UTC'");
      await connection.query("select set_config('request.jwt.claim.sub',$1,false)", [account]);
      return connection;
    }
    const [merchant, buyer, admin, foreign, anon] = await Promise.all([
      as(owner), as(guest), as(staff), as(outsider), as('', 'anon'),
    ]);
    const workspace = (actor, listing) => call(actor, 'public.wantiss_stayz_vendor_workspace_v1($1,$2)', [business, listing]);
    const dates = (actor, listing) => call(actor, 'public.stayz_unavailable_dates($1)', [listing]);
    const hours = (actor, listing, day) => call(actor, 'public.stayz_busy_hours($1,$2)', [listing, day]);
    const reviewed = await call(admin, 'public.wantiss_stayz_country_review_v1(null)');
    const decision = reviewed.properties.find(row => row.id === property.id);
    assert.equal(decision?.name, property.title);
    await call(admin, 'public.wantiss_stayz_verify_country_v1($1,$2,null,$3)', [property.id, decision.location_version, market]);
    const workspaceRows = await call(merchant, 'public.wantiss_stayz_merchant_discovery_status_v1($1)', [business]);
    assert.equal(workspaceRows.length, 9);
    assert(workspaceRows.some(row => row.id === property.id && row.title === property.title && row.country_code === 'HT'));
    const owned = await workspace(merchant, property.id);
    assert.equal(owned.id, property.id);
    await assert.rejects(workspace(foreign, property.id), {code: '42501'});
    await assert.rejects(dates(anon, property.id), {code: '42501'});
    await assert.rejects(merchant.query('select user_id from public.stayz_reservations'), {code: '42501'});

    const actual = await dates(merchant, property.id);
    assert.deepEqual(actual, ['2026-12-27', '2026-12-30']);
    assert.deepEqual(await dates(buyer, property.id), actual);
    assert.deepEqual(await dates(admin, property.id), actual);
    const availableHours = {};
    for (const day of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-30']) {
      availableHours[day] = await hours(merchant, property.id, day);
      assert.deepEqual(await hours(buyer, property.id, day), availableHours[day]);
    }
    assert.deepEqual(availableHours['2026-12-25'], []);
    assert.deepEqual(availableHours['2026-12-26'], ['12:00', '13:00', '14:00']);
    assert.deepEqual(availableHours['2026-12-27'], ['22:00', '23:00']);
    assert.deepEqual(availableHours['2026-12-28'], ['00:00', '01:00']);
    assert.equal(availableHours['2026-12-30'].length, 24);
    assert.deepEqual(await dates(merchant, other.id), ['2027-01-03']);
    assert.deepEqual(await dates(merchant, properties[2].id), []);
    assert.deepEqual(await call(buyer, 'public.stayz_unavailable_listings($1,$2,$3)', ['dayuse', '2026-12-26', '2026-12-26']), [property.id]);
    await db.query("update public.stayz_listings set details=details||jsonb_build_object('roomTypes',jsonb_build_array(jsonb_build_object('synthetic',true))) where id=$1", [property.id]);
    assert.deepEqual(await dates(merchant, property.id), ['2026-12-30']);
    assert.deepEqual(await hours(buyer, property.id, '2026-12-26'), []);
    await db.query('update public.stayz_listings set published=false where id=$1', [property.id]);
    await assert.rejects(dates(buyer, property.id), /Property unavailable/);
    await db.query('delete from public.business_members where business_id=$1 and user_id=$2', [business, owner]);
    await assert.rejects(workspace(merchant, property.id), {code: '42501'});

    console.log('PASS exact Buyer, merchant and Admin availability readback for the existing Garden Studio fixture');
    console.log('PASS current overnight cuts, day-use and next-day hours, full-day block, room-type suppression, cancelled exclusion and withdrawn denial');
    console.log('PASS denied foreign or revoked workspace, anonymous execute denial and private reservation row protection');
    const output = process.env.WANTISS_STAYZ_AVAILABILITY_FIXTURE;
    if (output) fs.writeFileSync(output, JSON.stringify({property, other, owner, business, anotherBusiness,
      dates: actual, hours: availableHours, otherDates: ['2027-01-03'], workspaceRows}, null, 2) + '\n');
  });
});
