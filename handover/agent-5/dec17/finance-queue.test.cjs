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
const ui = { fv: 'Transactions', fq: '', fs: 'All', fm: '6M' };
const session = { userId: 'synthetic-staff' };
const snapshot = { operations: 'idle', ecosystem: 'idle', finance: 'ready', people: 'idle', restrictions: 'idle' };
let dataMode = 'prototype';
let snapshotResult = async () => ({ data: { items: [] } });
const approvals = new Set();
let view;
let loadRequests;
const updates = [];
const drawers = {};
const uiHelpers = ['Card', 'CardTitle', 'Section', 'Btn', 'Chips', 'Pill', 'Row', 'SearchInput', 'SelectMenu', 'StatusPill', 'Heading', 'AppIcon', 'ListRows', 'Small', 'Table', 'LineChart', 'Txt', 'OutlineBtn', 'DrawerBody'];
const uiImports = Object.fromEntries(uiHelpers.map(name => [name, name]));
const req = id => {
  if (id === 'react/jsx-runtime') return { jsx: renderNode, jsxs: renderNode, Fragment: 'Fragment' };
  if (id === 'react') return {
    useEffect() {},
    useState: initial => typeof initial === 'boolean' ? [initial, () => {}] : [view ?? initial, state => updates.push(state)],
    useRef: current => ({ current }),
  };
  if (id === 'react-native') return { View: 'View' };
  if (id === 'expo-clipboard') return { setStringAsync: unexpected };
  if (id.endsWith('/state/db')) return {
    db: prototype, ui, useDb() {}, mny: String, bump() {}, adminSnapshotStatus: snapshot, dataMode,
    setDataMode(mode) { dataMode = mode; },
  };
  if (id.endsWith('/state/access')) return { can: () => true, session, hasServerPermission: (key, level) => approvals.has(key + ':' + level) };
  if (id.endsWith('/requirements')) return { REQ: { money: [] }, useGuard: () => (_requirement, action) => action };
  if (id.endsWith('/shell/Nav')) return { useNav: () => ({ go: unexpected }) };
  if (id.endsWith('/registry') || id === './registry') return { drawers, useOpen: () => unexpected };
  if (id.endsWith('/GoodiesSettlementAdmin')) return { GoodiesSettlementAdmin: 'GoodiesSettlementAdmin' };
  if (id.endsWith('WalletPolicyEditor')) return { WalletPolicyEditor: 'WalletPolicyEditor' };
  if (id.endsWith('FinanceAvailabilityNotice')) return { FinanceAvailabilityNotice: 'FinanceAvailabilityNotice' };
  if (id.endsWith('MoneyRequestReviews')) return { MoneyRequestReviews: 'MoneyRequestReviews' };
  if (id.endsWith('/FormSheet')) return { useForm: () => unexpected };
  if (id.endsWith('/Toast')) return { useToast: () => unexpected };
  if (id.endsWith('/ThemeContext')) return { useTheme: () => ({ c: {} }) };
  if (id.endsWith('/adminBackend')) return {
    listFinancialActions: () => loadRequests(), requestFinancialAction: unexpected, reviewFinancialAction: unexpected,
    loadAdminDomain: load('lib/adminBackend.ts').loadAdminDomain,
    listStaff: async () => [], listAccountRestrictions: async () => [],
  };
  if (id === './supabase') return { supabase: { rpc: (name, args) => {
    if (name === 'wantiss_admin_dashboard_snapshot' && args.p_domain === 'finance') return snapshotResult();
    return Promise.resolve({ data: name === 'wantiss_admin_audit_read' ? [] : { items: [] } });
  } } };
  if (id === './cmsAssetPagination') return {};
  if (id.endsWith('/state/grants')) return { GRANTS: [], REQUESTS: [] };
  if (id.endsWith('/AdminSnapshotBoundary')) return load('ui/AdminSnapshotBoundary.tsx');
  if (id.endsWith('/hydrateAdminState')) return hydration;
  if (id === './Card' || id === './Controls' || id === './Txt') return uiImports;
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
  if (typeof node.type === 'function') return nodes(node.type(node.props));
  return Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
}

