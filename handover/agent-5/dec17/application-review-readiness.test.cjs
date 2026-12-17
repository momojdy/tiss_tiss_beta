const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const file = path.join(root, 'src/features/admin/overlays/ApplicationDrawers.tsx');
const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const wanted = new Set(['ApplicationDrawer', 'ApplicationReviewDrawer', 'DocumentDrawer']);
const source = ast.statements.filter(node => wanted.has(node.name?.text) ||
  (ts.isVariableStatement(node) && node.declarationList.declarations.some(v => v.name.getText() === 'REQUIRED_DOCUMENTS')))
  .map(node => node.getText()).join('\n');
const js = ts.transpileModule(source + '\nmodule.exports = { ApplicationDrawer, ApplicationReviewDrawer, DocumentDrawer };', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const id = 'fixture-application';
const owner = 'fixture-operations-staff';
const rights = { review: [], approve: [] };
const requiredDocs = ['business_licence', 'tax_id', 'owner_id'].map(document_type => ({
  id: 'fixture-' + document_type, application_id: id, document_type, status: 'verified',
  storage_path: 'fixture/' + document_type, submitted_at: '2026-12-17T12:00:00Z',
}));
const components = ['DrawerBody', 'OutlineBtn', 'View', 'StatusPill', 'Txt', 'KeyValue', 'Section', 'ListRows', 'AppIcon',
  'Card', 'Row', 'ButtonRow', 'Pill'];
const tags = Object.fromEntries(components.map(component => [component, component]));
const jsx = (type, props, key) => ({ type, props, key });
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness(options = {}) {
  const session = { userId: owner };
  const calls = { reads: [], reviews: [], signed: [], openedFiles: [], openedDrawers: [], alerts: [], docDecisions: [] };
  const forms = [];
  const app = { id, userId: 'fixture-applicant', businessId: null, n: 'Fixture merchant',
    s: 'Pending', st: 0, age: 1, d: [['Business licence', 'missing']], log: [], ...options.app };
  const state = [];
  const effects = [];
  let cursor = 0;
  const depsChanged = (a, b) => a.length !== b.length || a.some((value, index) => value !== b[index]);
  const get = initial => {
    const index = cursor++;
    if (!(index in state)) state[index] = initial;
    return [index, state[index]];
  };
  const scope = {
    ...tags,
    require: () => ({ jsx, jsxs: jsx, Fragment: 'Fragment' }),
    useDb() {},
    findById: (rows, target) => rows.find(row => row.id === target),
    db: { APPS: [app], STG: ['Pending', 'In review'] },
    session,
    useForm: () => config => forms.push(config),
    useOpen: () => (...route) => calls.openedDrawers.push(route),
    useGuard: () => (_rights, handler) => handler,
    useToast: () => message => calls.alerts.push(message),
    useOverlay: () => ({ closeAll() {} }),
    useNav: () => ({ go() {} }),
    useTheme: () => ({ c: {} }),
    useRef: initial => get({ current: initial })[1],
    useState: initial => {
      const [index, value] = get(initial);
      return [value, next => { state[index] = typeof next === 'function' ? next(state[index]) : next; }];
    },
    useCallback: (fn, deps) => {
      const [index, prior] = get(null);
      if (!prior || depsChanged(deps, prior.deps)) state[index] = { fn, deps };
      return state[index].fn;
    },
    useEffect: (effect, deps) => {
      const [index, prior] = get(null);
      if (!prior || depsChanged(deps, prior.deps)) {
        effects.push(() => {
          prior?.cleanup?.();
          state[index] = { deps, cleanup: effect() };
        });
      }
    },
    can: () => true,
    hasServerPermission: () => false,
    REQ: rights,
    STATUS_TONE: {},
    listBusinessApplicationDocuments: async applicationId => {
      calls.reads.push(['documents', applicationId]);
      return options.documents ? options.documents() : requiredDocs;
    },
    listApplicationBusinesses: async applicationId => {
      calls.reads.push(['businesses', applicationId]);
      return options.businesses ? options.businesses() : [];
    },
    reviewBusinessApplication: async (...args) => { calls.reviews.push(args); },
    hydrateAdminState: async () => {},
    setBusinessApplicationDocumentStatus: async (...args) => { calls.docDecisions.push(args); },
    getBusinessApplicationDocumentUrl: async storagePath => {
      calls.signed.push(storagePath);
      return options.sign ? options.sign() : 'https://fixture.example/document';
    },
    Linking: { openURL: async url => { calls.openedFiles.push(url); } },
  };
  const module = { exports: {} };
  scope.module = module;
  scope.exports = module.exports;
  new Function(...Object.keys(scope), js)(...Object.values(scope));
  const { ApplicationDrawer, ApplicationReviewDrawer, DocumentDrawer } = module.exports;
  const close = () => {};
  const render = (component, props) => {
    cursor = 0;
    const result = component(props);
    effects.splice(0).forEach(effect => effect());
    return result;
  };
  return {
    calls, forms, session, app, close,
    open: applicationId => render(ApplicationDrawer, { id: applicationId, close }),
    review: () => render(ApplicationReviewDrawer, { id, staffId: owner, close }),
    legacy: value => render(DocumentDrawer, { id: value, close }),
  };
}

function nodes(value, tag) {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(child => nodes(child, tag));
  return [
    ...(value.type === tag ? [value] : []),
    ...nodes(value.props?.children, tag),
    ...nodes(value.props?.actions, tag),
  ];
}
const button = (tree, label) => nodes(tree, 'OutlineBtn').find(node => node.props.children === label);

test('application review state is keyed by both the staff and application UUID', () => {
  const fixture = harness();
  const first = fixture.open(id);
  assert.notEqual(fixture.open('fixture-second-application').key, first.key);
  fixture.session.userId = 'fixture-other-staff';
  assert.notEqual(fixture.open(id).key, first.key);
});

test('an unlinked application waits for and can retry its applicant business lookup', async () => {
  let denial = true;
  const fixture = harness({ businesses: async () => {
    if (denial) throw Error('Fixture business read failed');
    return [];
  } });
  let tree = fixture.review();
  button(tree, 'Approve').props.onPress();
  assert.equal(fixture.forms.at(-1).title, 'Cannot approve yet');
  await flush();
  tree = fixture.review();
  button(tree, 'Approve').props.onPress();
  assert.equal(fixture.forms.at(-1).title, 'Cannot approve yet');
  assert.match(fixture.forms.at(-1).sub, /business list/);
  denial = false;
  button(tree, 'Retry business lookup').props.onPress();
  fixture.review();
  await flush();
  button(fixture.review(), 'Approve').props.onPress();
  const approval = fixture.forms.at(-1);
  assert.match(approval.sub, /first workspace/);
  await approval.onSubmit('s', { n: 'Synthetic reviewed note' });
  assert.deepEqual(fixture.calls.reviews, [[id, 'approved', 'Synthetic reviewed note', false]]);
  assert.equal(fixture.calls.reads.filter(([kind]) => kind === 'businesses').length, 2);
});

test('an existing workspace candidate must be linked before approval', async () => {
  const fixture = harness({ businesses: async () => [{ business_id: 'fixture-workspace', business_name: 'Fixture shop', member_role: 'owner' }] });
  fixture.review();
  await flush();
  const tree = fixture.review();
  assert(button(tree, 'Link business'));
  button(tree, 'Approve').props.onPress();
  assert.equal(fixture.forms.at(-1).title, 'Business link required');
  assert.deepEqual(fixture.calls.reviews, []);
});

test('foreign documents block approval and a retry reads all three verified records for the linked application', async () => {
  let wrongApplication = true;
  const fixture = harness({ app: { businessId: 'fixture-existing-workspace' },
    documents: async () => wrongApplication ? [{ ...requiredDocs[0], application_id: 'fixture-other-application' }] : requiredDocs,
  });
  fixture.review();
  await flush();
  let tree = fixture.review();
  button(tree, 'Approve').props.onPress();
  assert.match(fixture.forms.at(-1).sub, /document list could not be verified/);
  assert.equal(button(tree, 'View file'), undefined);
  wrongApplication = false;
  await button(tree, 'Retry documents').props.onPress();
  await flush();
  tree = fixture.review();
  assert.equal(nodes(tree, 'KeyValue')[0].props.rows.find(row => row[0] === 'Documents')[1], '3 of 3 docs verified');
  button(tree, 'Approve').props.onPress();
  assert.match(fixture.forms.at(-1).sub, /linked business/);
  assert.deepEqual(fixture.calls.reads, [['documents', id], ['documents', id]]);
});

test('a signed URL arriving after an account change is discarded and a stale form cannot submit', async () => {
  let resolveUrl;
  const fixture = harness({ sign: () => new Promise(resolve => { resolveUrl = resolve; }) });
  fixture.review();
  await flush();
  const tree = fixture.review();
  button(tree, 'Approve').props.onPress();
  const view = button(tree, 'View file').props.onPress();
  fixture.session.userId = 'fixture-next-staff';
  resolveUrl('https://fixture.example/previous-scope');
  await view;
  assert.equal(fixture.calls.signed.length, 1);
  assert.deepEqual(fixture.calls.openedFiles, []);
  assert.match(await fixture.forms.at(-1).onSubmit('s', { n: '' }), /reopen this application/i);
  assert.deepEqual(fixture.calls.reviews, []);
});

test('the legacy signed-in document drawer opens the linked application and provides no local verdict', () => {
  const fixture = harness();
  const tree = fixture.legacy(id + ':0');
  assert.equal(nodes(tree, 'OutlineBtn').length, 1);
  button(tree, 'Open application').props.onPress();
  assert.deepEqual(fixture.calls.openedDrawers, [['app', id]]);
  assert.deepEqual(fixture.calls.docDecisions, []);
  assert.equal(button(fixture.legacy('missing:0'), 'Open application'), undefined);
});
