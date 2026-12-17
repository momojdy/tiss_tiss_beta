const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async ({ actors, businesses, pg, scenario, signIn, withPage, evidence, adminOrigin }) => {
  const { owner, foreignOwner, reviewer, eligibleEmpty } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  const subject = 'Business data export request';
  const requestPath = '/rest/v1/settings_support_requests';
  const snapshotPath = '/rest/v1/rpc/wantiss_admin_dashboard_snapshot';
  const message = `Please review my data export request. Business reference: ${businesses.ownerBusiness}`;
  let receiptId;
  pg(fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261012172018_add_settings_support_requests.sql'), 'utf8'));
  pg("notify pgrst,'reload schema'");
  const profile = pg(`select coalesce(nullif(p.full_name,''),u.raw_user_meta_data->>'full_name',split_part(u.email,'@',1))
    from auth.users u left join public.profiles p on p.id=u.id where u.id='${owner.id}'`);
  const initials = profile.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
  assert.ok(initials);

  await scenario('Business Space sends one scoped export intake and shows its persisted receipt', () =>
    withPage({}, async ui => {
      await signIn(ui, owner);
      await ui.text(businesses.ownerName).waitFor();
      await ui.button(initials).tap();
      await ui.text('Profile').waitFor();
      await ui.text('Security and privacy').tap();
      const action = ui.text('Download my data');
      const created = ui.page.waitForResponse(response => new URL(response.url()).pathname === requestPath
        && response.request().method() === 'POST');
      await action.tap();
      const response = await created;
      assert.ok(response.ok());
      const receipt = await response.json();
      assert.match(receipt.id, /^[a-f0-9-]{36}$/i);
      receiptId = receipt.id;
      await ui.text('Request received. Support will review your request.').waitFor();
      await ui.text(receipt.id).waitFor();
      const owned = await owner.sdk.from('settings_support_requests').select('id,subject,message,status').eq('subject', subject);
      assert.equal(owned.error, null);
      assert.deepEqual(owned.data, [{ id:receipt.id, subject, message, status:'open' }]);
      const foreign = await foreignOwner.sdk.from('settings_support_requests').select('id').eq('id', receipt.id);
      assert.equal(foreign.error, null);
      assert.deepEqual(foreign.data, []);
      assert.equal(ui.requests.filter(request => request.path === requestPath && request.method === 'POST').length, 1);
      await ui.screenshot('business-data-export-intake');
      evidence.cases.push({ name:'business-data-export-intake', persistedReceipt:true, exactWorkspace:true, foreignDenied:true, submitted:1 });
    }));

  if (!adminOrigin) return;
  assert.match(reviewer.id, /^[a-f0-9-]{36}$/i);
  assert.match(eligibleEmpty.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.wantiss_admin_staff(user_id,display_name) values ('${eligibleEmpty.id}', 'Census Overview Viewer');
      insert into public.wantiss_admin_permission_grants(staff_user_id,permission_key,access_level,granted_by,reason) values
        ('${reviewer.id}', 'overview', 'view', '${reviewer.id}', 'Local overview review'),
        ('${reviewer.id}', 'support', 'view', '${reviewer.id}', 'Local support review'),
        ('${eligibleEmpty.id}', 'overview', 'view', '${reviewer.id}', 'Local overview only');`);
  const snapshot = actor => actor.sdk.rpc('wantiss_admin_dashboard_snapshot', { p_domain: 'support' });
  const openOverview = (actor, check) => withPage({ appOrigin: adminOrigin }, async ui => {
    await ui.button('Sign in').waitFor({ timeout: 45000 });
    await ui.page.getByLabel('Work email', { exact: true }).fill(actor.email);
    await ui.page.getByLabel('Password', { exact: true }).fill(actor.password);
    await ui.button('Sign in').tap();
    await ui.text('Platform & Overview').waitFor();
    await check(ui);
    assert.ok(ui.requests.some(row => row.path === '/auth/v1/token' && row.status === 200));
    assert.ok(!ui.requests.some(row => row.path === requestPath && row.method !== 'GET'));
  });

  await scenario('Admin Support reads the exact Business Space intake from the same PostgreSQL fixture', async () => {
    const authorized = await snapshot(reviewer);
    assert.equal(authorized.error, null);
    assert.deepEqual(authorized.data.items.map(row => ({ id: row.id, user_id: row.user_id, subject: row.subject, message: row.message })),
      [{ id: receiptId, user_id: owner.id, subject, message }]);
    await openOverview(reviewer, async ui => {
      await ui.text('Open support case').tap();
      await ui.text('Support request').waitFor();
      await ui.text(receiptId).waitFor();
      await ui.text(message).waitFor();
      await ui.screenshot('admin-business-export-intake');
      await ui.button('Close').tap();
      await ui.text('Open support case').waitFor();
      assert.ok(ui.requests.some(row => row.path === snapshotPath && row.status === 200));
    });
    assert.equal((await snapshot(eligibleEmpty)).status, 403);
    await openOverview(eligibleEmpty, async ui => {
      assert.equal(await ui.text('Open support case').count(), 0);
      assert.equal(await ui.text(receiptId).count(), 0);
    });
    evidence.cases.push({ name: 'admin-business-export-intake', sameReceipt: true, sameWorkspace: true, readOnly: true, unrelatedStaffDenied: true, returnedToOverview: true });
  });
};
