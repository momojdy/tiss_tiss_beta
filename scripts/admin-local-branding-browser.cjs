const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrations = [
  '20261028184917_super_admin_branding_management.sql',
  '20261028184937_staff_branding_read_rpc.sql',
];
const readRpc = 'wantiss_admin_get_branding';
const saveRpc = 'wantiss_admin_save_branding';
const original = 'Census Private Branding';
const replacement = 'Census Verified Branding';
const savedLogo = 'synthetic/branding-logo.png';
const savedWordmark = 'synthetic/branding-wordmark.png';

function installBranding(pg, adminRepo) {
  for (const migration of migrations) {
    pg(fs.readFileSync(path.join(adminRepo, 'supabase/migrations', migration), 'utf8'));
  }
}

async function verifyBranding({ actors, anonymous, pg, report, scenario, signIn }) {
  const { superAdmin, suspendedStaff, contentViewer, contentEditor } = actors;
  pg(`insert into public.wantiss_admin_branding(id, brand_name, logo_storage_path, wordmark_storage_path)
    values (1, '${original}', '${savedLogo}', '${savedWordmark}');
    insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason) values
      ('${contentViewer.id}', 'settings', 'view', '${superAdmin.id}', 'Local Settings read'),
      ('${contentEditor.id}', 'settings', 'edit', '${superAdmin.id}', 'Local Settings edit');`);
  report.brandingMigrations = migrations;

  await scenario('Branding reads require active staff, and a Content edit grant cannot publish branding', async () => {
    for (const actor of [superAdmin, contentViewer, contentEditor]) {
      const result = await actor.sdk.rpc(readRpc);
      assert.equal(result.error, null, result.error?.message);
      assert.equal(result.data.brand_name, original);
    }
    for (const client of [anonymous, suspendedStaff.sdk]) {
      assert.equal((await client.rpc(readRpc)).error?.code, '42501');
    }
    const denied = await contentEditor.sdk.rpc(saveRpc, { p_brand_name: replacement });
    assert.equal(denied.error?.code, '42501');
    assert.equal((await superAdmin.sdk.rpc(readRpc)).data.brand_name, original);
  });

  const label = (page, name) => page.getByText(name, { exact: true });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  async function openSettings(page) {
    await page.getByLabel(/^Account menu for /).tap();
    await button(page, 'Settings').tap();
    await label(page, 'Settings').waitFor();
  }

  await scenario('Super Admin waits for the saved branding, publishes once and returns to Settings', () => signIn(superAdmin, 'branding-super-admin', async (page, requests, capture) => {
    await label(page, 'Platform & Overview').waitFor();
    await label(page, 'census_account_reviewed · account_restriction').waitFor();
    await openSettings(page);
    let resumeRead;
    const readHeld = new Promise(resolve => { resumeRead = resolve; });
    await page.route('**/rest/v1/rpc/' + readRpc, async route => {
      await readHeld;
      await route.fallback();
    });
    const publish = button(page, 'Publish brand identity');
    try {
      await label(page, 'Branding & identity').tap();
      await label(page, 'Branding & Identity').waitFor();
      await label(page, 'Loading saved branding…').waitFor({ timeout: 3000 });
      assert.equal(await publish.count(), 0);
      assert.ok(!requests.some(row => row.path.endsWith('/' + saveRpc)));
      await capture('branding-awaiting-saved-record');
    } finally {
      resumeRead();
    }
    const name = page.getByLabel('Brand name', { exact: true });
    await name.waitFor();
    assert.equal(await name.inputValue(), original);
    await name.fill(replacement);
    await publish.tap();
    await label(page, 'Brand identity published.').waitFor();
    assert.equal(requests.filter(row => row.path.endsWith('/' + saveRpc) && row.status === 200).length, 1);
    const stored = await superAdmin.sdk.rpc(readRpc);
    assert.equal(stored.data.brand_name, replacement);
    assert.equal(stored.data.logo_storage_path, savedLogo);
    assert.equal(stored.data.wordmark_storage_path, savedWordmark);
    const audit = await superAdmin.sdk.rpc('wantiss_admin_audit_read');
    assert.equal(audit.error, null, audit.error?.message);
    const event = audit.data.find(row => row.action === 'branding_updated');
    assert.equal(event?.actor_user_id, superAdmin.id);
    assert.equal(event?.before_state.brand_name, original);
    assert.equal(event?.after_state.brand_name, replacement);
    await capture('branding-isolated-publish');
    await button(page, 'Settings').tap();
    await label(page, 'Branding & identity').waitFor();
  }));

  await scenario('Settings grants expose Settings and keep the protected Branding editor hidden', async () => {
    for (const [actor, name] of [[contentViewer, 'branding-view-excluded'], [contentEditor, 'branding-edit-excluded']]) {
      await signIn(actor, name, async (page, requests) => {
        await label(page, 'Content Studio').waitFor();
        await openSettings(page);
        await label(page, 'Appearance').waitFor();
        assert.equal(await label(page, 'Branding & identity').count(), 0);
        assert.ok(!requests.some(row => row.path.endsWith('/' + saveRpc)));
      });
    }
  });
}

module.exports = { installBranding, verifyBranding };
