const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(process.env.HOME_CONSUMER_ROOT ?? path.join(__dirname, '../../..'));
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const file = path.join(root, 'src/screens/Gatherz/GatherzOrganizerScreen.tsx');
const compiled = ts.transpileModule(readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const render = (type, props) => ({ type, props });
const harbor = { id: 'e3', organizerName: 'Riverside Events', title: 'Harbor Street Food Fest' };
const jazz = { id: 'e1', organizerName: 'Skyline Collective', title: 'Rooftop Jazz Night' };

function fixture() {
  let state = { loading: true }, load;
  const changes = [];
  const repo = { listEvents: async () => [harbor, jazz] };
  const community = { savedOrganizers: [], toggleSavedOrganizer: (...args) => changes.push(['follow', ...args]) };
  const nav = { back() {}, push: (...args) => changes.push(args) };
  const methods = {
    react: {},
    'react/jsx-runtime': { jsx: render, jsxs: render, Fragment: 'Fragment' },
    'react-native': { View: 'View', Pressable: 'Pressable', Text: 'Text' },
    '../../components/gatherz/shared': { Header: 'Header', Notice: 'Notice', Page: 'Page', SectionTitle: 'SectionTitle' },
    '../../features/gatherz/GatherzContext': { useGatherz: () => ({ repo, nav }) },
    '../../features/gatherz/GatherzCommunityContext': { useGatherzCommunity: () => community },
    '../../lib/gatherz/useLoad': { useLoad: fn => { load = fn; return { ...state, reload: () => changes.push(['retry']) }; } },
    '../../theme/gatherzTheme': { fonts: {}, radius: {}, useGatherzTheme: () => ({}) },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    assert(Object.hasOwn(methods, name), 'Unexpected organizer dependency ' + name);
    return methods[name];
  }, module, module.exports);
  return {
    changes, repo,
    screen(id, snapshot) {
      if (snapshot) state = snapshot;
      return module.exports.default({ id });
    },
    load: () => load(),
  };
}

function nodes(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props.children)];
}
const actions = tree => nodes(tree).filter(node => node.type === 'Pressable');
const notice = tree => nodes(tree).find(node => node.type === 'Notice');

test('organizer read and actions use the same exact identity and event subset', async () => {
  const app = fixture();
  app.screen(harbor.organizerName);
  const data = await app.load();
  assert.deepEqual(data.events, [harbor]);
  const ready = app.screen(harbor.organizerName, { data, loading: false });
  for (const action of actions(ready)) action.props.onPress();
  assert.deepEqual(app.changes, [
    ['follow', harbor.organizerName], ['rp', 'organizer:Riverside Events'], ['event', harbor.id],
  ]);
});

test('pending, previous-organizer and previous-repository snapshots suppress profile actions', async () => {
  const app = fixture();
  app.screen(jazz.organizerName);
  const data = await app.load();
  for (const [id, state] of [
    [jazz.organizerName, { data, loading: true }],
    [harbor.organizerName, { data, loading: false }],
    [jazz.organizerName, { data: { ...data, repo: {} }, loading: false }],
  ]) {
    const pending = app.screen(id, state);
    assert.equal(actions(pending).length, 0);
    assert.equal(notice(pending).props.loading, true);
  }
});

test('errors can retry, blank organizer hides actions, and a confirmed empty catalogue retains the profile', async () => {
  const app = fixture();
  const id = 'Known organizer without an upcoming event';
  const failed = app.screen(id, { error: 'internal detail', loading: false });
  assert.equal(notice(failed).props.title, 'Organizer unavailable');
  assert.equal(notice(failed).props.action, 'Try again');
  assert.equal(actions(failed).length, 0);
  notice(failed).props.onAction();
  assert.deepEqual(app.changes, [['retry']]);
  const current = await app.load();
  const empty = app.screen(id, { data: current, loading: false });
  assert.equal(notice(empty).props.title, 'No upcoming events');
  assert.equal(actions(empty).length, 2);
  const blank = app.screen('', { data: current, loading: false });
  assert.equal(actions(blank).length, 0);
  assert.equal(notice(blank).props.title, 'Organizer unavailable');
  assert.equal(await app.load(), null);
});
