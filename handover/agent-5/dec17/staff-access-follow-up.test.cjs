const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const pending = () => new Promise(resolve => setImmediate(resolve));
const jsx = (type, props, key) => ({ type, props, key });
const componentNames = [
  'Card', 'CardTitle', 'Txt', 'OutlineBtn', 'View', 'ListRows', 'DrawerBody', 'Section', 'Row', 'Btn', 'Chev',
];
const tags = Object.fromEntries(componentNames.map(name => [name, name]));
const drawerFile = path.join(root, 'src/features/admin/overlays/GrantDrawers.tsx');
const ast = ts.createSourceFile(drawerFile, readFileSync(drawerFile, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const wanted = new Set(['MyAccessCard', 'LiveMyAccessCard', 'PreviewMyAccessCard', 'RequestDrawer', 'useRequestAccess']);
const declarations = ast.statements.flatMap(statement => {
  if (statement.name && wanted.has(statement.name.text)) return [statement.getText()];
  if (ts.isVariableStatement(statement) &&
      statement.declarationList.declarations.some(node => node.name.getText() === 'accessRequestsUnavailable')) return [statement.getText()];
  return [];
});

function compile(body, exports, globals) {
  const { outputText } = ts.transpileModule(body + '\nmodule.exports = ' + exports + ';', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const module = { exports: {} };
  const scope = { ...tags, ...globals, module, exports: module.exports, require: () => ({ jsx, jsxs: jsx }) };
  new Function(...Object.keys(scope), outputText)(...Object.values(scope));
  return module.exports;
}

function nodes(node, type) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(child => nodes(child, type));
  return [...(node.type === type ? [node] : []), ...nodes(node.props?.children, type)];
}

function harness(userId, read) {
  const calls = [];
  const forms = [];
  const toast = [];
  const session = { userId };
  const state = [];
  let nextState = 0;
  let cleanup;
  const unsupported = () => { throw Error('Signed-in prototype access'); };
  const fixture = compile(declarations.join('\n'),
    '{ MyAccessCard, LiveMyAccessCard, PreviewMyAccessCard, RequestDrawer, useRequestAccess }', {
      session,
      useEffect: effect => { if (!cleanup) cleanup = effect(); },
      useState(initial) {
        const next = nextState++;
        state[next] ??= initial;
        return [state[next], value => { state[next] = typeof value === 'function' ? value(state[next]) : value; }];
      },
      async listPermissionGrants(owner) { calls.push(owner); return read(owner); },
      useDb() {},
      expireStaff: () => { if (session.userId) unsupported(); },
      useRequestAccess: undefined,
      useForm: () => form => forms.push(form),
      useGuard: () => unsupported,
      useToast: () => notice => toast.push(notice),
      useReopen: () => unsupported,
      useOpen: () => unsupported,
      REQUESTS: { filter() { if (session.userId) unsupported(); return []; }, find: unsupported },
      liveGrantsFor: () => { if (session.userId) unsupported(); return []; },
      GrantList: 'GrantList',
      me: () => { if (session.userId) unsupported(); return { st: 'Active', n: 'Preview fixture' }; },
      requestTargets: () => ['Section · Finance'],
      SECTION_PREFIX: 'Section · ',
      RIGHT_PREFIX: 'Right · ',
      acs: () => ({ lv: [1] }),
      db: { SEC: ['Finance'] },
      ASK_OPTIONS: [],
      requestAccess: unsupported,
    });
  return {
    ...fixture, session, calls, forms, toast,
    readCard() { nextState = 0; return fixture.LiveMyAccessCard({ userId }); },
    resetEffect() { cleanup?.(); cleanup = undefined; },
  };
}

const owner = 'synthetic-owner-a';
const grant = { id: 'synthetic-grant', staff_user_id: owner, permission_key: 'finance.view', access_level: 'view' };

test('My Access uses the exact signed-in ID, showing only owned active grants', async () => {
  const fixture = harness(owner, async () => [
    grant,
    { ...grant, id: 'other', staff_user_id: 'synthetic-owner-b' },
    { ...grant, id: 'expired', expires_at: '2000-01-01T00:00:00Z' },
    { ...grant, id: 'revoked', revoked_at: '2000-01-01T00:00:00Z' },
  ]);
  assert.equal(fixture.MyAccessCard().key, owner);
  assert.equal(nodes(fixture.readCard(), 'ListRows').length, 0);
  await pending();
  const card = fixture.readCard();
  assert.deepEqual(fixture.calls, [owner]);
  assert.deepEqual(nodes(card, 'ListRows')[0].props.rows, [
    { key: 'synthetic-grant', main: 'finance.view · view', sub: 'Permanent' },
  ]);
  assert.match(nodes(card, 'Txt').map(node => node.props.children).join(' '), /Ask a Super Admin/);
  assert.equal(nodes(card, 'OutlineBtn').length, 0);
});

test('My Access separates failed reads from successful empty and supports retry', async () => {
  let fail = true;
  const fixture = harness(owner, async () => { if (fail) throw Error('Fixture denied'); return []; });
  fixture.readCard();
  await pending();
  const failed = fixture.readCard();
  assert.equal(nodes(failed, 'ListRows').length, 0);
  assert.match(nodes(failed, 'Txt').map(node => node.props.children).join(' '), /could not be loaded/);
  fail = false;
  nodes(failed, 'OutlineBtn')[0].props.onPress();
  fixture.resetEffect();
  fixture.readCard();
  await pending();
  assert.deepEqual(fixture.calls, [owner, owner]);
  assert.equal(nodes(fixture.readCard(), 'ListRows')[0].props.empty, 'No active permission grants.');
});

test('a grant response that resolves after account change cannot be committed', async () => {
  let finish;
  const fixture = harness(owner, () => new Promise(resolve => { finish = resolve; }));
  fixture.readCard();
  fixture.session.userId = 'synthetic-owner-b';
  finish([grant]);
  await pending();
  assert.equal(nodes(fixture.readCard(), 'ListRows').length, 0);
  assert.equal(fixture.MyAccessCard().key, 'synthetic-owner-b');
});

test('signed-in request drawers bypass prototype records and offer no decision controls', () => {
  const fixture = harness(owner, async () => []);
  const close = () => {};
  const drawer = fixture.RequestDrawer({ id: 'synthetic-request', close });
  assert.equal(drawer.type, 'DrawerBody');
  assert.equal(drawer.props.onClose, close);
  assert.equal(drawer.props.actions, undefined);
  assert.match(drawer.props.children.props.children, /Access requests are unavailable/);
});

test('a preview request form cannot submit after a staff account signs in', () => {
  const fixture = harness(null, async () => []);
  assert.equal(nodes(fixture.PreviewMyAccessCard(), 'ListRows')[0].props.empty, 'No requests yet.');
  fixture.useRequestAccess()();
  assert.equal(fixture.forms.length, 1);
  fixture.session.userId = owner;
  assert.match(fixture.forms[0].onSubmit('s', { it: 'Synthetic file', wy: 'Synthetic reason' }), /Ask a Super Admin/);
});

test('signed-in Roles presents availability instead of reading the template store', () => {
  const file = path.join(root, 'src/features/admin/screens/people/PeopleScreen.tsx');
  const tree = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const screen = tree.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'PeopleScreen');
  const roles = screen.body.statements.flatMap(node => ts.isVariableStatement(node) ? [...node.declarationList.declarations] : [])
    .find(node => node.name.getText() === 'rolesBody');
  for (const mp of [false, true]) {
    const db = { get ROLES() { throw Error('Prototype template store was read'); } };
    const render = compile('const ' + roles.getText() + ';', 'rolesBody', { db, mp, signedIn: true });
    const section = render();
    assert.equal(section.type, 'Section');
    assert.match(nodes(section, 'Txt')[0].props.children, /Role templates are unavailable/);
    assert.equal(nodes(section, 'Btn').length, 0);
  }
});
