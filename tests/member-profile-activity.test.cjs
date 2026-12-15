const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const modules = new Map();
function readModule(relative) {
  const file = path.resolve(__dirname, '..', relative);
  if (modules.has(file)) return modules.get(file).exports;
  if (/\.(png|jpg|jpeg|webp)$/.test(file)) return path.basename(file);
  const module = { exports: {} };
  modules.set(file, module);
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(request => {
    const target = path.resolve(path.dirname(file), request);
    return readModule(existsSync(target + '.ts') ? target + '.ts' : target);
  }, module, module.exports);
  return module.exports;
}

const { createProfileActivityStore, selectedWorkReaction } = readModule('src/lib/profileActivityStore.ts');
const { profileActivityPosts, profileWorkPosts } = readModule('src/screens/Main/profilePreview/profileActivityPosts.ts');
const { filterPosts } = readModule('src/screens/Main/profilePreview/profilePreviewModel.ts');

function memoryStorage() {
  const data = new Map();
  return {
    getItem: async key => data.get(key) ?? null,
    setItem: async (key, value) => { data.set(key, value); },
  };
}

test('likes from Following and saves from Arts & Lits populate the right profile tabs', async () => {
  const storage = memoryStorage();
  const store = createProfileActivityStore(storage);
  await Promise.all([
    store.toggle('momo', 'liked', 'corner'),
    store.toggle('momo', 'collected', 'Jane Eyre'),
    store.toggle('momo', 'collected', 'p01'),
  ]);

  const fresh = createProfileActivityStore(storage);
  await fresh.hydrate('momo');
  await fresh.hydrate('tika');
  const posts = profileActivityPosts(fresh.snapshot('momo'), 'en');
  assert.deepEqual(filterPosts(posts, 'Liked').map(post => post.title), [
    'Which little desk companion would you choose?',
  ]);
  assert.deepEqual(filterPosts(posts, 'Collections').map(post => post.title), [
    'Sunflowers — art print', 'Jane Eyre',
  ]);
  assert.equal(posts.every(post => !!post.image), true);
  assert.deepEqual(filterPosts(posts, 'Reactions'), []);
  assert.deepEqual(profileActivityPosts(fresh.snapshot('tika'), 'en'), []);
  assert.equal(profileActivityPosts(fresh.snapshot(), 'en').length, 0);

  await fresh.toggle('momo', 'liked', 'corner', false);
  await fresh.toggle('momo', 'liked', 'corner', false);
  await fresh.toggle('momo', 'collected', 'Jane Eyre');
  assert.deepEqual(fresh.snapshot('momo').liked, []);
  assert.deepEqual(fresh.snapshot('momo').collected, ['p01']);
});

test('failed hydration or writes preserve the previously stored selections', async () => {
  const storage = memoryStorage();
  const store = createProfileActivityStore(storage);
  await store.toggle('member', 'collected', 'p01');
  const fresh = createProfileActivityStore({
    getItem: async () => { throw Error('read failed'); },
    setItem: storage.setItem,
  });
  assert.equal(await fresh.toggle('member', 'liked', 'corner'), false);
  assert.equal(fresh.snapshot('member').status, 'error');
  assert.deepEqual(store.snapshot('member').collected, ['p01']);

  const readOnly = createProfileActivityStore({
    getItem: storage.getItem,
    setItem: async () => { throw Error('write failed'); },
  });
  assert.equal(await readOnly.toggle('member', 'collected', 'p01'), false);
  assert.deepEqual(readOnly.snapshot('member').collected, ['p01']);
});

test('the Arts & Lits save handler sends the current account’s item to Collections', async () => {
  const file = 'src/screens/ArtsLits/ArtsLitsHomeScreen.tsx';
  const source = ts.createSourceFile(file, readFileSync(path.resolve(__dirname, '..', file), 'utf8'),
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const screen = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'ArtsLitsHomeScreen');
  const handler = screen.body.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'togglePref');
  const code = ts.transpileModule(handler.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const store = createProfileActivityStore(memoryStorage());
  const togglePref = new Function('memberUserId', 'profileActivity', 'setPrefs', code + ';return togglePref;')(
    'momo',
    { toggle: (kind, id) => store.toggle('momo', kind, id) },
    () => assert.fail('The signed-in save belongs in the scoped profile store'),
  );
  togglePref('saved', 'p01');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(filterPosts(profileActivityPosts(store.snapshot('momo'), 'en'), 'Collections').map(post => post.title),
    ['Sunflowers — art print']);
  togglePref('saved', 'p01');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(store.snapshot('momo').collected, []);
});

