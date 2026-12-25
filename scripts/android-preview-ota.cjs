const { execFileSync } = require('node:child_process');
const { expo } = require('../app.json');
const profile = require('../eas.json').build.preview;
const { recoverPreview } = require('./android-preview-recovery.cjs');

function verifyBuildIdentity(build, id, packageName) {
  if (build.id !== id || build.app?.id !== expo.extra.eas.projectId ||
      build.platform !== 'ANDROID' || build.status !== 'FINISHED' ||
      build.distribution !== 'INTERNAL' || build.buildProfile !== 'preview' ||
      build.updateChannel?.name !== 'preview' || !packageName || build.appIdentifier !== packageName) {
    throw Error('Expected the installed Wantiss preview APK from this project and package');
  }
}

function verifyBuild(build, id, packageName, runtime) {
  verifyBuildIdentity(build, id, packageName);
  if (!runtime || runtime !== build.runtime?.version) {
    throw Error('Android runtime changed. Build and install a new preview APK before updating the build ID.');
  }
}

function freeUpdateAvailable({ account, updates }) {
  const available = (used, limit) => Number.isFinite(used) && used >= 0 && Number.isFinite(limit) && used < limit;
  const users = updates?.uniqueUpdaters;
  const traffic = updates?.bandwidth;
  return account?.name === 'wantiss' && account.plan === 'Free' &&
    available(users?.plan?.used, users?.plan?.limit) && users.overage?.count === 0 &&
    available(traffic?.plan?.usedBytes, traffic?.plan?.limitBytes) && traffic.overage?.usedBytes === 0;
}

async function publish() {
  const env = process.env;
  const id = env.WANTISS_PREVIEW_BUILD_ID;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Error('Set WANTISS_PREVIEW_BUILD_ID to the installed EAS build UUID');
  for (const [name, value] of Object.entries(profile.env)) {
    if (env[name] !== undefined && env[name] !== value) throw Error(`Conflicting preview variable ${name}`);
    env[name] = value;
  }
  const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
  const json = (cmd, args) => JSON.parse(execFileSync(cmd, args, { maxBuffer: 32 * 1024 * 1024 }));
  run('node', ['scripts/check-goodies-native-config.cjs', 'android']);
  const build = json('eas', ['build:view', id, '--json']);
  const { runtimeVersion } = json('node_modules/.bin/expo-updates',
    ['runtimeversion:resolve', '--platform', 'android', '--workflow', 'managed']);
  // A malformed or foreign configured build is not a runtime migration and
  // must never trigger an APK request.
  const packageName = env.WANTISS_ANDROID_APPLICATION_ID;
  verifyBuildIdentity(build, id, packageName);
  if (!runtimeVersion || !build.runtime?.version) throw Error('Missing native runtime fingerprint');
  const usage = json('eas', ['account:usage', 'wantiss', '--json', '--non-interactive']);
  if (!freeUpdateAvailable(usage)) throw Error('Could not confirm free EAS Update capacity.');
  let target = build;
  if (runtimeVersion !== build.runtime.version) {
    target = await recoverPreview({ json, run, env, packageName, runtime: runtimeVersion,
      verify: (candidate, candidateId) => verifyBuild(candidate, candidateId, packageName, runtimeVersion) });
  }
  verifyBuild(target, target.id, packageName, runtimeVersion);
  // Re-check both capacity and current main after any long-running build.
  const finalUsage = json('eas', ['account:usage', 'wantiss', '--json', '--non-interactive']);
  if (!freeUpdateAvailable(finalUsage)) throw Error('Could not confirm free EAS Update capacity.');
  run('node', ['scripts/android-preview-ci.cjs']);
  console.log('Publishing Android preview for verified compatible APK:', target.id);
  run('eas', ['update', '--channel', 'preview', '--platform', 'android', '--environment',
    'preview', '--non-interactive', '--message', `main ${env.GITHUB_SHA}`]);
}

if (require.main === module) publish().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { verifyBuild, freeUpdateAvailable };
