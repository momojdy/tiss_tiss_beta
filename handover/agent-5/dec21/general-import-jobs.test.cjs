const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const subdir = 'src/screens/businessSpace';
const jobSource = readFileSync(path.join(consumer, subdir, 'generalImportJobs.ts'), 'utf8');
const adminSource = readFileSync(path.join(admin, 'src/features/admin/screens/general/generalImportApi.ts'), 'utf8');
const screenSource = readFileSync(path.join(consumer, subdir, 'GeneralProductsWorkspace.tsx'), 'utf8');
const scopeKey = 'dictionary.account.vendor.generalimportjobs';
const business = '00000000-0000-4000-8000-000000000601';
const jobId = '00000000-0000-4000-8000-000000000611';
const pending = { id: jobId, platform: 'taobao', source_product_id: '123456', state: 'running', cancellation_requested: false };
const queued = { ...pending, state: 'queued' };
const requested = { ...pending, cancellation_requested: true };
const cancelled = { ...requested, state: 'cancelled' };
const settled = { ...requested, state: 'ready' };
const adminRow = { ...pending, business_id: business, business_name: 'Synthetic business', attempt_no: 1, cache_hit: false,
  error_code: null, created_at: '2026-12-21T00:00:00Z', updated_at: '2026-12-21T00:00:00Z',
  reservation_state: 'reserved', reserved_cap_microusd: 100, actual_cost_microusd: null };

function load(source, bindings = {}, req) {
  const module = { exports: {} };
  const built = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(built, { module, exports: module.exports, ...bindings, require: req });
  return module.exports;
}
const logic = load(jobSource);

test('A5-GENERAL-JOB-01 binds a cancellation receipt to the original exact job and source', () => {
  for (const receipt of [requested, cancelled, { ...requested, state: 'reconcile' }]) {
    assert(logic.confirmsImportCancellation(pending, receipt));
  }
  for (const receipt of [pending, settled, null, { ...requested, id: 'other-id' },
    { ...requested, source_product_id: '987' }, { ...requested, platform: '1688' }]) {
    assert.equal(logic.confirmsImportCancellation(pending, receipt), false);
  }
  assert(logic.isActiveImportJob(queued));
  assert.equal(logic.isActiveImportJob(cancelled), false);
  assert.equal(logic.isImportJob({ ...pending, cancellation_requested: 'false' }), false);
});

test('A5-GENERAL-JOB-02 validates Admin monitoring rows and retains pending costs in the server projection', async () => {
  const calls = [];
  let result = [adminRow];
  const api = load(adminSource, {}, () => ({ supabase: { rpc: async (...args) => {
    calls.push(args);
    return { data: result, error: null };
  } } }));
  const rows = await api.listGeneralImport('Jobs', 'all', '', 2, 25);
  assert.equal(rows[0].id, jobId);
  assert.equal(rows[0].business_id, business);
  assert.equal(rows[0].actual_cost_microusd, null);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [['wantiss_import_admin_jobs', { p_offset: 50, p_limit: 25 }]]);
  for (const malformed of [null, [{ ...adminRow, id: '' }], [{ ...adminRow, actual_cost_microusd: '2' }]]) {
    result = malformed;
    await assert.rejects(api.listGeneralImport('Jobs', 'all', '', 0, 25), /unavailable|could not be loaded/i);
  }
});

const ast = ts.createSourceFile('GeneralProductsWorkspace.tsx', screenSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const screen = ast.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'GeneralProductsWorkspace');
const copyDefinition = ast.statements.find(n => ts.isVariableStatement(n)
  && n.declarationList.declarations.some(d => d.name.getText(ast) === 'importStateCopy'));
const tags = new Set();
function visit(node) {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.add(node.tagName.getText(ast));
  ts.forEachChild(node, visit);
}
visit(screen);
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value?.props ? [value, ...nodes(value.props.children)] : [];
const texts = value => Array.isArray(value) ? value.map(texts).join(' ') : value?.props ? texts(value.props.children)
  : typeof value === 'string' ? value : '';
const button = (tree, label) => nodes(tree).find(node => node.type === 'Btn' && node.props.label === label);
const flush = () => new Promise(resolve => setImmediate(resolve));

