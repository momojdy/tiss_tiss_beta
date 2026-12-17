const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const tick = () => new Promise(setImmediate);

function load(file, dependencies = {}) {
  const { outputText } = ts.transpileModule(read(file), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'setTimeout', 'clearTimeout', outputText)(
    name => {
      assert.ok(Object.hasOwn(dependencies, name), 'Unexpected dependency: ' + name);
      return dependencies[name];
    }, module, module.exports, setTimeout, clearTimeout,
  );
  return module.exports;
}

const locales = load('src/lib/locales.ts');
const copy = load('src/lib/mainLanguageCopy.ts');
const appearance = load('src/shared/appearance/preferences.ts');

function setup({ initial = new Map(), readRemote, writeRemote = async () => ({ error: null }) }) {
  const storage = {
    getItem: async key => initial.get(key) ?? null,
    setItem: async (key, value) => { initial.set(key, value); },
  };
  let owner = null;
  let onAuth;
  let onForeground;
  let dispose;
  const writes = [];
  const api = load('src/lib/wantissLanguage.ts', {
    react: {
      useEffect(effect) { dispose = effect(); },
      useSyncExternalStore(_subscribe, snapshot) { return snapshot(); },
    },
    'react-native': { AppState: { addEventListener(_event, fn) {
      onForeground = fn;
      return { remove() {} };
    } } },
    '@react-native-async-storage/async-storage': storage,
    './locales': locales,
    './mainLanguageCopy': copy,
    './supabase': { supabase: {
      auth: {
        onAuthStateChange(fn) { onAuth = fn; return { data: { subscription: { unsubscribe() {} } } }; },
        async getUser() { return { data: { user: owner ? { id: owner } : null }, error: null }; },
      },
      from(table) {
        assert.equal(table, 'user_settings');
        return {
          select(column) {
            assert.equal(column, 'language');
            return { eq(key, id) {
              assert.equal(key, 'user_id');
              return { maybeSingle: () => readRemote(id) };
            } };
          },
          upsert(row, options) { writes.push({ row, options }); return writeRemote(row); },
        };
      },
    } },
  });
  api.useWantissLanguageBootstrap();
  return {
    api, storage, writes, dispose,
    snapshot: api.wantissLanguageStore.getSnapshot,
    switchAccount(id) { owner = id; onAuth('AUTH_CHANGE', id ? { user: { id } } : null); },
    foreground() { onForeground('active'); },
  };
}
const row = language => ({ data: { language }, error: null });
async function waitFor(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail('Account language did not settle to the expected state');
}

test('five approved choices persist only language and share translated copy', async t => {
  const h = setup({ readRemote: async () => row('English') });
  t.after(h.dispose);
  const choices = ['en', 'fr', 'ht', 'es', 'zh-Hans'];
  assert.deepEqual(locales.WANTISS_LANGUAGES.map(item => item.code), choices);
  h.switchAccount('buyer-a');
  await waitFor(() => h.snapshot().ready);
  const theme = appearance.createAppearanceStore(h.storage);
  await theme.setMain('dark');
  await theme.setFeature('goodies', 'light');
  for (const {code, label} of locales.WANTISS_LANGUAGES) {
    await h.api.saveWantissLanguage(code, 'buyer-a');
    const {row: write, options} = h.writes.at(-1);
    assert.deepEqual(Object.keys(write).sort(), ['language', 'updated_at', 'user_id']);
    assert.equal(write.language, label);
    assert.equal(write.user_id, 'buyer-a');
    assert.equal(options.onConflict, 'user_id');
    assert.equal(await h.storage.getItem('wantiss.language.v1:buyer-a'), code);
    assert.equal(h.api.useWantissLanguage().t('Settings'), copy.translateMain('Settings', code));
  }
  assert.equal(new Set(choices.map(code => copy.translateMain('Settings', code))).size, 5);
  assert.equal(h.api.useWantissLanguage().t('Untranslated fixture'), 'Untranslated fixture');
  assert.equal(locales.wantissLocale('unsupported'), 'en');
  const restoredTheme = appearance.createAppearanceStore(h.storage);
  await restoredTheme.hydrate();
  const savedAppearance = restoredTheme.getSnapshot().preferences;
  assert.equal(savedAppearance.main, 'dark');
  assert.equal(savedAppearance.features.goodies, 'light');
  await restoredTheme.toggleMain();
  assert.equal(h.snapshot().locale, 'zh-Hans');
});

