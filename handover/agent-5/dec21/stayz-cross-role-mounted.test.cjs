const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');
const { expandCarousel, homeFeatureRegistry } = require('../../agent-3/scripts/fixture.cjs');

const fixtureFile = require.resolve('../../agent-4/scripts/stayz-publication.native.test.cjs');
const consumerExport = process.env.WANTISS_CONSUMER_EXPORT;
const adminExport = process.env.WANTISS_ADMIN_EXPORT;
const output = process.env.WANTISS_STAYZ_OUTPUT;
const testDraftEdits = process.env.WANTISS_STAYZ_VERIFY_DRAFT_EDIT === '1';
const testResubmission = process.env.WANTISS_STAYZ_VERIFY_RESUBMISSION === '1';
assert(!testResubmission || testDraftEdits, 'Verify the versioned draft before submitting it for review');
assert(consumerExport && adminExport && output, 'Set the two detached web exports and an evidence directory');
const supabaseOrigin = 'https://ycbirmgppwavorwudlrv.supabase.co';

function listen(directory) {
  const server = serve(path.resolve(directory));
  return new Promise((resolve, reject) => server.listen(0, '127.0.0.1', () => {
    resolve({ server, origin: 'http://127.0.0.1:' + server.address().port });
  }).once('error', reject));
}

async function query(db, name, args) {
  const expression = args.map((_, i) => '$' + (i + 1)).join(',');
  return (await db.query('select public.' + name + '(' + expression + ') result', args)).rows[0].result;
}

function authUser(id, role) {
  return { id, aud: 'authenticated', role: 'authenticated', email: role + '@example.test',
    email_confirmed_at: '2026-12-01T00:00:00Z', created_at: '2026-12-01T00:00:00Z',
    user_metadata: { full_name: 'Synthetic ' + role }, app_metadata: { provider: 'email' } };
}

