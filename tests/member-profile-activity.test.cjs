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

const { createProfileActivityStore } = readModule('src/lib/profileActivityStore.ts');
const { profileActivityPosts } = readModule('src/screens/Main/profilePreview/profileActivityPosts.ts');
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
