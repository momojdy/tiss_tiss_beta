const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const compile = file => ts.transpileModule(readFileSync(path.join(root, file), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
function load(file, require) {
  const module = { exports: {} };
  vm.runInNewContext(compile(file), { module, exports: module.exports, require, AbortController });
  return module.exports;
}

const guide = load('src/features/admin/lib/shoppingGuideContent.ts');
const initial = { id: 'synthetic-draft', version: 2, status: 'draft',
  payload: { ...guide.GUIDE_DEFAULTS.en, title: 'Fixture Guide copy' } };
const live = { id: 'synthetic-published', version: 1, status: 'published', payload: guide.GUIDE_DEFAULTS.en };
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value?.props
  ? [value, ...nodes(value.props.right), ...nodes(value.props.children)] : [];
const button = (tree,label) => nodes(tree).find(node => node.type === 'OutlineBtn' && node.props.children === label);
const texts = value => Array.isArray(value) ? value.map(texts).join(' ') : value?.props ? texts(value.props.children)
  : typeof value === 'string' ? value : '';

function fixture() {
  const hook = hookFixture(), part = { hooks: [] };
  const session = { userId: 'staff-a', status: 'active' };
  const state = { rows: { draft: initial, published: live }, edit: true, publish: true, owner: 'staff-a',
    query: async filter => ({ data: filter.id ? Object.values(state.rows).find(row => row?.id === filter.id)
      : filter.status ? state.rows[filter.status] : state.rows.draft ?? state.rows.published, error: null }) };
  const writes = [], reads = [];
  const supabase = { auth: { getUser: async () => ({ data: { user: { id: state.owner } }, error: null }) },
    from: () => {
      const filters = {};
      const query = {
        select: () => query, in: () => query, order: () => query, limit: () => query, abortSignal: () => query,
        eq: (key, value) => { filters[key] = value; return query; },
        maybeSingle: async () => { reads.push({ ...filters }); return state.query(filters); },
      };
      return query;
    } };
  const deps = {
    react: hook.react, 'react/jsx-runtime': hook.jsxRuntime, 'react-native': { View: 'View', TextInput: 'TextInput' },
    '../../lib/supabase': { supabase },
    '../../lib/shoppingGuideContent': guide,
    '../../lib/adminBackend': {
      saveCmsVersion: async args => {
        writes.push(['save', args.locale, args.payload.title]);
        state.rows.draft = { id: 'next-draft', version: 3, status: 'draft', payload: args.payload };
        return 'next-draft';
      },
      publishCmsVersion: async id => {
        writes.push(['publish', id]);
        state.rows.published = { ...state.rows.draft, status: 'published' };
        state.rows.draft = null;
      },
    },
    '../../lib/wantissCms': { fetchPublishedWantissContent: async locale => ({ content: [
      { ...state.rows.published, content_key: guide.SHOPPING_GUIDE_KEY, locale },
    ] }) },
    '../../theme/ThemeContext': { useTheme: () => ({ c: {} }) },
    '../../ui/Card': { Section: 'Section' }, '../../ui/Controls': { OutlineBtn: 'OutlineBtn' },
    '../../ui/Txt': { Txt: 'Txt' }, '../../lib/homeEditorRequest': { homeEditorRequest: (signal, fn) => fn(signal) },
    '../../state/access': { session, can: request => state[request] },
    '../../state/db': { useDb: () => {} }, '../../state/requirements': { REQ: { content: ['edit'], publish: ['publish'] } },
  };
  const { ShoppingGuideEditor } = load('src/features/admin/screens/content/ShoppingGuideEditor.tsx', name => deps[name]);
  const render = () => hook.render(part, ShoppingGuideEditor, { canEdit: state.edit, canPublish: state.publish });
  const open = async () => { button(render(), 'Edit guide').props.onPress(); render(); await flush(); return render(); };
  return { state, session, writes, reads, render, open };
}

test('A5-SHOPPING-GUIDE-01 confirms the exact editable language and published draft', async () => {
  const f = fixture();
  const tree = await f.open();
  const input = nodes(tree).find(node => node.type === 'TextInput');
  input.props.onChangeText('Revised fixture guide');
  button(f.render(), 'Save draft').props.onPress();
  await flush();
  assert.deepEqual(f.writes, [['save', 'en', 'Revised fixture guide']]);
  assert.match(texts(f.render()), /Draft saved/);
  button(f.render(), 'Publish language').props.onPress();
  await flush();
  assert.deepEqual(f.writes, [['save', 'en', 'Revised fixture guide'], ['publish', 'next-draft']]);
  assert.match(texts(f.render()), /Published and confirmed/);
  assert(f.reads.every(row => row.locale === 'en'));
});

test('A5-SHOPPING-GUIDE-02 rejects a newer draft even when a concurrent editor reused its id and version', async () => {
  const f = fixture();
  const old = await f.open();
  f.state.rows.draft = { ...initial, payload: { ...initial.payload, title: 'Other editor' } };
  button(old, 'Publish language').props.onPress();
  await flush();
  assert.deepEqual(f.writes, []);
  assert.match(texts(f.render()), /changed in another editor/);
  assert(button(f.render(), 'Publish language').props.disabled);
});

test('A5-SHOPPING-GUIDE-03 rejects writes after a concurrent publication or a staff grant change', async () => {
  const f = fixture();
  const ready = await f.open();
  f.state.rows.published = { ...live, id: 'other-published', version: 3 };
  button(ready, 'Save draft').props.onPress();
  await flush();
  assert.deepEqual(f.writes, []);
  const second = fixture();
  const open = await second.open();
  const read = second.state.query;
  second.state.query = async filter => { second.state.publish = false; return read(filter); };
  button(open, 'Publish language').props.onPress();
  await flush();
  assert.deepEqual(second.writes, []);
});

test('A5-SHOPPING-GUIDE-04 hides earlier editable copy at staff switch and blocks retained handlers', async () => {
  const f = fixture();
  const old = await f.open();
  assert(nodes(old).some(node => node.type === 'TextInput' && node.props.value === initial.payload.title));
  f.session.userId = 'staff-b';
  f.state.owner = 'staff-b';
  f.state.rows = { draft: null, published: null };
  const switched = f.render();
  assert(!nodes(switched).some(node => node.type === 'TextInput'));
  button(old, 'Save draft').props.onPress();
  await flush();
  assert.deepEqual(f.writes, []);
});
