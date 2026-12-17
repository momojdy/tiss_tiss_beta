const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const {hookFixture} = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const folder = path.join(root, 'src/features/admin');
const light = 'cat_goodies_asset_key', dark = 'cat_goodies_dark_asset_key';
const staff = '00000000-0000-4000-8000-000000000891';
const ref = field => 'wantiss.home.' + field + '.synthetic';
const assetId = '00000000-0000-4000-8000-000000000892';
const flush = () => new Promise(resolve => setImmediate(resolve));

function editor({row = null, assets = []} = {}) {
  const hooks = hookFixture(), part = {hooks: []};
  const react = {...hooks.react, useState: v => hooks.react.useState(typeof v === 'function' ? v() : v)};
  const props = {canEdit: true, canPublish: true};
  const context = {owner: staff, assetRead: null, pick: async () => ({canceled: true})};
  const calls = [];
  const client = {
    auth: {getUser: async () => ({data: {user: {id: context.owner}}, error: null})},
    from(table) {
      const clauses = [];
      const query = Object.fromEntries(['select', 'eq', 'in', 'order', 'limit', 'abortSignal'].map(method => [method, (...args) => {
        if (method === 'eq') clauses.push(args);
        return query;
      }]));
      query.maybeSingle = async () => {
        calls.push(['status', table, clauses]);
        return context.assetRead;
      };
      query.then = (resolve, reject) => Promise.resolve({data: row ? [row] : [], error: null}).then(resolve, reject);
      return query;
    },
    storage: {from: () => ({createSignedUrls: async paths => ({data: paths.map(p => ({path: p, signedUrl: 'file:///' + p}))})})},
  };
  const library = new Map();
  const modules = {
    react, 'react/jsx-runtime': hooks.jsxRuntime, 'react-native': {Image: 'Image', TextInput: 'TextInput', View: 'View'},
    'expo-image-picker': {launchImageLibraryAsync: () => { calls.push(['pick', 'photos']); return context.pick(); }},
    'expo-document-picker': {getDocumentAsync: () => { calls.push(['pick', 'files']); return context.pick(); }},
    '../../lib/supabase': {supabase: client},
    '../../lib/wantissCms': {fetchPublishedWantissContent: async () => ({content: [], assets: []})},
    '../../lib/adminBackend': {
      createAssetUploadId: () => 'synthetic',
      listCmsAssets: async () => assets,
      publishCmsAsset: async id => calls.push(['publish-image', id]),
      publishCmsVersion: async id => calls.push(['publish-page', id]),
      uploadCmsAsset: async value => { calls.push(['upload', value]); return assetId; },
    },
    '../../theme/ThemeContext': {useTheme: () => ({c: {}})},
    '../../ui/Card': {Card: 'Card', Section: 'Section'},
    '../../ui/Controls': {OutlineBtn: 'OutlineBtn'},
    '../../ui/Txt': {Txt: 'Txt'},
    './HomePagePreview': {HomePagePreview: 'Preview'},
    './MarketEntryNotice': {MarketCountrySelector: 'Market'},
    './MarketPersistencePreview': {MarketPersistencePreview: 'MarketPersistence'},
    './MarketCatalogue': {startMarketRead: (_read, deliver) => {deliver({status: 'ready', countries: []});}},
    './ShoppingMarketManager': {ShoppingMarketManager: 'ShoppingMarketManager'},
    './PhoneFrame': {PhoneFrame: 'PhoneFrame'},
    './FeatureEntryRegistryPanel': {FeatureEntryRegistryPanel: 'FeatureEntryRegistryPanel'},
  };
  function compile(file) {
    const target = {exports: {}};
    const {outputText} = ts.transpileModule(readFileSync(path.join(folder, file), 'utf8'), {
      compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
    });
    vm.runInNewContext(outputText, {module: target, exports: target.exports, AbortController, setTimeout, clearTimeout,
      crypto: {randomUUID: () => 'synthetic'}, require: name => {
        if (Object.hasOwn(modules, name)) return modules[name];
        if (!name.startsWith('../../lib/')) throw new Error('Unexpected ' + name);
        if (!library.has(name)) library.set(name, compile(name.replace('../../', '') + '.ts'));
        return library.get(name);
      },
    });
    return target.exports;
  }
  const {HomePageEditor} = compile('screens/content/HomePageEditor.tsx');
  const render = () => hooks.render(part, HomePageEditor, props);
  const ready = async () => {render(); await flush(); return render();};
  return {context, props, calls, ready, render, unmount: () => hooks.unmount(part)};
}

