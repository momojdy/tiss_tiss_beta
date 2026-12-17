const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const file = 'src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx';
const ast = ts.createSourceFile(file, readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const functions = ['readLegacyOrders', 'FeaturePage', 'OrdersPanel'];
const definitions = ast.statements.filter(item => ts.isFunctionDeclaration(item) && functions.includes(item.name?.text));
const { outputText } = ts.transpileModule(definitions.map(item => item.getText(ast).replace(/^export /, '')).join('\n')
  + '\nmodule.exports = { FeaturePage, OrdersPanel };', { compilerOptions: { jsx: ts.JsxEmit.React } });
const tags = new Set();
function visit(node) {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
  ts.forEachChild(node, visit);
}
definitions.forEach(visit);

const app = { userId: 'a5-orders-owner', biz: { id: 'a5-orders-business' }, tick: 1,
  meta: { feats: [{ feature: 'flyz' }] } };
const order = { id: 'a5-orders-01', business_id: app.biz.id, feature: 'flyz', status: 'Booked' };
const idle = { d: null, l: true, e: null };
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];

function render({
  component = 'FeaturePage', session = app, feature = 'flyz', page = 0, dedicated = false,
  orders = idle, transport = [], goodies = [], filter = 'All',
} = {}) {
  const loaders = [], deps = [], calls = [];
  let stateIndex = 0, retries = 0;
  const table = Object.fromEntries(['select', 'eq', 'order', 'range', 'limit'].map(name => [name, (...args) => {
    calls.push([name, ...args]);
    return table;
  }]));
  const module = { exports: {} };
  const useQ = (load, keys) => {
    const i = loaders.push(load) - 1;
    deps.push(keys);
    if (i === 0) return { ...orders, reload: () => { retries++; } };
    if (component === 'OrdersPanel') return { d: goodies, l: false, e: null };
    if (i === 1) return { d: { scope: deps[1][0], rows: [] }, l: false, e: null };
    return idle;
  };
  vm.runInNewContext(outputText, {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])),
    React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
    module, useApp: () => session, useArg: () => ({ k: feature }), useS: () => ({}), useTheme: () => ({}),
    useAct: () => ({}), canManageStayzProperty: () => true, useState: initial => [
      stateIndex++ === 0 ? filter : component === 'OrdersPanel' && initial === 0 ? page : initial, () => {},
    ],
    useRef: current => ({ current }), useEffect: () => {}, useQ, isGoodiesWorkspace: () => dedicated,
    useGoodiesVendorLabels: () => ({ status: value => value, locale: 'en', canManage: true }),
    FX: { FM: { flyz: { name: 'Flyz', add: 'Add a flight', flow: ['Booked', 'Completed'] },
      stayz: { name: 'Stayz', add: 'Add a stay', flow: ['Booked', 'Completed'] },
      goodies: { name: 'Goodies', flow: [] } } },
    LIGHT: {}, money: String,
    supabase: { from: relation => { calls.push(['from', relation]); return table; } },
    q: async () => { if (transport instanceof Error) throw transport; return transport; },
  });
  const tree = nodes(module.exports[component]());
  return { tree, calls, load: loaders[0], scope: deps[0][0], retries: () => retries };
}

const entryPoints = ['FeaturePage', 'OrdersPanel'];
const rows = result => result.tree.filter(node => node.type === 'OrderRow').map(node => node.props.o.id);
const count = result => result.tree.find(node => node.type === 'Section' && ['Orders and requests', 'Other orders'].includes(node.props.title)).props.right;
const empty = result => result.tree.find(node => node.type === 'Empty' && node.props.title === 'No orders yet');
const retry = result => result.tree.find(node => node.type === 'ErrBox');
const nextPage = result => result.tree.find(node => node.type === 'Btn' && node.props.label === 'Next page');
const success = d => ({ d, l: false, e: null });

