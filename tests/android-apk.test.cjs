const assert = require('node:assert/strict');
const test = require('node:test');
const { problems } = require('../scripts/android-apk-check.cjs');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('require customer configuration without leaking variable values', () => {
  const valid = {
    WANTISS_ANDROID_APPLICATION_ID: 'com.wantiss.app',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_test_value_only',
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

test('Android preview and preview updates use OpenStreetMap while other builds keep the native provider', () => {
  const vm = require('node:vm');
  const root = join(__dirname, '..');
  const port = name => {
    if (['node:crypto', 'node:fs', 'node:path'].includes(name)) return require(name);
    assert.equal(name, '@sentry/react-native/metro');
    return { getSentryExpoConfig: () => ({resolver:{assetExts:[]}}) };
  };
  port.resolve = name => require.resolve(join(root, name));
  const mod = {};
  const env = {...require('../eas.json').build.preview.env, EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY:'not-used-in-preview'};
  vm.runInNewContext(readFileSync(join(root,'metro.config.js'),'utf8'), {module:mod,require:port,process:{env},__dirname:root});
  const resolve = (platform, name='react-native-maps') => mod.exports.resolver.resolveRequest({resolveRequest:()=>({filePath:'standard'})},name,platform).filePath;
  assert.equal(resolve('android'),join(root,'src/components/previewMap/OpenStreetMap.tsx'));
  assert.equal(resolve('android','react-native-svg'),'standard');
  assert.equal(resolve('ios'),'standard');
  assert.match(resolve('web'),/NativeMap\.web\.tsx$/);
  const config = JSON.parse(require('node:child_process').execFileSync(process.execPath,
    ['-e','console.log(JSON.stringify(require("./app.config")({config:require("./app.json").expo})))'], {cwd:root,env}));
  assert.equal(config.android.config?.googleMaps,undefined);
  delete env.WANTISS_ANDROID_PREVIEW;
  assert.equal(resolve('android'),'standard');
});

test('preview map projects real locations, fits padded routes and limits requests to visible map tiles', () => {
  const ts = require('typescript');
  const source = readFileSync(join(__dirname,'../src/components/previewMap/projection.ts'),'utf8');
  const code = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const map = {};
  require('node:vm').runInNewContext(code,{exports:map});
  const size = {width:375,height:490};
  const places = [{latitude:18.54,longitude:-72.33},{latitude:18.58,longitude:-72.29}];
  assert.equal(map.fit([],size),null);
  const camera=map.fit(places,size,{top:30,bottom:150,left:45,right:45});
  for (const place of places) {
    const pt=map.screen(place,camera,size);
    assert.ok(pt.x >= 44.99 && pt.x <= 330.01 && pt.y >= 29.99 && pt.y <= 340.01);
    const ll=map.coordinate(pt,camera,size);
    assert.ok(Math.abs(ll.latitude-place.latitude)<1e-8 && Math.abs(ll.longitude-place.longitude)<1e-8);
  }
  for (const center of [...places,{latitude:84,longitude:179.99}]) {
    const tiles=map.visibleTiles({center,zoom:12},size);
    assert.ok(tiles.length>0 && tiles.length<=9);
    for (const t of tiles) {
      assert.match(t.uri,/^https:\/\/tile\.openstreetmap\.org\/12\/\d+\/\d+\.png$/);
      assert.ok(t.left < size.width && t.top < size.height && t.left+t.side>0 && t.top+t.side>0);
    }
  }
});

test('APK request includes the Firebase client for fingerprinting and cleans up even if EAS fails', () => {
  const fs = require('node:fs');
  const { spawnSync } = require('node:child_process');
  const workflow = readFileSync(join(__dirname, '../.github/workflows/android-apk.yml'), 'utf8');
  const step = workflow.split('Request a single Android APK')[1];
  assert.match(step, /FIREBASE_CLIENT: \$\{\{ secrets.WANTISS_GOOGLE_SERVICES_JSON_BASE64 \}\}/);
  const packageName = step.match(/WANTISS_ANDROID_APPLICATION_ID: (\S+)/)[1];
  const script = step.split('run: |\n')[1];
  const dir = fs.mkdtempSync(join(require('node:os').tmpdir(), 'apk-check-'));
  try {
    const client = Buffer.from('{"test":"client"}\n').toString('base64');
    const stub = `eas() {
      [[ "$WANTISS_ANDROID_APPLICATION_ID" == com.wantiss.app && -z "\${FIREBASE_CLIENT-}" ]] || return 8
      [[ "$(stat -c %a "$GOOGLE_SERVICES_JSON")" == 600 ]] || return 9
      [[ "$(base64 < "$GOOGLE_SERVICES_JSON")" == "${client}" ]] || return 10
      printf '[{"id":"test"}]'
      return "$RESULT"
    }`;
    for (const code of [0, 7]) {
      const result = spawnSync('bash', ['-c', stub + '\n' + script], {encoding:'utf8', env:{
        PATH: process.env.PATH, RUNNER_TEMP: dir, WANTISS_ANDROID_APPLICATION_ID: packageName,
        FIREBASE_CLIENT: client, RESULT: String(code),
      }});
      assert.equal(result.status, code, result.stderr);
      assert.doesNotMatch(result.stdout + result.stderr, /client/);
      assert.deepEqual(fs.readdirSync(dir), []);
    }
  } finally {
    fs.rmSync(dir, {recursive:true, force:true});
  }
});

test('only the preview limits Stripe Issuing dependencies and leaves release lint enabled', () => {
  const configure = require('../app.config');
  const plugin = './plugins/withPreviewStripeAndroid';
  const base = require('../app.json').expo;
  const before = process.env.WANTISS_ANDROID_PREVIEW;
  try {
    delete process.env.WANTISS_ANDROID_PREVIEW;
    assert.ok(!configure({config: base}).plugins.includes(plugin));
    process.env.WANTISS_ANDROID_PREVIEW = '1';
    assert.ok(configure({config: base}).plugins.includes(plugin));
  } finally {
    if (before === undefined) delete process.env.WANTISS_ANDROID_PREVIEW;
    else process.env.WANTISS_ANDROID_PREVIEW = before;
  }
  const source = readFileSync(join(__dirname, '..', plugin + '.js'), 'utf8');
  assert.match(source, /child.name == 'stripe_stripe-react-native'/);
  assert.match(source, /cfg.exclude group: 'com.google.android.gms', module: 'play-services-tapandpay'/);
  assert.doesNotMatch(source, /checkReleaseBuilds|abortOnError|lintOptions|module: 'stripe-android'/);
  const mod = { exports: {} };
  const requirePlugin = name => {
    if (name === 'expo-build-properties') return { withBuildProperties: (_, props) => props };
    if (name === 'expo/config-plugins') return { withProjectBuildGradle: config => config };
    throw Error('Unexpected plugin dependency');
  };
  require('node:vm').runInNewContext(source, { module: mod, require: requirePlugin });
  const { android } = mod.exports({});
  const expected = ['Activity$f', 'ActivityStarter', 'ActivityStarter$Args', 'ActivityStarter$Error',
    'EphemeralKeyProvider'].map(name => '-dontwarn com.stripe.android.pushProvisioning.PushProvisioning' + name);
  assert.deepEqual(android.extraProguardRules.split('\n'), expected);
  assert.equal(android.enableMinifyInReleaseBuilds, undefined);
});

test('preview builds require an available free Android slot and the existing default certificate', () => {
  const { freeSlot, signerDigest } = require('../scripts/android-apk-capacity.cjs');
  const plan = { used: 2, limit: 3 };
  const account = { name: 'wantiss', plan: 'Free' };
  const builds = { plan, android: { plan }, overage: { count: 0 } };
  assert.equal(freeSlot({ account, builds }), true);
  for (const change of [{ name: 'other' }, { plan: 'Starter' }]) {
    assert.equal(freeSlot({ account: { ...account, ...change }, builds }), false);
  }
  const full = { used: 3, limit: 3 };
  for (const change of [{ plan: full }, { android: { plan: full } }, { android: null },
    { plan: {} }, { overage: { count: 1 } }]) {
    assert.equal(freeSlot({ account, builds: { ...builds, ...change } }), false);
  }
  const key = { isDefault: true, androidKeystore: { sha256CertificateFingerprint: Array(32).fill('AB').join(':') } };
  const app = { applicationIdentifier: 'com.wantiss.app', androidAppBuildCredentialsList: [key] };
  assert.equal(signerDigest([app]), 'ab'.repeat(32));
  assert.equal(signerDigest([{ ...app, applicationIdentifier: 'other' }]), null);
  for (const list of [[], [key, key], [{ ...key, isDefault: false }], [{ ...key, androidKeystore: null }]]) {
    assert.equal(signerDigest([{ ...app, androidAppBuildCredentialsList: list }]), null);
  }
  const workflow = readFileSync(join(__dirname, '../.github/workflows/android-apk.yml'), 'utf8');
  assert.match(workflow, /node scripts\/android-apk-capacity\.cjs[^]*?eas build --platform android/);
});

test('Stayz category images have Android-compatible file extensions', () => {
  const directory = join(__dirname, '../src/assets/Stayz');
  for (const name of require('node:fs').readdirSync(directory).filter(name => /\.(png|jpe?g)$/i.test(name))) {
    const header = readFileSync(join(directory, name)).subarray(0, 8).toString('hex');
    assert.ok(/\.png$/i.test(name) ? header === '89504e470d0a1a0a' : header.startsWith('ffd8ff'), name);
  }
});
