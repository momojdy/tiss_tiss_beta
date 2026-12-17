const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const {hookFixture} = require('../scripts/admin-hook-fixture.cjs');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const servicePath = path.join(consumer, 'src/services/goodiesWorkspace.ts');
const screenPath = path.join(consumer, 'src/screens/businessSpace/BusinessSpaceAccountScreens.tsx');
const fixture = {
  id: '00000000-0000-4000-8000-000000000801',
  user: '00000000-0000-4000-8000-000000000802',
  business: '00000000-0000-4000-8000-000000000806',
};
const app = {userId: fixture.user, email: 'fixture@example.test', biz: {id: fixture.business}};
const record = {id: fixture.id, user_id: fixture.user, subject: 'Business data export request',
  message: 'Please review my data export request. Business reference: ' + fixture.business};
const flush = () => new Promise(resolve => setImmediate(resolve));
const copyKey = 'dictionary.account.vendor.businessspaceaccountscreens';

function service({inserted, existing, user = fixture.user}) {
  const calls = [];
  const module = {exports: {}};
  const supabase = {
    auth: {getUser: async () => ({data: {user: {id: user, email: app.email}}})},
    from(table) {
      calls.push(['from', table]);
      const query = {
        insert(payload) { calls.push(['insert', payload]); return query; },
        select(columns) { calls.push(['select', columns]); return query; },
        eq(field, value) { calls.push(['eq', field, value]); return query; },
        async single() { if (inserted instanceof Error) throw inserted; return inserted; },
        async maybeSingle() { return existing; },
      };
      return query;
    },
  };
  const {outputText} = ts.transpileModule(readFileSync(servicePath, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  vm.runInNewContext(outputText, {module, exports: module.exports, require: name => name.includes('supabase') ? {supabase} : {}});
  return {calls, confirm: module.exports.confirmBusinessDataExport};
}

test('the merchant sees the exact confirmed intake reference without a fulfilment action', async () => {
  const run = service({inserted: {data: record, error: null}});
  assert.equal(typeof run.confirm, 'function');
  assert.equal(await run.confirm(app, fixture.id), fixture.id);
  const insert = run.calls.find(([name]) => name === 'insert')[1];
  assert.equal(insert.id, fixture.id);
  assert.equal(insert.user_id, fixture.user);
  assert.equal(insert.subject, 'Business data export request');
  assert.equal(insert.message, record.message);
  assert(!Object.hasOwn(insert, 'status'));
  assert.deepEqual(run.calls.filter(([name]) => name === 'from'), [['from', 'settings_support_requests']]);
});

test('the same UUID recovers a lost response or a retry after an ambiguous commit', async () => {
  for (const inserted of [Error('transport lost after commit'), {error: {code: '23505'}, data: null}]) {
    const run = service({inserted, existing: {data: record, error: null}});
    assert.equal(await run.confirm(app, fixture.id), fixture.id);
    assert.deepEqual(run.calls.filter(([name]) => name === 'eq'), [
      ['eq', 'id', fixture.id], ['eq', 'user_id', fixture.user],
    ]);
    assert.equal(run.calls.filter(([name]) => name === 'insert').length, 1);
  }
});

test('a mismatched user or workspace cannot confirm a different intake', async () => {
  const foreign = service({user: 'foreign-user'});
  await assert.rejects(async () => foreign.confirm(app, fixture.id), /Session unavailable/);
  assert.deepEqual(foreign.calls, []);
  for (const data of [null, {...record, user_id: 'foreign-user'}, {...record, subject: 'Another subject'},
    {...record, message: record.message.replace(fixture.business, 'foreign-business')}]) {
    const mismatch = service({inserted: {data, error: null}, existing: {data, error: null}});
    await assert.rejects(mismatch.confirm(app, fixture.id), /could not be confirmed/);
  }
});

function screen(confirm) {
  const ast = ts.createSourceFile('export.tsx', readFileSync(screenPath, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const source = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'BusinessDataExportRow');
  assert.ok(source, 'Expected the mounted export action to handle its receipt');
  const hook = hookFixture(), module = {exports: {}};
  const {outputText} = ts.transpileModule(source.getText(ast) + '\nmodule.exports = BusinessDataExportRow;', {
    compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022},
  });
  const locale = new Map();
  vm.runInNewContext(outputText, {
    module, exports: module.exports, require: () => hook.jsxRuntime, ...hook.react,
    useManagedAccountCopy: key => (id, fallback) => { assert.equal(key, copyKey); return locale.get(id) ?? fallback; },
    useApp: () => app, useTheme: () => ({}), useS: () => ({}), Row: 'Row', Icon: 'Icon', Text: 'Text',
    createBusinessExportRequestId: () => fixture.id, confirmBusinessDataExport: confirm,
  });
  const part = {hooks: []};
  const render = () => hook.render(part, module.exports, {}).props.children;
  return {render, locale, unmount: () => hook.unmount(part), part};
}

test('the current workspace shows pending, managed retry and confirmed reference with one in-flight request', async () => {
  let count = 0, complete;
  const view = screen((context, id) => {
    assert.equal(context.biz.id, fixture.business);
    assert.equal(id, fixture.id);
    if (++count === 1) return new Promise((_, reject) => { complete = reject; });
    return Promise.resolve(fixture.id);
  });
  const press = view.render()[0].props.onPress;
  press();
  press();
  assert.equal(count, 1);
  assert.match(view.render()[0].props.sub, /Sending/);
  assert.equal(view.render()[0].props.onPress, undefined);
  complete(new Error('unconfirmed'));
  await flush();
  view.locale.set('copy_1bc87c67fcaf', 'Synthetic localized retry');
  assert.equal(view.render()[0].props.sub, 'Synthetic localized retry');
  view.render()[0].props.onPress();
  await flush();
  const [row, reference] = view.render();
  assert.match(row.props.sub, /Request received/);
  assert.equal(row.props.onPress, undefined);
  assert.equal(reference.props.children, fixture.id);
  assert.equal(reference.props.selectable, true);
  assert.equal(count, 2);
});

test('a completed request from an unmounted workspace cannot display a reference', async () => {
  let complete;
  const view = screen(() => new Promise(resolve => { complete = resolve; }));
  view.render()[0].props.onPress();
  view.unmount();
  complete(fixture.id);
  await flush();
  assert.equal(view.render()[1], null);
  const screenSource = readFileSync(screenPath, 'utf8');
  assert.match(screenSource, /<BusinessDataExportRow key={JSON\.stringify\(\[app\.userId, app\.biz\.id\]\)}/);
});

test('the paired Account Studio registries expose only the four presentation fields', () => {
  const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
  const paths = [path.join(consumer, 'src/content/accountSurfaceCopy.json'),
    path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')];
  const keys = new Set(['copy_98f15612387e', 'copy_7d754668df83', 'copy_1bc87c67fcaf', 'copy_a4f2137dc0f7']);
  const rows = paths.map(file => JSON.parse(readFileSync(file, 'utf8')).find(row => row.key === copyKey)
    .fields.filter(field => keys.has(field.id)));
  assert.equal(rows[0].length, 4);
  assert.deepEqual(rows[0], rows[1]);
  const text = readFileSync(screenPath, 'utf8');
  for (const field of rows[0]) assert(text.includes(JSON.stringify(field.id) + ', ' + JSON.stringify(field.fallback)));
});
