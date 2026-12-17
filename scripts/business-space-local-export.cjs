const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async ({ actors, businesses, pg, scenario, signIn, withPage, evidence }) => {
  const { owner, foreignOwner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  const subject = 'Business data export request';
  const requestPath = '/rest/v1/settings_support_requests';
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
      await ui.text('Request received. Support will review your request.').waitFor();
      await ui.text(receipt.id).waitFor();
      const owned = await owner.sdk.from('settings_support_requests').select('id,subject,message,status').eq('subject', subject);
      assert.equal(owned.error, null);
      assert.deepEqual(owned.data, [{ id:receipt.id, subject, message:`Please review my data export request. Business reference: ${businesses.ownerBusiness}`, status:'open' }]);
      const foreign = await foreignOwner.sdk.from('settings_support_requests').select('id').eq('id', receipt.id);
      assert.equal(foreign.error, null);
      assert.deepEqual(foreign.data, []);
      assert.equal(ui.requests.filter(request => request.path === requestPath && request.method === 'POST').length, 1);
      await ui.screenshot('business-data-export-intake');
      evidence.cases.push({ name:'business-data-export-intake', persistedReceipt:true, exactWorkspace:true, foreignDenied:true, submitted:1 });
    }));
};
