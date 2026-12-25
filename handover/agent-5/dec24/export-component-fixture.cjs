const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const [checkoutArg, outputArg, fixture = 'wallet-insights'] = process.argv.slice(2);
const entries = { 'operator-scoped': 'Scoped operator review', 'general-buyer': 'General Buyer Checkout', 'general-order-module': 'General order module', 'general-community': 'General product feedback', 'general-refresh': 'General Supplier Refresh', 'operator-workspace': 'Operator Workspace', 'operator-review': 'Operator Review', 'wallet-insights': 'Wallet Insights', 'konsoliss-quote': 'Konsoliss Quote', 'habita-cms-consumer': 'Habita Published Home Content', 'habita-cms-admin': 'Habita Home Editor', 'general-product-review': 'General Product Review', 'general-admin-order': 'General Admin Order', 'general-order-copy': 'General Order Copy', 'general-order-readback': 'General Order Readback', 'general-selling-markets': 'General Selling Markets', 'general-stock-readback': 'General Stock Readback', 'general-group-draft': 'General Group Buy Draft', 'merchant-vouchers': 'Merchant Vouchers', 'general-fulfillment': 'General Fulfillment', 'general-translation-review': 'General Translation Review', 'general-feedback': 'General Feedback', 'general-merchant-questions': 'General Merchant Questions', 'stayz-merchant-availability': 'Stayz Merchant Availability', 'stayz-admin-bookings': 'Stayz Admin Bookings', 'stayz-merchant-bookings': 'Stayz Merchant Bookings', 'stayz-bookings-editor': 'Stayz Booking Content Editor' };
if (!Object.hasOwn(entries, fixture)) throw Error('Unknown fixture');
if (!checkoutArg || !outputArg) throw Error('Pass an isolated application checkout and an output directory');
const checkout = path.resolve(checkoutArg);
const output = path.resolve(outputArg);
const modules = path.join(checkout, 'node_modules');
const temp = fs.mkdtempSync(path.join(path.dirname(output), fixture + '-expo-'));

try {
  fs.symlinkSync(path.join(checkout, 'src'), path.join(temp, 'src'), 'dir');
  fs.symlinkSync(modules, path.join(temp, 'node_modules'), 'dir');
  fs.copyFileSync(path.join(__dirname, 'fixtures/' + fixture + '-entry.tsx.txt'), path.join(temp, 'index.tsx'));
  const pkg = require(path.join(checkout, 'package.json'));
  fs.writeFileSync(path.join(temp, 'package.json'), JSON.stringify({...pkg, main: 'index.tsx'}));
  fs.writeFileSync(path.join(temp, 'app.json'), JSON.stringify({
    expo: {name: entries[fixture] + ' Fixture', slug: fixture + '-fixture', web: {bundler: 'metro'}},
  }));
  fs.writeFileSync(path.join(temp, 'metro.config.js'), `
    const {getDefaultConfig} = require('expo/metro-config');
    const config = getDefaultConfig(__dirname);
    config.watchFolders = [${JSON.stringify(checkout)}];
    config.resolver.nodeModulesPaths = [${JSON.stringify(modules)}];
    module.exports = config;
  `);
  const result = spawnSync(process.execPath, [
    path.join(modules, 'expo/bin/cli'), 'export', '--platform', 'web', '--max-workers', '2', '--output-dir', output,
  ], {cwd: temp, stdio: 'inherit', env: {
    ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1',
    EXPO_PUBLIC_SUPABASE_URL: 'https://ycbirmgppwavorwudlrv.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_wallet_fixture_only',
  }});
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(temp, {recursive: true, force: true});
}