const hydration = load('lib/hydrateAdminState.ts');
const render = () => nodes(load('screens/finance/FinanceScreen.tsx').FinanceScreen());
const txt = tree => tree.flatMap(node => {
  const children = node.props?.children;
  if (typeof children === 'string') return [children];
  if (Array.isArray(children) && children.every(child => typeof child === 'string')) return [children.join('')];
  return [];
});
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

test('the sample volume chart and range controls only appear in preview', () => {
  approvals.clear();
  const chart = tree => tree.find(node => node.type === 'LineChart');
  const live = render();
  assert.equal(chart(live), undefined);
  assert(txt(live).includes('Wallet volume history is unavailable.'));
  assert.equal(live.find(node => node.props?.title === 'Wallet volume').props.right, undefined);
  const owner = session.userId;
  try {
    session.userId = null;
    const demo = render();
    assert(chart(demo));
    assert.equal(demo.find(node => node.props?.title === 'Wallet volume').props.right.length, 2);
  } finally {
    session.userId = owner;
  }
});

test('idle and loading Finance suppress transaction totals and empty lists', () => {
  for (const state of ['idle', 'loading']) {
    snapshot.finance = state;
    const pending = render();
    assert(txt(pending).includes('Loading finance records…'));
    assert(!txt(pending).includes('No transactions match these filters.'));
    assert.deepEqual(pending.find(node => node.type === 'Heading').props.kpis, []);
  }
});

test('Finance rejects denied, failed and malformed snapshots, then retries into a confirmed empty state', async () => {
  approvals.add('finance.view:view');
  view = ready([]);
  for (const result of [
    { error: { code: '42501', message: 'Synthetic access denial' } },
    { error: { message: 'Synthetic transport failure' } },
    { data: null },
    { data: { items: {} } },
  ]) {
    snapshotResult = async () => result;
    await hydration.hydrateAdminState();
    assert.equal(snapshot.finance, 'error');
    assert.equal(snapshot.operations, 'ready');
    for (const tab of ['Transactions', 'Wallet', 'Refunds']) {
      ui.fv = tab;
      const failed = render();
      assert(txt(failed).some(value => value.startsWith('Finance records could not be loaded.')));
      assert(!txt(failed).includes('No transactions match these filters.'));
      assert.deepEqual(failed.find(node => node.type === 'Heading').props.kpis, []);
      assert(!failed.some(node => node.type === 'ListRows' || node.type === 'Table'));
      if (tab === 'Transactions') assert(txt(failed).includes('No financial action requests.'));
    }
  }
  ui.fv = 'Transactions';
  snapshotResult = async () => ({ data: { items: [] } });
  render().find(node => node.type === 'OutlineBtn' && node.props.children === 'Try again').props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(snapshot.finance, 'ready');
  assert(txt(render()).includes('No transactions match these filters.'));
});

test('a successful snapshot uses the same real row IDs in Transactions, Wallet and Refunds', async () => {
  const id = '00000000-0000-4000-8000-000000000005';
  snapshotResult = async () => ({ data: { items: [{ id, user_id: 'synthetic-account', amount: 2,
    status: 'refunded', description: 'Synthetic refund', activity_type: 'Wallet refund', ref: 2 }] } });
  await hydration.hydrateAdminState();
  assert.equal(snapshot.finance, 'ready');
  ui.fv = 'Transactions';
  const transactions = render();
  assert.equal(transactions.find(node => node.type === 'Table').props.rows[0].key, id);
  assert(txt(transactions).includes('Totals and filters use the recent transaction snapshot.'));
  for (const tab of ['Wallet', 'Refunds']) {
    ui.fv = tab;
    assert.equal(render().find(node => node.type === 'ListRows').props.rows[0].key, id);
  }
  ui.fv = 'Transactions';
});

test('a late Finance snapshot cannot populate a different signed-in account', async () => {
  let release;
  snapshotResult = () => new Promise(resolve => { release = resolve; });
  const owner = session.userId;
  const pending = hydration.hydrateAdminState();
  try {
    assert.equal(snapshot.finance, 'loading');
    session.userId = 'next-synthetic-staff';
    release({ data: { items: [{ id: 'old-staff-transaction' }] } });
    await pending;
    assert.equal(snapshot.finance, 'loading');
    assert.deepEqual(prototype.INV, []);
    assert(txt(render()).includes('Loading finance records…'));
  } finally {
    session.userId = owner;
  }
});
