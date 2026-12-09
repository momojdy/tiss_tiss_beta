const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const contentKey = 'customer_page_builder';
const versionLabel = `${contentKey} · v42`;
const draft = JSON.stringify({ pages: {
  home: { title: 'Synthetic Home draft', order: [], els: {} },
  settings: { title: 'Synthetic Settings draft', order: [], els: {} },
} });

function installCmsReads(pg) {
  const foundation = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261024000600_wantiss_admin_cms_security_foundation.sql'), 'utf8');
  const assets = foundation.match(/create table if not exists public\.wantiss_cms_assets[\s\S]+?\n\);/)?.[0];
  const policies = foundation.match(/drop policy if exists wantiss_cms_public_published_select[\s\S]+?(?=drop policy if exists wantiss_admin_audit_select)/)?.[0];
  assert.ok(assets && policies, 'Reconcile the tracked CMS read schema');
  pg(`${assets}
    alter table public.wantiss_cms_content enable row level security;
    alter table public.wantiss_cms_assets enable row level security;
    revoke all on public.wantiss_cms_content, public.wantiss_cms_assets from anon, authenticated;
    grant select on public.wantiss_cms_content to anon, authenticated;
    grant select on public.wantiss_cms_assets to authenticated;
    ${policies}`);
}

async function verifyContent({ actors, pg, scenario, signIn }) {
  const { superAdmin, contentViewer, contentEditor, ecosystemStaff } = actors;
  pg(`insert into public.wantiss_admin_staff(user_id, display_name) values
    ('${contentViewer.id}', 'Census Content Viewer'), ('${contentEditor.id}', 'Census Content Editor');
    insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason) values
    ('${contentViewer.id}', 'content.manage', 'view', '${superAdmin.id}', 'Local CMS read grant'),
    ('${contentEditor.id}', 'content.manage', 'edit', '${superAdmin.id}', 'Local CMS edit grant');
    insert into public.wantiss_cms_content(content_key, locale, version, status, payload, created_by, updated_by)
    values ('${contentKey}', 'en', 42, 'draft', '${draft}'::jsonb, '${superAdmin.id}', '${superAdmin.id}');`);

  await scenario('Tracked CMS policies expose the private page-builder draft only to staff with Content access', async () => {
    const read = actor => actor.sdk.from('wantiss_cms_content').select('version,status').eq('content_key', contentKey);
    for (const actor of [contentViewer, contentEditor]) {
      const result = await read(actor);
      assert.equal(result.error, null, result.error?.message);
      assert.deepEqual(result.data, [{ version: 42, status: 'draft' }]);
    }
    const excluded = await read(ecosystemStaff);
    assert.equal(excluded.error, null, excluded.error?.message);
    assert.deepEqual(excluded.data, []);
  });

  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const text = (page, name) => page.getByText(name, { exact: true });
  async function choose(page, label, item) {
    await button(page, label).tap();
    await button(page, item).tap();
  }
  async function openSettings(page) {
    await text(page, 'Content Studio').waitFor({ timeout: 25000 });
    await choose(page, 'Section', 'Editor');
    await choose(page, 'Main page', 'Settings');
    await button(page, 'Open Settings editor').tap();
    await text(page, 'Customer page editor').waitFor();
    await text(page, versionLabel).tap();
    const previewHeader = text(page, 'CUSTOMER PAGE · DRAFT · PREVIEW MODE').locator('..');
    await text(previewHeader, 'Synthetic Settings draft').waitFor();
    assert.equal(await text(previewHeader, 'Synthetic Home draft').count(), 0, 'Render the selected page in the read-only preview');
  }

  await scenario('Content-only viewer opens the exact Settings draft, sees preview controls and returns to the originating section', () => signIn(contentViewer, 'content-viewer-editor-return', async (page, requests, capture) => {
    await openSettings(page);
    assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Content']);
    assert.equal(await button(page, 'Page').innerText(), 'Settings');
    assert.equal(await button(page, 'Start blank draft').getAttribute('aria-disabled'), 'true');
    assert.equal(await text(page, 'Page and element structure').count(), 0);
    assert.ok(requests.some(row => row.path === '/rest/v1/wantiss_cms_content' && row.status === 200));
    await capture('content-settings-view-only');
    await button(page, 'Content Studio').tap();
    await button(page, 'Open Settings editor').waitFor();
    await choose(page, 'Section', 'Overview');
    await button(page, 'Open page editor').tap();
    await text(page, 'Customer page editor').waitFor();
    await button(page, 'Content Studio').tap();
    await button(page, 'Open page editor').waitFor();
  }));

  await scenario('Content editor can edit a local Settings draft and publication remains gated by the live grant', () => signIn(contentEditor, 'content-editor-no-publish', async (page, requests, capture) => {
    await text(page, 'Content Studio').waitFor({ timeout: 25000 });
    await choose(page, 'Section', 'Editor');
    await choose(page, 'Main page', 'Settings');
    await button(page, 'Open Settings editor').tap();
    await text(page, versionLabel).tap();
    await text(page, 'Page and element structure').waitFor();
    assert.equal(await page.getByPlaceholder('Page title', { exact: true }).inputValue(), 'Synthetic Settings draft');
    assert.equal(await button(page, 'Publish…').getAttribute('aria-disabled'), 'true');
    await capture('content-settings-edit-without-publish');
    await button(page, 'Start blank draft').tap();
    assert.equal(await page.getByPlaceholder('Page title', { exact: true }).inputValue(), 'Settings');
    assert.ok(!requests.some(row => row.method === 'POST' && /wantiss_cms_content|(?:save|publish).*cms/.test(row.path)),
      'The browser must leave the draft unsaved in local state');
  }));

  async function enterWorkspace(page, service, title, capture) {
    await page.getByRole('tab', { name: 'Ecosystem', exact: true }).tap();
    await text(page, service).tap();
    await text(page, 'Ecosystem / ' + service).waitFor();
    try {
      await button(page, 'Overview').tap({ timeout: 20000 });
    } catch (cause) {
      await capture('content-' + service.toLowerCase() + '-workspace-entry-error');
      throw cause;
    }
    await text(page, title).waitFor();
  }
  async function enterGoodiesEditor(page, capture) {
    await enterWorkspace(page, 'Goodies', 'Goodies Admin', capture);
    await text(page, 'Content editor').tap();
    await text(page, 'Open Goodies Content Editor').tap();
  }

  await scenario('The workspace editor shortcuts reopen the same selected service in Content Studio', () => signIn(superAdmin, 'content-dedicated-editor-aliases', async (page, _requests, capture) => {
    await page.getByRole('tab', { name: 'Content', exact: true }).tap();
    await choose(page, 'Section', 'Editor');
    await choose(page, 'Main page', 'Settings');
    await button(page, 'Open Settings editor').tap();
    await button(page, 'Content Studio').tap();
    await button(page, 'Open Settings editor').waitFor();

    await enterGoodiesEditor(page, capture);
    await text(page, 'Goodies content').waitFor();
    await capture('content-goodies-workspace-editor');
    await button(page, 'Content Studio').tap();
    await button(page, 'Open Goodies editor').waitFor();
    await button(page, 'Open Goodies editor').tap();
    await text(page, 'Goodies content').waitFor();

    await enterWorkspace(page, 'Konsoliss', 'Konsoliss Operations', capture);
    await button(page, 'Open Konsoliss Content Editor').tap();
    await text(page, 'Konsoliss homepage CMS').waitFor();
    await capture('content-konsoliss-workspace-editor');
    await button(page, 'Content Studio').tap();
    await button(page, 'Open Konsoliss editor').waitFor();
  }));

  await scenario('Ecosystem-only staff reach the existing denial when following the Goodies Content editor shortcut', () => signIn(ecosystemStaff, 'content-goodies-workspace-denied', async (page, requests, capture) => {
    await enterGoodiesEditor(page, capture);
    await text(page, 'No access').waitFor();
    assert.equal(await text(page, 'Goodies content').count(), 0);
    assert.ok(!requests.some(row => row.method === 'POST' && /(?:save|publish).*cms/.test(row.path)));
    await capture('content-goodies-workspace-no-access');
    await button(page, 'Go to Ecosystem').tap();
    await text(page, 'Ecosystem Services').waitFor();
  }));
}

module.exports = { installCmsReads, verifyContent };
