const assert = require('node:assert/strict');
const test = require('node:test');
const { ready } = require('../scripts/android-preview-ci.cjs');
const { verifyBuild } = require('../scripts/android-preview-ota.cjs');
const { expo } = require('../app.json');
const { build } = require('../eas.json');

test('OTA loads the preview application ID before exposing Firebase to app.config.js',
  { skip: process.platform === 'win32' }, t => {
    const fs = require('node:fs');
    const path = require('node:path');
    const root = path.resolve(__dirname, '..');
    const workflow = require('js-yaml').load(fs.readFileSync(
      path.join(root, '.github/workflows/android-preview.yml'), 'utf8'));
    const step = workflow.jobs.preview.steps.find(step => step.env?.FIREBASE_CLIENT);
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'preview-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const firebase = { project_info: { project_id: 'test', project_number: '123' },
      client: [{ client_info: { android_client_info: { package_name: 'com.wantiss.synthetic' } } }] };
    // EAS resolves the project from local config before fetching environment variables.
    // Substitute a config check for the publisher so this test never contacts Expo.
    const script = step.run.replace('node scripts/android-preview-ota.cjs',
      'node scripts/check-goodies-native-config.cjs android');
    assert.notEqual(script, step.run);
    const output = require('node:child_process').execFileSync('bash', ['-c', `
      eas() {
        [[ "$1" == env:exec && "$2" == preview && "$4" == --non-interactive ]] || return 1
        node -e 'require("./app.config")({config:require("./app.json").expo})'
        WANTISS_ANDROID_APPLICATION_ID=com.wantiss.synthetic sh -c "$3"
      }
      ${script}`], { cwd: root, env: {
      ...build.preview.env, PATH: process.env.PATH, RUNNER_TEMP: dir, EXPO_TOKEN: 'test',
      FIREBASE_CLIENT: Buffer.from(JSON.stringify(firebase)).toString('base64'),
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_test_value_only',
    } });
    assert.match(output.toString(), /PASS: android/);
    assert.deepEqual(fs.readdirSync(dir), []);
  });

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

test('only publish with confirmed free update users and bandwidth remaining', () => {
  const { freeUpdateAvailable } = require('../scripts/android-preview-ota.cjs');
  const usage = { account: { name: 'wantiss', plan: 'Free' }, updates: {
    uniqueUpdaters: { plan: { used: 1, limit: 3 }, overage: { count: 0 } },
    bandwidth: { plan: { usedBytes: 2, limitBytes: 4 }, overage: { usedBytes: 0 } },
  } };
  assert.equal(freeUpdateAvailable(usage), true);
  assert.equal(freeUpdateAvailable({}), false);
  assert.equal(freeUpdateAvailable({ ...usage, account: { name: 'wantiss', plan: 'Starter' } }), false);
  usage.updates.uniqueUpdaters.plan.used = 3;
  assert.equal(freeUpdateAvailable(usage), false);
  usage.updates.uniqueUpdaters.plan.used = 1;
  usage.updates.bandwidth.plan.usedBytes = 4;
  assert.equal(freeUpdateAvailable(usage), false);
});

test('runtime recovery only requests one explicitly authorized free-slot build; reuse is verified', async () => {
  const { explicitRecoveryRequest, recoverPreview } = require('../scripts/android-preview-recovery.cjs');
  const sha = 'a'.repeat(40);
  const env = { GITHUB_REPOSITORY:'momojdy/tiss_tiss_beta', GITHUB_REF:'refs/heads/main',
    GITHUB_EVENT_NAME:'push', GITHUB_RUN_ATTEMPT:'1', GITHUB_SHA:sha };
  const event = {ref:env.GITHUB_REF, head_commit:{id:sha,message:'Repair preview\n\n[request-free-preview-apk]'}};
  assert.equal(explicitRecoveryRequest(env,event),true);
  assert.equal(explicitRecoveryRequest({...env,GITHUB_RUN_ATTEMPT:'2'},event),false);
  assert.equal(explicitRecoveryRequest({...env,GITHUB_REF:'refs/heads/other'},event),false);
  assert.equal(explicitRecoveryRequest(env,{...event,head_commit:{id:sha,message:'ordinary push'}}),false);
  const id='11111111-2222-4333-8444-555555555555';
  let calls=[], capacityError=false, existing=false, finished=false, badRuntime=false;
  const build={id,app:{id:expo.extra.eas.projectId},platform:'ANDROID',status:'FINISHED',
    distribution:'INTERNAL',buildProfile:'preview',appIdentifier:'com.wantiss.app',
    updateChannel:{name:'preview'},runtime:{version:'native'},gitCommitHash:sha};
  const json=(cmd,args)=>{
    calls.push(args);
    if(args[0]==='build:list')return args.includes('--status')?(finished?[{id}]:[]):(existing?[{id}]:[]);
    if(args[0]==='build:view')return {...build,runtime:{version:badRuntime?'foreign':'native'}};
    if(args[0]==='build')return [{id}];
    throw Error('Unexpected command');
  };
  const run=(cmd,args)=>{calls.push(args);if(capacityError&&args[0].includes('capacity'))throw Error('No free slot');};
  const recovery=(patch={})=>recoverPreview({json,run,env,packageName:'com.wantiss.app',runtime:'native',
    verify:(candidate,candidateId)=>verifyBuild(candidate,candidateId,'com.wantiss.app','native'),event,wait:async()=>{},...patch});
  assert.equal((await recovery()).id,id);
  assert.equal(calls.filter(args=>args[0]==='build').length,1);
  assert.ok(calls.find(args=>args.includes('--freeze-credentials')));
  assert.ok(calls.findIndex(args=>args[0]==='scripts/android-apk-capacity.cjs')<calls.findIndex(args=>args[0]==='build'));
  calls=[];capacityError=true;await assert.rejects(recovery(),/No free slot/);
  assert.equal(calls.filter(args=>args[0]==='build').length,0);
  calls=[];capacityError=false;await assert.rejects(recovery({env:{...env,GITHUB_RUN_ATTEMPT:'2'}}),/explicitly requested/);
  assert.equal(calls.filter(args=>args[0]==='build').length,0);
  calls=[];existing=true;assert.equal((await recovery()).id,id);
  assert.equal(calls.filter(args=>args[0]==='build').length,0);
  calls=[];existing=false;finished=true;assert.equal((await recovery()).id,id);
  assert.equal(calls.filter(args=>args[0]==='build').length,0);
  badRuntime=true;await assert.rejects(recovery(),/runtime changed/);
});