test('A5-MERCHANT-ORDERS-01 confirms the same vendor order on the feature and Other orders screens', async () => {
  for (const component of entryPoints) {
    const snapshot = await render({ component, transport: [order] }).load();
    const result = render({ component, orders: success(snapshot) });
    assert.deepEqual(rows(result), [order.id]);
    assert.equal(count(result), '1');
    assert.equal(count(render({ component, orders: success(snapshot), filter: 'Cancelled' })), component === 'OrdersPanel' ? '0' : '1');
  }
});

test('A5-MERCHANT-ORDERS-02 separates pending, retryable unavailable and a confirmed empty response', async () => {
  for (const component of entryPoints) {
    const blank = await render({ component }).load();
    const ready = render({ component, orders: success(blank) });
    assert.equal(count(ready), '0');
    assert.ok(empty(ready));
    const pending = render({ component, orders: { ...success(blank), l: true } });
    assert.equal(count(pending), undefined);
    assert.equal(empty(pending), undefined);
    const failed = await render({ component, transport: Error('Synthetic provider details') }).load();
    const denied = render({ component, orders: success(failed) });
    assert.equal(count(denied), undefined);
    assert.equal(empty(denied), undefined);
    assert.equal(retry(denied).props.description, 'Orders could not be loaded.');
    retry(denied).props.retry();
    assert.equal(denied.retries(), 1);
  }
});

test('A5-MERCHANT-ORDERS-03 rejects malformed and wrong-workspace responses and checks feature ownership', async () => {
  for (const component of entryPoints) {
    for (const transport of [null, {}, [{ id: order.id }], [{ ...order, business_id: 'other-business' }]]) {
      assert.equal((await render({ component, transport }).load()).rows, null);
    }
  }
  assert.equal((await render({ transport: [{ ...order, feature: 'stayz' }] }).load()).rows, null);
  const read = render({ transport: [order] });
  await read.load();
  assert.deepEqual(JSON.parse(JSON.stringify(read.calls)), [
    ['from', 'feature_orders'], ['select', '*'], ['eq', 'business_id', app.biz.id],
    ['order', 'created_at', { ascending: false }], ['eq', 'feature', 'flyz'], ['limit', 60],
  ]);
});

test('A5-MERCHANT-ORDERS-04 hides stale rows and errors after an account, workspace, refresh, feature, or page change', async () => {
  for (const component of entryPoints) {
    const old = render({ component, transport: [order] });
    const current = await old.load();
    const failed = await render({ component, transport: Error('Synthetic failure') }).load();
    const changes = [
      { session: { ...app, userId: 'other-account' } },
      { session: { ...app, biz: { id: 'other-business' } } },
      { session: { ...app, tick: app.tick + 1 } },
      component === 'FeaturePage' ? { feature: 'stayz' } : { page: 1 },
    ];
    for (const change of changes) {
      const result = render({ component, orders: success(current), ...change });
      assert.notEqual(result.scope, old.scope);
      assert.deepEqual(rows(result), []);
      assert.equal(count(result), undefined);
      assert.equal(empty(result), undefined);
      assert.equal(retry(render({ component, orders: success(failed), ...change })), undefined);
    }
  }
});

test('A5-MERCHANT-ORDERS-05 advances from a full generic page with zero Goodies orders', async () => {
  const transport = Array.from({ length: 80 }, (_, i) => ({ ...order, id: order.id + '-' + i }));
  const first = await render({ component: 'OrdersPanel', transport }).load();
  assert.equal(nextPage(render({ component: 'OrdersPanel', orders: success(first) })).props.disabled, false);
  const read = render({ component: 'OrdersPanel', page: 1, transport: [order] });
  const last = await read.load();
  assert.deepEqual(read.calls.at(-1), ['range', 80, 159]);
  assert.equal(nextPage(render({ component: 'OrdersPanel', page: 1, orders: success(last) })).props.disabled, true);
});

test('A5-MERCHANT-ORDERS-06 keeps the dedicated Goodies workspace off the legacy order query', async () => {
  for (const options of [{ feature: 'goodies' }, { component: 'OrdersPanel', dedicated: true }]) {
    const read = render(options);
    const result = await read.load();
    assert.equal((Array.isArray(result) ? result : result.rows).length, 0);
    assert.deepEqual(JSON.parse(JSON.stringify(read.calls)), []);
  }
});
