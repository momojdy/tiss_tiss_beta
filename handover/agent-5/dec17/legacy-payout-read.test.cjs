const assert = require('node:assert/strict');
const {existsSync, readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const folder = path.join(root, 'src/screens/businessSpace');
const names = new Set(['PayoutsPanel', 'LegacyPayoutsPanel', 'PayoutRequestSheet', 'LegacyPayoutRequestSheet',
  'readLegacyPayoutSummary', 'isPayoutAmount']);
const tags = new Set();
const declarations = [];
for (const file of ['BusinessSpaceMarketplaceScreens.tsx', 'BusinessSpaceSheets.tsx', 'legacyPayoutReads.ts']) {
  const fullPath = path.join(folder, file);
  if (!existsSync(fullPath)) continue;
  const ast = ts.createSourceFile(file, readFileSync(fullPath, 'utf8'), ts.ScriptTarget.Latest, true);
  const visit = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
    ts.forEachChild(node, visit);
  };
  for (const declaration of ast.statements) {
    if (!ts.isFunctionDeclaration(declaration) || !names.has(declaration.name?.text)) continue;
    declarations.push(declaration.getText(ast).replace(/^export /, ''));
    visit(declaration);
  }
}
const entryPoints = ['PayoutsPanel', 'LegacyPayoutsPanel', 'PayoutRequestSheet', 'LegacyPayoutRequestSheet'];
const {outputText} = ts.transpileModule(declarations.join('\n') +
  '\nmodule.exports = {' + entryPoints.join(',') + '};', {compilerOptions: {jsx: ts.JsxEmit.React}});

const fixture = {
  userId: 'owner-a5', biz: {id: 'merchant-a5', verification: 'verified'}, tick: 7,
  range: {from: '2026-12-10', to: '2026-12-17'},
  meta: {
    payout: {status: 'verified', last4: '0001'}, minWithdrawal: 5,
    rules: [{method: 'std', name: 'Bank', needs_bank: true, cap: 100, eta: 'Sample ETA', fee: 0}],
  },
};
const scope = (app = fixture) => JSON.stringify([app.userId, app.biz.id, app.range.from, app.range.to, app.tick]);
const ledgerScope = (app = fixture, tab = 'Ledger') =>
  JSON.stringify([app.userId, app.biz.id, tab, 'All', 1, app.tick]);
const row = {id: 'ledger-a5', business_id: fixture.biz.id, type: 'sale', status: 'posted',
  created_at: '2026-12-14T10:00:00Z', amount: '13.00', label: 'Matched synthetic ledger'};
const ready = {d: {scope: scope(), summary: {available: 20, pending: 2}}, l: false, e: null};
const ledger = {d: {scope: ledgerScope(), rows: [row]}, l: false, e: null};
const usage = {d: {scope: scope(), values: {std: 0}}, l: false, e: null};
const pending = {d: null, l: true, e: null};

function render(entry, options = {}) {
  const queries = [], calls = [], cleanup = [];
  const app = {
    sheet: name => calls.push(['sheet', name]), toast: message => calls.push(['toast', message]),
    closeSheet: () => calls.push(['close']), bump: () => calls.push(['bump']), ...fixture, ...options.app,
  };
  const query = Object.fromEntries(['select', 'eq', 'order', 'range'].map(name => [name, (...args) => {
    calls.push([name, ...args]);
    return query;
  }]));
  const module = {exports: {}};
  const state = entry.includes('Request')
    ? [options.method ?? 'std', '10', false, ''] : [options.tab ?? 'Ledger', 'All', 1];
  const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
    : [value, ...nodes(value.props.children)];
  vm.runInNewContext(outputText, {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])),
    React: {createElement: (type, props, ...children) => ({type, props: {...props, children}})},
    module, useApp: () => app, useTheme: () => ({}), useS: () => ({}), useEffect: effect => { const dispose = effect(); if (dispose) cleanup.push(dispose); },
    useRef: current => ({current}), useState: () => [state.shift(), () => {}], uuid: () => 'synthetic-key',
    useQ: load => {
      const index = queries.push(load) - 1;
      return {...(options.snapshots?.[index] ?? pending), reload: () => calls.push(['reload', index])};
    },
    isGoodiesBusiness: () => Boolean(options.goodies),
    supabase: {from: relation => {calls.push(['from', relation]); return query;}},
    q: async () => options.rows,
    rpc: async (name, args) => {
      calls.push(['rpc', name, args]);
      const response = options.responses?.[name];
      return typeof response === 'function' ? response() : response;
    },
    FX: {FM: {}}, LIGHT: {blue: '#00f'}, money: value => '$' + Number(value).toFixed(2),
    ago: () => 'recently', errText: String,
  });
  return {
    tree: nodes(module.exports[entry]()),
    calls, queries, unmount: () => cleanup.forEach(dispose => dispose()),
  };
}
const any = (result, type, label) => result.tree.find(node =>
  node.type === type && (label === undefined || node.props.label === label));

