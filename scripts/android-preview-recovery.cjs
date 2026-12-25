const { readFileSync } = require('node:fs');
const { setTimeout: sleep } = require('node:timers/promises');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA = /^[0-9a-f]{40}$/i;
const MARKER = '[request-free-preview-apk]';

function explicitRecoveryRequest(env, event) {
  return env.GITHUB_REPOSITORY === 'momojdy/tiss_tiss_beta' &&
    env.GITHUB_REF === 'refs/heads/main' && env.GITHUB_EVENT_NAME === 'push' &&
    env.GITHUB_RUN_ATTEMPT === '1' && SHA.test(env.GITHUB_SHA || '') &&
    event?.ref === env.GITHUB_REF && event.head_commit?.id === env.GITHUB_SHA &&
    typeof event.head_commit.message === 'string' &&
    event.head_commit.message.split(/\r?\n/).some(line => line.trim() === MARKER);
}

function listArgs(packageName, filter) {
  return ['build:list', '--platform', 'android', '--build-profile', 'preview',
    '--distribution', 'internal', '--channel', 'preview', '--app-identifier', packageName,
    ...filter, '--limit', '20', '--json', '--non-interactive'];
}

function listBuilds(json, packageName, filter) {
  const builds = json('eas', listArgs(packageName, filter));
  if (!Array.isArray(builds) || builds.some(build => !UUID.test(build?.id || ''))) {
    throw Error('Unexpected EAS build listing; no replacement requested');
  }
  return builds;
}

async function waitForBuild({ json, id, sha, verify, wait = sleep, maxPolls = 85 }) {
  for (let attempt = 0; attempt < maxPolls; attempt++) {
    const build = json('eas', ['build:view', id, '--json']);
    if (build.id !== id || (build.gitCommitHash && build.gitCommitHash !== sha)) {
      throw Error('Replacement APK does not match the requested main build');
    }
    if (build.status === 'FINISHED') {
      verify(build, id);
      return build;
    }
    if (!['NEW', 'IN_QUEUE', 'IN_PROGRESS'].includes(build.status)) {
      throw Error('Replacement APK did not finish successfully; no update published');
    }
    if (attempt + 1 < maxPolls) await wait(30000);
  }
  throw Error('Replacement APK is not finished yet; no update published and no second build requested');
}

async function recoverPreview({ json, run, env, packageName, runtime, verify, wait, event }) {
  // A compatible finished APK can be reused without another build, but its full
  // server-side project, package, channel and native runtime must be checked.
  const finished = listBuilds(json, packageName, ['--status', 'finished', '--runtime-version', runtime]);
  if (finished.length) {
    const id = finished[0].id;
    const candidate = json('eas', ['build:view', id, '--json']);
    verify(candidate, id);
    console.log('Compatible preview APK found:', id, '(install it on the device if not already installed)');
    return candidate;
  }
  if (!SHA.test(env.GITHUB_SHA || '') || env.GITHUB_REF !== 'refs/heads/main') {
    throw Error('Android runtime changed. A replacement APK requires current main.');
  }
  // Check the exact SHA before making any request. A rerun can resume one
  // existing build, but cannot silently request another on the same commit.
  const existing = listBuilds(json, packageName, ['--git-commit-hash', env.GITHUB_SHA]);
  if (existing.length) {
    const id = existing[0].id;
    const candidate = await waitForBuild({ json, id, sha: env.GITHUB_SHA, verify, wait });
    console.log('Existing replacement APK verified:', id, '(install on device)');
    return candidate;
  }
  const payload = event ?? (env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')) : null);
  if (!explicitRecoveryRequest(env, payload)) {
    throw Error('Android runtime changed. No compatible APK found; a new free-slot build must be explicitly requested.');
  }
  run('node', ['scripts/android-preview-ci.cjs']);
  // This existing guard checks both free Android capacity and the current public
  // signing certificate; --freeze-credentials prevents credential replacement.
  run('node', ['scripts/android-apk-capacity.cjs']);
  const requested = json('eas', ['build', '--platform', 'android', '--profile', 'preview',
    '--freeze-credentials', '--non-interactive', '--no-wait', '--json']);
  if (!Array.isArray(requested) || requested.length !== 1 || !UUID.test(requested[0]?.id || '')) {
    throw Error('Could not confirm the requested single APK. Check EAS before retrying.');
  }
  const id = requested[0].id;
  console.log('Requested one free-slot preview APK:', id);
  const candidate = await waitForBuild({ json, id, sha: env.GITHUB_SHA, verify, wait });
  console.log('Replacement preview APK ready:', id, '(install on device; old runtime cannot receive this update)');
  return candidate;
}

module.exports = { explicitRecoveryRequest, listArgs, waitForBuild, recoverPreview };
