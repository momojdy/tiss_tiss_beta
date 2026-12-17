const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const admin = path.resolve(process.env.TISS_ADMIN_ROOT || path.join(root, '../tiss-admin'));
const ts = createRequire(path.join(admin, 'package.json'))('typescript');
const key = 'dictionary.account.wallet.walletutilityscreen';
const creatorKey = 'dictionary.creator_center';
const jsx = (type, props) => ({ type, props });
const runtime = { jsx, jsxs: jsx, Fragment: 'Fragment' };
const defer = () => new Promise(resolve => setImmediate(resolve));

function load(file, imports) {
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const module = { exports: {} };
  const requireMock = name => {
    assert(Object.hasOwn(imports, name), 'Unexpected import ' + name);
    return imports[name];
  };
  new Function('require', 'module', 'exports', outputText)(requireMock, module, module.exports);
  return module.exports;
}

function accountCopy(locale, content) {
  const calls = [];
  let state;
  let context;
  let cleanup;
  const module = load(path.join(root, 'src/lib/useManagedAccountCopy.tsx'), {
    react: {
      createContext: () => ({ Provider: 'ManagedAccountCopyContext' }),
      useContext: () => context,
      useEffect: effect => { if (!cleanup) cleanup = effect(); },
      useState: () => [state, next => { state = next; }],
    },
    'react/jsx-runtime': runtime,
    'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
    '../content/accountSurfaceCopy.json': require(path.join(root, 'src/content/accountSurfaceCopy.json')),
    './wantissLanguage': { useWantissLanguage: () => ({ locale, t: fallback => 'Built-in ' + fallback }) },
    './wantissCms': { fetchPublishedWantissContent: async language => {
      calls.push(language);
      if (content[language] instanceof Error) throw content[language];
      return { content: content[language] || [] };
    } },
  });
  return {
    calls,
    async read() {
      module.ManagedAccountCopyProvider({});
      await defer();
      context = module.ManagedAccountCopyProvider({}).props.value;
      return module.useManagedAccountCopy(key);
    },
    close() { cleanup?.(); },
  };
}

function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}

const record = (locale, payload, content_key = key, version = 1) => ({ locale, payload, content_key, version });
test('Chinese account copy prefers valid zh-CN fields and retains per-field reference and English fallbacks', async () => {
  const fixture = accountCopy('zh-Hans', {
    en: [record('en', { english: 'English fallback' })],
    'zh-Hans': [record('zh-Hans', { title: '原有刊登', second: '参考中文', invalid: '有效回退' })],
    'zh-CN': [record('zh-CN', { title: '初版' }), record('zh-CN', { title: '新到账单', invalid: '   ' }, key, 2),
      record('zh-CN', { title: '其他字典' }, creatorKey, 3)],
  });
  try {
    const copy = await fixture.read();
    assert.deepEqual(fixture.calls.sort(), ['en', 'zh-CN', 'zh-Hans']);
    assert.equal(copy('title', 'Utility'), '新到账单');
    assert.equal(copy('second', 'Reference'), '参考中文');
    assert.equal(copy('invalid', 'Invalid'), '有效回退');
    assert.equal(copy('english', 'English'), 'English fallback');
    assert.equal(copy('builtIn', 'Original'), 'Built-in Original');
  } finally { fixture.close(); }
});

test('alias read failure keeps prior script-tagged Chinese copy and other locales keep their exact request', async () => {
  const chinese = accountCopy('zh-Hans', {
    'zh-CN': new Error('Fixture error'),
    'zh-Hans': [record('zh-Hans', { title: '已有参考' })],
  });
  const french = accountCopy('fr', { fr: [record('fr', { title: 'Factures' })] });
  try {
    assert.equal((await chinese.read())('title', 'Utility'), '已有参考');
    assert.equal((await french.read())('title', 'Utility'), 'Factures');
    assert.deepEqual(french.calls, ['en', 'fr']);
  } finally { chinese.close(); french.close(); }
});