test('cache and late reads are scoped to the current account, including foreground and sign-out', async t => {
  const initial = new Map([['wantiss.language.v1:a', 'fr'], ['wantiss.language.v1:b', 'es']]);
  const reads = [];
  const h = setup({ initial, readRemote: id => new Promise(resolve => reads.push({id, resolve})) });
  t.after(h.dispose);
  h.switchAccount('a');
  await waitFor(() => reads.length === 1);
  assert.equal(h.snapshot().locale, 'fr');
  h.switchAccount('b');
  assert.equal(h.snapshot().locale, 'en');
  await waitFor(() => reads.length === 2);
  assert.equal(h.snapshot().locale, 'es');
  reads[0].resolve(row('简体中文'));
  await tick();
  assert.equal(h.snapshot().owner, 'b');
  assert.equal(h.snapshot().locale, 'es');
  reads[1].resolve({error: new Error('offline')});
  await waitFor(() => h.snapshot().ready);
  assert.equal(h.snapshot().locale, 'es');
  h.foreground();
  await waitFor(() => reads.length === 3);
  reads[2].resolve(row('Kreyòl Ayisyen'));
  await waitFor(() => h.snapshot().locale === 'ht');
  await assert.rejects(h.api.saveWantissLanguage('fr', 'a'), /sign in/);
  assert.equal(h.writes.length, 0);
  h.switchAccount(null);
  assert.equal(h.snapshot().locale, 'en');
  assert.equal(h.snapshot().owner, null);
});

test('a rejected save rolls back, and an old account completion cannot change the next account', async t => {
  const pending = [];
  const h = setup({ readRemote: async id => row(id === 'a' ? 'Français' : 'Kreyòl Ayisyen'),
    writeRemote: () => new Promise(resolve => pending.push(resolve)) });
  t.after(h.dispose);
  h.switchAccount('a');
  await waitFor(() => h.snapshot().ready);
  const rejected = h.api.saveWantissLanguage('es', 'a');
  await waitFor(() => pending.length === 1);
  assert.equal(h.snapshot().locale, 'es');
  pending[0]({ error: new Error('fixture rejected') });
  await assert.rejects(rejected, /fixture rejected/);
  assert.equal(h.snapshot().locale, 'fr');
  const late = h.api.saveWantissLanguage('zh-Hans', 'a');
  await waitFor(() => pending.length === 2);
  h.switchAccount('b');
  await waitFor(() => h.snapshot().ready);
  pending[1]({ error: null });
  await late;
  assert.equal(h.snapshot().owner, 'b');
  assert.equal(h.snapshot().locale, 'ht');
  assert.equal(await h.storage.getItem('wantiss.language.v1:a'), 'fr');
});

test('Settings uses the canonical choices and retains its language entry and return', () => {
  const details = read('src/screens/Main/mainSettingsDetailScreen.tsx');
  const settings = read('src/screens/Main/mainSettingsScreen.tsx');
  const app = read('App.tsx');
  assert.match(details, /LANGUAGES\s*=\s*\[\.\.\.WANTISS_LANGUAGES\]/);
  assert.match(details, /saveWantissLanguage\(code,owner\?\?undefined\)/);
  assert.match(details, /accessibilityState=\{\{checked:locale===item.code/);
  assert.match(settings, /label: 'Language', screen: 'language'/);
  assert.match(settings, /onPress=\{\(\) => onOpen\(row.screen\)\}/);
  assert.match(app, /setSettingsDetailReturn\('settings'\); setSettingsDetail\(target\); setBuyerScreen\('settingsDetail'\)/);
  const route = app.split("buyerScreen === 'settingsDetail'")[1].split('\n')[0];
  assert.match(route, /screen=\{chatHelp\?'help':settingsDetail\}/);
  assert.match(route, /setBuyerScreen\(chatHelp\?'messages':settingsDetailReturn\)/);
  assert.match(route, /setSettingsDetailReturn\('settings'\)/);
});
