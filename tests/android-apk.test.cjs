const assert = require('node:assert/strict');
const test = require('node:test');
const { problems } = require('../scripts/android-apk-check.cjs');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('require customer configuration without leaking variable values', () => {
  const valid = {
    WANTISS_ANDROID_APPLICATION_ID: 'com.wantiss.app',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_test_value_only',
    EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY: 'synthetic',
  };
  const listing = 'GOOGLE_SERVICES_JSON=hidden';
  assert.deepEqual(problems(valid, listing), []);
  for (const name of Object.keys(valid)) {
    assert.equal(problems({ ...valid, [name]: '' }, listing).length, 1);
  }
  assert.equal(problems(valid, 'GOOGLE_SERVICES_JSON_BACKUP').length, 1);
  const errors = problems({ ...valid, WANTISS_ANDROID_APPLICATION_ID: 'com.wantiss.app.development',
    EXPO_PUBLIC_SUPABASE_URL: 'https://example.invalid', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'invalid-value' }, listing);
  assert.equal(errors.length, 3);
  assert.doesNotMatch(errors.join(), /example\.invalid|invalid-value|app\.development/);
});

test('APK workflow defaults to checks and cannot submit or replace credentials', () => {
  const source = readFileSync(join(__dirname, '../.github/workflows/android-apk.yml'), 'utf8');
  assert.match(source, /workflow_dispatch:/);
  assert.match(source, /default: check/);
  assert.match(source, /github.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(source, /push:|pull_request|auto-submit|eas submit|eas update/);
  assert.match(source, /if: inputs.mode == 'build-with-confirmed-free-slot' && github.run_attempt == 1\n        env:[^]*?eas build --platform android --profile preview --freeze-credentials --non-interactive --no-wait/);
  assert.ok(source.indexOf('android-preview-ci.cjs') > source.indexOf('android-apk-check.cjs'));
  assert.ok(source.indexOf('eas build') > source.indexOf('android-preview-ci.cjs'));
});
