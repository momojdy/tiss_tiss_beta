const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const sourceRoot = path.join(root, 'src/features/admin');
const { outputText } = ts.transpileModule(readFileSync(path.join(sourceRoot, 'overlays/ApplicationDrawers.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const fixtureId = '00000000-0000-4000-8000-000000000801';
const request = { id: fixtureId, subject: 'Business data export request', status: 'open',
  message: 'Synthetic export intake', created_at: '2026-12-17T10:00:00.000Z', email: 'synthetic@example.test' };
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const text = value => nodes(value).filter(node => node.type === 'Txt').map(node => node.props.children).flat().join(' ');

function overview({ permitted = true, prototypeSnapshot = false, cases = [] }) {
  const file = path.join(sourceRoot, 'screens/overview/OverviewScreen.tsx');
  const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const screen = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'OverviewScreen');
  const attention = screen.body.statements.filter(ts.isVariableStatement).flatMap(stmt => [...stmt.declarationList.declarations])
    .find(declaration => declaration.name.getText(ast) === 'attention');
  const module = { exports: {} };
  const calls = [];
  const session = { permitted };
  vm.runInNewContext('module.exports = ' + attention.initializer.getText(ast), {
    module, prototypeSnapshot, db: { CASES: cases }, failed: [], overdue: [], refunds: [],
    hasServerPermission: (key, level) => session.permitted && key === 'support' && level === 'view',
    open: (...args) => calls.push(args), go: () => assert.fail('The support case should open by its exact drawer ID'),
  });
  return { cases: [...module.exports], calls, session };
}

function drawer({ permitted = true, load, owner = 'support-staff' } = {}) {
  const session = { userId: owner };
  const docks = {};
  const reads = [];
  const hooks = hookFixture();
  let panel;
  let requestId = fixtureId;
  const close = () => {};
  const permissions = (name, level) => permitted && session.userId && name === 'support' && level === 'view';
  const module = { exports: {} };
  const modules = {
    'react': hooks.react, 'react/jsx-runtime': hooks.jsxRuntime,
    'react-native': { View: 'View', Pressable: 'Pressable' },
    '../state/db': { db: { CASES: [] }, dataMode: 'live', useDb() {},
      aud: () => assert.fail('Signed-in support must never use the prototype audit helper') },
    '../state/access': { session, hasServerPermission: permissions },
    '../lib/adminBackend': { loadAdminDomain: async domain => {
      reads.push(domain);
      return load ? load() : [request];
    } },
    '../ui/Overlay': { DrawerBody: 'DrawerBody' }, '../ui/Txt': { Txt: 'Txt' },
    '../ui/Controls': { OutlineBtn: 'OutlineBtn', StatusPill: 'StatusPill' },
    '../ui/Card': { Section: 'Section' }, '../ui/Lists': { KeyValue: 'KeyValue' },
    './registry': { drawers: docks },
  };
  new Function('require', 'exports', outputText)(name => modules[name] ?? {}, module.exports);
  const render = () => {
    const outer = docks.case(requestId, close);
    const wrapper = hooks.render(wrapperPart, outer.type, outer.props);
    if (panel && panel.key !== wrapper.key) {
      hooks.unmount(panel);
      panel = null;
    }
    if (typeof wrapper.type !== 'function') return wrapper;
    panel ??= { key: wrapper.key, hooks: [] };
    return hooks.render(panel, wrapper.type, wrapper.props);
  };
  const wrapperPart = { hooks: [] };
  const ready = async () => { render(); await flush(); return render(); };
  return { ready, render, session, reads, setRequest(id) { requestId = id; }, setGrant(value) { permitted = value; } };
}

test('Overview opens the exact authorized support request and suppresses closed, prototype and unauthorized rows', () => {
  const cases = [{ id: 'closed', st: 'closed', t: 'Old support request' },
    { id: fixtureId, st: 'open', svc: 'Support', t: request.subject, o: request.email }];
  const active = overview({ cases });
  assert.equal(active.cases[0].right, 'View request');
  assert.equal(active.cases[0].key, fixtureId);
  active.cases[0].action();
  assert.deepEqual(active.calls, [['case', fixtureId]]);
  active.session.permitted = false;
  active.cases[0].action();
  assert.equal(active.calls.length, 1);
  assert.equal(overview({ cases, permitted: false }).cases.length, 0);
  assert.equal(overview({ cases, prototypeSnapshot: true }).cases.length, 0);
});

test('the drawer matches the persisted request ID and shows intake details without prototype actions', async () => {
  const app = drawer({ load: async () => [{ ...request, id: 'another-synthetic-id', message: 'Unrelated request' }, request] });
  const loaded = await app.ready();
  assert.deepEqual(app.reads, ['support']);
  assert.equal(loaded.props.actions, undefined);
  assert.equal(typeof loaded.props.onClose, 'function');
  assert.match(text(loaded), /Business data export request.+Synthetic export intake/);
  assert.doesNotMatch(text(loaded), /Unrelated request|Internal notes|Normal priority/);
  assert.deepEqual(nodes(loaded).find(node => node.type === 'KeyValue').props.rows[0], ['Reference', fixtureId]);
  assert.equal(nodes(loaded).find(node => node.type === 'StatusPill').props.label, 'Open');
});

test('unauthorized users and missing requests never expose records or start prototype actions', async () => {
  const denied = drawer({ permitted: false });
  assert.match(text(await denied.ready()), /Support access is required/);
  assert.deepEqual(denied.reads, []);
  const missing = drawer({ load: async () => [{ ...request, id: 'different-case' }] });
  assert.match(text(await missing.ready()), /unavailable in the current snapshot/);
  assert.doesNotMatch(text(missing.render()), /Synthetic export intake/);
});

test('invalid data and read failures show retry and recover the current support request', async () => {
  for (const failure of [new Error('Synthetic transport failure'), [{ ...request, created_at: null }]]) {
    let response = failure;
    const app = drawer({ load: async () => { if (response instanceof Error) throw response; return response; } });
    const failed = await app.ready();
    assert.match(text(failed), /could not be loaded/);
    nodes(failed).find(node => node.type === 'OutlineBtn').props.onPress();
    response = [request];
    assert.match(text(app.render()), /Loading support request/);
    assert.match(text(await app.ready()), /Synthetic export intake/);
    assert.deepEqual(app.reads, ['support', 'support']);
  }
});

test('a delayed support read cannot populate a different request or a revoked staff session', async () => {
  for (const update of [app => app.setRequest('different-case'), app => app.setGrant(false), app => { app.session.userId = null; }]) {
    let resolve;
    const app = drawer({ load: () => new Promise(done => { resolve ??= done; }) });
    assert.match(text(app.render()), /Loading support request/);
    update(app);
    app.render();
    resolve([request]);
    await flush();
    assert.doesNotMatch(text(app.render()), /Synthetic export intake/);
  }
});