async function verifyMounted({ owner, reviewer, business, ownerId, reviewerId, buyerId, market, discover, properties }) {
  fs.mkdirSync(output, { recursive: true });
  const [buyerSite, adminSite] = await Promise.all([listen(consumerExport), listen(adminExport)]);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-background-networking'],
    proxy: { server: buyerSite.origin, bypass: '127.0.0.1' },
  });
  const first = properties.find(item => item.state === 'published');
  const evidence = { property: first.id, source: 'One disposable PostgreSQL fixture. Synthetic browser Auth transport.',
    writes: [], propertyReads: [], assertions: [] };

  async function contextFor(role, id, site) {
    const context = await browser.newContext({ viewport: { width: 390, height: 852 },
      hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    const user = authUser(id, role);
    page.setDefaultTimeout(18000);
    page.on('pageerror', error => errors.push(error.message));
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === site.origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== supabaseOrigin) return route.abort();
      const method = request.method(), endpoint = url.pathname;
      const json = (data, status = 200) => route.fulfill({ status, json: data });
      if (endpoint === '/auth/v1/user') return json(user);
      if (endpoint === '/auth/v1/token' && method === 'POST') {
        assert.equal(request.postDataJSON().email, user.email);
        return json({ access_token: 'synthetic-stayz-session', refresh_token: 'synthetic-stayz-refresh',
          expires_in: 3600, token_type: 'bearer', user });
      }
      if (endpoint === '/rest/v1/profiles' && method === 'GET') {
        return json([{ id, full_name: user.user_metadata.full_name, role: role === 'merchant' ? 'vendor' : 'buyer' }]);
      }
      if (endpoint === '/rest/v1/business_members' && method === 'GET' && role === 'merchant') {
        return json([{ role: 'owner', businesses: { id: business, name: 'Stayz fixture workspace',
          city: 'Port-au-Prince', country: 'Haiti', verification: 'verified', is_live: true,
          created_at: '2026-12-01T00:00:00Z', delivery_modes: [] } }]);
      }
      if (endpoint === '/rest/v1/business_features' && method === 'GET' && role === 'merchant') {
        return json(url.searchParams.has('feature') ? [] : [{ feature: 'stayz', status: 'active' }]);
      }
      if (endpoint === '/rest/v1/wantiss_admin_staff' && role === 'reviewer' && method === 'GET') {
        return json([{ user_id: id, display_name: 'Synthetic Stayz reviewer', status: 'active', role: 'staff',
          invited_at: null, invitation_expires_at: null }]);
      }
      if (endpoint === '/rest/v1/wantiss_admin_permission_grants' && role === 'reviewer' && method === 'GET') {
        return json([{ permission_key: 'ecosystem', access_level: 'edit' },
          { permission_key: 'content.publish', access_level: 'manage' }]);
      }
      if (endpoint.endsWith('/get_my_account_modes')) return json({ buyer: role === 'buyer', business: role === 'merchant' });
      if (endpoint.endsWith('/wantiss_admin_dashboard_snapshot')) return json({ items: [] });
      if (endpoint.endsWith('/wantiss_feature_entry_registry_v3')) return json(homeFeatureRegistry(['stayz']));
      if (endpoint === '/functions/v1/wantiss-public-content') return json({ content: [], assets: [] });
      if (endpoint === '/rest/v1/wantiss_shopping_markets') {
        return json([{ market_id: market, country_code: 'HT', display_name: 'Haïti' }]);
      }
      if (endpoint === '/rest/v1/wantiss_shopping_preferences') return json([{ market_id: market }]);
      if (endpoint === '/rest/v1/stayz_listings_view' && role === 'buyer' && method === 'GET') {
        const selected = url.searchParams.get('id')?.replace(/^eq\./, '');
        if (url.searchParams.get('attributes->modes')?.includes('Hourly')) return json([]);
        const feed = await discover(market);
        const selectedEntry = selected && feed.entries?.find(item => item.listing.ref.sourceId === selected);
        if (selected && !selectedEntry) return json(null);
        const reply = selectedEntry
          ? await discover(market, 'discover', null, selected, selectedEntry.listing.sourceRevision)
          : feed;
        const rows = (reply.entries ?? []).map(({ listing }) => {
          const original = properties.find(property => property.id === listing.ref.sourceId);
          return { id: listing.ref.sourceId, title: listing.title, description: 'Synthetic publication fixture',
            price: Number(original.usdNightly), verified: true, photos: [],
            attributes: { ptype: 'Hotel', country: 'Haiti', city: 'Port-au-Prince', guests: 2, modes: ['Overnight'] } };
        });
        if (selected) {
          evidence.propertyReads.push({ role, id: selected });
          return json(rows[0] ?? null);
        }
        return json(rows);
      }
      if (endpoint.endsWith('/wantiss_stayz_merchant_discovery_status_v1') && role === 'merchant') {
        const args = request.postDataJSON();
        assert.equal(args.p_business, business);
        const rows = await query(owner, 'wantiss_stayz_merchant_discovery_status_v1', [business]);
        evidence.propertyReads.push({ role, id: rows.find(row => row.id === first.id)?.id });
        return json(rows);
      }
      if (endpoint.endsWith('/wantiss_stayz_vendor_workspace_v1') && role === 'merchant') {
        const args = request.postDataJSON();
        assert.equal(args.p_business, business);
        assert.equal(args.p_listing, first.id);
        const row = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
        if (!testResubmission) assert.equal(row.fields.name, first.title);
        evidence.propertyReads.push({ role: 'merchant editor', id: row.id });
        // The minimal native fixture returns name. The deployed core returns
        // fields.title from stayz_listings.name, which the workspace RPC forwards.
        const { name, ...fields } = row.fields;
        const propertyDetails = testDraftEdits ? {
          ptype: 'Apartment', desc: 'Synthetic property with a complete first editing step for automated testing.',
          address: 'Synthetic address', city: 'Synthetic town', country: 'Haiti',
          lat: 18, lng: -72, timezone: 'America/Port-au-Prince',
        } : {};
        if (testResubmission) Object.assign(propertyDetails, {
          photos: Array.from({length: 5}, (_, index) => 'synthetic-stayz/photo-' + index + '.png'),
          price: Number(first.usdNightly),
        });
        return json({ ...row, fields: { ...fields, ...propertyDetails, title: name } });
      }
      if (testDraftEdits && endpoint.endsWith('/wantiss_stayz_vendor_save_v1') && role === 'merchant') {
        const args = request.postDataJSON();
        assert.equal(args.p_listing, first.id);
        assert.equal(args.p_business, business);
        if (!testResubmission) assert.equal(args.p_submit, false);
        const row = await query(owner, 'wantiss_stayz_vendor_save_v1',
          [business, first.id, args.p_request, args.p_version, { ...args.p_fields, name: args.p_fields.title }, args.p_submit]);
        evidence.writes.push({ action: args.p_submit ? 'submit for review' : 'save draft', property: row.id });
        if (args.p_submit) evidence.submissionInputVersion = args.p_version;
        return json(row);
      }
      if (endpoint.endsWith('/wantiss_stayz_country_review_v1') && role === 'reviewer') {
        const { p_after } = request.postDataJSON();
        const rows = await query(reviewer, 'wantiss_stayz_country_review_v1', [p_after]);
        evidence.propertyReads.push({ role, id: rows.properties.find(row => row.id === first.id)?.id });
        return json(rows);
      }
      if (endpoint.endsWith('/wantiss_stayz_review_decision_v1') && role === 'reviewer') {
        const args = request.postDataJSON();
        assert.equal(args.p_listing, first.id);
        if (!testResubmission) assert.equal(args.p_publish, false);
        const response = await query(reviewer, 'wantiss_stayz_review_decision_v1',
          [args.p_listing, args.p_version, args.p_publish]);
        evidence.writes.push({ action: args.p_publish ? 'publish' : 'withdraw', property: args.p_listing });
        return json(response);
      }
      if (method === 'HEAD') return route.fulfill({ status: 200, headers: { 'content-range': '*/0' } });
      if (method === 'GET' && endpoint.startsWith('/rest/v1/')) return json([]);
      if (method === 'POST' && endpoint.startsWith('/rest/v1/rpc/')) {
        const name = endpoint.split('/').at(-1);
        if (/^(get_|read_|list_|stayz_unavailable_|stayz_notices$)/.test(name)) return json([]);
        if (name === 'dashboard_range') return json({ available: 0, pending: 0, revenue: 0 });
        if (name === 'wantiss_general_shop_heartbeat') return json(false);
      }
      if (method === 'POST' && endpoint.endsWith('/wallet-card-topup')
        && request.postDataJSON().action === 'availability') return json({ status: 'unavailable' });
      return route.abort();
    });
    const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).last();
    const label = name => page.getByText(name, { exact: true }).filter({ visible: true }).first();
    await page.goto(site.origin);
    try {
      await button('Sign in').waitFor({ timeout: 16000 });
    } catch (error) {
      console.error(role + ' sign-in:', (await page.locator('body').innerText()).slice(0, 700), errors);
      throw error;
    }
    if (role === 'merchant') await button('B&P 2P').click();
    const input = role === 'reviewer' ? page.getByLabel('Work email', { exact: true }) : page.getByPlaceholder('Email', { exact: true });
    await input.fill(user.email);
    await (role === 'reviewer' ? page.getByLabel('Password', { exact: true }) : page.getByPlaceholder('Password', { exact: true })).fill('synthetic-only');
    await button('Sign in').click();
    return { context, page, button, label, errors };
  }

  let buyerClient, staffClient, merchantClient;
  try {
    buyerClient = await contextFor('buyer', buyerId, buyerSite);
    await expandCarousel(buyerClient.page, buyerClient.context);
    await buyerClient.page.getByTestId('home-category-carousel').getByRole('button', { name: 'Stays', exact: true }).tap();
    await buyerClient.label('Find your kind of stay').waitFor();
    const hotels = () => buyerClient.page.getByRole('button').filter({ has: buyerClient.page.getByText('Hotels', { exact: true }) }).first().tap();
    await hotels();
    await buyerClient.label('3 stays found').waitFor();
    await buyerClient.label(first.title).click();
    await buyerClient.page.getByLabel('Open photos').waitFor();
    await buyerClient.page.screenshot({ path: path.join(output, 'buyer-property.png'), animations: 'disabled' });
    evidence.assertions.push('Buyer opened the exact published property');
    await buyerClient.button('Back').click();
    await buyerClient.button('Back').click();

    merchantClient = await contextFor('merchant', ownerId, buyerSite);
    await merchantClient.label('Stayz fixture workspace').waitFor();
    await merchantClient.label('Stayz').click();
    await merchantClient.label(first.title).scrollIntoViewIfNeeded();
    await merchantClient.page.screenshot({ path: path.join(output, 'merchant-property.png'), animations: 'disabled' });
    evidence.assertions.push('The current merchant workspace displays the same verified listing');

    staffClient = await contextFor('reviewer', reviewerId, adminSite);
    await staffClient.page.getByRole('tab', { name: 'Ecosystem', exact: true }).click();
    await staffClient.label('Stays').click();
    const propertiesControl = staffClient.label('Properties');
    await propertiesControl.click();
    await staffClient.label(first.title).click();
    await staffClient.label('Verified country · HT').waitFor();
    await staffClient.button('Withdraw property').click();
    await staffClient.button('Confirm withdrawal').click();
    await staffClient.label('Property withdrawn from Stayz.').waitFor();
    await staffClient.page.screenshot({ path: path.join(output, 'admin-property-withdrawal.png'), animations: 'disabled' });
    evidence.assertions.push('Staff withdrew the exact listing and read back its new state');

    await hotels();
    await buyerClient.label('2 stays found').waitFor();
    assert.equal(await buyerClient.label(first.title).count(), 0);
    evidence.assertions.push('Buyer discovery no longer displays the withdrawn property');

    const row = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
    assert.equal(row.id, first.id);
    assert.equal(row.status, 'paused');
    await merchantClient.button('Back').click();
    await merchantClient.label('Stayz').click();
    const pausedRow = merchantClient.label(first.title).locator('..').locator('..');
    await pausedRow.getByText('paused', { exact: true }).waitFor();
    await pausedRow.getByRole('button', { name: 'Edit', exact: true }).click();
    const title = merchantClient.page.getByPlaceholder('Sunny studio by the sea', { exact: true });
    await title.waitFor();
    assert.equal(await title.inputValue(), first.title);
    await merchantClient.page.screenshot({ path: path.join(output, 'merchant-editor-property.png'), animations: 'disabled' });
    evidence.assertions.push('The merchant reopened the exact withdrawn property with its saved title');
    assert.deepEqual(evidence.writes, [{ action: 'withdraw', property: first.id }]);
    if (testDraftEdits) {
      await merchantClient.label('Close').click();
      await title.waitFor({ state: 'hidden' });
      const unchanged = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
      assert.equal(unchanged.status, 'paused', 'Closing an unchanged property must preserve its moderation state');
      assert.equal(unchanged.version, row.version);
      assert.deepEqual(evidence.writes, [{ action: 'withdraw', property: first.id }]);
      evidence.assertions.push('Closing without edits preserved the paused state and record version with zero saves');

      await pausedRow.getByRole('button', { name: 'Edit', exact: true }).click();
      await title.waitFor();
      await merchantClient.button('Next').click();
      await merchantClient.page.getByText('Maximum guests', { exact: false }).waitFor();
      assert.deepEqual(evidence.writes, [{ action: 'withdraw', property: first.id }]);
      await merchantClient.label('Close').click();
      await merchantClient.label('Edit listing').waitFor({ state: 'hidden' });
      evidence.assertions.push('Advancing an unchanged property form opened the next step with zero saves');

      await pausedRow.getByRole('button', { name: 'Edit', exact: true }).click();
      await title.waitFor();
      const editedTitle = first.title + ' revised';
      await title.fill(editedTitle);
      await merchantClient.label('Close').click();
      await title.waitFor({ state: 'hidden' });
      const saved = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
      assert.equal(saved.id, first.id);
      assert.equal(saved.fields.name, editedTitle);
      assert.notEqual(saved.version, row.version);
      assert.equal(saved.status, 'draft');
      assert.deepEqual(evidence.writes, [{ action: 'withdraw', property: first.id }, { action: 'save draft', property: first.id }]);
      evidence.assertions.push('Closing after a real edit saved one draft against the original property ID');

      if (testResubmission) {
        const revisedRow = merchantClient.label(editedTitle).locator('..').locator('..');
        await revisedRow.getByRole('button', { name: 'Edit', exact: true }).click();
        await title.waitFor();
        assert.equal(await title.inputValue(), editedTitle);
        for (const nextField of ['Maximum guests', 'Property photos', 'Nightly price (USD for new stays)', 'Block dates you are unavailable']) {
          await merchantClient.button('Next').click();
          await merchantClient.page.getByText(nextField, {exact: false}).first().waitFor();
        }
        await merchantClient.button('Review').click();
        assert.equal(evidence.writes.length, 2, 'Unchanged steps must not update the revised draft');
        await merchantClient.button('Submit for review').click();
        await title.waitFor({state: 'hidden'});
        const pending = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
        assert.equal(pending.id, first.id);
        assert.equal(pending.fields.name, editedTitle);
        assert.equal(pending.status, 'in_review');
        assert.notEqual(pending.version, saved.version);
        assert.equal(evidence.submissionInputVersion, saved.version);
        assert.equal((await discover(market)).entries.some(item => item.listing.ref.sourceId === first.id), false);
        await revisedRow.getByText('in review', { exact: true }).waitFor();
        assert.equal(await revisedRow.getByRole('button', {name: 'Edit', exact: true}).count(), 0);
        evidence.assertions.push('The revised draft submitted the same property and its exact version, without an intermediate save or Buyer visibility');

        await staffClient.button('Reload').click();
        await staffClient.label(editedTitle).click();
        await staffClient.button('Approve property').click();
        await staffClient.button('Confirm publication').click();
        await staffClient.label('Property published in Stayz.').waitFor();
        await staffClient.page.screenshot({path: path.join(output, 'admin-republished-property.png'), animations: 'disabled'});
        const published = await query(owner, 'wantiss_stayz_vendor_workspace_v1', [business, first.id]);
        assert.equal(published.status, 'published');
        assert.equal(published.id, first.id);
        await buyerClient.button('Back').click();
        await hotels();
        await buyerClient.label('3 stays found').waitFor();
        await buyerClient.label(editedTitle).click();
        await buyerClient.page.getByLabel('Open photos').waitFor();
        await buyerClient.page.screenshot({path: path.join(output, 'buyer-republished-property.png'), animations: 'disabled'});
        assert.deepEqual(evidence.writes, [
          { action: 'withdraw', property: first.id }, { action: 'save draft', property: first.id },
          { action: 'submit for review', property: first.id }, { action: 'publish', property: first.id },
        ]);
        evidence.assertions.push('Authorized Admin approval returned the same revised listing to the mounted Buyer discovery and detail');
      }
    }
    for (const role of ['buyer', 'merchant', 'reviewer', 'merchant editor']) {
      assert(evidence.propertyReads.some(read => read.role === role && read.id === first.id), role + ' read the same record');
    }
    assert.deepEqual([...buyerClient.errors, ...staffClient.errors, ...merchantClient.errors], []);
    fs.writeFileSync(path.join(output, 'stayz-mounted-results.json'), JSON.stringify(evidence, null, 2) + '\n');
  } catch (error) {
    for (const [name, client] of [['buyer', buyerClient], ['admin', staffClient], ['merchant', merchantClient]]) {
      if (client) console.error(name, (await client.page.locator('body').innerText()).slice(0, 900));
    }
    throw error;
  } finally {
    await browser.close();
    for (const { server } of [buyerSite, adminSite]) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
}

// Reuse Agent 4's exact seeded store and role sessions before its teardown.
const fixture = fs.readFileSync(fixtureFile, 'utf8');
const marker = '    await db.query("delete from private.fixture_stayz_release where market_id=$1", [market]);';
assert.equal(fixture.split(marker).length, 2, 'The existing fixture teardown anchor changed');
const instrumented = fixture.replace(marker,
  '    await verifyMounted({ owner, reviewer, business, ownerId, reviewerId, buyerId, market, properties, discover: (...input) => discover(buyer, ...input) });\n' + marker);
new Function('require', '__dirname', 'verifyMounted', instrumented)(createRequire(fixtureFile), path.dirname(fixtureFile), verifyMounted);
