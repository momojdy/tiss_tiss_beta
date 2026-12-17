const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const {hookFixture} = require('../scripts/admin-hook-fixture.cjs');
const fixtures = require('../../agent-4/manifests/member-creator-fixtures.json');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const file = path.join(consumer, 'src/screens/Main/profilePreview/WorkDrafts.tsx');
const source = readFileSync(file, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022},
}).outputText;
const key = 'dictionary.account.social.workdrafts';
const {creator, unrelatedBuyer} = fixtures.actors;
const [id, caption] = fixtures.works.draft[0];
const work = {id, caption, edit_version: 'synthetic-draft-version', image_url: 'https://example.test/synthetic-work.jpg'};
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value?.props
  ? [value, ...nodes(value.props.children)] : [];
const text = value => Array.isArray(value) ? value.map(text).join(' ') : value?.props ? text(value.props.children)
  : typeof value === 'string' ? value : '';
const pressable = (tree, label) => nodes(tree).find(node => node.type === 'Pressable' && text(node).includes(label));
const pill = (tree, label) => nodes(tree).find(node => node.type === 'Pill' && node.props.label === label);

function app() {
  const hook = hookFixture(), root = {hooks: []};
  let ownerPart = {hooks: []}, renderedOwner;
  const state = {authOwner: creator, rows: async () => [work], remove: async () => {}};
  const calls = [], alerts = [], copy = new Map();
  const screenProps = {owner: creator, active: true, c: {}, t: fallback => fallback,
    back() {}, create() { calls.push(['create']); }, open(record) { calls.push(['open', record.id]); }};
  const deps = {
    react: hook.react, 'react/jsx-runtime': hook.jsxRuntime,
    'react-native': {...Object.fromEntries(['ActivityIndicator', 'Image', 'Pressable', 'ScrollView', 'Text', 'View']
      .map(name => [name, name])), Alert: {alert: (...args) => alerts.push(args)},
    StyleSheet: {create: value => value, hairlineWidth: 1}},
    'react-native-safe-area-context': {useSafeAreaInsets: () => ({bottom: 0})},
    './profilePrimitives': {Header: 'Header', Pill: 'Pill'},
    '../../../lib/useManagedAccountCopy': {
      useManagedAccountCopy: screen => {
        assert.equal(screen, key);
        return (field, fallback) => copy.get(field) ?? fallback;
      },
    },
    '../../../lib/supabase': {supabase: {auth: {getUser: async () => ({data: {user: {id: state.authOwner}}, error: null})}}},
    '../../../lib/profileActivityBackend': {
      listProfileWorkDrafts: signal => { calls.push(['read', signal]); return state.rows(signal); },
      deleteProfileWorkDraft: (owner, record) => { calls.push(['delete', owner, record.id]); return state.remove(owner, record); },
    },
  };
  const module = {exports: {}};
  vm.runInNewContext(compiled, {module, exports: module.exports, AbortController, require: name => deps[name]});
  const render = () => {
    const view = hook.render(root, module.exports.WorkDrafts, screenProps);
    if (typeof view.type !== 'function') return view;
    if (renderedOwner !== view.key) {
      hook.unmount(ownerPart);
      ownerPart = {hooks: []};
      renderedOwner = view.key;
    }
    return hook.render(ownerPart, view.type, view.props);
  };
  const ready = async () => {render(); await flush(); return render();};
  const confirm = tree => {
    pressable(tree, 'Delete draft').props.onPress();
    return alerts.at(-1)[2].find(action => action.style === 'destructive').onPress;
  };
  return {screenProps, render, ready, confirm, copy, state, calls, alerts};
}

