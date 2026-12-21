const assert = require('node:assert/strict');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const babel = require('@babel/core');

const root = path.join(__dirname, '..');
const pkg = require('../package.json');
const lock = require('../package-lock.json');
const expo = require('expo/package.json');
const sdk = require('expo/bundledNativeModules.json');

assert.match(expo.version, /^58\./, 'Wantiss must stay on Expo SDK 58');
assert.equal(pkg.expo?.install?.exclude?.length ?? 0, 0, 'Do not hide SDK compatibility failures');

// These packages must resolve to one locked installation for both Metro and JS.
for (const name of ['expo', 'babel-preset-expo', 'react-native', 'react-native-reanimated', 'react-native-worklets']) {
  const entries = Object.entries(lock.packages).filter(([key]) => key.endsWith(`node_modules/${name}`));
  assert.equal(entries.length, 1, `Expected exactly one ${name} in the lockfile`);
  const installed = require(`${name}/package.json`).version;
  assert.equal(installed, entries[0][1].version, `${name}: installed version differs from lockfile`);
}

const worklets = require('react-native-worklets/package.json').version;
assert.equal(worklets, sdk['react-native-worklets'], 'Worklets must match the Expo Go SDK 58 bundle');
assert.equal(require('react-native-reanimated/package.json').version, sdk['react-native-reanimated']);
assert.equal(require('react-native/package.json').version, sdk['react-native']);

// Transform the actual offending file using the app's Babel preset, not a
// manually supplied Worklets plugin. This detects stale or duplicate plugins.
const file = path.join(path.dirname(require.resolve('react-native-worklets/package.json')), 'src/guardImplementation.native.ts');
for (const platform of ['ios', 'android']) {
  const { code } = babel.transformFileSync(file, {
    configFile: path.join(root, 'babel.config.js'),
    caller: { name: 'metro', platform, isDev: true, isServer: false },
  });
  const versions = Array.from(code.matchAll(/\.__pluginVersion\s*=\s*["']([^"']+)["']/g), (match) => match[1]);
  assert.ok(versions.length > 0, `${platform}: missing Worklets Babel transformation`);
  assert.ok(versions.every((version) => version === worklets), `${platform}: Worklets plugin mismatch: ${versions.join(', ')}`);
  console.log(`${platform}: Worklets runtime and transformed guard both ${worklets}`);
}

const lockHash = createHash('sha256').update(readFileSync(path.join(root, 'package-lock.json'))).digest('hex');
assert.ok(require('../metro.config.js').cacheVersion.endsWith(`-wantiss-deps-v1-${lockHash}`), 'Metro must invalidate transforms when the dependency lockfile changes');
console.log(`Expo ${expo.version}: single locked SDK-compatible runtime, correct Babel plugin, dependency-keyed Metro cache`);
