const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { crc32, deflateSync } = require('node:zlib');
const { chromium } = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');
const { id: browserBuyer, visit } = require('../../agent-3/scripts/fixture.cjs');

const existing = require.resolve('../../../scripts/test-goodies-local-api.cjs');
const migrations = path.resolve(__dirname, '../../../supabase/migrations');
const output = process.env.WANTISS_STICKER_OUTPUT;
const candidate = process.env.WANTISS_STICKER_ADMIN_EXPORT;
const baseline = process.env.WANTISS_STICKER_BASELINE_EXPORT;
const consumer = process.env.WANTISS_STICKER_CONSUMER_EXPORT;
const verifyPickerSend = process.env.WANTISS_STICKER_VERIFY_PICKER_SEND === '1';
const verifyMerchant = process.env.WANTISS_STICKER_VERIFY_MERCHANT === '1';
const cmsBucket = 'wantiss-cms-assets';
const conversationId = '00000000-0000-4000-8000-000000000913';
const merchantWorkspace = '00000000-0000-4000-8000-000000000914';
const otherWorkspace = '00000000-0000-4000-8000-000000000915';
const otherConversation = '00000000-0000-4000-8000-000000000916';
assert(output && candidate && baseline && consumer, 'Set the evidence path and the Consumer and both Admin exports');
assert(process.argv.includes('--storage') && process.argv.includes('--deno-bin'), 'Use the real Storage and public CMS Edge services');
assert(!verifyMerchant || verifyPickerSend, 'Verify the Buyer send before its merchant counterpart');

function section(source, start, end) {
  const first = source.indexOf(start);
  const last = end ? source.indexOf(end, first + start.length) : source.length;
  assert(first >= 0 && last > first, 'Reconcile the tracked SQL excerpt beginning ' + start);
  return source.slice(first, last);
}

