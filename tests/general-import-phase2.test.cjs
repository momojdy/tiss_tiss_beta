const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,'../src/screens/businessSpace',file), 'utf8');
test('General is a self-service feature in its own workspace', () => {
  const shared = read('BusinessSpaceShared.tsx');
  assert.match(shared, /key: 'general', name: 'General'[^\n]*flow: \[\], steps: \[\]/);
  assert.doesNotMatch(shared, /key: 'general'[^\n]*approval:/);
  const general = read('BusinessSpaceGeneral.tsx');
  assert.match(general, /'deactivate_feature' : 'activate_feature'/);
  assert.match(general, /p_feature: 'general'/);
  assert.match(read('BusinessSpaceScreen.tsx'), /feature: FeatureRoute/);
  assert.match(read('BusinessSpaceMarketplaceScreens.tsx'), /if \(k === 'general'\) return <GeneralFeaturePage/);
  assert.match(read('BusinessSpaceMarketplaceScreens.tsx'), /<GeneralFeatureRow/);
  assert.match(read('BusinessSpaceScreen.tsx'), /if \(feature === 'general'\) \{ nav.go\('feature', \{ k: 'general' \}\)/);
});
test('application is separated from activation and no provider/publish call is exposed', () => {
  const general = read('BusinessSpaceGeneral.tsx');
  assert.match(general, /general.active && !general.e && !general.l/);
  assert.match(general, /data.applications_enabled && owner/);
  assert.match(general, /wantiss_import_submit_request/);
  assert.match(general, /wantiss_import_get_access/);
  assert.doesNotMatch(general, /supabase.functions.invoke|wantiss_import_reserve|publish_product|apify\.com/);
});
test('notifications are workspace scoped', () => {
  const source = read('BusinessSpaceCommunicationScreens.tsx');
  assert.match(source, /x.destination === 'business_general'[^\n]*String\(metadata.business_id\) === app.biz.id/);
});
