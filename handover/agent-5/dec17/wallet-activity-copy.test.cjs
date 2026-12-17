const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? path.join(consumer, '../tiss-admin'));
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const key = 'dictionary.account.wallet.walletactivityscreen';
const fields = require(path.join(consumer, 'src/content/accountSurfaceCopy.json')).find(row => row.key === key).fields;
const file = path.join(consumer, 'src/screens/Wallet/WalletActivityScreen.tsx');
const source = readFileSync(file, 'utf8');
const { outputText } = ts.transpileModule(source + '\nexport { ActivityList, OwnedActivityScreen, OwnedActivityDetail };', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const strings = tree => nodes(tree).filter(node => node.type === 'Text').map(node => node.props.children).flat().join(' ');
const walletOwner = 'synthetic-wallet-owner';
const entry = { id: 'synthetic-activity', activity_category: 'money', money_amount: 9.93, direction: 'credit',
  money_currency: 'USD', created_at: new Date().toISOString(), status: 'succeeded', title: 'Synthetic refund',
  source_feature: 'Wallet', reference_id: 'synthetic-reference' };
const filterFields = ['all', 'money', 'points', 'transfers', 'payments', 'topups', 'rewards'].map(id => `copy_wallet_activity_filter_${id}`);
const labels = [...filterFields, 'copy_wallet_activity_empty_recent', 'copy_wallet_activity_empty_history',
  'copy_wallet_activity_status_unavailable', 'copy_wallet_activity_status_completed'];
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture({ overrides = {}, rows = [], status = entry.status, dark = false } = {}) {
  const hooks = hookFixture();
  const calls = [], parts = {};
  const record = { ...entry, status };
  const modules = {
    'react': hooks.react, 'react/jsx-runtime': hooks.jsxRuntime,
    'react-native': { StyleSheet: { create: styles => styles }, View: 'View', Text: 'Text', FlatList: 'FlatList',
      Pressable: 'Pressable', ScrollView: 'ScrollView', ActivityIndicator: 'ActivityIndicator' },
    '@expo/vector-icons': { Feather: 'Feather' }, '../../components/wallet/WalletPageHeader': { WalletPageHeader: 'WalletPageHeader' },
    '../../shared/appearance/walletStyles': { useWalletTheme: styles => ({ styles, dark }), walletForeground: color => color },
    '../../lib/useManagedAccountCopy': { useManagedAccountCopy: screen => {
      assert.equal(screen, key);
      return (id, fallback) => overrides[id] ?? fallback;
    } },
    '../../lib/walletActivityPage': { readWalletActivityPage: async (owner, filter) => {
      calls.push({ name: 'page', owner, filter });
      return { rows, next: null };
    } },
    '../../lib/supabase': { supabase: {
      rpc: async (name, args) => { calls.push({ name, args }); return { data: [record] }; },
      auth: { getSession: async () => ({ data: { session: { user: { id: walletOwner } } } }) },
    } },
  };
  const module = { exports: {} };
  new Function('require', 'exports', outputText)(name => modules[name], module.exports);
  const render = (name, props) => hooks.render(parts[name] ??= { hooks: [] }, module.exports[name], { owner: walletOwner, ...props });
  async function loaded(name, props) { render(name, props); await flush(); return render(name, props); }
  return { render, loaded, calls };
}

test('the paired Activity dictionary exposes eleven unique presentation entries and preserves the existing fields', () => {
  const adminKey = require(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')).find(row => row.key === key);
  assert.deepEqual(adminKey.fields, fields);
  assert.equal(fields.length, new Set(fields.map(item => item.id)).size);
  assert.deepEqual(fields.filter(item => labels.includes(item.id)).map(item => item.id), labels);
  for (const legacy of ['copy_1ea442a134b2', 'copy_c2744acafbeb', 'copy_81dc075c3d55', 'copy_660974c7cbc2', 'copy_19b6ea67ef7f']) {
    assert(fields.some(item => item.id === legacy));
  }
});

test('localized filter text leaves query filter IDs and selected accessibility state intact', () => {
  const overrides = Object.fromEntries(filterFields.map(id => [id, 'Fixture ' + id.split('_').at(-1)]));
  for (const [recent, expectedIds] of [[true, ['all', 'money', 'points', 'transfers']], [false, ['all', 'payments', 'topups', 'rewards']]]) {
    const app = fixture({ overrides });
    const props = { recent, onBack() {} };
    const first = app.render('OwnedActivityScreen', props);
    const buttons = nodes(first).filter(node => node.type === 'Pressable');
    assert.deepEqual(buttons.map(node => strings(node)), expectedIds.map(id => 'Fixture ' + id));
    buttons.at(-1).props.onPress();
    const changed = nodes(app.render('OwnedActivityScreen', props));
    assert.equal(changed.filter(node => node.type === 'Pressable').at(-1).props.accessibilityState.selected, true);
    assert.equal(changed.find(node => typeof node.type === 'function' && node.type.name === 'ActivityList').props.filter,
      recent ? 'transfers' : 'points');
  }
});

test('whole empty sentences win and legacy fragment fallbacks preserve the existing wording', async () => {
  const props = { filter: 'all', onOpen() {} };
  for (const dark of [false, true]) {
    for (const recent of [false, true]) {
      const field = recent ? 'copy_wallet_activity_empty_recent' : 'copy_wallet_activity_empty_history';
      const configured = fixture({ dark, overrides: { [field]: 'Aucun résultat pour ce filtre.' } });
      const result = await configured.loaded('ActivityList', { recent, ...props });
      assert.equal(strings(result.props.ListEmptyComponent), 'Aucun résultat pour ce filtre.');
      const older = fixture({ dark, overrides: { copy_1ea442a134b2: 'Legacy prefix' } });
      const fallback = await older.loaded('ActivityList', { recent, ...props });
      assert.equal(strings(fallback.props.ListEmptyComponent), `Legacy prefix ${recent ? 'recent activity' : 'transactions'} for this filter.`);
    }
  }
});

test('the localized detail status preserves the amount, currency, reference and canonical lookup', async () => {
  for (const [status, field, label] of [
    ['succeeded', 'copy_wallet_activity_status_completed', 'Terminé'],
    [null, 'copy_wallet_activity_status_unavailable', 'État indisponible'],
  ]) {
    const app = fixture({ status, overrides: { [field]: label } });
    const detail = await app.loaded('OwnedActivityDetail', { entry: { activityId: entry.id, activityCategory: 'money' }, onBack() {} });
    const output = strings(detail);
    for (const value of [label, '+9.93 USD', 'Wallet', entry.reference_id]) assert(output.includes(value), value);
    assert.deepEqual(app.calls, [{ name: 'get_my_wallet_activity_detail', args: { p_activity_category: 'money', p_activity_id: entry.id } }]);
  }
});
