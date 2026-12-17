const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const {hookFixture} = require('../scripts/admin-hook-fixture.cjs');

const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(admin, 'package.json'))('typescript');
const read = name => readFileSync(path.join(admin, 'src/features/admin', name), 'utf8');
const actor = '00000000-0000-4000-8000-000000000405';
const customer = '00000000-0000-4000-8000-000000000401';
const restriction = '00000000-0000-4000-8000-000000000873';
const endsAt = '2026-12-28T23:59:59.999Z';
const hold = {id: restriction, target_user_id: customer, scope: 'Wallet', kind: 'Suspension', status: 'active', ends_at: endsAt};
const wanted = {kind: 'Suspension', status: 'active', endsAt};
const flush = () => new Promise(resolve => setImmediate(resolve));

function compile(source, modules, globals = {}) {
  const target = {exports: {}};
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  vm.runInNewContext(outputText, {module: target, exports: target.exports, require: name => {
    if (Object.hasOwn(modules, name)) return modules[name];
    throw new Error('Unexpected fixture dependency ' + name);
  }, ...globals});
  return target.exports;
}
function extract(file, name) {
  const ast = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  const match = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
  assert.ok(match, name + ' definition');
  return match.getText(ast).replace(/^export /, '') + '\nmodule.exports = ' + name + ';';
}
function fixture() {
  const hook = hookFixture(), part = {hooks: []};
  const session = {userId: actor, role: 'staff'};
  const snapshot = {restrictions: 'ready'};
  const actions = {mayManage: true, probe: async () => true, hydrate: async () => {}, read: async () => hold};
  const calls = [];
  const {useWalletRestrictionScope} = compile(read('overlays/useWalletRestrictionScope.ts'), {
    react: hook.react,
    '../state/access': {session, hasServerPermission: (key, level) => key === 'accounts.restrict' && level === 'manage' && actions.mayManage},
    '../state/db': {adminSnapshotStatus: snapshot},
    '../lib/hydrateAdminState': {hydrateAdminState: async () => {calls.push(['hydrate']); return actions.hydrate();}},
    '../lib/adminBackend': {
      walletAccountControlsAvailable: async () => {calls.push(['probe']); return actions.probe();},
      readWalletRestriction: async (id, user) => {calls.push(['read', id, user]); return actions.read();},
    },
  });
  const render = (id = customer) => hook.render(part, () => useWalletRestrictionScope(id), {});
  const ready = async () => {render(); await flush(); return render();};
  const write = async () => {calls.push(['write']); return restriction;};
  const success = () => calls.push(['complete']);
  return {render, ready, snapshot, actions, calls, session, write, success, unmount: () => hook.unmount(part)};
}

test('Wallet restriction success follows exact ID readback and ready account snapshot', async () => {
  const f = fixture();
  const valid = await f.ready();
  assert.equal(await valid.run(f.write, wanted, f.success), undefined);
  assert.deepEqual(f.calls, [['probe'], ['write'], ['read', restriction, customer], ['hydrate'], ['complete']]);
});

test('changed staff, target, or permission prevents a stale Wallet form from writing', async () => {
  for (const change of [f => {f.session.userId = 'next-staff';}, f => f.render('next-customer'),
    f => {f.actions.mayManage = false;}, f => f.unmount()]) {
    const f = fixture();
    const old = await f.ready();
    change(f);
    assert.match(await old.run(f.write, wanted, f.success), /current staff access/);
    assert(!f.calls.some(([name]) => name === 'write'));
  }
});

test('a block requires current Super Admin access and a release confirms a lifted row', async () => {
  const f = fixture();
  const current = await f.ready();
  const block = {kind: 'Ban', status: 'active'};
  assert.match(await current.run(f.write, block, f.success), /current staff access/);
  assert.equal(f.calls.filter(([name]) => name === 'write').length, 0);
  f.session.role = 'super_admin';
  f.actions.read = async () => ({...hold, kind: 'Ban', ends_at: null});
  assert.equal(await current.run(f.write, block, f.success), undefined);
  f.actions.read = async () => ({...hold, kind: 'Ban', status: 'lifted', ends_at: null});
  assert.equal(await current.run(f.write, {...block, status: 'lifted'}, f.success), undefined);
});

test('failed confirmation or snapshot recovery keeps the form locked until refreshed', async () => {
  for (const failure of ['wrong end time', 'wrong status', 'stale snapshot', 'no row']) {
    const f = fixture();
    const current = await f.ready();
    if (failure === 'wrong end time') f.actions.read = async () => ({...hold, ends_at: '2026-12-22T01:00:00Z'});
    if (failure === 'wrong status') f.actions.read = async () => ({...hold, status: 'lifted'});
    if (failure === 'stale snapshot') f.actions.hydrate = async () => {f.snapshot.restrictions = 'error';};
    if (failure === 'no row') f.actions.read = async () => null;
    assert.match(await current.run(f.write, wanted, f.success), /could not be confirmed/);
    assert.equal(f.render().unconfirmed, true);
    await current.run(f.write, wanted, f.success);
    assert.equal(f.calls.filter(([name]) => name === 'write').length, 1);
    assert.equal(f.calls.filter(([name]) => name === 'complete').length, 0);
    f.actions.hydrate = async () => {f.snapshot.restrictions = 'ready';};
    f.actions.read = async () => hold;
    await f.render().refresh();
    assert.equal(f.render().unconfirmed, false);
    assert.equal(await f.render().run(f.write, wanted, f.success), undefined);
  }
});

