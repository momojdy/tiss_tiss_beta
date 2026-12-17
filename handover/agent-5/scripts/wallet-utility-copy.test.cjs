const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? path.join(consumer, '../admin'));
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const registryKey = 'dictionary.account.wallet.walletutilityscreen';
const consumerRegistry = require(path.join(consumer, 'src/content/accountSurfaceCopy.json'));
const adminRegistry = require(path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'));
const fields = consumerRegistry.find(entry => entry.key === registryKey).fields;
const aliases = new Map(fields.map(field => [field.fallback, field.id]));

function loadSource(root, filename, requireMock, extraSource = '') {
  const file = path.join(root, filename);
  const input = fs.readFileSync(file, 'utf8');
  const js = ts.transpileModule(input + '\n' + extraSource, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', js)(requireMock, module, module.exports);
  return module.exports;
}

const jsx = (type, props) => ({ type, props });
const rn = Object.fromEntries(['Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map(name => [name, name]));
rn.StyleSheet = { create: styles => styles };
const noAction = () => {};

function renderUtility(route, form, overrides) {
  let hook = 0;
  const states = [[route], {}, [], [], form, ''];
  const mocks = {
    react: { useState: () => [states[hook++], noAction], useEffect: noAction, useMemo: fn => fn(),
      useRef: current => ({ current }) },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': rn,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    '../../components/wallet/WalletPageHeader': { WalletPageHeader: 'WalletPageHeader' },
    '../../components/wallet/WalletNavIcon': { WalletNavIcon: 'WalletNavIcon' },
    '../../lib/useManagedAccountCopy': {
      useManagedScreenText: key => {
        assert.equal(key, registryKey);
        return fallback => overrides[aliases.get(fallback)] ?? fallback;
      },
    },
    '../../shared/appearance/walletStyles': { useWalletTheme: styles => ({ styles, dark: false }) },
    './WalletUtilityIllustration': { WalletUtilityIllustration: 'WalletUtilityIllustration' },
  };
  const { default: Screen } = loadSource(consumer, 'src/screens/Wallet/WalletUtilityScreen.tsx', id => {
    assert(Object.hasOwn(mocks, id), 'Unexpected dependency ' + id);
    return mocks[id];
  });
  return Screen({ onBack: noAction });
}

function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}

const sampleForm = { amount: '100', account: '12345678', name: 'Fixture owner', email: '', date: '', frequency: 'Once' };

test('the Consumer reader and Admin dictionary share the same Utility presentation registry', () => {
  assert.deepEqual(consumerRegistry, adminRegistry);
  assert.equal(fields.length, new Set(fields.map(field => field.id)).size);
  assert.equal(fields.length, aliases.size);
  for (const value of ['PHP', '100', 'Preview only', 'CENECO', 'PHP 10.00 (sample)', 'Not configured']) {
    assert(!aliases.has(value), value);
  }
});

test('Utility navigation and categories accept managed copy while the preview disclosure stays visible', () => {
  const render = renderUtility({ page: 'home' }, sampleForm, {
    [aliases.get('Utility')]: 'Services publics',
    [aliases.get('Electric Utilities')]: 'Électricité',
    [aliases.get('Search biller here')]: 'Rechercher un fournisseur',
  });
  const result = nodes(render);
  assert.equal(result.find(node => node.type === 'WalletPageHeader').props.title, 'Services publics');
  assert.equal(result.find(node => node.type === 'TextInput').props.accessibilityLabel, 'Rechercher un fournisseur');
  assert(result.some(node => node.props?.children === 'Électricité'));
  assert(result.some(node => node.props?.children === 'Design preview · billers, schedules and payment details are illustrative only.'));
});

test('managed review copy leaves sample amounts, masking and the no-charge state intact', () => {
  const review = renderUtility({ page: 'review', billerId: 'electric-17' }, sampleForm, {
    [aliases.get('Review Bill')]: 'Vérifier la facture',
    [aliases.get('Bill amount')]: 'Montant',
    [aliases.get('Done')]: 'Terminer',
  });
  const result = nodes(review);
  const strings = result.map(node => node.props?.children);
  assert.equal(result.find(node => node.type === 'WalletPageHeader').props.title, 'Vérifier la facture');
  for (const label of ['Montant', 'Terminer', '••••5678', 'PHP 100.00', 'PHP 10.00 (sample)', 'PHP 110.00', 'Design preview only. No payment will be submitted or funds deducted.']) {
    assert(strings.includes(label), label);
  }
  assert(!strings.includes(sampleForm.account));
});

test('Account Studio shares Consumer language options and saves Chinese in the supported CMS locale', () => {
  const { WANTISS_LANGUAGES } = loadSource(consumer, 'src/lib/locales.ts', () => { throw Error('unexpected import'); });
  const { languages, storageLocale } = loadSource(admin, 'src/features/admin/screens/content/AccountSurfaceCopyEditor.tsx',
    () => ({}), 'export { languages, storageLocale };');
  assert.deepEqual(languages, WANTISS_LANGUAGES.map(language => language.code));
  const editor = fs.readFileSync(path.join(admin, 'src/features/admin/screens/content/AccountSurfaceCopyEditor.tsx'), 'utf8');
  assert.equal(storageLocale('zh-Hans'), 'zh-CN');
  assert.equal(storageLocale('fr'), 'fr');
  assert.match(editor, /latest\(key, 'zh-Hans', 'published', signal\)/);
  assert.match(editor, /saveCmsVersion\(\{ key, locale: cmsLocale, payload \}\)/);
  assert.match(editor, /publishCmsVersion\(row.id\)/);
});

test('Cash In and Spotlight publish only registered navigation and instructional copy', () => {
  const directory = consumerRegistry.find(entry => entry.key === 'dictionary.account.wallet.wallettopupdirectory');
  const copy = new Set(directory.fields.map(field => field.fallback));
  assert.equal(copy.size, directory.fields.length);
  for (const label of ['Local Banks', 'Cash in Machines', 'Cashing in to your Wantiss Wallet',
    'Pick your preferred cash in method.', 'Search partner names or use the filter to narrow your results.']) {
    assert(copy.has(label), label);
  }
  for (const fact of ['MoneyGram', 'Cash in amount', 'PHP', 'Provider access and fees are not connected in this preview.']) {
    assert(!copy.has(fact), fact);
  }
});

test('Wallet home and Skin Archive use presentation fields while sample and privacy disclosures stay source-bound', () => {
  const home = consumerRegistry.find(entry => entry.key === 'dictionary.account.wallet.wallethomescreen');
  for (const id of ['wallet_home_cash_in', 'wallet_home_send', 'wallet_home_request', 'wallet_home_withdraw', 'wallet_home_utility']) {
    assert(home.fields.some(field => field.id === id), id);
  }
  const skin = consumerRegistry.find(entry => entry.key === 'dictionary.account.me.skinarchivepreview');
  assert(skin.fields.some(field => field.fallback === 'Edit my archive'));
  assert(!skin.fields.some(field => /Not measured|Sample chart|Shares the tool/.test(field.fallback)));
});
