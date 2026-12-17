const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const src = path.join(root, 'src/features/admin');
const renderNode = (type, props) => ({ type, props });
const unexpected = () => { throw Error('Unexpected generic Finance action'); };
const prototype = { INV: [] };
for (const key of ['SET', 'PAYO', 'RECO']) {
  Object.defineProperty(prototype, key, { get: unexpected });
}
const ui = {};
const drawers = {};
const uiHelpers = ['Card', 'CardTitle', 'Section', 'Btn', 'Chips', 'Pill', 'Row', 'SearchInput', 'SelectMenu', 'StatusPill', 'Heading', 'AppIcon', 'ListRows', 'Small', 'Table', 'LineChart', 'Txt', 'OutlineBtn', 'DrawerBody'];
const uiImports = Object.fromEntries(uiHelpers.map(name => [name, name]));
const req = id => {
  if (id === 'react/jsx-runtime') return { jsx: renderNode, jsxs: renderNode, Fragment: 'Fragment' };
  if (id === 'react') return { useEffect() {}, useState: initial => [initial, unexpected], useRef: current => ({ current }) };
  if (id === 'react-native') return { View: 'View' };
  if (id === 'expo-clipboard') return { setStringAsync: unexpected };
  if (id.endsWith('/state/db')) return { db: prototype, ui, useDb() {}, mny: String, bump: unexpected };
  if (id.endsWith('/state/access')) return { can: () => true, session: { userId: null }, hasServerPermission: () => false };
  if (id.endsWith('/requirements')) return { REQ: { money: [] }, useGuard: () => unexpected };
  if (id.endsWith('/shell/Nav')) return { useNav: () => ({ go: unexpected }) };
  if (id.endsWith('/registry') || id === './registry') return { drawers, useOpen: () => unexpected };
  if (id.endsWith('/GoodiesSettlementAdmin')) return { GoodiesSettlementAdmin: 'GoodiesSettlementAdmin' };
  if (id.endsWith('WalletPolicyEditor')) return { WalletPolicyEditor: 'WalletPolicyEditor' };
  if (id.endsWith('FinanceAvailabilityNotice')) return { FinanceAvailabilityNotice: 'FinanceAvailabilityNotice' };
  if (id.endsWith('MoneyRequestReviews')) return { MoneyRequestReviews: 'MoneyRequestReviews' };
  if (id.endsWith('/FormSheet')) return { useForm: () => unexpected };
  if (id.endsWith('/Toast')) return { useToast: () => unexpected };
  if (id.endsWith('/ThemeContext')) return { useTheme: () => ({ c: {} }) };
  if (id.endsWith('/adminBackend')) return { listFinancialActions: unexpected, requestFinancialAction: unexpected, reviewFinancialAction: unexpected };
  if (id.endsWith('/lib/csv') || id.endsWith('/lib/findById')) return {};
  if (id.includes('/ui/')) return uiImports;
  throw Error('Unexpected import ' + id);
};

function load(file) {
  const module = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(src, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  new Function('require', 'module', 'exports', outputText)(req, module, module.exports);
  return module.exports;
}
function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  return Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
}

test('generic Finance sections show the unavailable state without reading prototype stores', () => {
  const { FinanceScreen } = load('screens/finance/FinanceScreen.tsx');
  for (const key of ['Settlements', 'Payouts', 'Reconciliation']) {
    ui.fv = key;
    const rendered = nodes(FinanceScreen());
    assert(rendered.some(node => node.type === 'FinanceAvailabilityNotice'), key);
    assert(!rendered.some(node => node.type === 'ListRows'), key);
    assert.deepEqual(rendered.find(node => node.type === 'Heading').props.kpis, [], key);
  }
});

test('legacy drawer links give closable notices without prototype reads or action handlers', () => {
  const { TransactionDrawer } = load('overlays/TransactionDrawers.tsx');
  const close = () => {};
  for (const key of ['stl', 'pay', 'rec']) {
    const entry = drawers[key]('missing-array-index', close);
    const body = entry.type(entry.props);
    assert.equal(body.type, 'DrawerBody');
    assert.equal(body.props.onClose, close);
    assert.equal(body.props.actions, undefined);
    assert.equal(body.props.children.type, 'FinanceAvailabilityNotice');
  }
  assert.equal(drawers.inv('real-transaction-uuid', close).type, TransactionDrawer);
  assert.equal(drawers.rfd('real-transaction-uuid', close).type, TransactionDrawer);
});

test('dedicated Goodies settlement continues through its existing renderer', () => {
  ui.fv = 'Goodies settlement';
  const { FinanceScreen } = load('screens/finance/FinanceScreen.tsx');
  const rendered = nodes(FinanceScreen());
  assert(rendered.some(node => node.type === 'GoodiesSettlementAdmin'));
  assert(!rendered.some(node => node.type === 'FinanceAvailabilityNotice'));
});

test('the Wallet policy tab keeps its existing protected editor', () => {
  ui.fv = 'Wallet policy';
  const { FinanceScreen } = load('screens/finance/FinanceScreen.tsx');
  const rendered = nodes(FinanceScreen());
  assert(rendered.some(node => node.type === 'WalletPolicyEditor'));
  assert(!rendered.some(node => node.type === 'FinanceAvailabilityNotice'));
});
