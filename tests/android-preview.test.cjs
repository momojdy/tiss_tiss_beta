const assert = require('node:assert/strict');
const test = require('node:test');
const { ready } = require('../scripts/android-preview-ci.cjs');
const { verifyBuild } = require('../scripts/android-preview-ota.cjs');
const { expo } = require('../app.json');
const { build } = require('../eas.json');

test('preview is a standalone customer APK with launch checks and embedded fallback', () => {
  const { preview } = build;
  assert.equal(preview.channel, 'preview');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.credentialsSource, 'remote');
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.developmentClient, false);
  assert.equal(preview.android.buildType, 'apk');
  assert.equal(preview.env.EXPO_PUBLIC_SUPABASE_URL, build.production.env.EXPO_PUBLIC_SUPABASE_URL);
  const config = profile => JSON.parse(require('node:child_process').execFileSync(process.execPath,
    ['-e', 'console.log(JSON.stringify(require("./app.config")({config:require("./app.json").expo})))'],
    { cwd: require('node:path').resolve(__dirname, '..'), env: { ...profile.env, WANTISS_ANDROID_APPLICATION_ID: 'com.wantiss.synthetic' } }));
  const app = config(preview);
  assert.equal(app.android.package, 'com.wantiss.synthetic');
  assert.equal(app.android.runtimeVersion.policy, 'fingerprint');
  assert.equal(app.updates.url, 'https://u.expo.dev/' + expo.extra.eas.projectId);
  assert.equal(app.updates.checkAutomatically, 'ON_LOAD');
  assert.equal(app.updates.fallbackToCacheTimeout, 0);
  assert.deepEqual(app.android.permissions, expo.android.permissions);
  assert.equal(config(build.production).updates, undefined);
  assert.equal(config(build.development).android.package, 'com.wantiss.app.development');
});

test('only a matching installed preview build can receive the update', () => {
  const apk = { app: { id: expo.extra.eas.projectId }, id: 'installed', platform: 'ANDROID',
    status: 'FINISHED', distribution: 'INTERNAL', buildProfile: 'preview', appIdentifier: 'customer',
    updateChannel: { name: 'preview' }, runtime: { version: 'native' } };
  const check = overrides => verifyBuild({ ...apk, ...overrides }, 'installed', 'customer', 'native');
  check({});
  for (const change of [{ app: null }, { id: 'other' }, { platform: 'IOS' }, { status: 'ERRORED' },
    { distribution: 'STORE' }, { buildProfile: 'development' }, { appIdentifier: 'other' },
    { updateChannel: null }, { runtime: null }, { runtime: { version: 'changed' } }]) {
    assert.throws(() => check(change));
  }
});

test('wait for core and path-specific workflows and reject incomplete or unsuccessful results', () => {
  const runs = ['expo-validation', 'typecheck-and-build', 'wtx-tb-001-design-guard'].map((name, id) =>
    ({ id, path: '.github/workflows/' + name + '.yml', status: 'completed', conclusion: 'success' }));
  const check = workflow_runs => ready({ workflow_runs, total_count: workflow_runs.length }, '99');
  assert.equal(check([...runs, { id: 99 }]), true);
  assert.equal(check(runs.slice(1)), false);
  assert.equal(check([...runs, { status: 'queued' }]), false);
  for (const conclusion of ['failure', 'cancelled', 'skipped', 'timed_out']) {
    assert.throws(() => check([...runs, { status: 'completed', conclusion }]));
  }
  assert.throws(() => ready({ workflow_runs: runs, total_count: 101 }, '99'));
});
