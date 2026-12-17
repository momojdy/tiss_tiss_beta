const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const dir = path.join(root, 'src/features/admin/screens/content');
const registry = require(path.join(dir, 'accountSurfaceCopy.json'));
const page = registry.find(item => item.key === 'dictionary.account.wallet.walletutilityscreen');
const field = page.fields[0].id;
const anotherField = page.fields[1].id;
const { outputText } = ts.transpileModule(readFileSync(path.join(dir, 'AccountSurfaceCopyEditor.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const buttons = (tree, name) => nodes(tree).filter(node => node.type === 'OutlineBtn' && node.props.children === name);
const flush = () => new Promise(resolve => setImmediate(resolve));
const version = (number, payload) => ({ id: `synthetic-version-${number}`, version: number, payload });

function fixture() {
  const hooks = hookFixture();
  const part = { hooks: [] };
  const requests = [], toasts = [];
  const allowed = new Set(['edit', 'publish']);
  const session = { userId: 'synthetic-staff' };
  const rows = {
    draft: version(2, { [field]: 'Synthetic draft label', [anotherField]: 'Other draft label' }),
    published: version(1, { [field]: 'Synthetic live label' }),
  };
  let form, pendingRead, pendingWrite;
  const module = { exports: {} };
  const queryRows = [];
  const modules = {
    'react': hooks.react, 'react/jsx-runtime': hooks.jsxRuntime, 'react-native': { View: 'View' },
    '../../lib/adminBackend': {
      saveCmsVersion: async input => { requests.push({ method: 'save', input }); await pendingWrite; },
      publishCmsVersion: async input => { requests.push({ method: 'publish', input }); await pendingWrite; },
    },
    '../../lib/supabase': { supabase: { from: table => {
      assert.equal(table, 'wantiss_cms_content');
      const filters = {};
      const query = { select: () => query, eq(name, value) { filters[name] = value; return query; },
        order: () => query, limit: () => query, abortSignal: () => query,
        async maybeSingle() {
          queryRows.push(filters);
          await pendingRead;
          return { data: filters.content_key === page.key && filters.locale !== 'zh-Hans' ? rows[filters.status] : null };
        } };
      return query;
    } } },
    '../../state/access': { session, can: permission => allowed.has(permission) }, '../../state/db': { useDb() {} },
    '../../state/requirements': { REQ: { content: ['edit'], publish: ['publish'] } },
    '../../ui/Card': { Section: 'Section', Card: 'Card' },
    '../../ui/Controls': { OutlineBtn: 'OutlineBtn', SearchInput: 'SearchInput', SelectMenu: 'SelectMenu' },
    '../../ui/FormSheet': { useForm: () => config => { form = config; } },
    '../../ui/Toast': { useToast: () => message => toasts.push(message) }, '../../ui/Txt': { Txt: 'Txt' },
    './accountSurfaceCopy.json': registry,
  };
  new Function('require', 'exports', outputText)(name => modules[name], module.exports);
  const render = () => hooks.render(part, module.exports.AccountSurfaceCopyEditor, { initialGroup: 'Wallet' });
  const select = (label, value) => nodes(render()).find(node => node.type === 'SelectMenu' && node.props.label === label).props.onChange(value);
  const load = async () => { render(); await flush(); return render(); };
  const open = async action => { buttons(await load(), action)[0].props.onPress(); return form; };
  return { session, rows, allowed, requests, toasts, queryRows, select, load, open, render,
    readAfter(promise) { pendingRead = promise; }, writeAfter(promise) { pendingWrite = promise; } };
}

async function chooseUtility(app, locale = 'en') {
  app.select('Screen', page.title);
  app.select('Language', locale);
  await app.load();
}

test('changing language or screen invalidates an older edit even when the user returns to that selection', async () => {
  for (const [label, other, original] of [['Language', 'es', 'en'], ['Screen', 'Wallet Home', page.title]]) {
    const app = fixture();
    await chooseUtility(app);
    const old = await app.open('Edit text');
    app.select(label, other);
    await app.load();
    app.select(label, original);
    await app.load();
    assert.match(await old.onSubmit('save', { value: 'Synthetic change' }), /Reopen the form/);
    assert.deepEqual(app.requests, []);
  }
});

test('Account Studio merges a different field and saves only the chosen key in the correct Chinese storage locale', async () => {
  const app = fixture();
  await chooseUtility(app, 'zh-Hans');
  const form = await app.open('Edit text');
  app.rows.draft = version(3, { ...app.rows.draft.payload, [anotherField]: 'Newer unrelated edit' });
  assert.equal(await form.onSubmit('save', { value: '合成编辑' }), undefined);
  assert.deepEqual(app.requests, [{ method: 'save', input: { key: page.key, locale: 'zh-CN',
    payload: { [field]: '合成编辑', [anotherField]: 'Newer unrelated edit' } } }]);
  assert(app.queryRows.some(query => query.locale === 'zh-Hans'));
  assert.deepEqual(app.toasts, ['Account copy draft saved.']);
});

test('a changed field triggers reload and prevents a stale submission', async () => {
  const app = fixture();
  await chooseUtility(app);
  const form = await app.open('Edit text');
  app.rows.draft = version(3, { ...app.rows.draft.payload, [field]: 'Newer same-field edit' });
  assert.match(await form.onSubmit('save', { value: 'Synthetic old intent' }), /changed in another editor/);
  assert.match(await form.onSubmit('save', { value: 'Synthetic old intent' }), /Reopen the form/);
  assert.deepEqual(app.requests, []);
});

test('a changed draft or newer live publication blocks an old publish form', async () => {
  for (const change of [app => { app.rows.draft = version(3, {}); }, app => { app.rows.published = version(4, {}); }]) {
    const app = fixture();
    await chooseUtility(app);
    const form = await app.open('Publish screen draft');
    change(app);
    assert.match(await form.onSubmit(), /draft.*(changed|exists)|published version changed/i);
    assert.deepEqual(app.requests, []);
    assert.deepEqual(app.toasts, []);
  }
});

test('permission revocation or staff switch during preflight blocks the mutation', async () => {
  for (const [action, change] of [['Edit text', app => app.allowed.delete('edit')],
    ['Publish screen draft', app => app.allowed.delete('publish')],
    ['Publish screen draft', app => { app.session.userId = 'next-synthetic-staff'; }]]) {
    const app = fixture();
    await chooseUtility(app);
    const form = await app.open(action);
    let release;
    app.readAfter(new Promise(resolve => { release = resolve; }));
    const pending = form.onSubmit('submit', { value: 'Synthetic new label' });
    change(app);
    release();
    assert.match(await pending, /Reopen the form/);
    assert.deepEqual(app.requests, []);
  }
});

test('a stale account cannot receive a late publication confirmation and duplicate publish taps dispatch once', async () => {
  const app = fixture();
  await chooseUtility(app);
  const form = await app.open('Publish screen draft');
  let release;
  app.writeAfter(new Promise(resolve => { release = resolve; }));
  const first = form.onSubmit();
  const duplicate = form.onSubmit();
  await flush();
  app.session.userId = 'next-synthetic-staff';
  await app.load();
  release();
  assert.match(await first, /Reopen the form/);
  assert.match(await duplicate, /already in progress/);
  assert.deepEqual(app.requests, [{ method: 'publish', input: 'synthetic-version-2' }]);
  assert.deepEqual(app.toasts, []);
});

test('an uncertain publication reloads before another submission', async () => {
  const app = fixture();
  await chooseUtility(app);
  const form = await app.open('Publish screen draft');
  let reject;
  app.writeAfter(new Promise((_resolve, fail) => { reject = fail; }));
  const pending = form.onSubmit();
  await flush();
  reject(new Error('Synthetic transport failure'));
  assert.match(await pending, /could not be confirmed/);
  assert.match(await form.onSubmit(), /Reopen the form/);
  assert.equal(app.requests.length, 1);
  assert.deepEqual(app.toasts, []);
});
