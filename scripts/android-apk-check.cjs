const { execFileSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const profile = require('../eas.json').build.preview;

function problems(env, listing) {
  const missing = [];
  if (env.WANTISS_ANDROID_APPLICATION_ID !== 'com.wantiss.app') missing.push('WANTISS_ANDROID_APPLICATION_ID must match the customer app');
  if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '')) missing.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (!env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim()) missing.push('EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY');
  if (!/\bGOOGLE_SERVICES_JSON\b/.test(listing)) missing.push('GOOGLE_SERVICES_JSON in Expo preview');
  for (const [name, value] of Object.entries(profile.env)) {
    if (env[name] !== undefined && env[name] !== value) missing.push('Conflicting preview variable ' + name);
  }
  return missing;
}

function main() {
  const env = process.env;
  const listing = execFileSync('eas', ['env:list', 'preview'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  console.log('Expo preview environment accessible.');
  const missing = problems(env, listing);
  if (!env.FIREBASE_CLIENT) console.warn('::warning::Set WANTISS_GOOGLE_SERVICES_JSON_BASE64 before activating OTA.');
  if (missing.length) {
    for (const field of missing) console.error('::error::Check ' + field);
    process.exitCode = 1;
    return;
  }
  if (!env.FIREBASE_CLIENT) return;
  const dir = mkdtempSync(join(tmpdir(), 'android-config-'));
  try {
    const file = join(dir, 'google-services.json');
    writeFileSync(file, Buffer.from(env.FIREBASE_CLIENT, 'base64'), { mode: 0o600 });
    execFileSync(process.execPath, ['scripts/check-goodies-native-config.cjs', 'android'], {
      env: { ...env, ...profile.env, GOOGLE_SERVICES_JSON: file },
      stdio: 'inherit',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  try { main(); }
  catch {
    console.error('::error::Unable to validate Expo preview settings or Firebase client. Check the account, permissions and app registration.');
    process.exitCode = 1;
  }
}
module.exports = { problems };
