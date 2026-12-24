const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry, visit } = require('../../agent-3/scripts/fixture.cjs');
const { properties } = require('../manifests/stayz-publication-fixtures.json');

const [web, out] = process.argv.slice(2);
assert.ok(web && out, 'Pass the verified Expo web export and an evidence directory');
const server = serve(path.resolve(web));
const published = properties.filter(row => row.state === 'published');
const first = published[0];
const rows = published.map(row => ({
  id: row.id,
  title: row.title,
  description: 'Synthetic listing used by the Stayz QA publication suite',
  price: Number(row.usdNightly),
  verified: true,
  photos: [],
  attributes: { ptype: 'Hotel', country: 'Haiti', city: 'Port-au-Prince', guests: 2, modes: ['Overnight'] },
}));
let withdrawn = false;
let conflict = false;
const propertyReads = [];
const availabilityReads = [];
const attemptedBookingWrites = [];

async function route({ route, url, method, endpoint, respond }) {
  if (method === 'GET' && endpoint === '/rest/v1/stayz_listings_view') {
    const id = url.searchParams.get('id');
    const requestedModes = url.searchParams.get('attributes->modes');
    if (requestedModes?.includes('Hourly')) {
      await respond([]);
    } else if (id) {
      const item = rows.find(row => id === 'eq.' + row.id);
      assert.ok(item, 'The app must resolve a fixture listing by its exact ID');
      propertyReads.push(item.id);
      await respond(item);
    } else {
      await respond(withdrawn ? [] : rows);
    }
    return true;
  }
  if (method !== 'POST') return false;
  if (endpoint.endsWith('/wantiss_feature_entry_registry_v3')) {
    await respond(homeFeatureRegistry(['stayz']));
    return true;
  }
  if (endpoint === '/rest/v1/rpc/stayz_unavailable_listings') {
    const args = route.request().postDataJSON();
    if (args.p_mode === 'overnight') availabilityReads.push(args);
    await respond(conflict && args.p_mode === 'overnight' ? [first.id] : []);
    return true;
  }
  if (['/rest/v1/rpc/stayz_unavailable_dates', '/rest/v1/rpc/stayz_notices'].includes(endpoint)) {
    await respond([]);
    return true;
  }
  if (endpoint.endsWith('/stayz_create_booking')) {
    attemptedBookingWrites.push(endpoint);
    await respond({ message: 'Booking writes are out of scope for this fixture' }, 400);
    return true;
  }
  return false;
}

async function run() {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({
      origin: `http://127.0.0.1:${server.address().port}`,
      viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', language: 'English', handle: route,
      async exercise({ page, context, button, label }) {
        const openHotels = async () => {
          const tile = page.getByRole('button').filter({ has: page.getByText('Hotels', { exact: true }) }).first();
          await tile.scrollIntoViewIfNeeded();
          await tile.tap();
          await label('Results').waitFor();
        };
        const back = () => button('Back').filter({ visible: true }).last().click();
        const exerciseGuests = async () => {
          await button('Edit location, dates, stay type and guests').click();
          await label('2 guests').click();
          const hints = { Adults: 'Age 13 and over', Children: 'Under 13', Rooms: 'How many rooms you need' };
          const guestRow = name => label(hints[name]).locator('..').locator('..');
          const adjust = (name, direction) => button(direction, guestRow(name));
          const display = (name, count) => guestRow(name).getByText(String(count), { exact: true }).waitFor();
          await display('Adults', 2);
          await display('Children', 0);
          await display('Rooms', 1);
          assert.equal(await adjust('Children', 'Decrease').isDisabled(), true);
          assert.equal(await adjust('Rooms', 'Decrease').isDisabled(), true);
          await adjust('Adults', 'Decrease').click();
          await display('Adults', 1);
          assert.equal(await adjust('Adults', 'Decrease').isDisabled(), true);
          await adjust('Adults', 'Increase').click();
          await adjust('Children', 'Increase').click();
          await adjust('Rooms', 'Increase').click();
          await button('Done').click();
          await label('3 guests').waitFor();
          await label('2 rooms').waitFor();
          await label('3 guests').click();
          await display('Adults', 2);
          await display('Children', 1);
          await display('Rooms', 2);
          await page.screenshot({ path: path.join(out, 'stayz-guest-controls.png'), animations: 'disabled' });
          await adjust('Children', 'Decrease').click();
          await adjust('Rooms', 'Decrease').click();
          await button('Done').click();
          await label('2 guests').waitFor();
          await label('1 room').waitFor();
          await button('Close').filter({ visible: true }).last().click();
          await label('3 stays found').waitFor();
          console.log('PASS: Guest and room controls enforce their minimums, update the search panel, persist on reopening and return to results.');
        };
        await expandCarousel(page, context);
        await page.getByTestId('home-category-carousel').getByRole('button', { name: 'Stays', exact: true }).tap();
        await label('Find your kind of stay').waitFor();

        await openHotels();
        await label('3 stays found').waitFor();
        if (process.env.WANTISS_STAYZ_VERIFY_GUESTS === '1') await exerciseGuests();
        for (const record of published) await label(record.title).waitFor();
        for (const record of properties.filter(row => row.state !== 'published')) {
          assert.equal(await page.getByText(record.title, { exact: true }).count(), 0);
        }

        await label(first.title).click();
        await page.getByLabel('Open photos').waitFor();
        await label(first.title).waitFor();
        assert.deepEqual([...new Set(propertyReads)], [first.id]);
        await page.screenshot({ path: path.join(out, 'stayz-exact-property.png'), animations: 'disabled' });
        await back();
        await label('3 stays found').waitFor();
        await back();
        await label('Find your kind of stay').waitFor();

        conflict = true;
        await openHotels();
        await label('2 stays found').waitFor();
        await label(first.title).waitFor({ state: 'hidden' });
        for (const record of published.slice(1)) await label(record.title).waitFor();
        await back();

        withdrawn = true;
        await openHotels();
        await label('No stays match').waitFor();
        assert.ok(availabilityReads.length >= 3);
        assert.deepEqual(attemptedBookingWrites, []);
      },
    });
    console.log('PASS: Buyer renderer shows three published fixture records, opens the exact listing ID, excludes a synthetic date conflict and reaches withdrawn inventory empty state.');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
