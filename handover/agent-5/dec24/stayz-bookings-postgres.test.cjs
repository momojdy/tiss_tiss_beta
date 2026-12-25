const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {test} = require('node:test');
const {id, isolatedPostgres} = require('../../agent-1/delivery3/tests/native-postgres.cjs');
const {properties: [property]} = require('../../agent-4/manifests/stayz-publication-fixtures.json');

const definitions = [
  ['public', 'is_business_member', 'p_business uuid', 'uuid', 'sql', 'boolean', true, '6afa5bb18b17587a36b3bf5a0c3fdd4b'],
  ['stayz_private', 'merchant_booking_json', 'p_booking stayz_reservations, p_title text', 'public.stayz_reservations,text', 'sql', 'jsonb', false, '37bf02511d19c0fe2cf1e04a06c0455c'],
  ['stayz_private', 'booking_json', 'p_id uuid', 'uuid', 'sql', 'jsonb', false, '53351cda333fc1638e4392cad0ca8b67'],
  ['public', 'stayz_merchant_booking_page', 'p_business uuid, p_before timestamp with time zone, p_cursor uuid', 'uuid,timestamptz,uuid', 'plpgsql', 'jsonb', true, '60fb9a99c1d994244894f346bc765a81'],
  ['public', 'stayz_merchant_booking', 'p_business uuid, p_id uuid', 'uuid,uuid', 'plpgsql', 'jsonb', true, 'cef8741b36c0343eee3c2e23b3dce237'],
  ['public', 'stayz_admin_booking_page', 'p_before timestamp with time zone, p_cursor uuid', 'timestamptz,uuid', 'plpgsql', 'jsonb', true, 'f0fccfd4c8677e14bbd82734a39ccfe5'],
  ['public', 'stayz_booking', 'p_id uuid', 'uuid', 'plpgsql', 'jsonb', true, '08520b7dd416e1be4dcd70722a43e42c'],
];
const expression = {
  page: 'public.stayz_merchant_booking_page($1,$2,$3)',
  detail: 'public.stayz_merchant_booking($1,$2)',
  admin: 'public.stayz_admin_booking_page($1,$2)',
  buyer: 'public.stayz_booking($1)',
};
const call = async (db, operation, args) => (await db.query('select ' + expression[operation] + ' as value', args)).rows[0].value;

async function loadContracts(db) {
  const receipt = process.env.WANTISS_STAYZ_BOOKING_CATALOG;
  assert(receipt, 'Use the approved catalog query in stayz-booking-catalog.sql');
  const catalog = JSON.parse(fs.readFileSync(receipt, 'utf8'));

  const permissions = fs.readFileSync('supabase/migrations/20261117155800_goodies_admin_invitation_accepted_server_side.sql', 'utf8');
  const start = permissions.indexOf('create or replace function public.wantiss_has_permission(');
  const end = permissions.indexOf('$body$;', start);
  assert(start >= 0 && end > start);
  await db.query(permissions.slice(start, end + 7));

  for (const [schema, name, signature, args, language, returns, definer, digest] of definitions) {
    const entry = catalog.find(row => row.schema === schema && row.routine === name && row.signature === signature);
    assert(entry, name);
    assert.equal(createHash('md5').update(entry.body).digest('hex'), digest, name);
    const qualified = signature.replace('p_booking stayz_reservations', 'p_booking public.stayz_reservations');
    const functionName = schema + '.' + name;
    await db.query(`create function ${functionName}(${qualified}) returns ${returns}
      language ${language} stable security ${definer ? 'definer' : 'invoker'} set search_path='' as $contract$${entry.body}$contract$;
      revoke all on function ${functionName}(${args}) from public,anon,authenticated;`);
    if (schema === 'public') await db.query(`grant execute on function ${functionName}(${args}) to authenticated;`);
  }
}

