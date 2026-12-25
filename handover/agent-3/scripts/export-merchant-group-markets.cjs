const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const [source, destination] = process.argv.slice(2);
if (!source || !destination) throw new Error('Pass the Consumer checkout and output directory.');
const checkout = path.resolve(source), output = path.resolve(destination);
const modules = path.join(checkout, 'node_modules');
const temp = fs.mkdtempSync(path.join(path.dirname(output), 'merchant-group-host-'));
try {
  fs.symlinkSync(path.join(checkout, 'src'), path.join(temp, 'src'), 'dir');
  fs.symlinkSync(modules, path.join(temp, 'node_modules'), 'dir');
  fs.copyFileSync(path.join(__dirname, '../fixtures/merchant-group-markets.tsx.txt'), path.join(temp, 'index.tsx'));
  const pkg = require(path.join(checkout, 'package.json'));
  fs.writeFileSync(path.join(temp, 'package.json'), JSON.stringify({...pkg, main: 'index.tsx'}));
  fs.writeFileSync(path.join(temp, 'app.json'), JSON.stringify({
    expo: {name: 'Merchant Group Buy Fixture', slug: 'merchant-group-buy-fixture', web: {bundler: 'metro'}},
  }));
  fs.writeFileSync(path.join(temp, 'metro.config.js'), `
const {getDefaultConfig}=require('expo/metro-config');
const config=getDefaultConfig(__dirname);
config.watchFolders=[${JSON.stringify(checkout)}];
config.resolver.nodeModulesPaths=[${JSON.stringify(modules)}];
module.exports=config;
`);
  const result = spawnSync(process.execPath, [
    path.join(modules, 'expo/bin/cli'), 'export', '--platform', 'web', '--max-workers', '2', '--output-dir', output,
  ], {cwd: temp, stdio: 'inherit', env: {
    ...process.env, CI:'1', EXPO_OFFLINE:'1', EXPO_NO_DOTENV:'1', EXPO_NO_TELEMETRY:'1',
    EXPO_PUBLIC_SUPABASE_URL:'https://ycbirmgppwavorwudlrv.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_visual_fixture_only',
  }});
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(temp, {recursive:true, force:true});
}