function prepareSchema(pg) {
  const migration = file => fs.readFileSync(path.join(migrations, file), 'utf8');
  for (const file of [
    '20261024000600_wantiss_admin_cms_security_foundation.sql',
    '20261024110018_wantiss_staff_expiry_cms_assets.sql',
    '20261117155800_goodies_admin_invitation_accepted_server_side.sql',
    '20261122200500_fix_published_content_archived_version_visibility.sql',
  ]) pg(migration(file));
  pg(`create schema if not exists private;
    alter table public.conversations enable row level security;
    alter table public.messages enable row level security;
    grant select on public.conversations to authenticated;
    grant select,insert on public.messages to authenticated;
    create policy sticker_fixture_conversation_member on public.conversations for select to authenticated
      using (id = '${conversationId}' and auth.uid() = any(participant_ids));
    create policy sticker_fixture_message_member on public.messages for select to authenticated
      using (conversation_id = '${conversationId}' and exists (select 1 from public.conversations c where c.id = conversation_id));
    create policy sticker_fixture_message_send on public.messages for insert to authenticated
      with check (sender_id = auth.uid() and conversation_id = '${conversationId}' and exists (select 1 from public.conversations c where c.id = conversation_id));
    create table public.user_profile_visibility (user_id uuid primary key, show_read_receipts boolean);
    grant select on public.wantiss_cms_assets to service_role;
    grant execute on function public.wantiss_cms_published_content(text) to service_role;`);
  // The compact Goodies baseline omits this key required by the tracked chat relations.
  pg('alter table public.messages add primary key (id);');
  const messageActions = migration('20261221151725_wantiss_message_quotes_recall_service_satisfaction.sql');
  const privateHistory = migration('20261221152603_wantiss_private_message_deletion_and_forwarding.sql');
  pg(section(privateHistory, 'create table public.message_hidden_for_user', 'CREATE OR REPLACE FUNCTION public.wantiss_unread_message_counts()'));
  pg(`revoke execute on function public.wantiss_secure_messages(uuid) from public, anon;
      grant execute on function public.wantiss_secure_messages(uuid) to authenticated;`);
  pg(section(messageActions, 'alter table public.messages', '-- Reply insertion'));
  pg(fs.readFileSync(path.join(__dirname, '../../../docs/stickers/sticker_guard.sql'), 'utf8'));
  if (verifyMerchant) {
    const modes = migration('20261010104513_separate_account_modes.sql');
    const workspace = migration('20261010101709_business_access_and_auth_hardening.sql');
    const features = migration('202610100001_business_space_compatibility.sql');
    const inbox = migration('20261029140929_goodies_store_chat_and_schedule_canonical.sql');
    const catalogue = migration('20261217203133_wantiss_general_goodies_catalogue_onboarding.sql');
    const catalogueColumn = catalogue.match(/alter table public\.businesses\s+add column catalogue_onboarding boolean not null default false;/)?.[0];
    assert(catalogueColumn, 'Reconcile the tracked Business Space catalogue column');
    pg(section(modes, 'create table if not exists public.account_modes', '-- Preserve legacy Buyer'));
    pg(section(modes, 'create or replace function public.get_my_account_modes('));
    pg(section(features, 'create table if not exists public.business_features', 'create table if not exists public.business_activity'));
    pg(catalogueColumn);
    pg(`alter table public.businesses enable row level security;
      alter table public.business_features enable row level security;
      alter table public.notifications enable row level security;
      grant select on public.businesses, public.business_members, public.business_features, public.profiles, public.goodies_courier_roster, public.notifications to authenticated;
      create policy sticker_fixture_notification_read on public.notifications for select to authenticated using (user_id = auth.uid());
      create policy sticker_fixture_features on public.business_features for select to authenticated using
        (exists (select from public.business_members bm where bm.business_id = business_features.business_id and bm.user_id = auth.uid()));
      do $$begin
        if not exists(select from pg_constraint where contype = 'f' and conrelid = 'public.business_members'::regclass and confrelid = 'public.businesses'::regclass) then
          alter table public.business_members add constraint sticker_fixture_member_workspace foreign key (business_id) references public.businesses(id);
        end if;
      end$$;
      drop policy sticker_fixture_conversation_member on public.conversations;
      drop policy sticker_fixture_message_member on public.messages;
      drop policy sticker_fixture_message_send on public.messages;`);
    pg(section(workspace, 'drop policy if exists "Members can view their businesses"', 'revoke all on public.business_applications'));
    pg(section(inbox, 'drop policy if exists "Conversation participants and business members can read conversations"', 'create or replace function public.goodies_update_conversation_summary'));
  }
}