function merchant() {
  const hook = hookFixture(), part = { hooks: [] };
  const session = { userId: 'synthetic-owner', biz: { id: business }, tick: 1 };
  const props = { verified: true, access: { capability_enabled: true, quota: { imports_remaining: 1 } } };
  const state = { read: async () => [pending], cancel: async () => requested };
  const calls = [], loaders = [], data = [];
  let index;
  const output = load(copyDefinition.getText(ast) + '\n' + screen.getText(ast), {
    ...Object.fromEntries([...tags].map(tag => [tag, tag])), ...hook.react, ...logic,
    platform: 'web', useApp: () => session, useS: () => ({}), useTheme: () => ({}),
    useManagedAccountCopy: key => {
      assert.equal(key, scopeKey);
      return (_id, fallback) => fallback;
    },
    useDraftCovers: () => ({}), uuid: () => 'synthetic-operation', human: () => 'Synthetic unavailable',
    setInterval: () => 42, clearInterval: () => {},
    useQ: loadRows => {
      const slot = index++;
      loaders[slot] = loadRows;
      const reload = async () => {
        data[slot] = { ...data[slot], l: true, e: null };
        try { data[slot] = { d: await loaders[slot](), l: false, e: null }; }
        catch (error) { data[slot] = { d: null, l: false, e: String(error) }; }
      };
      return { d: null, l: true, e: null, ...data[slot], reload };
    },
    rpc: (name, args) => {
      calls.push([name, JSON.parse(JSON.stringify(args))]);
      if (name === 'wantiss_import_list_jobs') return state.read();
      if (name === 'wantiss_import_cancel_job') return state.cancel();
      return Promise.resolve([]);
    },
  }, name => {
    assert.equal(name, 'react/jsx-runtime');
    return hook.jsxRuntime;
  });
  const render = () => { index = 0; return hook.render(part, output.GeneralProductsWorkspace, props); };
  const open = () => {
    const toggle = nodes(render()).find(node => node.props.title === 'Supplier imports');
    toggle.props.onPress();
    return render();
  };
  const read = async () => {
    const dataRows = await loaders[1]();
    data[1] = { d: dataRows, l: false, e: null };
    return render();
  };
  return { state, props, session, calls, open, read, render };
}

test('A5-GENERAL-JOB-03 shows one pending cancellation under the same job reference and hides stale controls', async () => {
  const m = merchant();
  assert.match(texts(m.open()), /Loading import jobs/);
  const ready = await m.read();
  const action = button(ready, 'Cancel import');
  let confirm;
  m.state.cancel = () => new Promise(resolve => { confirm = resolve; });
  action.props.onPress();
  action.props.onPress();
  assert.equal(m.calls.filter(([name]) => name === 'wantiss_import_cancel_job').length, 1);
  m.state.read = async () => [requested];
  confirm(requested);
  await flush();
  const inFlight = m.render();
  assert.match(texts(inFlight), /Cancellation requested/);
  assert.match(texts(inFlight), new RegExp(jobId));
  assert.equal(button(inFlight, 'Cancel import'), undefined);
  m.session.biz = { id: 'another-business' };
  const foreign = m.render();
  assert(!texts(foreign).includes(jobId));
  action.props.onPress();
  assert.equal(m.calls.filter(([name]) => name === 'wantiss_import_cancel_job').length, 1);
});

test('A5-GENERAL-JOB-04 resolves a lost receipt from the fresh exact job read and reports an unconfirmed one', async () => {
  const m = merchant();
  m.open();
  m.state.cancel = async () => { throw Error('Synthetic timeout'); };
  const current = await m.read();
  button(current, 'Cancel import').props.onPress();
  await flush();
  const failed = m.render();
  assert.match(texts(failed), /Cancellation could not be confirmed/);
  m.state.read = async () => [cancelled];
  button(failed, 'Cancel import').props.onPress();
  await flush();
  const recovered = m.render();
  assert.match(texts(recovered), /Cancelled/);
  assert(!texts(recovered).includes('Cancellation could not be confirmed'));
  assert.equal(button(recovered, 'Cancel import'), undefined);
});

test('A5-GENERAL-JOB-05 pairs Account Studio fields and excludes job identity, terms and balances', () => {
  const sources = [path.join(consumer, 'src/content/accountSurfaceCopy.json'),
    path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')];
  const rows = sources.map(file => JSON.parse(readFileSync(file, 'utf8')).find(row => row.key === scopeKey));
  assert.deepEqual(rows[0], rows[1]);
  const refresh = screenSource.includes('function SupplierRefreshStatus(');
  assert.equal(rows[0].fields.length, refresh ? 21 : 16);
  if (refresh) assert.deepEqual(rows[0].fields.filter(f=>f.id.startsWith('copy_refresh_')).map(f=>f.id).sort(),
    ['copy_refresh_check','copy_refresh_ready','copy_refresh_retry','copy_refresh_start','copy_refresh_unknown']);
  for (const field of rows[0].fields) {
    assert(screenSource.includes(field.id));
    assert(screenSource.includes(field.fallback));
    assert(!field.fallback.includes(jobId));
  }
});
