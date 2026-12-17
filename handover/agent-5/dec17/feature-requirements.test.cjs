const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const file = path.join(root, 'src/screens/businessSpace/BusinessSpaceShared.tsx');
const ast = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const names = ['FeatureRequirement', 'isFeatureRequirement', 'RequirementsCard', 'FeatureRequirements'];
const bodies = ast.statements.filter(node => node.name && names.includes(node.name.text)).map(node => node.getText());
const js = ts.transpileModule(bodies.join('\n') + '\nmodule.exports = { RequirementsCard, FeatureRequirements };', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

const approved = { id: 'approved-doc', label: 'Fixture document', kind: 'file', key: 'proof', required: true, pay_gate: null, status: 'approved' };
const missing = { id: 'missing-doc', label: 'Fixture declaration', kind: 'declaration', required: true, status: 'missing' };
const fresh = rows => ({ d: { rows, tick: 3 }, l: false, e: null });

function fixture(query, options = {}) {
  const app = { userId: 'fixture-merchant', biz: { id: 'fixture-workspace' }, tick: 3, toast() {}, ...options.app };
  const calls = [];
  const tags = ['View', 'Text', 'ErrBox', 'Skel', 'Divided', 'Row', 'Pill', 'Btn'];
  const jsx = (type, props, key) => ({ type, props, key });
  let load;
  let unmount;
  let actions = 0;
  const env = {
    ...Object.fromEntries(tags.map(tag => [tag, tag])),
    module: { exports: {} },
    require: () => ({ jsx, jsxs: jsx, Fragment: 'Fragment' }),
    useApp: () => app,
    useS: () => ({}),
    useTheme: () => ({}),
    useQ: loader => { load = loader; return query; },
    useRef: current => ({ current }),
    useEffect: setup => { unmount = setup(); },
    useAct: () => ({ busy: false, run: async mutation => { actions++; return mutation(); } }),
    rpc: async (name, params) => { calls.push([name, params]); return options.response; },
    POLICY: {},
    DocumentPicker: { getDocumentAsync: options.pick ?? (() => { throw Error('Unexpected picker'); }) },
  };
  env.exports = env.module.exports;
  new Function(...Object.keys(env), js)(...Object.values(env));
  const { RequirementsCard, FeatureRequirements } = env.module.exports;
  const tree = RequirementsCard({ feature: options.feature ?? 'fixture-feature' });
  return {
    tree,
    mounted: () => FeatureRequirements(tree.props),
    load: () => load(),
    unmount: () => unmount(),
    actions: () => actions,
    calls,
  };
}

function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children), ...nodes(node.props?.right)];
}

function hasText(tree, needle) {
  return nodes(tree).some(node => typeof node.props?.children === 'string' && node.props.children.includes(needle));
}

test('feature requirements remount for a new account, workspace, or feature', () => {
  const initial = fixture(fresh([])).tree.key;
  const changes = [
    { app: { userId: 'fixture-account-b' } },
    { app: { biz: { id: 'fixture-workspace-b' } } },
    { feature: 'fixture-feature-b' },
  ];
  for (const options of changes) assert.notEqual(fixture(fresh([]), options).tree.key, initial);
});

test('malformed legacy responses are rejected and empty must be an actual array', async () => {
  for (const response of [null, {}, [null], [{ ...approved, required: 'true' }], [{ ...approved, key: null }]]) {
    const result = fixture(fresh([]), { response });
    result.mounted();
    await assert.rejects(result.load(), /requirements could not be loaded/i);
  }
  const result = fixture(fresh([]), { response: [] });
  result.mounted();
  assert.deepEqual(await result.load(), { rows: [], tick: 3 });
  assert.deepEqual(result.calls[0], ['feature_requirements_status', {
    p_business: 'fixture-workspace', p_feature: 'fixture-feature',
  }]);
  assert(hasText(result.mounted(), 'No documents needed.'));
});

test('refreshing, outdated and failed reads hide both approval summaries and actions', () => {
  for (const [query, marker] of [
    [{ ...fresh([approved, missing]), l: true }, 'Skel'],
    [{ ...fresh([approved, missing]), d: { rows: [approved, missing], tick: 2 } }, 'Skel'],
    [{ ...fresh([approved, missing]), e: 'Fixture error' }, 'ErrBox'],
  ]) {
    const tree = fixture(query).mounted();
    assert(nodes(tree).some(node => node.type === marker));
    assert(!nodes(tree).some(node => node.type === 'Row' || node.type === 'Btn'));
    assert(!hasText(tree, 'approved'));
    assert(!hasText(tree, 'No documents needed.'));
  }
});

test('a current response preserves an approved summary and the existing declaration operation', async () => {
  assert(hasText(fixture(fresh([approved])).mounted(), 'All required items are approved.'));
  const result = fixture(fresh([approved, missing]));
  const tree = result.mounted();
  assert(hasText(tree, '1 required item left'));
  await nodes(tree).find(node => node.type === 'Btn' && node.props.label === 'Confirm').props.onPress();
  assert.deepEqual(result.calls, [['submit_requirement', {
    p_business: 'fixture-workspace', p_requirement: 'missing-doc', p_file: null, p_declared: true,
  }]]);
});

test('a file picker result after leaving the workspace does not start submission', async () => {
  let completePicker;
  const pick = () => new Promise(resolve => { completePicker = resolve; });
  const result = fixture(fresh([{ ...approved, status: 'missing' }]), { pick });
  const pending = nodes(result.mounted()).find(node => node.type === 'Btn' && node.props.label === 'Upload').props.onPress();
  result.unmount();
  completePicker({ canceled: false, assets: [{ uri: 'fixture://return', name: 'synthetic.pdf' }] });
  await pending;
  assert.equal(result.actions(), 0);
  assert.deepEqual(result.calls, []);
});