test('the legacy ledger distinguishes a confirmed empty list from pending, malformed and failed reads', async () => {
  const entry = 'LegacyPayoutsPanel';
  assert.equal(any(render(entry, {snapshots: [ready, {...ledger, d: {...ledger.d, rows: []}}]}), 'Empty').props.title,
    'No transactions yet');
  const failed = render(entry, {snapshots: [ready, {...ledger, e: 'internal failure'}]});
  const {description, e: legacyDescription} = any(failed, 'ErrBox').props;
  assert.equal(description ?? legacyDescription, 'Payout ledger unavailable.');
  assert.equal(any(failed, 'Empty'), undefined);
  assert.equal(any(render(entry, {snapshots: [ready, {...ledger, l: true}]}), 'Loading').type, 'Loading');
  for (const rows of [null, {}, [{...row, business_id: 'other-workspace'}], [{...row, amount: 'invalid'}]]) {
    await assert.rejects(render(entry, {rows}).queries[1](), /Payout history unavailable/);
  }
});

test('account, workspace, reporting dates and refresh changes hide obsolete balances and actions', () => {
  const entry = 'LegacyPayoutsPanel';
  const current = render(entry, {snapshots: [ready, ledger]});
  assert.equal(any(current, 'Btn', 'Request payout').props.disabled, false);
  assert.equal(any(current, 'Row').props.title, row.label);
  for (const app of [{userId: 'another-owner'}, {biz: {...fixture.biz, id: 'another-workspace'}}, {tick: 8}]) {
    const switched = render(entry, {snapshots: [ready, ledger], app});
    assert.equal(any(switched, 'Row'), undefined);
    assert.equal(any(switched, 'Btn', 'Request payout').props.disabled, true);
    any(switched, 'Btn', 'Request payout').props.onPress();
    assert(!switched.calls.some(([method]) => method === 'sheet'));
  }
  const dates = render(entry, {snapshots: [ready, ledger], app: {range: {...fixture.range, to: '2026-12-16'}}});
  assert.equal(any(dates, 'Btn', 'Request payout').props.disabled, true);
  assert.equal(any(render(entry, {snapshots: [ready, ledger], tab: 'Payout history'}), 'Row'), undefined);
});

test('the exact merchant summary and type-scoped payout history are read without a write', async () => {
  const result = render('LegacyPayoutsPanel', {tab: 'Payout history', rows: [{...row, type: 'payout'}],
    responses: {dashboard_range: {available: '0', pending: 0}}});
  assert.equal((await result.queries[0]()).summary.available, 0);
  assert.equal((await result.queries[1]()).rows[0].id, row.id);
  assert.equal(result.calls[0][0], 'rpc');
  assert.equal(result.calls[0][1], 'dashboard_range');
  assert.equal(result.calls[0][2].p_business, fixture.biz.id);
  assert.equal(result.calls[0][2].p_to, fixture.range.to);
  assert(result.calls.some(([method, key, val]) => method === 'eq' && key === 'business_id' && val === fixture.biz.id));
  assert(result.calls.some(([method, key, val]) => method === 'eq' && key === 'type' && val === 'payout'));
  await assert.rejects(render('LegacyPayoutsPanel', {responses: {dashboard_range: {available: '0'}}}).queries[0](),
    /Payout summary unavailable/);
});

test('the direct request sheet requires current balances and limits and honors a restriction', async () => {
  const entry = 'LegacyPayoutRequestSheet';
  const button = result => any(result, 'Btn', 'Confirm payout of $10.00');
  assert.equal(button(render(entry, {snapshots: [ready, usage]})).props.disabled, false);
  for (const options of [
    {snapshots: [ready, pending]},
    {snapshots: [ready, {...usage, e: 'backend unavailable'}]},
    {snapshots: [ready, {...usage, d: {...usage.d, scope: 'different merchant'}}]},
    {snapshots: [ready, usage], app: {biz: {...fixture.biz, verification: 'restricted'}}},
  ]) {
    assert.equal(button(render(entry, options)), undefined);
  }
  assert.equal(button(render(entry, {snapshots: [ready, usage], method: 'removed'})).props.disabled, true);
  const malformed = render(entry, {responses: {payout_usage: {std: ['0']}}});
  await assert.rejects(malformed.queries[1](), /Payout limits unavailable/);
});

test('Goodies opens its dedicated panel and request sheet without legacy queries', () => {
  for (const [entry, renderer] of [['PayoutsPanel', 'GoodiesPayoutsPanel'], ['PayoutRequestSheet', 'GoodiesPayoutRequestSheet']]) {
    const result = render(entry, {goodies: true});
    assert.equal(any(result, renderer).type, renderer);
    assert.deepEqual(result.queries, []);
  }
});


test('a second tap does not duplicate a pending request and a closed sheet ignores late completion', async () => {
  let complete;
  const response = new Promise(resolve => { complete = resolve; });
  const request = render('LegacyPayoutRequestSheet', {snapshots: [ready, usage],
    responses: {request_payout: () => response}});
  const confirm = any(request, 'Btn', 'Confirm payout of $10.00').props.onPress;
  const first = confirm();
  const second = confirm();
  const writes = request.calls.filter(([method, name]) => method === 'rpc' && name === 'request_payout');
  assert.equal(writes.length, 1);
  assert.equal(writes[0][2].b, fixture.biz.id);
  assert.equal(writes[0][2].method, 'std');
  request.unmount();
  complete({});
  await Promise.all([first, second]);
  assert(!request.calls.some(([method]) => method === 'toast' || method === 'close' || method === 'bump'));
});