test('two presses issue one write and a stale in-flight response cannot update the new drawer', async () => {
  const f = fixture();
  const current = await f.ready();
  let finish;
  const delayed = () => new Promise(resolve => {finish = () => resolve(restriction);});
  const pending = current.run(delayed, wanted, f.success);
  assert.equal(f.render().busy, true);
  assert.match(await current.run(f.write, wanted, f.success), /current staff access/);
  f.render('different-user');
  finish();
  assert.match(await pending, /current staff access/);
  assert(!f.calls.some(([name]) => name === 'write' || name === 'read' || name === 'complete'));
});

test('Wallet receipt transport restricts the returned row to exact UUID, target and scope', async () => {
  const clauses = [];
  let data = hold;
  const request = {
    select: () => request,
    eq: (column, value) => {clauses.push([column, value]); return request;},
    maybeSingle: async () => ({data, error: null}),
  };
  const query = compile(extract('lib/adminBackend.ts', 'readWalletRestriction'), {}, {
    supabase: {from(table) {assert.equal(table, 'wantiss_admin_account_restrictions'); return request;}},
    safeAdminResponse: work => work(),
  });
  assert.equal(await query('null', customer), null);
  assert.deepEqual(clauses, []);
  assert.equal(await query(restriction, customer), hold);
  assert.deepEqual(clauses, [['id', restriction], ['target_user_id', customer], ['scope', 'Wallet']]);
  for (const alternate of [{...hold, target_user_id: 'foreign'}, {...hold, scope: 'all'},
    {...hold, ends_at: 'malformed'}, {...hold, id: actor}]) {
    data = alternate;
    assert.equal(await query(restriction, customer), null);
  }
});

test('the current Wallet actions submit their exact account or restriction and expected result', async () => {
  const hook = hookFixture();
  const requests = [], forms = [], writes = [];
  let hasAccount = true;
  const snapshot = {restrictions: 'ready'};
  const a = {id: customer, n: 'Synthetic customer', type: 'Customer', svc: [], hist: [],
    r: [{id: restriction, scope: 'Wallet', kind: 'Suspension', reason: 'Synthetic review', start: '2026-12-17', end: ''}]};
  const drawer = compile(extract('overlays/PeopleDrawers.tsx', 'AccountDrawer'), {
    'react/jsx-runtime': hook.jsxRuntime,
  }, {
    useDb: () => {}, expireAccounts: () => {}, accById: () => hasAccount ? a : undefined, useForm: () => form => forms.push(form),
    useToast: () => () => {}, useNav: () => ({}), useReopen: () => () => {}, useOverlay: () => ({}),
    useTheme: () => ({}), session: {userId: actor}, TODAY: '2026-12-17', db: {PAYO: [], INV: []},
    useWalletRestrictionScope: id => {
      assert.equal(id, customer);
      return {available: true, canBegin: () => true, run: async (write, expected) => {
        requests.push(expected);
        await write();
      }};
    },
    adminSnapshotStatus: snapshot, AdminSnapshotBoundary: 'AdminSnapshotBoundary', accStatus: () => 'Active', accStatusLabel: () => 'Active',
    can: () => true, REQ: {pause: [], ban: []}, ACC_TONE: {}, scopeTxt: () => 'Wallet', RESTRICT_REASONS: [],
    DrawerBody: 'DrawerBody', View: 'View', StatusPill: 'StatusPill', OutlineBtn: 'OutlineBtn',
    Section: 'Section', Txt: 'Txt', ListRows: 'ListRows', KeyValue: 'KeyValue',
    applyAccountRestrictionBackend: async input => {writes.push(input); return restriction;},
    liftAccountRestrictionBackend: async (...args) => {writes.push(args);},
    updateAccountRestrictionBackend: async (...args) => {writes.push(args);},
  });
  const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree?.props
    ? [tree, ...nodes(tree.props.children)] : [];
  const tree = nodes(drawer({id: customer, customerDirectory: true, close() {}}));
  const button = (tree, name) => tree.find(node => node.type === 'OutlineBtn' && node.props.children === name);
  button(tree, 'Block Wallet').props.onPress();
  await forms.shift().onSubmit('s', {cf: 'BLOCK', rs: 'Synthetic reason', nt: 'Synthetic internal evidence'});
  const actionRows = tree.find(node => node.type === 'ListRows' && node.props.empty === 'None.').props.rows;
  button(nodes(actionRows[0].right), 'Release hold').props.onPress();
  await forms.shift().onSubmit('s', {nt: 'Synthetic reason'});
  button(nodes(actionRows[0].right), 'Edit').props.onPress();
  await forms.shift().onSubmit('s', {nt: 'Synthetic reason', en: '2026-12-28'});
  assert.equal(writes[0].userId, customer);
  assert.equal(writes[0].scope, 'Wallet');
  assert.equal(writes[1][0], restriction);
  assert.equal(writes[2][0], restriction);
  assert.deepEqual(requests.map(value => [value.kind, value.status, value.endsAt]), [
    ['Ban', 'active', null], ['Suspension', 'lifted', undefined], ['Suspension', 'active', endsAt],
  ]);
  // The existing snapshot hydrator temporarily clears account rows.
  hasAccount = false;
  snapshot.restrictions = 'loading';
  assert.equal(nodes(drawer({id: customer, customerDirectory: true, close() {}}))[1].type, 'AdminSnapshotBoundary');
});
