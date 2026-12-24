const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const [checkout, destination] = process.argv.slice(2).map(input => path.resolve(input));
if (!checkout || !destination) throw new Error('Pass the Consumer checkout and export directory.');
const host = fs.mkdtempSync(path.join(os.tmpdir(), 'wantiss-voice-fixture-'));
try {
  const deps = path.join(checkout, 'node_modules');
  fs.symlinkSync(path.join(checkout, 'src'), path.join(host, 'src'), 'dir');
  fs.symlinkSync(deps, path.join(host, 'node_modules'), 'dir');
  for (const fixture of ['index.tsx', 'audio.ts']) {
    fs.copyFileSync(path.resolve(__dirname, '../fixtures/voice', fixture + '.txt'), path.join(host, fixture));
  }
  const pkg = require(path.join(checkout, 'package.json'));
  fs.writeFileSync(path.join(host, 'package.json'), JSON.stringify({ ...pkg, main: 'index.tsx' }));
  fs.writeFileSync(path.join(host, 'app.json'), JSON.stringify({
    expo: { name: 'Wantiss Voice Fixture', slug: 'wantiss-voice-fixture', web: { bundler: 'metro' } },
  }));
  fs.writeFileSync(path.join(host, 'metro.config.js'), `
    const { getDefaultConfig } = require('expo/metro-config');
    const config = getDefaultConfig(__dirname);
    config.watchFolders = [${JSON.stringify(checkout)}];
    config.resolver.nodeModulesPaths = [${JSON.stringify(deps)}];
    config.resolver.resolveRequest = (context, name, platform) => name === 'expo-audio'
      ? { type: 'sourceFile', filePath: require('node:path').join(__dirname, 'audio.ts') }
      : context.resolveRequest(context, name, platform);
    module.exports = config;
  `);
  const result = spawnSync(process.execPath, [
    path.join(deps, 'expo/bin/cli'), 'export', '--platform', 'web', '--max-workers', '2', '--output-dir', destination,
  ], { cwd: host, env: {
    ...process.env, CI: '1', EXPO_NO_DOTENV: '1', EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1',
    EXPO_PUBLIC_SUPABASE_URL: 'https://ycbirmgppwavorwudlrv.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_visual_fixture_only',
  }, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(host, { recursive: true, force: true });
}