const nodes = page => Array.isArray(page) ? page.flatMap(nodes) : page?.props ? [page, ...nodes(page.props.children)] : [];
const button = (page, label) => nodes(page).find(node => node.type === 'OutlineBtn' && node.props.children === label);
const preview = page => nodes(page).find(node => node.type === 'Preview').props;
const slotByName = (page, name) => nodes(page).find(node => node.type === 'View' && node.key === name);
const image = name => ({canceled: false, assets: [{uri: 'file:///' + name + '.png', name: name + '.png', size: 128, mimeType: 'image/png'}]});
const draftRow = payload => ({id: 'synthetic-home-version', content_key: 'wantiss.home', version: 1, status: 'draft', locale: 'en', payload});
const asset = (field, status) => ({id: assetId, asset_key: ref(field), status, content_type: 'image/png', storage_path: field + '.png'});

test('opening one Home artwork picker blocks a second picker or concurrent fallback and commits just its field', async () => {
  const app = editor({row: draftRow({[light]: ref(light)}), assets: [asset(light, 'published')]});
  const page = await app.ready();
  let finish;
  app.context.pick = () => new Promise(resolve => {finish = resolve;});
  button(slotByName(page, dark), 'Choose from Files').props.onPress();
  button(slotByName(page, light), 'Choose from Files').props.onPress();
  await flush();
  assert.equal(app.calls.filter(([name]) => name === 'pick').length, 1);
  button(slotByName(page, light), 'Use built-in image').props.onPress();
  assert.equal(preview(app.render()).images[light], 'file:///' + light + '.png');
  finish(image('chosen-dark'));
  await flush();
  const result = preview(app.render());
  assert.equal(result.copy[light], ref(light));
  assert.equal(result.copy[dark], ref(dark));
  assert.equal(result.images[light], 'file:///' + light + '.png');
  assert.equal(result.images[dark], 'file:///chosen-dark.png');
  assert.equal(app.calls.filter(([name]) => name === 'upload').length, 1);
});

test('a picker result from a switched account, revoked edit state or unmounted editor does not upload', async () => {
  for (const change of [
    app => {app.context.owner = 'next-staff';},
    app => {app.props.canEdit = false; app.render();},
    app => app.unmount(),
  ]) {
    const app = editor();
    const page = await app.ready();
    let finish;
    app.context.pick = () => new Promise(resolve => {finish = resolve;});
    button(slotByName(page, dark), 'Choose from Files').props.onPress();
    await flush();
    change(app);
    finish(image('obsolete'));
    await flush();
    assert.equal(app.calls.filter(([name]) => name === 'upload').length, 0);
  }
});

test('uncertain dark artwork publication can be checked without a second write or changing the light slot', async () => {
  const app = editor({row: draftRow({[light]: ref(light), [dark]: ref(dark)}), assets: [asset(light, 'published'), asset(dark, 'draft')]});
  const page = await app.ready();
  app.context.assetRead = {data: asset(dark, 'draft'), error: null};
  button(slotByName(page, dark), 'Publish image').props.onPress();
  await flush();
  const status = button(slotByName(app.render(), dark), 'Check image status');
  assert.ok(status);
  assert.equal(button(app.render(), 'Publish page').props.disabled, true);
  app.context.assetRead = {data: asset(dark, 'published'), error: null};
  status.props.onPress();
  await flush();
  assert.equal(app.calls.filter(([name]) => name === 'publish-image').length, 1);
  assert.ok(app.calls.some(([name, table, filters]) => name === 'status' && table === 'wantiss_cms_assets'
    && filters.some(([column, value]) => column === 'asset_key' && value === ref(dark))));
  assert.equal(button(slotByName(app.render(), dark), 'Check image status'), undefined);
  assert.equal(button(app.render(), 'Publish page').props.disabled, false);
  assert.equal(preview(app.render()).images[light], 'file:///' + light + '.png');
});

test('a draft referencing missing artwork cannot publish and removing dark artwork restores its fallback only', async () => {
  const app = editor({row: draftRow({[light]: ref(light), [dark]: ref(dark)}), assets: [asset(light, 'published')]});
  const page = await app.ready();
  assert.equal(button(page, 'Publish page').props.disabled, true);
  assert.equal(preview(page).images[dark], undefined);
  button(slotByName(page, dark), 'Use automatic fallback').props.onPress();
  const result = preview(app.render());
  assert.equal(result.copy[dark], '');
  assert.equal(result.copy[light], ref(light));
  assert.equal(result.images[light], 'file:///' + light + '.png');
});
