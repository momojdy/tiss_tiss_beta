const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const file = 'src/screens/businessSpace/BusinessSpaceHomeScreen.tsx';
const ast = ts.createSourceFile(file, readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const names = ['Home', 'BusinessToolsGrid', 'readToolCounts', 'readGoodiesToolCounts', 'readLegacyToolCounts'];
const definitions = ast.statements.filter(item => ts.isFunctionDeclaration(item) && names.includes(item.name?.text));
const { outputText } = ts.transpileModule(definitions.map(item => item.getText(ast).replace(/^export /, '')).join('\n')
  + '\nmodule.exports = Home;', { compilerOptions: { jsx: ts.JsxEmit.React } });
const tags = new Set();
function visit(node) {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
  ts.forEachChild(node, visit);
}
definitions.forEach(visit);

const businessId = 'a5-overview-business';
const row = (feature, status) => ({ business_id: businessId, feature, status });
const app = { userId: 'a5-overview-owner', biz: { id: businessId }, tick: 1, range: {},
  meta: { feats: ['goodies', 'flyz', 'general'].map(feature => ({ feature, status: 'active' })) } };
const pending = { d: null, l: true, e: null };
const success = d => ({ d, l: false, e: null });
const sourceData = {
  goodies_products: { count: 7, data: null, error: null },
  goodies_orders: { count: 2, data: null, error: null },
  goodies_builder_configs: { data: [
    { business_id: businessId, config: {} },
    { business_id: businessId, config: { available: false } },
  ], error: null },
  listings: { data: [row('flyz', 'published'), row('flyz', 'archived')], error: null },
  feature_orders: { data: [row('flyz', 'Booked'), row('flyz', 'Completed'), row('flyz', 'Cancelled')], error: null },
};
const flatten = value => Array.isArray(value) ? value.flatMap(flatten) : !value?.props ? []
  : [value, ...flatten(value.props.children)];

function render({ session = app, dedicated = false, responses = sourceData, goodies = pending, legacy = pending } = {}) {
  const calls = [], loads = [], retries = [];
  const useQ = (load, deps) => {
    const index = loads.push({ load, deps }) - 1;
    const snapshot = index === 3 ? goodies : index === 4 ? legacy : success(null);
    return { ...snapshot, reload: () => { retries.push(index); } };
  };
  const from = relation => {
    calls.push([relation, 'from']);
    const query = {
      then(resolve, reject) {
        return Promise.resolve(responses[relation]).then(resolve, reject);
      },
    };
    for (const method of ['select', 'eq', 'not']) query[method] = (...args) => {
      calls.push([relation, method, ...args]);
      return query;
    };
    return query;
  };
  const module = { exports: {} };
  vm.runInNewContext(outputText, {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])),
    React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
    StyleSheet: { hairlineWidth: 1 },
    module, useManagedAccountCopy: () => (_key, fallback) => fallback,
    useApp: () => session, useS: () => ({}), useTheme: () => ({}), useSafeAreaInsets: () => ({ top: 0 }),
    isGoodiesWorkspace: () => dedicated, useQ,
    FX: { FM: { goodies: { name: 'Goodies', flow: [] }, flyz: { name: 'Flyz', flow: ['Booked', 'Completed'] } } },
    supabase: { from }, q: async query => { const { data, error } = await query; if (error) throw error; return data; },
    money: String,
  });
  const tree = flatten(module.exports());
  const grid = tree.find(node => node.type?.name === 'BusinessToolsGrid');
  if (grid) tree.push(...flatten(grid.type(grid.props)));
  return { tree, calls, loads, retries };
}

function toolText(result, feature) {
  const tile = result.tree.find(node => node.type === 'Pressable'
    && node.props.children.some(child => child?.type === 'FIcon' && child.props.k === feature));
  return tile?.props.children[2]?.props?.children[0];
}

const errorCard = result => result.tree.find(node => node.type === 'ErrBox' && node.props.description === 'Counts unavailable');

test('A5-MERCHANT-OVERVIEW-CURRENT-01 keeps confirmed Goodies counts when legacy counts fail', async () => {
  const start = render({ responses: { ...sourceData, listings: { data: null, error: Error('Synthetic database error') } } });
  const goodies = success(await start.loads[3].load());
  const legacy = success(await start.loads[4].load());
  const result = render({ goodies, legacy });
  assert.equal(toolText(result, 'goodies'), '8 listings · 2 open');
  assert.equal(toolText(result, 'flyz'), 'Counts unavailable');
  assert.equal(toolText(result, 'general'), 'Physical products');
  errorCard(result).props.retry();
  assert.deepEqual(result.retries, [4]);
});

