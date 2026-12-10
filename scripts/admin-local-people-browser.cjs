const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const restrictionMigration = '20261024112351_server_account_restrictions.sql';
const auditMigration = '20261024110642_fix_admin_snapshot_and_audit.sql';
const staffName = 'Census Duplicate Staff';
const accountName = 'Census Restricted Account';
const reason = 'Synthetic People restriction';

function installRestrictionReads(pg) {
  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations', restrictionMigration), 'utf8');
  const schema = migration.split('create or replace function public.wantiss_admin_apply_account_restriction')[0];
  assert.ok(schema.includes("wantiss_has_permission('accounts.restrict','view')"), 'Load the tracked account restriction read policy');
  pg(schema);
  const audit = fs.readFileSync(path.join(__dirname, '../supabase/migrations', auditMigration), 'utf8');
  const rpc = audit.match(/create or replace function public\.wantiss_admin_audit_read\(\)[\s\S]+$/)?.[0];
  assert.ok(rpc, 'Load the tracked audit read RPC');
  pg(rpc);
}

async function verifyPeople({ actors, pg, scenario, signIn, linkedBusiness, otherBusiness, originalName }) {
  const { superAdmin, peopleViewer, contentViewer, contentEditor, financeStaff } = actors;
  pg(`update public.wantiss_admin_staff set display_name = '${staffName}' where user_id in ('${contentViewer.id}', '${contentEditor.id}');
    insert into public.wantiss_admin_staff(user_id, display_name) values ('${peopleViewer.id}', 'Census People Viewer');
    insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason) values
      ('${peopleViewer.id}', 'people', 'view', '${superAdmin.id}', 'Local People view grant'),
      ('${peopleViewer.id}', 'accounts.restrict', 'view', '${superAdmin.id}', 'Local restriction read grant');
    insert into public.profiles(id, full_name) values ('${financeStaff.id}', '${accountName}');
    insert into public.wantiss_admin_account_restrictions(target_user_id, kind, scope, reason, starts_at, ends_at, created_by)
    values ('${financeStaff.id}', 'Suspension', 'all', '${reason}', now() - interval '1 day', now() + interval '1 day', '${superAdmin.id}');
    insert into public.wantiss_admin_account_restrictions(target_user_id, kind, scope, reason, starts_at, created_by, status, lifted_at, lifted_by, lift_reason)
    values ('${financeStaff.id}', 'Suspension', 'Goodies', 'Synthetic earlier restriction', now() - interval '3 days', '${superAdmin.id}',
      'lifted', now() - interval '2 days', '${superAdmin.id}', 'Synthetic reinstatement');`);

  await scenario('People viewer reads only their own staff records and the permitted restriction snapshot', async () => {
    const own = await peopleViewer.sdk.from('wantiss_admin_staff').select('user_id');
    assert.equal(own.error, null, own.error?.message);
    assert.deepEqual(own.data, [{ user_id: peopleViewer.id }]);
    const restrictions = actor => actor.sdk.from('wantiss_admin_account_restrictions').select('target_user_id,reason,status').order('starts_at');
    const allowed = await restrictions(peopleViewer);
    assert.equal(allowed.error, null, allowed.error?.message);
    assert.deepEqual(allowed.data, [
      { target_user_id: financeStaff.id, reason: 'Synthetic earlier restriction', status: 'lifted' },
      { target_user_id: financeStaff.id, reason, status: 'active' },
    ]);
    const excluded = await restrictions(contentViewer);
    assert.equal(excluded.error, null, excluded.error?.message);
    assert.deepEqual(excluded.data, []);
  });

  const text = (root, label) => root.getByText(label, { exact: true });
  const button = (root, label) => root.getByRole('button', { name: label, exact: true });
  await scenario('Super Admin opens distinct grants for duplicate staff names from the access matrix and employee list', () => signIn(superAdmin, 'people-staff-identity', async (page, requests, capture) => {
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    const rows = page.getByRole('button').filter({ has: text(page, staffName) });
    await rows.nth(3).waitFor();
    const grants = [];
    for (const row of [rows.nth(0), rows.nth(3)]) {
      await row.tap();
      await button(page, 'Edit access').tap();
      const grant = page.getByText(/^content\.manage · (view|edit)$/);
      await grant.waitFor();
      grants.push(await grant.textContent());
      await button(page, 'Close').last().tap();
      await button(page, 'Close').tap();
    }
    assert.deepEqual(grants.sort(), ['content.manage · edit', 'content.manage · view']);
    await capture('people-duplicate-staff-rows');
    assert.ok(requests.filter(row => row.path === '/rest/v1/wantiss_admin_permission_grants' && row.status === 200).length >= 3);
  }));

  await scenario('Super Admin reads the canonical Permissions list and opens the selected staff grant', () => signIn(superAdmin, 'people-permissions-register', async (page, requests, capture) => {
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    await button(page, 'People section').tap();
    await button(page, 'Permissions').tap();
    await text(page, 'Running grants').first().waitFor();
    const search = page.getByLabel('Search grants by person, access or file', { exact: true });
    await search.fill(staffName);
    const editor = page.getByRole('button').filter({ hasText: /content\.manage · edit/i }).filter({ hasText: staffName });
    await editor.first().waitFor({ timeout: 8000 });
    const viewer = page.getByRole('button').filter({ hasText: /content\.manage · view/i }).filter({ hasText: staffName });
    await viewer.first().waitFor();
    await capture('people-permissions-canonical-list');
    for (const [row, selected, other, label] of [
      [editor, 'edit', 'view', 'editor'],
      [viewer, 'view', 'edit', 'viewer'],
    ]) {
      await row.first().tap();
      await button(page, 'Edit access').tap();
      await text(page, `content.manage · ${selected}`).waitFor();
      assert.equal(await text(page, `content.manage · ${other}`).count(), 0);
      await capture(`people-permissions-selected-${label}`);
      await button(page, 'Close').last().tap();
      await button(page, 'Close').tap();
      await row.first().waitFor();
    }
    assert.ok(requests.some(row => row.path === '/rest/v1/wantiss_admin_permission_grants' && row.status === 200));
    assert.ok(!requests.some(row => row.path === '/functions/v1/wantiss-admin-staff' ||
      (row.path === '/rest/v1/wantiss_admin_permission_grants' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(row.method))));
  }));

  await scenario('People viewer opens the persisted restriction from Accounts and Restrictions with read-only controls', () => signIn(peopleViewer, 'people-viewer-restriction', async (page, requests, capture) => {
    await text(page, 'Census People Viewer').first().waitFor();
    assert.deepEqual(await page.getByRole('tab').allTextContents(), ['People']);
    await button(page, 'People section').tap();
    assert.equal(await button(page, 'Permissions').count(), 0);
    assert.equal(await button(page, 'Requests').count(), 0);
    await button(page, 'Accounts').tap();
    await text(page, accountName).tap();
    await text(page, `Customer · ${financeStaff.id}`).waitFor();
    assert.equal(await button(page, 'Pause account').count(), 0);
    assert.equal(await button(page, 'Lift').count(), 0);
    await button(page, 'Close').tap();
    await button(page, 'People section').tap();
    await button(page, 'Restrictions').tap();
    await text(page, `${accountName} · Lifted suspension`).waitFor();
    await text(page, `${accountName} · Suspended`).first().tap();
    await text(page, `Customer · ${financeStaff.id}`).waitFor();
    await page.getByText(new RegExp(reason)).last().waitFor();
    await text(page, 'Lifted suspension').waitFor();
    assert.equal(await button(page, 'Ban account').count(), 0);
    assert.ok(requests.some(row => row.path === '/rest/v1/wantiss_admin_account_restrictions' && row.status === 200));
    await capture('people-restriction-account');
  }));

  const unlinkedApplication = '20000000-0000-4000-8000-000000000003';
  const unlinkedName = 'Census Application Awaiting Workspace';
  pg(`insert into public.business_applications (id, user_id, business_name) values
    ('${unlinkedApplication}', '${peopleViewer.id}', '${unlinkedName}')`);

  await scenario('People Businesses opens the exact linked profile or the application when a workspace is still unlinked', () => signIn(superAdmin, 'people-business-link', async (page, _requests, capture) => {
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    await button(page, 'People section').tap();
    await button(page, 'Businesses').tap();
    await text(page, originalName).tap();
    await text(page, 'Business profile').waitFor();
    await text(page, linkedBusiness).waitFor();
    assert.equal(await text(page, otherBusiness).count(), 0);
    await capture('people-linked-business-profile');
    await button(page, 'People').tap();
    await text(page, originalName).waitFor();
    await text(page, unlinkedName).tap();
    await text(page, 'Operations Queue').waitFor();
    assert.equal(await page.getByLabel('Search business, reviewer, service', { exact: true }).inputValue(), unlinkedApplication);
    await text(page, unlinkedName).tap();
    await text(page, 'Server-submitted documents').waitFor();
    await capture('people-unlinked-application');
  }));

  const auditAction = 'census_account_reviewed';
  const auditTitle = auditAction + ' · account_restriction';
  const seededAuditId = pg(`insert into public.wantiss_admin_audit_log(actor_user_id, action, resource_type, resource_id)
    values ('${superAdmin.id}', '${auditAction}', 'account_restriction', '${financeStaff.id}') returning id`);

  await scenario('The audit RPC returns the seeded event for authorized staff and an empty result without audit access', async () => {
    const read = actor => actor.sdk.rpc('wantiss_admin_audit_read');
    const visible = await read(superAdmin);
    assert.equal(visible.error, null, visible.error?.message);
    assert.ok(visible.data.some(row => String(row.id) === seededAuditId && row.action === auditAction && row.actor_user_id === superAdmin.id));
    const excluded = await read(peopleViewer);
    assert.equal(excluded.error, null, excluded.error?.message);
    assert.deepEqual(excluded.data, []);
  });

  await scenario('Super Admin reads the selected Audit log event and returns to the list', () => signIn(superAdmin, 'people-audit-event', async (page, requests, capture) => {
    await page.getByRole('tab', { name: 'People', exact: true }).tap();
    await button(page, 'People section').tap();
    await button(page, 'Audit log').tap();
    await text(page, auditTitle).tap();
    await text(page, 'Audit event').waitFor();
    await text(page, superAdmin.id).waitFor();
    await capture('people-audit-event-drawer');
    await button(page, 'Close').tap();
    await text(page, auditTitle).waitFor();
    assert.ok(requests.some(row => row.path === '/rest/v1/rpc/wantiss_admin_audit_read' && row.status === 200));
  }));

  await scenario('No access gives a truthful fallback when staff access requests cannot be persisted', () => signIn(actors.ecosystemStaff, 'people-access-request-unavailable', async (page, requests, capture) => {
    await text(page, 'Ecosystem Services').waitFor();
    await text(page, 'Stays').tap();
    await text(page, 'Transactions matched').tap();
    await text(page, 'No access').waitFor();
    const fallback = text(page, 'Access requests are unavailable here. Ask a Super Admin for access.');
    const beforeRequest = requests.length;
    await button(page, 'Request access').tap();
    await fallback.waitFor();
    assert.equal(await button(page, 'Send request').count(), 0);
    await capture('people-no-access-request-unavailable');
    await button(page, 'Go to Ecosystem').tap();
    await text(page, 'Ecosystem Services').waitFor();
    await page.getByLabel(/^Account menu for /).tap();
    await text(page, 'My requests').waitFor();
    await text(page, 'No requests yet.').waitFor();
    await fallback.waitFor({ state: 'hidden' });
    await button(page, 'Request access').tap();
    await fallback.waitFor();
    assert.equal(await button(page, 'Send request').count(), 0);
    const readRpcPaths = new Set(['/rest/v1/rpc/wantiss_admin_dashboard_snapshot', '/rest/v1/rpc/wantiss_admin_audit_read']);
    const unexpectedWrites = requests.slice(beforeRequest).filter(row =>
      ['POST', 'PATCH', 'PUT', 'DELETE'].includes(row.method) && !(row.method === 'POST' && readRpcPaths.has(row.path)));
    assert.deepEqual(unexpectedWrites, []);
  }));
}

module.exports = { installRestrictionReads, verifyPeople };