test('Work Drafts uses matched CMS fields while keeping the persisted caption and capacity source-bound', async () => {
  const paths = [path.join(consumer, 'src/content/accountSurfaceCopy.json'),
    path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')];
  const fields = paths.map(p => JSON.parse(readFileSync(p, 'utf8')).find(row => row.key === key)?.fields);
  assert.equal(fields[0]?.length, 12);
  assert.deepEqual(fields[0], fields[1]);
  const omit = '{count} of 5 drafts';
  assert(!fields[0].some(field => field.fallback === omit || field.fallback === caption));
  for (const {id: field, fallback} of fields[0]) {
    assert(source.includes(JSON.stringify(field).replace(/"/g, "'")));
    assert(source.includes(fallback));
  }
  const testApp = app();
  testApp.copy.set('copy_f592e6a4db3c', 'Synthetic localized drafts');
  const first = await testApp.ready();
  assert.equal(nodes(first).find(node => node.type === 'Header').props.title, 'Synthetic localized drafts');
  assert.match(text(first), /1 of 5 drafts/);
  assert(text(first).includes(caption));
  pressable(first, caption).props.onPress();
  assert.deepEqual(testApp.calls.filter(([method]) => method === 'open'), [['open', id]]);
});

test('a foreign account or a new read cannot show the previous owner’s private draft', async () => {
  const testApp = app();
  const original = await testApp.ready();
  const lateActions = testApp.confirm(original);
  testApp.screenProps.owner = unrelatedBuyer;
  testApp.state.authOwner = unrelatedBuyer;
  let finish;
  testApp.state.rows = () => new Promise(resolve => {finish = resolve;});
  const pending = testApp.render();
  assert(!text(pending).includes(caption));
  assert(!text(pending).includes('No saved drafts'));
  lateActions();
  assert(!testApp.calls.some(([method]) => method === 'delete'));
  finish([]);
  await flush();
  assert.match(text(testApp.render()), /No saved drafts/);
});

test('a failed read shows managed retry rather than an empty list', async () => {
  const testApp = app();
  testApp.state.rows = async () => {throw Error('Synthetic read failure');};
  testApp.copy.set('copy_b5c22502f698', 'Synthetic localized error');
  const failed = await testApp.ready();
  assert.match(text(failed), /Synthetic localized error/);
  assert(!text(failed).includes('No saved drafts'));
  assert.equal(pill(failed, 'Create a work'), undefined);
  testApp.state.rows = async () => [];
  pill(failed, 'Try again').props.onPress();
  assert(!text(testApp.render()).includes('Synthetic localized error'));
  await flush();
  assert.match(text(testApp.render()), /No saved drafts/);
});

test('delete confirms only the current account, locks repeats and reloads before declaring the list empty', async () => {
  const testApp = app();
  const existing = await testApp.ready();
  let finishDelete, finishRead;
  testApp.state.remove = () => new Promise(resolve => {finishDelete = resolve;});
  testApp.state.rows = () => new Promise(resolve => {finishRead = resolve;});
  const confirm = testApp.confirm(existing);
  confirm();
  confirm();
  await flush();
  assert.deepEqual(testApp.calls.filter(([method]) => method === 'delete'), [['delete', creator, id]]);
  finishDelete();
  await flush();
  const pending = testApp.render();
  assert(!text(pending).includes(caption));
  assert(!text(pending).includes('No saved drafts'));
  finishRead([]);
  await flush();
  assert.match(text(testApp.render()), /No saved drafts/);

  const other = app();
  const oldConfirm = other.confirm(await other.ready());
  other.state.authOwner = unrelatedBuyer;
  oldConfirm();
  await flush();
  assert(!other.calls.some(([method]) => method === 'delete'));
});

test('an uncertain delete keeps the row and requires a fresh read before another action', async () => {
  const testApp = app();
  testApp.state.remove = async () => {throw Error('Synthetic ambiguous result');};
  const confirm = testApp.confirm(await testApp.ready());
  confirm();
  await flush();
  const uncertain = testApp.render();
  assert(text(uncertain).includes(caption));
  assert(text(uncertain).includes('Could not delete this draft.'));
  assert.equal(pressable(uncertain, caption).props.disabled, true);
  confirm();
  await flush();
  assert.equal(testApp.calls.filter(([method]) => method === 'delete').length, 1);
  testApp.state.rows = async () => [];
  pill(uncertain, 'Try again').props.onPress();
  testApp.render();
  await flush();
  assert.match(text(testApp.render()), /No saved drafts/);
});