test('confirmed server selections are shared by two devices, including a Work reaction', async () => {
  const saved = { liked: [], collected: [], workSelections: [] };
  const work = {
    id: 'creator-post', user_id: 'creator', caption: 'A photo story', media_path: null,
    private_work: false, creator_signature: null, created_at: '2026-12-15T00:00:00Z',
  };
  const writes = [];
  let unavailable = false;
  const backend = {
    read: async (owner, previous) => {
      assert.equal(owner, 'member');
      if (unavailable) throw Error('network unavailable');
      assert.deepEqual(previous, { liked: [], collected: [] });
      return { ...saved, works: [work] };
    },
    set: async (owner, source, id, kind, selected) => {
      writes.push([owner, source, id, kind, selected]);
      if (source === 'work') saved.workSelections = selected ? [{ id, kind }] : [];
      else saved[kind] = selected ? [id] : [];
    },
  };
  const device = createProfileActivityStore(memoryStorage(), backend);
  const otherDevice = createProfileActivityStore(memoryStorage(), backend);
  assert.equal(await device.toggle('member', 'liked', 'corner'), true);
  assert.equal(await device.toggle('member', 'collected', 'p01'), true);
  assert.equal(await device.toggleWork('member', 'reacted', work.id), true);
  await otherDevice.hydrate('member');
  const synced = otherDevice.snapshot('member');
  assert.deepEqual(synced.liked, ['corner']);
  assert.deepEqual(synced.collected, ['p01']);
  assert.equal(synced.backend, 'server');
  const works = profileWorkPosts(synced, 'member');
  assert.deepEqual(filterPosts(works, 'Reactions').map(item => item.title), ['A photo story']);
  assert.deepEqual(filterPosts(works, 'Works'), []);
  assert.deepEqual(writes, [
    ['member', 'following', 'corner', 'liked', true],
    ['member', 'arts_lits', 'p01', 'collected', true],
    ['member', 'work', 'creator-post', 'reacted', true],
  ]);
  unavailable = true;
  await otherDevice.hydrate('member', true);
  assert.equal(await otherDevice.toggle('member', 'liked', 'corner'), false);
  assert.deepEqual(otherDevice.snapshot('member').liked, ['corner']);
  assert.equal(writes.length, 3);
});

test('Work emoji reactions replace one another, survive a refresh, and clear without changing a like', async () => {
  let workSelections = [{ id: 'work', kind: 'liked' }, { id: 'work', kind: 'reacted' }];
  let failWrite = false;
  const backend = {
    read: async () => ({ liked: [], collected: [], works: [], workSelections }),
    set: async () => assert.fail('Emoji reactions use the Work reaction endpoint'),
    setWorkReaction: async (_owner, id, reaction) => {
      if (failWrite) throw Error('offline');
      workSelections = workSelections.filter(item => item.id !== id || item.kind !== 'reacted');
      if (reaction) workSelections.push({ id, kind: 'reacted', reaction });
    },
  };
  const store = createProfileActivityStore(memoryStorage(), backend);
  const otherDevice = createProfileActivityStore(memoryStorage(), backend);
  await store.hydrate('member');
  assert.equal(selectedWorkReaction(store.snapshot('member').workSelections, 'work'), 'thumbs_up');
  assert.equal(await store.reactToWork('member', 'work', 'laugh'), true);
  assert.equal(await store.reactToWork('member', 'work', 'heart'), true);
  await otherDevice.hydrate('member');
  assert.equal(selectedWorkReaction(otherDevice.snapshot('member').workSelections, 'work'), 'heart');
  failWrite = true;
  assert.equal(await otherDevice.reactToWork('member', 'work', 'sad'), false);
  assert.equal(selectedWorkReaction(otherDevice.snapshot('member').workSelections, 'work'), 'heart');
  failWrite = false;
  assert.equal(await otherDevice.reactToWork('member', 'work', null), true);
  await store.hydrate('member', true);
  assert.deepEqual(store.snapshot('member').workSelections, [{ id: 'work', kind: 'liked' }]);
});

test('holding React opens the emoji picker and tapping a selected emoji removes it', () => {
  const filename = path.resolve(__dirname, '../src/screens/Main/profilePreview/WorkActions.tsx');
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const node = (type, props) => ({ type, props });
  const children = tree => [tree, ...[tree?.props?.children].flat(Infinity).filter(Boolean).flatMap(children)];
  let open = false;
  const reactions = readModule('src/shared/member/work-reactions.ts');
  new Function('require', 'module', 'exports', code)(request => {
    if (request === 'react') return { useState: () => [open, next => { open = typeof next === 'function' ? next(open) : next; }] };
    if (request === 'react/jsx-runtime') return { jsx: node, jsxs: node };
    if (request === 'react-native') return { Pressable: 'Pressable', View: 'View', Text: 'Text', StyleSheet: { create: x => x, hairlineWidth: 1 } };
    if (request === '@expo/vector-icons') return { MaterialCommunityIcons: 'Icon' };
    if (request.endsWith('/work-reactions')) return reactions;
    throw Error('Unexpected dependency ' + request);
  }, module, module.exports);
  let selected = null;
  const changes = [];
  const view = () => children(module.exports.WorkActions({
    id: 'work',
    c: {},
    t: s => s,
    activity: {
      selected: () => false, toggle: () => assert.fail('A reaction cannot change a like or collection'),
      reaction: () => selected,
      react: (id, value) => { assert.equal(id, 'work'); changes.push(value); selected = value; },
    },
  }));
  const find = (key, value) => view().find(item => item.props?.[key] === value);
  const trigger = () => find('testID', 'work-react-button');
  assert.equal(find('testID', 'work-reaction-picker'), undefined);
  trigger().props.onLongPress();
  assert.equal(children(find('testID', 'work-reaction-picker')).filter(item => item.type === 'Pressable').length, 6);
  find('accessibilityLabel', 'Laugh').props.onPress();
  assert.equal(find('testID', 'work-reaction-picker'), undefined);
  assert.equal(trigger().props.accessibilityState.selected, true);
  assert.equal(children(trigger()).some(item => item.props?.children === '😂'), true);
  trigger().props.onPress();
  find('accessibilityLabel', 'Remove reaction, Laugh').props.onPress();
  assert.deepEqual(changes, ['laugh', null]);
});
