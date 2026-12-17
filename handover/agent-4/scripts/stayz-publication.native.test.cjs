const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');
const { properties } = require('../manifests/stayz-publication-fixtures.json');

const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const migrations = [
  '20261206161132_wantiss_stayz_property_country_verification.sql',
  '20261206162320_wantiss_stayz_discovery_buyer.sql',
  '20261206170826_wantiss_stayz_publication_workspace.sql',
  '20261206172247_wantiss_stayz_discovery_card_media_pricing.sql',
];
const fixture = file => readFileSync(path.join(__dirname, file), 'utf8');

async function value(db, expression, parameters = []) {
  const { rows } = await db.query('select ' + expression + ' as result', parameters);
  return rows[0].result;
}

async function actor(open, account, role = 'authenticated') {
  const db = await open();
  await db.query('set role ' + role);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [account]);
  return db;
}

test('Stayz matches nine publication records across Buyer, Business Space, Admin and PostgreSQL', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(fixture('../../agent-1/dec17/merchant/stayz-workspace.fixture.sql'));
    await db.query(fixture('../fixtures/stayz-publication-extension.sql'));
    for (const name of migrations) {
      await db.query('begin');
      try {
        await db.query(readFileSync(path.join(root, 'supabase/migrations', name), 'utf8'));
        await db.query('commit');
      } catch (error) {
        await db.query('rollback');
        throw new Error(name, { cause: error });
      }
    }
    const [business, foreignBusiness, ownerId, reviewerId, buyerId, otherOwnerId, market, otherMarket] =
      [810, 811, 812, 813, 814, 815, 816, 817].map(id);
    await db.query('insert into public.businesses values($1),($2)', [business, foreignBusiness]);
    await db.query("insert into public.business_members values($1,$2,'owner'),($3,$4,'owner')",
      [business, ownerId, foreignBusiness, otherOwnerId]);
    await db.query("insert into private.fixture_stayz_permissions values($1,'ecosystem','view'),($1,'ecosystem','edit'),($1,'content.publish','manage')",
      [reviewerId]);
    await db.query("insert into public.wantiss_shopping_markets values($1,'HT','Haiti',true),($2,'CA','Canada',true)",
      [market, otherMarket]);
    for (const property of properties) {
      await db.query('insert into public.stayz_listings(id,business_id,name,overnight_price) values($1,$2,$3,$4)',
        [property.id, business, property.title, property.usdNightly]);
    }

    const owner = await actor(open, ownerId);
    const buyer = await actor(open, buyerId);
    const reviewer = await actor(open, reviewerId);
    const outsider = await actor(open, otherOwnerId);
    const anonymous = await actor(open, '', 'anon');
    const adminProperties = async () =>
      (await value(reviewer, 'public.wantiss_stayz_country_review_v1(null)')).properties;
    const discover = (session, chosenMarket, surface = 'discover', query = null, sourceId = null, revision = null) =>
      value(session, 'public.wantiss_stayz_discovery_v1($1,$2,$3,$4,null,$5,$6)',
        [chosenMarket, 'a'.repeat(64), surface, query, sourceId, revision]);

    for (const property of properties) {
      const draft = await value(owner, 'public.wantiss_stayz_vendor_workspace_v1($1,$2)', [business, property.id]);
      assert.equal(draft.id, property.id);
      assert.equal(draft.fields.name, property.title);
      const submission = await value(owner, 'public.wantiss_stayz_vendor_save_v1($1,$2,null,$3,$4,true)',
        [business, property.id, draft.version, JSON.stringify({ name: property.title })]);
      assert.equal(submission.status, 'in_review');
      const pending = (await adminProperties()).find(row => row.id === property.id);
      await value(reviewer, 'public.wantiss_stayz_verify_country_v1($1,$2,null,$3)',
        [property.id, pending.location_version, market]);
      if (property.state !== 'in_review') {
        await value(reviewer, 'public.wantiss_stayz_review_decision_v1($1,$2,$3)',
          [property.id, pending.location_version, property.state === 'published']);
      }
    }

    const states = rows => rows.map(row => [row.id, row.status]).sort();
    const expected = states(properties.map(p => ({ id: p.id, status: p.state })));
    const vendor = await value(owner, 'public.wantiss_stayz_merchant_discovery_status_v1($1)', [business]);
    assert.deepEqual(states(vendor), expected);
    const admin = await adminProperties();
    assert.deepEqual(states(admin.map(row => ({ id: row.id, status: row.moderation_status }))), expected);
    assert.deepEqual(states((await db.query('select id,moderation_status as status from public.stayz_listings')).rows), expected);
    assert.equal(admin.filter(row => row.source_eligible).length, 3);
    await assert.rejects(value(outsider, 'public.wantiss_stayz_merchant_discovery_status_v1($1)', [business]), { code: '42501' });
    await assert.rejects(value(buyer, 'public.wantiss_stayz_country_review_v1(null)'), { code: '42501' });
    await assert.rejects(discover(anonymous, market), { code: '42501' });

    assert.deepEqual(await discover(buyer, market), { error: 'UNAVAILABLE' });
    await db.query("insert into private.fixture_stayz_release values($1,'discover'),($1,'search')", [market]);
    const page = await discover(buyer, market);
    const visible = properties.filter(property => property.state === 'published');
    assert.deepEqual(page.entries.map(entry => entry.listing.ref.sourceId), visible.map(property => property.id));
    for (const [index, property] of visible.entries()) {
      const listing = page.entries[index].listing;
      assert.equal(listing.title, property.title);
      assert.equal(listing.availability, 'scheduleRequired');
      assert.equal(listing.price.amount.minor, property.usdNightly.replace('.', ''));
      assert.equal(listing.price.indicative, true);
      const detail = await discover(buyer, market, 'discover', null, property.id, listing.sourceRevision);
      assert.equal(detail.entries[0].listing.ref.sourceId, property.id);
    }
    assert.equal((await discover(buyer, market, 'search', 'Harbor')).entries[0].listing.ref.sourceId, visible[1].id);
    assert.deepEqual(await discover(buyer, otherMarket), { error: 'UNAVAILABLE' });
    await db.query("delete from private.fixture_stayz_release where market_id=$1", [market]);
    assert.deepEqual(await discover(buyer, market), { error: 'UNAVAILABLE' });
    console.log('PASS: Nine Stayz IDs reconcile across four roles. Buyers see only released, published listings and closing the fixture gate withdraws them.');
  });
});