function editorFixture({ editAllowed = true, publishAllowed = true } = {}) {
  const language = { locale: 'zh-CN', name: '简体中文', fallback: '{nickname}的作品' };
  const makeVersion = (version, title) => ({
    id: 'synthetic-version-' + version,
    version,
    payload: { friend_works_title: title, heading_style: 'compact' },
  });
  const live = makeVersion(1, '{nickname}的示例');
  const draft = makeVersion(2, '{nickname}的草稿');
  const versions = { draft, published: live };
  const forms = [];
  const writes = [];
  const messages = [];
  let hasReadError = false;
  let blockSave;
  const useState = initial => [Array.isArray(initial) ? [{ language, draft, live }] :
    initial === 'loading' ? 'ready' : initial, () => {}];
  const components = (...names) => Object.fromEntries(names.map(name => [name, name]));
  const scope = {
    react: { useState, useCallback: fn => fn, useEffect() {}, useRef: current => ({ current }) },
    'react/jsx-runtime': runtime,
    'react-native': components('View'),
    '../../lib/adminBackend': {
      saveCmsVersion: async input => { writes.push({ type: 'save', input }); await blockSave; },
      publishCmsVersion: async id => { writes.push({ type: 'publish', id }); },
    },
    '../../lib/supabase': { supabase: { from(table) {
      assert.equal(table, 'wantiss_cms_content');
      const filters = {};
      const chain = {
        select: () => chain,
        eq(column, value) { filters[column] = value; return chain; },
        order: () => chain,
        limit: () => chain,
        async maybeSingle() {
          assert.equal(filters.content_key, creatorKey);
          assert.equal(filters.locale, language.locale);
          return hasReadError ? { error: new Error('Fixture read failure') } : { data: versions[filters.status] };
        },
      };
      return chain;
    } } },
    '../../state/access': { can: permission => permission === 'edit' ? editAllowed : publishAllowed },
    '../../state/requirements': { REQ: { content: ['edit'], publish: ['publish'] } },
    '../../ui/Card': components('Section', 'Card'),
    '../../ui/Controls': components('OutlineBtn'),
    '../../ui/FormSheet': { useForm: () => form => forms.push(form) },
    '../../ui/Toast': { useToast: () => message => messages.push(message) },
    '../../ui/Txt': components('Txt'),
  };
  const { CreatorDictionary } = load(path.join(admin, 'src/features/admin/screens/content/CreatorDictionary.tsx'), scope);
  const tree = nodes(CreatorDictionary());
  const button = label => tree.find(node => node.type === 'OutlineBtn' && node.props.children === label);
  return { button, forms, writes, messages, versions, makeVersion,
    failReads() { hasReadError = true; }, blockSaving(promise) { blockSave = promise; } };
}

test('Creator editor rejects a save based on an older draft', async () => {
  const fixture = editorFixture();
  fixture.button('Edit translation').props.onPress();
  fixture.versions.draft = fixture.makeVersion(3, '{nickname}的更新');
  assert.match(await fixture.forms[0].onSubmit('save', { title: '{nickname}的编辑' }), /translation changed/i);
  assert.deepEqual(fixture.writes, []);
});

test('Creator editor keeps unrelated fields and blocks duplicate in-flight saves', async () => {
  const fixture = editorFixture({ publishAllowed: false });
  assert.equal(fixture.button('Publish draft'), undefined);
  fixture.button('Edit translation').props.onPress();
  const { onSubmit } = fixture.forms[0];
  assert.match(await onSubmit('save', { title: 'No placeholder' }), /nickname/);
  let release;
  fixture.blockSaving(new Promise(resolve => { release = resolve; }));
  const first = onSubmit('save', { title: '{nickname}的编辑' });
  assert.match(await onSubmit('save', { title: '{nickname}的其他编辑' }), /already in progress/i);
  release();
  assert.equal(await first, undefined);
  assert.deepEqual(fixture.writes, [{ type: 'save', input: {
    key: creatorKey, locale: 'zh-CN', payload: { friend_works_title: '{nickname}的编辑', heading_style: 'compact' },
  } }]);
  assert.deepEqual(fixture.messages, ['Translation draft saved.']);
});

test('Creator publisher refreshes exact latest draft and leaves a changed or unreadable draft untouched', async () => {
  const fixture = editorFixture({ editAllowed: false });
  assert.equal(fixture.button('Edit translation'), undefined);
  fixture.button('Publish draft').props.onPress();
  const { onSubmit } = fixture.forms[0];
  const original = fixture.versions.draft;
  fixture.versions.draft = fixture.makeVersion(3, '{nickname}的更新');
  assert.match(await onSubmit(), /draft changed/i);
  assert.deepEqual(fixture.writes, []);
  fixture.versions.draft = original;
  assert.equal(await onSubmit(), undefined);
  assert.deepEqual(fixture.writes, [{ type: 'publish', id: original.id }]);
  fixture.failReads();
  assert.match(await onSubmit(), /fixture read failure/i);
  assert.equal(fixture.writes.length, 1);
});
