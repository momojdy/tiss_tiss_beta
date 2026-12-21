const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const {hookFixture} = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const admin = 'src/features/admin/';
const staff = 'synthetic-content-editor';
const key = 'stickers.ti-wi.' + 'a'.repeat(64);
const item = {id: 'a'.repeat(64), label: 'Synthetic artwork', assetKey: key};
const catalogue = {schema: 1, packs: [{id: 'ti-wi', label: 'Ti Wi', columns: 5, items: [item]}]};
const publication = {id: 'synthetic-sticker-publication', status: 'published', version: 3, payload: catalogue};
const draft = {id: 'synthetic-sticker-draft', status: 'draft', version: 4, payload: {...catalogue, baseVersion: 3}};
const loadDraft = {catalogue, assets: [], versions: [draft, publication], publishedVersion: 3, baseVersion: 3, draftId: draft.id};
const published = {...loadDraft, versions: [{...draft, status: 'published'}], publishedVersion: 4, baseVersion: 4, draftId: null};

function compile(file, modules, globals = {}) {
  const target = {exports: {}};
  const {outputText} = ts.transpileModule(readFileSync(path.join(root, admin, file), 'utf8'), {
    compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  vm.runInNewContext(outputText, {
    module: target, exports: target.exports, process: {env: {}},
    require: name => {
      if (Object.hasOwn(modules, name)) return modules[name];
      throw new Error('Unexpected fixture import ' + name);
    }, ...globals,
  });
  return target.exports;
}
const contract = compile('lib/stickerCatalogue.ts', {});
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree?.props
  ? [tree, ...nodes(tree.props.children)] : [];
const text = tree => Array.isArray(tree) ? tree.map(text).join(' ') : tree?.props ? text(tree.props.children)
  : typeof tree === 'string' || typeof tree === 'number' ? String(tree) : '';
const button = (tree, label) => nodes(tree).find(node => node.type === 'OutlineBtn' && text(node) === label);

function editor(platform = 'ios') {
  const hook = hookFixture();
  const wrapper = {hooks: []}, workspace = {hooks: []};
  const session = {userId: staff};
  const owner = {permissions: new Set(['content.manage:view', 'content.manage:edit', 'content.assets:edit',
    'content.assets:manage', 'content.publish:manage'])};
  const calls = [], alerts = [], forms = [], reads = [loadDraft];
  const actions = {
    save: async () => draft.id, publish: async () => undefined, pick: async () => null,
  };
  const react = {...hook.react, useState: value => hook.react.useState(typeof value === 'function' ? value() : value)};
  const {StickerStudio} = compile('screens/content/StickerStudio.tsx', {
    'react': react, 'react/jsx-runtime': hook.jsxRuntime,
    'react-native': Object.fromEntries(['ActivityIndicator', 'Image', 'Pressable', 'ScrollView', 'TextInput', 'View']
      .map(name => [name, name]).concat([['Alert', {alert: (...args) => alerts.push(args)}], ['PanResponder', {}], ['Platform', {OS: platform}]])),
    '../../theme/ThemeContext': {useTheme: () => ({c: {}})},
    '../../ui/Card': {Card: 'Card', Section: 'Section'}, '../../ui/Txt': {Txt: 'Txt'},
    '../../ui/Controls': {OutlineBtn: 'OutlineBtn'}, '../../ui/AppIcon': {AppIcon: 'AppIcon'},
    '../../ui/FormSheet': {useForm: () => form => forms.push(form)},
    '../../state/access': {session, hasServerPermission: (domain, permission) => owner.permissions.has(domain + ':' + permission)},
    '../../state/db': {useDb: () => {}}, '../../lib/stickerCatalogue': contract,
    '../../lib/stickerStudio': {
      loadStickerStudio: async () => {
        calls.push(['read']);
        const result = reads.shift();
        if (result instanceof Error) throw result;
        return result ?? loadDraft;
      },
      publishStickerDraft: (...args) => { calls.push(['publish', ...args]); return actions.publish(...args); },
      saveStickerDraft: (...args) => { calls.push(['save', ...args]); return actions.save(...args); },
      pickStickerFiles: (...args) => { calls.push(['pick', ...args]); return actions.pick(...args); },
    },
  });
  const render = () => {
    const app = hook.render(wrapper, StickerStudio, {});
    return typeof app.type === 'function' ? hook.render(workspace, app.type, app.props) : app;
  };
  const ready = async () => { render(); await flush(); return render(); };
  const beginPublish = tree => {
    button(tree, 'Publish').props.onPress();
    return platform === 'web' ? forms.at(-1).onSubmit : alerts.at(-1)[2].find(option => option.text === 'Publish').onPress;
  };
  return {render, ready, beginPublish, actions, calls, reads, alerts, forms, session, owner};
}

test('web uses the Admin confirmation sheet for publication and restore', async () => {
  const app = editor('web');
  const tree = await app.ready();
  const confirm = app.beginPublish(tree);
  assert.equal(app.alerts.length, 0);
  assert.equal(app.forms.at(-1).buttons[0].label, 'Publish');
  assert.equal(app.calls.filter(([name]) => name === 'publish').length, 0);
  app.reads.push(published);
  await confirm();
  assert.match(text(app.render()), /Sticker collections published\./);
  button(app.render(), 'Restore as draft').props.onPress();
  assert.equal(app.forms.at(-1).buttons[0].label, 'Restore');
  await app.forms.at(-1).onSubmit();
  assert.equal(app.calls.filter(([name]) => name === 'publish').length, 1);
});

test('Studio confirms the exact live catalogue before announcing success', async () => {
  const app = editor();
  const tree = await app.ready();
  app.reads.push(published);
  app.beginPublish(tree)();
  await flush();
  assert(app.calls.some(([name, id, base]) => name === 'publish' && id === draft.id && base === 3));
  assert.match(text(app.render()), /Sticker collections published\./);
  assert.match(text(app.render()), /Published version\s+4/);
});

test('failed or stale publication readback requires reload before another write', async () => {
  for (const readback of [Error('synthetic read failure'), loadDraft]) {
    const app = editor();
    const tree = await app.ready();
    app.reads.push(readback);
    const confirm = app.beginPublish(tree);
    confirm();
    await flush();
    const state = app.render();
    assert.doesNotMatch(text(state), /Sticker collections published\./);
    assert.match(text(state), /publication could not be confirmed/);
    assert.equal(button(state, 'Publish').props.disabled, true);
    confirm();
    await flush();
    assert.equal(app.calls.filter(([name]) => name === 'publish').length, 1);
    app.reads.push(published);
    button(app.render(), 'Reload').props.onPress();
    await flush();
    assert.match(text(app.render()), /Published version\s+4/);
  }
});

test('a confirmation from a revoked grant, old staff identity or earlier load never writes', async () => {
  for (const change of [
    app => app.owner.permissions.delete('content.publish:manage'),
    app => { app.session.userId = 'other-staff'; },
    async (app, tree) => { button(tree, 'Reload').props.onPress(); await flush(); },
  ]) {
    const app = editor();
    const tree = await app.ready();
    const confirm = app.beginPublish(tree);
    await change(app, tree);
    confirm();
    await flush();
    assert.equal(app.calls.filter(([name]) => name === 'publish' || name === 'save').length, 0);
  }
});

test('an unconfirmed private save cannot show success or be repeated without a new read', async () => {
  const app = editor();
  const tree = await app.ready();
  app.actions.save = async () => { throw new Error('synthetic save response was not confirmed'); };
  const press = button(tree, 'Save draft').props.onPress;
  press();
  await flush();
  assert.match(text(app.render()), /draft could not be confirmed/);
  assert.doesNotMatch(text(app.render()), /Private draft saved\./);
  assert.equal(button(app.render(), 'Save draft').props.disabled, true);
  press();
  await flush();
  assert.equal(app.calls.filter(([name]) => name === 'save').length, 1);
});

function service({owner = staff, pick = async () => ({canceled: false, assets: []}), row = draft} = {}) {
  const calls = [];
  const query = {
    select(fields) { calls.push(['select', fields]); return query; },
    eq(name, value) { calls.push(['eq', name, value]); return query; },
    single: async () => ({data: row, error: null}),
  };
  return {calls, ...compile('lib/stickerStudio.ts', {
    'expo-file-system': {File: class {}}, 'expo-document-picker': {getDocumentAsync: pick},
    './supabase': {supabase: {
      auth: {getUser: async () => { calls.push(['auth']); return {data: {user: {id: owner}}, error: null}; }},
      from: name => { calls.push(['from', name]); return query; },
    }},
    './adminBackend': {saveCmsVersion: async data => { calls.push(['save', data]); return draft.id; }},
    './stickerImport': {}, './stickerCatalogue': contract,
  })};
}

test('draft success requires the exact saved CMS row and parsed contents', async () => {
  assert.equal(await service().saveStickerDraft(catalogue, 3), draft.id);
  for (const row of [null, {...draft, id: 'different-draft'}, {...draft, status: 'published'},
    {...draft, payload: {...catalogue, baseVersion: 2}},
    {...draft, payload: {...draft.payload, packs: []}}]) {
    await assert.rejects(service({row}).saveStickerDraft(catalogue, 3), /could not be confirmed/);
  }
});

test('when the picker returns after a staff scope change no asset operation starts', async () => {
  let finish;
  let current = true;
  const api = service({pick: () => new Promise(resolve => { finish = resolve; })});
  const pending = api.pickStickerFiles('ti-wi', [], () => {}, {owner: staff, isCurrent: () => current});
  current = false;
  finish({canceled: false, assets: []});
  assert.equal(await pending, null);
  assert.deepEqual(api.calls, []);
  const foreign = service({owner: 'other-staff'});
  await assert.rejects(foreign.pickStickerFiles('ti-wi', [], () => {}, {owner: staff, isCurrent: () => true}),
    /authorized staff/);
  assert.deepEqual(foreign.calls, [['auth']]);
});
