const { execFileSync } = require('node:child_process');
const { expo } = require('../app.json');

function freeSlot({ account, builds }) {
  const available = plan => Number.isSafeInteger(plan?.used) && plan.used >= 0 &&
    Number.isSafeInteger(plan.limit) && plan.used < plan.limit;
  return account?.name === 'wantiss' && account.plan === 'Free' &&
    available(builds?.plan) && available(builds.android?.plan) && builds.overage?.count === 0;
}

function signerDigest(credentials) {
  const defaults = credentials.filter(c => c.applicationIdentifier === 'com.wantiss.app')
    .flatMap(c => c.androidAppBuildCredentialsList).filter(c => c.isDefault);
  if (defaults.length !== 1) return null;
  const digest = defaults[0].androidKeystore?.sha256CertificateFingerprint?.replaceAll(':', '');
  return /^[0-9a-f]{64}$/i.test(digest) ? digest.toLowerCase() : null;
}

async function check() {
  // Never log the account usage response, which can include billing details.
  const usage = JSON.parse(execFileSync('eas', ['account:usage', 'wantiss', '--json', '--non-interactive'],
    { stdio: ['ignore', 'pipe', 'pipe'] }));
  if (!freeSlot(usage)) throw Error('No confirmed free slot');
  console.log('Confirmed available Android build on the Expo Free plan.');

  // Read only the public certificate fingerprint. Key material stays in EAS.
  const response = await fetch('https://api.expo.dev/graphql', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { authorization: 'Bearer ' + process.env.EXPO_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({
      query: `query PreviewSigner($appId: String!) {
        app { byId(appId: $appId) {
          androidAppCredentials(filter: { applicationIdentifier: "com.wantiss.app", legacyOnly: false }) {
            applicationIdentifier
            androidAppBuildCredentialsList { isDefault androidKeystore { sha256CertificateFingerprint } }
          }
        } }
      }`,
      variables: { appId: expo.extra.eas.projectId },
    }),
  });
  const { data, errors } = await response.json();
  if (!response.ok || errors?.length) throw Error('Certificate lookup failed');
  const digest = signerDigest(data.app.byId.androidAppCredentials);
  if (!digest) throw Error('Missing certificate');
  console.log('Customer signing certificate SHA-256', digest);
}

if (require.main === module) check().catch(() => {
  console.error('::error::Cannot confirm free Expo Android capacity and the current customer certificate. No build requested.');
  process.exitCode = 1;
});
module.exports = { freeSlot, signerDigest };
