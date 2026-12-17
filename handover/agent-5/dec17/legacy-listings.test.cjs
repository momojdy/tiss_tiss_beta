const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const source = readFileSync(path.join(root, 'src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx'), 'utf8');
const ast = ts.createSourceFile('BusinessSpaceMarketplaceScreens.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const exportsList = ['isLegacyListing', 'loadLegacyListings', 'ListingsPanel', 'FeaturePage'];
const definitions = ast.statements.filter(item => ts.isFunctionDeclaration(item) && exportsList.includes(item.name?.text));
const { outputText } = ts.transpileModule(definitions.map(item => item.getText(ast).replace(/^export /, '')).join('\n')
  + '\nmodule.exports = { ' + exportsList.join(', ') + ' };', { compilerOptions: { jsx: ts.JsxEmit.React } });

const fixture = { id: 'synthetic-listing', feature: 'flyz', status: 'draft' };
const activeBusiness = { userId: 'synthetic-owner', biz: { id: 'synthetic-business' }, tick: 4,
  meta: { feats: [{ feature: 'flyz' }] } };
const scope = (app, feature) => JSON.stringify(feature ? [app.userId, app.biz.id, feature, app.tick] : [app.userId, app.biz.id, app.tick]);
const snapshot = (app, rows, feature) => ({ d: { scope: scope(app, feature), rows }, l: false, e: null });
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];

function render({ component = 'ListingsPanel', app = activeBusiness, feature = 'flyz', listings, transport = [], filter = 'All' } = {}) {
  const calls = [], loaders = [], argumentsFor = [];
  const table = Object.fromEntries(['select', 'eq', 'neq', 'order', 'limit'].map(name => [name, (...args) => {
    calls.push([name, ...args]);
    return table;
  }]));
  const tags = new Set();
  const visit = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
    ts.forEachChild(node, visit);
  };
  definitions.forEach(visit);
  const module = { exports: {} };
  const useQ = (load, deps) => {
    const i = loaders.push(load) - 1;
    argumentsFor.push(deps);
    if (component === 'ListingsPanel' || i === 1) return listings ?? { d: null, l: true, e: null };
    return { d: [], l: false, e: null };
  };
  vm.runInNewContext(outputText, {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])),
    React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
    module, useApp: () => app, useArg: () => ({ k: feature }), useS: () => ({}), useTheme: () => ({}),
    useAct: () => ({}), useState: () => [filter, () => {}], useQ, canManageStayzProperty: () => true,
    FX: { FM: { flyz: { name: 'Flyz', add: 'Add a flight', flow: ['Booked', 'Completed'] },
      rides: { name: 'Rides', add: 'Add a ride', flow: ['Booked', 'Completed'] },
      goodies: { name: 'Goodies', flow: [] }, stayz: { name: 'Stayz', add: 'Add a stay', flow: [] } } },
    supabase: { from: relation => { calls.push(['from', relation]); return table; } },
    q: async () => { if (transport instanceof Error) throw transport; return transport; },
  });
  const tree = nodes(module.exports[component]());
  const listingRead = component === 'ListingsPanel' ? 0 : 1;
  return { calls, tree, load: loaders[listingRead], dependency: argumentsFor[listingRead][0] };
}

const rows = value => value.tree.filter(node => node.type === 'ListingRow').map(node => node.props.l.id);
const placeholder = value => value.tree.find(node => node.type === 'Empty' && node.props.icon === 'format-list-bulleted');
const add = value => value.tree.find(node => node.type === 'Btn' && node.props.label === '+ Add a flight');

test('confirmed empty data stays distinct from pending, failed and malformed reads in both Listings entry points', async () => {
  for (const component of ['ListingsPanel', 'FeaturePage']) {
    const feature = component === 'FeaturePage' ? 'flyz' : undefined;
    const ready = snapshot(activeBusiness, [], feature);
    assert.equal(placeholder(render({ component, listings: ready })).props.title, 'No listings yet');
    for (const listings of [undefined, { ...ready, l: true }, { ...ready, e: 'Synthetic API failure' }]) {
      const result = render({ component, listings });
      assert.equal(placeholder(result), undefined);
      assert.deepEqual(rows(result), []);
      if (component === 'FeaturePage') assert.equal(add(result).props.disabled, true);
    }
    for (const transport of [null, {}, [{ feature: 'flyz' }]]) {
      await assert.rejects(render({ component, transport }).load(), /Listings could not be loaded/);
    }
    await assert.rejects(render({ component, transport: Error('Synthetic unavailable contract') }).load(), /Synthetic unavailable/);
  }
});

test('user, workspace, feature and revision switches never reuse old listing rows or draft actions', () => {
  for (const component of ['ListingsPanel', 'FeaturePage']) {
    const feature = component === 'FeaturePage' ? 'flyz' : undefined;
    const listings = snapshot(activeBusiness, [fixture], feature);
    const current = render({ component, listings });
    assert.deepEqual(rows(current), [fixture.id]);
    for (const app of [{ ...activeBusiness, userId: 'next-owner' }, { ...activeBusiness, biz: { id: 'next-workspace' } }, { ...activeBusiness, tick: 5 }]) {
      const pending = render({ component, app, listings });
      assert.notEqual(pending.dependency, current.dependency);
      assert.deepEqual(rows(pending), []);
      assert.equal(placeholder(pending), undefined);
      if (component === 'FeaturePage') assert.equal(add(pending).props.disabled, true);
    }
    if (component === 'FeaturePage') assert.deepEqual(rows(render({ component, feature: 'rides', listings })), []);
  }
});

test('the legacy query preserves exact workspace and feature scope plus status filtering', async () => {
  const feature = render({ component: 'FeaturePage', transport: [fixture] });
  assert.deepEqual((await feature.load()).rows, [fixture]);
  assert.deepEqual(feature.calls.filter(([name]) => ['from', 'eq', 'neq'].includes(name)), [
    ['from', 'listings'], ['eq', 'business_id', activeBusiness.biz.id], ['neq', 'status', 'archived'], ['eq', 'feature', 'flyz'],
  ]);
  await assert.rejects(render({ component: 'FeaturePage', transport: [{ ...fixture, feature: 'rides' }] }).load(), /Listings could not be loaded/);
  const overview = render({ listings: snapshot(activeBusiness, [fixture]), transport: [fixture], filter: 'published' });
  assert.equal(placeholder(overview).props.title, 'No listings with this status');
  assert.deepEqual((await overview.load()).rows, [fixture]);
  assert(overview.calls.some(([name, limit]) => name === 'limit' && limit === 100));
});

test('Goodies and Stayz skip the legacy listing query', async () => {
  for (const feature of ['goodies', 'stayz']) {
    const rendered = render({ component: 'FeaturePage', feature });
    assert.equal(await rendered.load(), null);
    assert.deepEqual(rendered.calls, []);
  }
});
