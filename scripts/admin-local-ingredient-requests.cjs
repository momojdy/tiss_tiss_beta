const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pageRpc = 'wantiss_admin_list_ingredient_requests_page';
const ingredient = 'Census ingredient request';
const ownNotice = 'Census ingredient review notice';
const deniedNotice = 'Census restricted ingredient notice';
const ownNoticeId = '70000000-0000-4000-8000-000000000001';
const readMigration = name => fs.readFileSync(path.join(__dirname, '../supabase/migrations', name), 'utf8');

function installIngredientReads(pg) {
  const scope = readMigration('20261118033451_goodies_scoped_staff_permissions.sql');
  const contracts = readMigration('20261118033204_goodies_vendor_builder_and_request_contracts.sql');
  const workflow = readMigration('20261031120000_goodies_ingredient_request_workflow.sql');
  const permission = scope.match(/create function private\.goodies_has_staff_permission\([\s\S]+?revoke all on function private\.goodies_has_staff_permission\(text,text\) from public,anon,authenticated;/)?.[0];
  const requests = contracts.match(/create function public\.wantiss_admin_list_ingredient_requests_page\([\s\S]+?grant execute on function public\.wantiss_admin_list_ingredient_requests_page\(integer,integer,boolean\) to authenticated;/)?.[0];
  const library = workflow.match(/create or replace function public\.wantiss_admin_list_library_ingredients\(\)[\s\S]+?end \$\$;/)?.[0];
  assert.ok(permission && requests && library, 'Reconcile the tracked Goodies ingredient read functions.');
  pg(`
    ${permission.replace('create function', 'create or replace function')}
    ${requests.replace('create function', 'create or replace function')}
    ${library.replace('public.wantiss_has_permission(', 'private.goodies_has_staff_permission(')}
    revoke all on function public.wantiss_admin_list_library_ingredients() from public, anon;
    grant execute on function public.wantiss_admin_list_library_ingredients() to authenticated;
    alter table public.notifications enable row level security;
    grant select, update (read) on public.notifications to authenticated;
    create policy local_admin_notification_read on public.notifications for select to authenticated using (user_id = auth.uid());
    create policy local_admin_notification_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  `);
}

async function verifyIngredientRequests({ actors, anonymous, pg, scenario, signIn, linkedBusiness }) {
  const { requestViewer, ecosystemStaff, superAdmin } = actors;
  pg(`
    insert into public.wantiss_admin_staff(user_id, display_name, role, status)
    values ('${requestViewer.id}', 'Census Request Viewer', 'staff', 'active');
    insert into public.wantiss_admin_permission_grants(staff_user_id, permission_key, access_level, granted_by, reason)
    values ('${requestViewer.id}', 'analytics', 'view', '${superAdmin.id}', 'Local shell entry'),
      ('${requestViewer.id}', 'goodies.requests', 'view', '${superAdmin.id}', 'Local ingredient read');
    insert into public.goodies_ingredient_requests(id, business_id, requested_by, name, builder, status)
    values ('70000000-0000-4000-8000-000000000003', '${linkedBusiness}', '${requestViewer.id}', '${ingredient}', 'pizza', 'submitted');
    insert into public.notifications(id, user_id, title, body, notification_type, read, destination, metadata)
    values ('${ownNoticeId}', '${requestViewer.id}', '${ownNotice}', 'Isolated ingredient request', 'goodies_ingredient_request', false, 'goodiesIngredientRequests', '{}'),
      ('70000000-0000-4000-8000-000000000002', '${ecosystemStaff.id}', '${deniedNotice}', 'Isolated role gate check', 'goodies_ingredient_request', false, 'goodiesIngredientRequests', '{}');
  `);

  const args = { p_offset: 0, p_limit: 50, p_waiting: true };
  await scenario('Isolated ingredient reads allow the request viewer and deny other roles', async () => {
    const allowed = await requestViewer.sdk.rpc(pageRpc, args);
    assert.equal(allowed.error, null, allowed.error?.message);
    assert.deepEqual(allowed.data.map(row => row.name), [ingredient]);
    assert.equal((await ecosystemStaff.sdk.rpc(pageRpc, args)).error?.code, '42501');
    assert.ok((await anonymous.rpc(pageRpc, args)).error);
    const foreign = await ecosystemStaff.sdk.from('notifications').select('id').eq('id', ownNoticeId);
    assert.equal(foreign.error, null, foreign.error?.message);
    assert.deepEqual(foreign.data, []);
  });

  await scenario('Admin request viewer follows its notification to the read-only Ingredient requests route', () =>
    signIn(requestViewer, 'ingredient-request-notification-return', async (page, requests, capture) => {
      await page.getByText('Platform & Analytics', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Notifications', exact: true }).tap();
      assert.equal(await page.getByText(deniedNotice, { exact: true }).count(), 0);
      await page.getByText(ownNotice, { exact: true }).tap();
      await page.getByText('Ingredient requests', { exact: true }).waitFor();
      await page.getByText(ingredient, { exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Approve', exact: true }).isDisabled(), true);
      assert.equal(await page.getByRole('button', { name: 'Save rules', exact: true }).isDisabled(), true);
      assert.equal(pg(`select read from public.notifications where id='${ownNoticeId}'`), 'true');
      assert.ok(requests.some(request => request.path === `/rest/v1/rpc/${pageRpc}` && request.status === 200));
      await capture('ingredient-request-notification-view');
      await page.getByRole('tab', { name: 'Analytics', exact: true }).tap();
      await page.getByText('Platform & Analytics', { exact: true }).waitFor();
    }));

  await scenario('Admin Ecosystem-only staff cannot bypass the ingredient grant from a notification', () =>
    signIn(ecosystemStaff, 'ingredient-request-ecosystem-return', async (page, requests, capture) => {
      await page.getByText('Ecosystem Services', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Notifications', exact: true }).tap();
      await page.getByText(deniedNotice, { exact: true }).tap();
      await page.getByText('No access', { exact: true }).waitFor();
      assert.equal(await page.getByText(ingredient, { exact: true }).count(), 0);
      assert.ok(!requests.some(request => request.path === `/rest/v1/rpc/${pageRpc}`));
      await capture('ingredient-request-notification-denial');
      await page.getByRole('button', { name: 'Go to Ecosystem', exact: true }).tap();
      await page.getByText('Ecosystem Services', { exact: true }).waitFor();
    }));
}

module.exports = { installIngredientReads, verifyIngredientRequests };