test('A5-MERCHANT-OVERVIEW-CURRENT-02 keeps confirmed legacy counts when the Goodies exact count is unavailable', async () => {
  const start = render({ responses: { ...sourceData, goodies_orders: { count: null, data: null, error: null } } });
  const goodies = success(await start.loads[3].load());
  const legacy = success(await start.loads[4].load());
  const result = render({ goodies, legacy });
  assert.equal(toolText(result, 'goodies'), 'Counts unavailable');
  assert.equal(toolText(result, 'flyz'), '1 listings · 1 open');
  errorCard(result).props.retry();
  assert.deepEqual(result.retries, [3]);
  const calls = JSON.parse(JSON.stringify(start.calls));
  assert.ok(calls.some(call => call[0] === 'goodies_products' && call[3]?.count === 'exact' && call[3].head));
  assert.deepEqual(calls.filter(call => call[1] === 'eq' && call[2] === 'business_id').map(call => call[3]),
    Array(5).fill(businessId));
});

test('A5-MERCHANT-OVERVIEW-CURRENT-03 separates zero and loading and hides earlier counts across a scope change', async () => {
  const start = render({ responses: { ...sourceData, listings: { data: [] }, feature_orders: { data: [] } } });
  const goodies = success(await start.loads[3].load());
  const legacy = success(await start.loads[4].load());
  assert.equal(toolText(render({ goodies, legacy }), 'flyz'), '0 listings · 0 open');
  for (const session of [
    { ...app, biz: { id: 'different-business' } },
    { ...app, userId: 'different-account' },
    { ...app, tick: 2 },
  ]) {
    const current = render({ session, goodies, legacy });
    assert.equal(toolText(current, 'flyz'), 'Loading…');
    assert.equal(toolText(current, 'goodies'), 'Loading…');
    assert.equal(errorCard(current), undefined);
  }
  const refresh = render({ goodies: { ...goodies, l: true }, legacy: { ...legacy, l: true } });
  assert.equal(toolText(refresh, 'goodies'), 'Loading…');
  assert.equal(toolText(refresh, 'flyz'), 'Loading…');
});

test('A5-MERCHANT-OVERVIEW-CURRENT-04 rejects unscoped rows, malformed builders and missing status data', async () => {
  const start = render({ responses: {
    ...sourceData,
    goodies_builder_configs: { data: [{ business_id: businessId, config: [] }] },
    feature_orders: { data: [{ business_id: 'different-business', feature: 'flyz' }] },
  } });
  assert.equal((await start.loads[3].load()).value, null);
  assert.equal((await start.loads[4].load()).value, null);
});

test('A5-MERCHANT-OVERVIEW-CURRENT-05 reads only the source families needed by the visible tools', async () => {
  const dedicated = render({ dedicated: true });
  const good = success(await dedicated.loads[3].load());
  assert.equal(await dedicated.loads[4].load(), null);
  assert.deepEqual(dedicated.calls.filter(call => call[1] === 'from').map(call => call[0]),
    ['goodies_products', 'goodies_builder_configs', 'goodies_orders']);
  assert.equal(toolText(render({ dedicated: true, goodies: good }), 'flyz'), 'Counts unavailable');
  const physical = render({ session: { ...app, meta: { feats: [{ feature: 'general', status: 'active' }] } } });
  assert.equal(await physical.loads[3].load(), null);
  assert.equal(await physical.loads[4].load(), null);
  assert.deepEqual(physical.calls, []);
  assert.equal(toolText(physical, 'general'), 'Physical products');
});

test('A5-MERCHANT-OVERVIEW-CURRENT-06 retains the gated dashboard and General route with scoped Goodies counts', async () => {
  const session = { ...app, biz: { ...app.biz, role: 'owner', verification: 'verified' },
    meta: { ...app.meta, legacyListingsAvailable: false, legacyPayoutsAvailable: false } };
  const start = render({ session });
  const goodies = success(await start.loads[3].load());
  assert.equal(await start.loads[4].load(), null);
  assert.deepEqual(start.calls.filter(call => call[1] === 'from').map(call => call[0]),
    ['goodies_products', 'goodies_builder_configs', 'goodies_orders']);
  const result = render({ session, goodies });
  assert.equal(toolText(result, 'goodies'), '8 listings · 2 open');
  assert.equal(toolText(result, 'general'), 'Products, imports and delivery');
  assert.equal(toolText(result, 'flyz'), undefined);
  assert.ok(result.tree.some(node => node.type === 'Row' && node.props.title === 'General orders & payouts'));
  assert.ok(result.tree.some(node => node.type === 'Text' && node.props.children.some(value =>
    typeof value === 'string' && value.startsWith('Combined earnings and activity totals are not available'))));
  assert.equal(result.tree.find(node => node.type === 'WalletCard'), undefined);
});