// Generate labeled geometric test files. They are not collection artwork.
function transparentPng(variant) {
  function chunk(kind, bytes) {
    const name = Buffer.from(kind);
    const size = Buffer.alloc(4), check = Buffer.alloc(4);
    size.writeUInt32BE(bytes.length);
    check.writeUInt32BE(crc32(Buffer.concat([name, bytes])));
    return Buffer.concat([size, name, bytes, check]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(512, 0);
  header.writeUInt32BE(512, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = 512 * 4 + 1;
  const pixels = Buffer.alloc(stride * 512);
  for (let y = 96; y < 416; y++) {
    for (let x = 96; x < 416; x++) pixels.set([variant * 31, 70, 140, 255], y * stride + 1 + x * 4);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

function material(name, variant) {
  const buffer = transparentPng(variant);
  const digest = createHash('sha256').update(buffer).digest('hex');
  return { name, digest, file: { name: name + '.png', mimeType: 'image/png', buffer } };
}

async function mounted(directory, base, anonKey, actor, exercise, business = false) {
  assert.equal(new URL(base).hostname, '127.0.0.1');
  const server = serve(path.resolve(directory));
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ] });
  let page;
  try {
    page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(16000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== 'https://ycbirmgppwavorwudlrv.supabase.co' && url.origin !== base) return route.abort();
      const headers = await req.allHeaders();
      delete headers.host;
      delete headers.origin;
      delete headers['content-length'];
      headers.apikey = anonKey;
      if (!headers.authorization || headers.authorization.includes('offline_verification_only')) headers.authorization = 'Bearer ' + anonKey;
      const response = await fetch(base + url.pathname + url.search, {
        method: req.method(), headers, body: req.postDataBuffer() ?? undefined, redirect: 'manual',
      });
      const body = Buffer.from(await response.arrayBuffer());
      const replyHeaders = { 'content-type': response.headers.get('content-type') ?? '' };
      if (response.headers.has('content-range')) replyHeaders['content-range'] = response.headers.get('content-range');
      return route.fulfill({ status: response.status, body, headers: replyHeaders });
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const label = value => page.getByText(value, { exact: true }).filter({ visible: true }).first();
    const collection = name => page.getByRole('tab').filter({ has: page.getByText(name, { exact: true }) });
    await page.goto(origin);
    if (business) {
      await button('B&P 2P').tap();
      await page.getByPlaceholder('Email', { exact: true }).fill(actor.email);
      await page.getByPlaceholder('Password', { exact: true }).fill(actor.password);
      await button('Sign in').tap();
      await exercise({ page, button, label });
      assert.deepEqual(errors, []);
      return;
    }
    await page.getByLabel('Work email', { exact: true }).fill(actor.email);
    await page.getByLabel('Password', { exact: true }).fill(actor.password);
    await button('Sign in').click();
    await page.getByRole('tab', { name: 'Content', exact: true }).click();
    await button('Section').click();
    await button('Stickers & Emojis').click();
    await label('Manage official Wantiss stickers. Native phone emojis remain independent.').waitFor();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[role=button]')).some(node =>
      node.textContent === 'Upload PNG / ZIP' && node.getAttribute('aria-disabled') !== 'true'));
    const upload = async files => {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Upload PNG / ZIP').click()]);
      await chooser.setFiles(files.map(item => item.file));
    };
    const confirm = async (buttonName, title, verb) => {
      await buttonName.click();
      await label(title).waitFor();
      await button(verb).last().click();
    };
    await exercise({ page, button, label, collection, upload, confirm });
    assert.deepEqual(errors, []);
  } catch (error) {
    if (business && page && !page.isClosed()) {
      const state = await page.locator('body').innerText({ timeout: 1500 }).catch(() => 'Unavailable');
      console.error('Business Space visible text:', state.split(actor.email).join('[synthetic email]').slice(0, 850));
    }
    throw new Error(error.message.replaceAll(actor.email, '[synthetic email]').replaceAll(actor.password, '[redacted]'));
  } finally {
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function mountedBuyer(base, buyer, picker, exercise, expectedBody, observeHistory) {
  const server = serve(path.resolve(consumer));
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  try {
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport: { width: 390, height: 844 },
      handle: async ({endpoint, respond, route, url}) => {
        if (endpoint === '/rest/v1/conversations') {
          const result = await buyer.sdk.from('conversations').select('*').eq('id', conversationId);
          assert.equal(result.error, null, result.error?.message);
          await respond(result.data.map(row => ({ ...row, customer_id: row.customer_id === buyer.id ? browserBuyer : row.customer_id,
            participant_ids: row.participant_ids.map(id => id === buyer.id ? browserBuyer : id) })));
          return true;
        }
        if (endpoint === '/rest/v1/messages' && route.request().method() === 'POST') {
          const posted = route.request().postDataJSON();
          assert(expectedBody, 'The layout-only replay cannot send a message');
          assert.deepEqual(posted, { conversation_id: conversationId, sender_id: browserBuyer, body: expectedBody });
          const result = await buyer.sdk.from('messages').insert({ ...posted, sender_id: buyer.id });
          assert.equal(result.error, null, result.error?.message);
          await respond([], 201);
          return true;
        }
        if (endpoint === '/rest/v1/messages' || /\/wantiss_secure_messages(?:_v2)?$/.test(endpoint)) {
          const routine = endpoint.endsWith('/wantiss_secure_messages_v2')
            ? 'wantiss_secure_messages_v2' : 'wantiss_secure_messages';
          const result = await buyer.sdk.rpc(routine, {p_conversation_id: conversationId});
          if (endpoint.startsWith('/rest/v1/rpc/')) observeHistory(routine);
          assert.equal(result.error, null, result.error?.message);
          await respond(result.data.map(row => ({ ...row, sender_id: row.sender_id === buyer.id ? browserBuyer : row.sender_id })));
          return true;
        }
        if (endpoint.endsWith('/wantiss_sticker_catalogue')) {
          await respond(await picker());
          return true;
        }
        if (endpoint === '/functions/v1/wantiss-public-content' && url.searchParams.has('asset_file')) {
          const response = await fetch(base + endpoint + url.search);
          await route.fulfill({ status: response.status, contentType: response.headers.get('content-type'),
            body: Buffer.from(await response.arrayBuffer()) });
          return true;
        }
        return false;
      }, exercise,
    });
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function verify({pg, base, anonKey, actors, anonymous, scenario, report}) {
  const { superAdmin: publisher, customer: buyer, vendor: peer, otherCustomer: unrelated, otherVendor } = actors;
  const safeId = id => { assert.match(id, /^[\da-f-]{36}$/); return id; };
  pg(`insert into public.wantiss_admin_staff(user_id,display_name,role,status)
    values('${safeId(publisher.id)}','Synthetic Sticker Studio publisher','super_admin','active');`);
  for (const [actor, name, role] of [[buyer, 'Synthetic sticker buyer', 'customer'], [peer, 'Sticker fixture peer', 'vendor']]) {
    const id = safeId(actor.id);
    pg(`insert into public.profiles(id,full_name,role) select '${id}','${name}','${role}'
      where not exists (select 1 from public.profiles where id = '${id}');`);
  }
  if (verifyMerchant) {
    pg(`insert into public.businesses(id,name,verification) values
        ('${merchantWorkspace}','Sticker fixture merchant','verified'),('${otherWorkspace}','Separate sticker workspace','verified');
      insert into public.business_members(business_id,user_id,role) values
        ('${merchantWorkspace}','${safeId(peer.id)}','owner'),('${otherWorkspace}','${safeId(otherVendor.id)}','owner');
      insert into public.account_modes(user_id,mode) values ('${safeId(peer.id)}','business'),('${safeId(otherVendor.id)}','business');
      insert into public.business_features(business_id,feature,status) values
        ('${merchantWorkspace}','stayz','active'),('${otherWorkspace}','stayz','active');
      insert into public.conversations(id,title,feature,status,participant_ids,business_id,customer_id,customer_name) values
        ('${conversationId}','Sticker fixture thread','stayz','active',array['${safeId(buyer.id)}']::uuid[],
          '${merchantWorkspace}','${buyer.id}','Sticker fixture buyer'),
        ('${otherConversation}','Separate fixture thread','stayz','active',array['${buyer.id}']::uuid[],
          '${otherWorkspace}','${buyer.id}','Separate fixture buyer');`);
  } else {
    pg(`insert into public.conversations(id,title,feature,status,participant_ids) values
        ('${conversationId}','Sticker fixture thread','general','active',array['${safeId(buyer.id)}','${safeId(peer.id)}']::uuid[]);`);
  }
  fs.mkdirSync(output, { recursive: true });
  const tiWi = Array.from({ length: 6 }, (_, index) => material('Ti Wi test ' + (index + 1), index + 1));
  const mango = material('Mango test 1', 7);
  const first = tiWi[0];
  const key = 'stickers.ti-wi.' + first.digest;
  const storagePath = publisher.id + '/stickers/ti-wi/' + first.digest + '.png';
  const publicAsset = () => fetch(base + '/functions/v1/wantiss-public-content?asset_file=' + key);
  const picker = async () => {
    const result = await buyer.sdk.rpc('wantiss_sticker_catalogue');
    assert.equal(result.error, null, result.error?.message);
    return result.data;
  };
  const send = () => buyer.sdk.from('messages').insert({ conversation_id: conversationId, sender_id: buyer.id, body: '[wantiss-sticker-v1]' + key });
  report.scope = 'Sticker Studio Chromium with isolated GoTrue, PostgREST, PostgreSQL, Storage and the public CMS Edge handler.';

  await scenario('Unpatched Admin cannot read a browser selected PNG or open the publish confirmation', async () => {
    await mounted(baseline, base, anonKey, publisher, async ({page, upload, button, label}) => {
      await upload([first]);
      await label('No new stickers imported.').waitFor();
      const issue = page.getByText(/^Ti Wi test 1\.png:/);
      await issue.waitFor();
      report.baselineImportIssue = await issue.textContent();
      await button('Publish').click();
      assert.equal(await label('Publish sticker collections?').count(), 0);
      assert.equal((await picker()).version, 0);
    });
  });
  await mounted(candidate, base, anonKey, publisher, async ({page, button, label, collection, upload, confirm}) => {
    let version;
    await scenario('Browser uploads six Ti Wi PNGs and one separate Mango PNG as private drafts', async () => {
      await upload(tiWi);
      await label('6 stickers added to Ti Wi as a private draft.').waitFor();
      await label('6 stickers · 2 visible rows · no fixed row limit').waitFor();
      await collection('Mango').click();
      await upload([mango]);
      await label('1 stickers added to Mango as a private draft.').waitFor();
      assert.equal((await picker()).version, 0);
      assert.equal((await publicAsset()).status, 404);
      const denied = await anonymous.storage.from(cmsBucket).download(storagePath);
      assert(denied.error);
    });
    const publish = async () => {
      await confirm(button('Publish'), 'Publish sticker collections?', 'Publish');
      await label('Sticker collections published.').waitFor();
      return picker();
    };
    await scenario('Publication reads through the buyer RPC and actual Edge download with exact PNG bytes', async () => {
      await collection('Ti Wi').click();
      await button(tiWi[5].name).click();
      await button('↑').click();
      const published = await publish();
      version = published.version;
      assert.deepEqual(published.catalogue.packs.map(pack => [pack.id, pack.columns, pack.items.length]), [['ti-wi', 5, 6], ['mango', 5, 1]]);
      assert.equal(published.catalogue.packs[0].items[0].label, tiWi[5].name);
      const response = await publicAsset();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/png');
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), first.file.buffer);
      const saved = await send();
      assert.equal(saved.error, null, saved.error?.message);
      await page.screenshot({ path: path.join(output, 'sticker-studio-published.png') });
    });
    await scenario('Hiding denies new sends and retains the original message and artwork bytes', async () => {
      await button(first.name).click();
      await button('Hide').click();
      const hidden = await publish();
      assert.equal(hidden.catalogue.packs[0].items.find(item => item.assetKey === key).hidden, true);
      const denied = await send();
      assert.equal(denied.error?.code, '22023');
      const message = await buyer.sdk.rpc('wantiss_secure_messages', {p_conversation_id: conversationId});
      assert.equal(message.error, null, message.error?.message);
      assert.deepEqual(message.data.map(row => row.body), ['[wantiss-sticker-v1]' + key]);
      const foreign = await unrelated.sdk.rpc('wantiss_secure_messages', {p_conversation_id: conversationId});
      assert.equal(foreign.error, null, foreign.error?.message);
      assert.deepEqual(foreign.data, []);
      assert.deepEqual(Buffer.from(await (await publicAsset()).arrayBuffer()), first.file.buffer);
    });
    await scenario('Mounted Consumer loads the retained artwork and omits the hidden sticker from the picker', () =>
      mountedBuyer(base, buyer, picker, async ({page, button: buyerButton}) => {
        await page.getByTestId('home-dock-messages').tap();
        await page.getByTestId('activity-messages-tab').waitFor();
        await page.getByTestId('main-inbox-thread-' + conversationId).tap();
        const image = page.getByRole('img', { name: 'Wantiss sticker', exact: true });
        await image.waitFor();
        await page.waitForFunction(() => Array.from(document.images).some(asset =>
          asset.complete && asset.naturalWidth === 512 && asset.src.includes('asset_file=stickers.ti-wi.')));
        await buyerButton('Emoji').click();
        const panel = page.getByTestId('wantiss-sticker-picker');
        await panel.getByRole('tab', {name: 'Ti Wi', exact: true}).click();
        const visibleTiWi = panel.getByRole('button', {name: 'Send ' + tiWi[5].name, exact: true});
        await visibleTiWi.waitFor({state: verifyPickerSend ? 'visible' : 'attached'});
        assert.equal(await panel.getByRole('button', {name: 'Send ' + first.name, exact: true}).count(), 0);
        const tiWiButtonVisible = await visibleTiWi.isVisible();
        await panel.getByRole('tab', {name: 'Mango', exact: true}).click();
        const visibleMango = panel.getByRole('button', {name: 'Send ' + mango.name, exact: true});
        await visibleMango.waitFor({state: verifyPickerSend ? 'visible' : 'attached'});
        report.consumerPicker = { retainedArtworkDecoded: true, hiddenStickerOmitted: true,
          tiWiButtonVisible, mangoButtonVisible: await visibleMango.isVisible() };
        if (verifyPickerSend) {
          await visibleMango.tap();
          await panel.getByRole('button', {name: 'Recent', exact: true}).click();
          await visibleMango.waitFor();
          const messageKey = 'stickers.mango.' + mango.digest;
          await page.waitForFunction(assetKey => Array.from(document.images).some(asset =>
            asset.complete && asset.naturalWidth === 512 && asset.src.includes('asset_file=' + assetKey) &&
            asset.closest('[data-testid="wantiss-sticker-picker"]') === null), messageKey);
          const sent = await buyer.sdk.rpc('wantiss_secure_messages', {p_conversation_id: conversationId});
          assert.equal(sent.error, null, sent.error?.message);
          assert.deepEqual(sent.data.map(row => row.body), ['[wantiss-sticker-v1]' + key, '[wantiss-sticker-v1]' + messageKey]);
          report.consumerPicker.sentVisibleMango = true;
        }
        await page.screenshot({path: path.join(output, 'consumer-sticker-picker.png')});
      }, verifyPickerSend ? '[wantiss-sticker-v1]stickers.mango.' + mango.digest : undefined, name => { report.buyerHistoryRpc = name; }));
    if (verifyMerchant) {
      await scenario('Business Space opens the same scoped thread, decodes old artwork and saves one merchant sticker reply', () =>
        mounted(consumer, base, anonKey, peer, async ({page: merchantPage, label: merchantLabel, button: merchantButton}) => {
          await merchantLabel('Sticker fixture merchant').waitFor();
          await merchantLabel('Stayz').tap();
          await merchantButton('Messages').tap();
          await merchantLabel('Sticker fixture buyer').tap();
          assert.equal(await merchantLabel('Separate fixture buyer').count(), 0);
          await merchantPage.waitForFunction(assetKey => Array.from(document.images).some(asset =>
            asset.complete && asset.naturalWidth === 512 && asset.src.includes('asset_file=' + assetKey)), key);
          await merchantButton('Wantiss stickers').tap();
          const panel = merchantPage.getByTestId('wantiss-sticker-picker');
          await panel.getByRole('tab', {name: 'Ti Wi', exact: true}).click();
          const tile = panel.getByRole('button', {name: 'Send ' + tiWi[5].name, exact: true});
          await tile.waitFor();
          assert.equal(await panel.getByRole('button', {name: 'Send ' + first.name, exact: true}).count(), 0);
          await tile.tap();
          await panel.getByRole('button', {name: 'Recent', exact: true}).click();
          await tile.waitFor();
          const reply = 'stickers.ti-wi.' + tiWi[5].digest;
          await merchantPage.waitForFunction(assetKey => Array.from(document.images).some(asset =>
            asset.complete && asset.naturalWidth === 512 && asset.src.includes('asset_file=' + assetKey) &&
            asset.closest('[data-testid="wantiss-sticker-picker"]') === null), reply);
          const read = await buyer.sdk.rpc('wantiss_secure_messages', {p_conversation_id: conversationId});
          assert.equal(read.error, null, read.error?.message);
          assert.deepEqual(read.data.map(row => [row.sender_id, row.body]), [
            [buyer.id, '[wantiss-sticker-v1]' + key],
            [buyer.id, '[wantiss-sticker-v1]stickers.mango.' + mango.digest],
            [peer.id, '[wantiss-sticker-v1]' + reply],
          ]);
          const foreignRead = await otherVendor.sdk.from('messages').select('id').eq('conversation_id', conversationId);
          assert.equal(foreignRead.error, null, foreignRead.error?.message);
          assert.deepEqual(foreignRead.data, []);
          report.merchantPicker = { conversationId, receivedBuyerMessages: 2, repliesFromMerchant: 1,
            retainedArtworkDecoded: true, hiddenStickerOmitted: true, foreignWorkspaceReadCount: 0 };
          await merchantPage.screenshot({path: path.join(output, 'merchant-sticker-reply.png')});
          await tile.click({delay: 700});
          await panel.getByRole('button', {name: 'Favorites', exact: true}).click();
          await tile.waitFor();
          await panel.getByRole('button', {name: 'Phone keyboard', exact: true}).tap();
          await panel.waitFor({state: 'hidden'});
          const composer = merchantPage.getByPlaceholder('Write a reply', {exact: true});
          await composer.fill('Unicode reply 🙂');
          assert.equal(await composer.inputValue(), 'Unicode reply 🙂');
          await composer.fill('');
          await merchantButton('Wantiss stickers').tap();
          await panel.getByRole('tab', {name: 'Ti Wi', exact: true}).click();
          await panel.getByRole('button', {name: 'Favorites', exact: true}).click();
          await tile.waitFor();
          await tile.click({delay: 700});
          await tile.waitFor({state: 'hidden'});
          const afterPreferences = await buyer.sdk.rpc('wantiss_secure_messages', {p_conversation_id: conversationId});
          assert.equal(afterPreferences.error, null, afterPreferences.error?.message);
          assert.deepEqual(afterPreferences.data.map(row => row.id), read.data.map(row => row.id));
          report.merchantPicker.favoritesSurvivedPickerRemount = true;
          report.merchantPicker.unicodeComposerRestored = true;
        }, true));
      await scenario('Other Business Space workspace opens only its own thread', () =>
        mounted(consumer, base, anonKey, otherVendor, async ({button: foreignButton, label: foreignLabel}) => {
          await foreignLabel('Separate sticker workspace').waitFor();
          await foreignLabel('Stayz').tap();
          await foreignButton('Messages').tap();
          await foreignLabel('Separate fixture buyer').waitFor();
          assert.equal(await foreignLabel('Sticker fixture buyer').count(), 0);
          report.merchantPicker.foreignWorkspaceMounted = true;
        }, true));
    }
    await scenario('The browser restore confirmation stages the earlier catalogue and republishes it', async () => {
      const row = label('v' + version + ' · archived').locator('..');
      await confirm(row.getByRole('button', { name: 'Restore as draft', exact: true }), 'Restore version ' + version + '?', 'Restore');
      await button(first.name).waitFor();
      const restored = await publish();
      assert(restored.version > version);
      assert.equal(restored.catalogue.packs[0].items.find(item => item.assetKey === key).hidden, undefined);
      assert.deepEqual(Buffer.from(await (await publicAsset()).arrayBuffer()), first.file.buffer);
      report.publication = { initial: version, restored: restored.version, packs: [['ti-wi', 5, 6], ['mango', 5, 1]], artworkSha256: first.digest };
    });
  });
}

const source = fs.readFileSync(existing, 'utf8');
const schemaAnchor = " const rest=service('rest',3000,";
const sessionAnchor = ' report.actorRoles=Object.keys(actors);';
assert.equal(source.split(schemaAnchor).length, 2, 'The real service runner schema anchor changed');
assert.equal(source.split(sessionAnchor).length, 2, 'The real service runner session anchor changed');
const fixture = source.replace(schemaAnchor, ' prepareSchema(pg);\n' + schemaAnchor)
  .replace(sessionAnchor, sessionAnchor + '\n return await verifySticker({pg, base, anonKey, actors, anonymous, scenario, report});');
new Function('require', '__dirname', 'prepareSchema', 'verifySticker', fixture)(createRequire(existing), path.dirname(existing), prepareSchema, verify);
