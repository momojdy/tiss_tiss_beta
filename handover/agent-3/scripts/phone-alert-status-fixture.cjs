const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const [root] = process.argv.slice(2);
if (!root) throw Error('Pass the Consumer source root.');
const candidate = process.env.EXPECT_PHONE_ALERT_RETRY === '1';
const source = fs.readFileSync(path.join(root, 'src/screens/Main/PreviewPhoneAlerts.tsx'), 'utf8');
const js = ts.transpile(source, {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
});

function fixture({ platform = 'android', channel = 'preview', reads = [] } = {}) {
  const calls = [];
  const state = [];
  const effects = [];
  const pending = [];
  let stateIndex = 0;
  let effectIndex = 0;
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) {
      const index = stateIndex++;
      if (!(index in state)) state[index] = initial;
      return [state[index], update => { state[index] = typeof update === 'function' ? update(state[index]) : update; }];
    },
    useEffect(fn, deps) {
      const index = effectIndex++;
      const previous = effects[index];
      if (!previous || deps.some((dep, i) => dep !== previous.deps[i])) {
        pending.push(() => {
          previous?.cleanup?.();
          effects[index] = { deps, cleanup: fn() };
        });
      }
    },
  };
  const modules = {
    react,
    'react-native': { Platform: { OS: platform }, Pressable: 'Pressable', Text: 'Text', TextInput: 'TextInput', View: 'View' },
    'expo-constants': {},
    'expo-notifications': {},
    'expo-updates': { channel },
    '../../lib/useManagedAccountCopy': { useAccountText: () => text => text },
    '../../lib/supabase': { supabase: { async rpc(name, args) {
      assert.equal(name, 'preview_inbox_phone');
      assert.deepEqual(args, { p_action: 'status' });
      calls.push(args.p_action);
      const next = reads.shift();
      if (next instanceof Error) throw next;
      return next;
    } } },
  };
  const exports = {};
  Function('exports', 'require', 'fetch', js)(exports, id => {
    assert(id in modules, id);
    return modules[id];
  }, () => assert.fail('Fixture made a network request'));

  function render(userId = 'synthetic-buyer') {
    stateIndex = 0;
    effectIndex = 0;
    const tree = exports.PreviewPhoneAlerts({ userId, color: '#222222' });
    pending.splice(0).forEach(effect => effect());
    return tree;
  }
  return { render, calls };
}

const flush = () => new Promise(resolve => setImmediate(resolve));
const all = node => node && typeof node === 'object' ? [node, ...node.children.flatMap(all)] : [];
const text = node => typeof node === 'string' ? node : node && typeof node === 'object' ? node.children.map(text).join('') : '';
const find = (tree, role, name) => all(tree).find(node => node.props.accessibilityRole === role && (!name || text(node) === name));

(async () => {
  for (const options of [{ platform: 'web' }, { platform: 'ios' }, { channel: 'production' }]) {
    const f = fixture(options);
    assert.equal(f.render(), null);
    assert.deepEqual(f.calls, []);
  }
  const signedOut = fixture();
  assert.equal(signedOut.render(null), null);
  assert.deepEqual(signedOut.calls, []);

  const languageSource = fs.readFileSync(path.join(root, 'src/lib/mainLanguageCopy.ts'), 'utf8');
  const language = {};
  Function('exports', ts.transpile(languageSource, { module: ts.ModuleKind.CommonJS }))(language);
  for (const key of ['Loading your settings…', 'Could not load settings', 'Retry']) {
    assert.equal(language.translateMain(key, 'en'), key);
    for (const locale of ['fr', 'ht', 'es', 'zh-Hans']) assert.notEqual(language.translateMain(key, locale), key);
  }

  const f = fixture({ reads: [{ data: null, error: { message: 'synthetic failure' } }, { data: false }] });
  const loading = f.render();
  await flush();
  const unavailable = f.render();
  assert.equal(Boolean(find(unavailable, 'alert', 'Could not load settings')), candidate);
  assert.equal(find(unavailable, 'switch'), undefined);
  assert.equal(Boolean(find(unavailable, 'button', 'Retry')), candidate);
  if (candidate) {
    assert.match(text(loading), /Loading your settings/);
    find(unavailable, 'button', 'Retry').props.onPress();
    f.render();
    await flush();
    const available = f.render();
    assert.equal(find(available, 'switch').props.accessibilityState.checked, false);
    assert.equal(find(available, 'alert'), undefined);
    const rejected = fixture({ reads: [new Error('synthetic rejection')] });
    rejected.render();
    await flush();
    assert.ok(find(rejected.render(), 'alert', 'Could not load settings'));
  }
  assert.deepEqual(f.calls, candidate ? ['status', 'status'] : ['status']);
  console.log(JSON.stringify({ candidate, platform: 'simulated Android preview condition', called: f.calls,
    permissionDelivery: 'covered separately by existing Node mocks', mountedDevice: false, existingTranslationLocales: 5, recovered: candidate }));
})().catch(error => { console.error(error); process.exitCode = 1; });
