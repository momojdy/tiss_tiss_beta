const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const restrictionMigration = '20261024112351_server_account_restrictions.sql';
const staffName = 'Census Duplicate Staff';
const accountName = 'Census Restricted Account';
const reason = 'Synthetic People restriction';

function installRestrictionReads(pg) {
  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations', restrictionMigration), 'utf8');
  const schema = migration.split('create or replace function public.wantiss_admin_apply_account_restriction')[0];
  assert.ok(schema.includes("wantiss_has_permission('accounts.restrict','view')"), 'Load the tracked account restriction read policy');
  pg(schema);
}

async function verifyPeople({ actors, pg, scenario, signIn }) {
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
}

module.exports = { installRestrictionReads, verifyPeople };
