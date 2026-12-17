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
const ui = { fv: 'Transactions', fq: '', fs: 'All' };
const session = { userId: 'synthetic-staff' };
const approvals = new Set();
let view;
let loadRequests;
const updates = [];
const drawers = {};
const uiHelpers = ['Card', 'CardTitle', 'Section', 'Btn', 'Chips', 'Pill', 'Row', 'SearchInput', 'SelectMenu', 'StatusPill', 'Heading', 'AppIcon', 'ListRows', 'Small', 'Table', 'LineChart', 'Txt', 'OutlineBtn', 'DrawerBody'];
const uiImports = Object.fromEntries(uiHelpers.map(name => [name, name]));
const req = id => {
  if (id === 'react/jsx-runtime') return { jsx: renderNode, jsxs: renderNode, Fragment: 'Fragment' };
  if (id === 'react') return { useEffect() {}, useState: initial => [view ?? initial, state => updates.push(state)], useRef: current => ({ current }) };
  if (id === 'react-native') return { View: 'View' };
  if (id === 'expo-clipboard') return { setStringAsync: unexpected };
  if (id.endsWith('/state/db')) return { db: prototype, ui, useDb() {}, mny: String, bump: unexpected };
  if (id.endsWith('/state/access')) return { can: () => true, session, hasServerPermission: (key, level) => approvals.has(key + ':' + level) };
  if (id.endsWith('/requirements')) return { REQ: { money: [] }, useGuard: () => (_requirement, action) => action };
  if (id.endsWith('/shell/Nav')) return { useNav: () => ({ go: unexpected }) };
  if (id.endsWith('/registry') || id === './registry') return { drawers, useOpen: () => unexpected };
  if (id.endsWith('/GoodiesSettlementAdmin')) return { GoodiesSettlementAdmin: 'GoodiesSettlementAdmin' };
  if (id.endsWith('WalletPolicyEditor')) return { WalletPolicyEditor: 'WalletPolicyEditor' };
  if (id.endsWith('FinanceAvailabilityNotice')) return { FinanceAvailabilityNotice: 'FinanceAvailabilityNotice' };
  if (id.endsWith('/FormSheet')) return { useForm: () => unexpected };
  if (id.endsWith('/Toast')) return { useToast: () => unexpected };
  if (id.endsWith('/ThemeContext')) return { useTheme: () => ({ c: {} }) };
  if (id.endsWith('/adminBackend')) return { listFinancialActions: () => loadRequests(), requestFinancialAction: unexpected, reviewFinancialAction: unexpected };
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

const render = () => nodes(load('screens/finance/FinanceScreen.tsx').FinanceScreen());
const txt = tree => tree.flatMap(node => typeof node.props?.children === 'string' ? [node.props.children] : []);
const refresh = tree => tree.find(node => node.type === 'CardTitle' && node.props.title === 'Financial action requests').props.right;
const ready = actions => ({ owner: session.userId, state: 'ready', actions });

test('missing grant and old account state never read as a successful empty queue', () => {
  approvals.clear();
  view = ready([]);
  const denied = render();
  assert(txt(denied).includes('Viewing financial action requests requires Finance access.'));
  assert.equal(refresh(denied), undefined);
  approvals.add('finance.view:view');
  view = { ...ready([]), owner: 'another-synthetic-staff' };
  assert(txt(render()).includes('Loading financial action requests…'));
});

test('failed requests offer retry and empty is reserved for a successful read', async () => {
  approvals.add('finance.view:view');
  view = { owner: session.userId, state: 'failed' };
  loadRequests = async () => { throw Error('synthetic failure'); };
  updates.length = 0;
  const failed = render();
  assert(txt(failed).includes('Financial action requests could not be loaded.'));
  assert.equal(refresh(failed).props.children, 'Retry');
  refresh(failed).props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updates.map(update => update.state), ['loading', 'failed']);
  view = ready([]);
  assert(txt(render()).includes('No financial action requests.'));
});

test('a fetched row reviews only under the exact approval grant', () => {
  approvals.clear();
  approvals.add('finance.view:view');
  view = ready([{ id: 'synthetic-action', action_type: 'refund_request', amount: 2,
    target_user_id: 'synthetic-account', reason: 'Synthetic reason', status: 'pending' }]);
  const getRow = tree => tree.find(node => node.type === 'ListRows').props.rows[0];
  assert.equal(getRow(render()).onPress, undefined);
  approvals.add('finance.approve:manage');
  assert.equal(typeof getRow(render()).onPress, 'function');
  view.actions[0].status = 'pending_provider';
  assert.equal(getRow(render()).onPress, undefined);
});

test('a response for the previous staff account is discarded', async () => {
  approvals.clear();
  approvals.add('finance.view:view');
  view = ready([]);
  let resolve;
  loadRequests = () => new Promise(done => { resolve = done; });
  updates.length = 0;
  refresh(render()).props.onPress();
  const original = session.userId;
  try {
    session.userId = 'another-synthetic-staff';
    resolve([{ id: 'previous-account-action' }]);
    await new Promise(done => setImmediate(done));
    assert.deepEqual(updates.map(update => update.state), ['loading']);
  } finally {
    session.userId = original;
  }
});