test('current Stayz booking reads share exact property, booking, dates and total across three roles', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema stayz_private;
      create table auth.users(id uuid primary key, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable
        as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table public.wantiss_admin_staff(user_id uuid primary key,status text,role text,invited_at timestamptz,invitation_expires_at timestamptz);
      create table public.wantiss_admin_permission_grants(staff_user_id uuid,permission_key text,access_level text,expires_at timestamptz,revoked_at timestamptz);
      create table public.business_members(business_id uuid,user_id uuid,role text);
      create table public.stayz_listings(id uuid primary key,business_id uuid,name text);
      create table public.stayz_reservations(
        id uuid primary key, listing_id uuid, user_id uuid, start_at timestamptz, end_at timestamptz, status text,
        mode text, guests integer, total numeric, currency text, created_at timestamptz, metadata jsonb
      );
      alter table public.stayz_reservations enable row level security;
      revoke all on public.stayz_reservations from anon,authenticated;
      -- Only the older internal Buyer formatting stage uses a synthetic projection.
      create function stayz_private.booking_json_before_rooms(p_id uuid) returns jsonb language sql stable set search_path='' as $$
        select jsonb_build_object('id',r.id,'listingId',r.listing_id,'start',r.start_at,'end',r.end_at,
          'title',l.name,'status',r.status,'total',r.total,'currency',r.currency)
        from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id where r.id=p_id
      $$;
    `);
    await loadContracts(db);
    const [business, foreignBusiness, merchantId, buyerId, staffId, foreignId, viewerId, foreignProperty] =
      [810, 811, 812, 814, 813, 815, 830, 832].map(id);
    await db.query("insert into auth.users select unnest($1::uuid[]),now()", [[merchantId,buyerId,staffId,foreignId,viewerId]]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')", [business,merchantId,foreignBusiness,foreignId]);
    await db.query("insert into public.wantiss_admin_staff values($1,'active','staff',null,null),($2,'active','staff',null,null)", [staffId,viewerId]);
    await db.query("insert into public.wantiss_admin_permission_grants values($1,'ecosystem','view',null,null)", [staffId]);
    await db.query("insert into public.stayz_listings values($1,$2,$3),($4,$5,'Synthetic foreign property')", [property.id,business,property.title,foreignProperty,foreignBusiness]);

    for (let n = 1; n <= 52; n++) {
      const metadata = n === 52 ? {roomId:id(923),roomName:'Synthetic room',roomCount:2,special:'Synthetic note'} : {};
      await db.query(`insert into public.stayz_reservations values($1,$2,$3,'2027-01-03 15:00Z','2027-01-04 11:00Z',
        $4,'overnight',2,99.50,'USD','2026-12-24T10:01:00.000432Z',$5)`, [id(900+n),property.id,buyerId,n === 52 ? 'confirmed' : 'pending',metadata]);
    }
    await db.query(`insert into public.stayz_reservations values($1,$2,$3,'2027-01-03 15:00Z','2027-01-04 11:00Z',
      'confirmed','overnight',1,21.00,'USD','2026-12-23T10:01:00.000200Z','{}')`, [id(990),foreignProperty,foreignId]);

    async function as(userId, role = 'authenticated') {
      const connection = await open();
      await connection.query('set role ' + role);
      await connection.query("set time zone 'UTC'");
      await connection.query("select set_config('request.jwt.claim.sub',$1,false)", [userId]);
      return connection;
    }
    const [merchant,buyer,staff,foreign,viewer,anonymous] = await Promise.all([
      as(merchantId),as(buyerId),as(staffId),as(foreignId),as(viewerId),as('', 'anon'),
    ]);
    const first = await call(merchant,'page',[business,null,null]);
    assert.equal(first.length,51);
    const cursor = first[49];
    assert.match(cursor.created_at,/\.000432/);
    const second = await call(merchant,'page',[business,cursor.created_at,cursor.id]);
    assert.equal(second.length,2);
    assert.equal(new Set(first.slice(0,50).concat(second).map(row => row.id)).size,52);
    const booking = await call(merchant,'detail',[business,first[0].id]);
    assert.deepEqual(booking,first[0]);
    assert.equal(booking.id,id(952));
    assert.equal(booking.title,property.title+' · 2 × Synthetic room');
    const buyerDetails = await call(buyer,'buyer',[booking.id]);
    const staffFirst = await call(staff,'admin',[null,null]);
    const admin = staffFirst.find(row => row.id===booking.id);
    assert.equal(staffFirst.length,51);
    const staffCursor = staffFirst[49];
    assert.match(staffCursor.created_at,/\.000432/);
    const staffSecond = await call(staff,'admin',[staffCursor.created_at,staffCursor.id]);
    assert.equal(staffSecond.length,3);
    const staffBookings = staffFirst.slice(0,50).concat(staffSecond);
    assert.equal(new Set(staffBookings.map(row => row.id)).size,53);
    assert.equal(staffBookings.find(row => row.id===id(990)).business_id,foreignBusiness);
    await assert.rejects(call(staff,'admin',[staffCursor.created_at,null]), /Invalid cursor/);
    for (const dimension of ['id','title','total','currency','status']) {
      assert.equal(buyerDetails[dimension],booking[dimension]);
      assert.equal(admin[dimension],booking[dimension]);
    }
    assert.equal(admin.listing_id,property.id);
    assert.equal(buyerDetails.listingId,property.id);
    assert.equal(admin.start_at,booking.start);
    assert.equal(admin.end_at,booking.end);
    assert.equal(booking.total,99.5);
    assert.equal(admin.business_id,business);
    assert(!('user_id' in booking) && !('doorCode' in booking));

    await assert.rejects(call(merchant,'page',[business,cursor.created_at,null]), /Invalid cursor/);
    await assert.rejects(call(foreign,'page',[business,null,null]), /Not authorized/);
    await assert.rejects(call(foreign,'detail',[foreignBusiness,booking.id]), /Booking unavailable/);
    await assert.rejects(call(foreign,'buyer',[booking.id]), /Booking unavailable/);
    await assert.rejects(call(viewer,'admin',[null,null]), /Not authorized/);
    await assert.rejects(call(anonymous,'page',[business,null,null]), {code:'42501'});
    await assert.rejects(call(anonymous,'detail',[business,booking.id]), {code:'42501'});
    await assert.rejects(call(anonymous,'admin',[null,null]), {code:'42501'});
    await db.query('delete from public.business_members where business_id=$1 and user_id=$2',[business,merchantId]);
    await assert.rejects(call(merchant,'page',[business,null,null]), /Not authorized/);
    await assert.rejects(call(merchant,'detail',[business,booking.id]), /Not authorized/);
    await db.query('update public.wantiss_admin_permission_grants set revoked_at=now() where staff_user_id=$1',[staffId]);
    await assert.rejects(call(staff,'admin',[null,null]), /Not authorized/);
    console.log('PASS exact paid-independent booking projection with one property, same booking UUID, status, room title, date window and USD 99.50');
    console.log('PASS raw microsecond keyset boundary, 51-row sentinel, two-page read and malformed cursor denial');
    console.log('PASS foreign, anonymous, revoked merchant and revoked staff denial on the current server guards');
    const output = process.env.WANTISS_STAYZ_BOOKING_FIXTURE;
    if (output) fs.writeFileSync(output, JSON.stringify({property,business,foreignBusiness,first,second,booking},null,2)+'\n');
    const adminOutput = process.env.WANTISS_STAYZ_ADMIN_BOOKING_FIXTURE;
    if (adminOutput) {
      const displayFields = ({id,listing_id,business_id,title,start_at,end_at,status,currency,total,created_at}) =>
        ({id,listing_id,business_id,title,start_at,end_at,status,currency,total,created_at});
      fs.writeFileSync(adminOutput, JSON.stringify({
        booking:displayFields(admin),first:staffFirst.map(displayFields),second:staffSecond.map(displayFields),
      },null,2)+'\n');
    }
  });
});
