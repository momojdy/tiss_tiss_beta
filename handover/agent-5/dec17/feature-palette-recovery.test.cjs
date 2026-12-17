const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');

const root = path.resolve(process.env.TISS_ADMIN_ROOT ?? process.cwd());
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const src = path.join(root, 'src/features/admin');

function compile(file) {
  return ts.transpileModule(readFileSync(path.join(src, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
}

function load(code, resolve) {
  const module = { exports: {} };
  new Function('require', 'exports', code)(resolve, module.exports);
  return module.exports;
}

const contract = load(compile('featurePalette/featurePalette/contract.ts'));
const menuDefaults = load(compile('featurePalette/featurePalette/menuDefaults.ts'));
const editor = compile('screens/content/FeaturePaletteEditor.tsx');
const owner = 'synthetic-editor';
const newDraft = '00000000-0000-4000-8000-000000000901';
const document = (features, baseVersion = 0) => ({ schema: 1, baseVersion, features });
const flush = () => new Promise(resolve => setImmediate(resolve));
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value?.props ? []
  : [value, ...nodes(value.props.children)];
const text = tree => nodes(tree).filter(node => node.type === 'Txt').map(node => node.props.children).flat().join(' ');
const button = (tree, title) => nodes(tree).find(node => node.type === 'OutlineBtn' && node.props.children === title);

function fixture({ save, publish } = {}) {
  const hooks = hookFixture();
  const part = { hooks: [] };
  const shell = { hooks: [] };
  const session = { userId: owner };
  const access = { view: true, edit: true, manage: true };
  const calls = [];
  const versions = { live: null, draft: null };
  const allowed = (name, level) => Boolean(session.userId) && access[level]
    && (level === 'manage' ? name === 'content.publish' : name === 'content.manage');
  const components = (...names) => Object.fromEntries(names.map(name => [name, name]));
  const supabase = { from(relation) {
    assert.equal(relation, 'wantiss_cms_content');
    const where = {};
    const query = { select: () => query, eq(key, value) { where[key] = value; return query; },
      not: () => query, order: () => query, limit: () => query, lt: () => query,
      maybeSingle: async () => ({ data: where.status === 'published' ? versions.live : versions.draft }),
      single: async () => ({ data: versions.draft?.id === where.id ? versions.draft : null }),
      then: done => done({ data: [] }) };
    return query;
  } };
  const imports = {
    react: hooks.react, 'react/jsx-runtime': hooks.jsxRuntime, 'react-native': components('Modal', 'TextInput', 'View'),
    '../../lib/supabase': { supabase }, '../../state/access': { hasServerPermission: allowed, session }, '../../state/db': { useDb() {} },
    '../../lib/adminBackend': {
      async saveCmsVersion(input) {
        calls.push({ method: 'save', input });
        return save ? save(input, versions) : newDraft;
      },
      async publishCmsVersion(id) {
        calls.push({ method: 'publish', id });
        if (publish) return publish(id, versions);
      },
    },
    '../../theme/ThemeContext': { useTheme: () => ({ c: {} }) }, '../../ui/Card': components('Section'),
    '../../ui/Controls': components('OutlineBtn', 'SelectMenu'), '../../ui/Txt': components('Txt'),
    './CollapsibleColorField': components('CollapsibleColorField'), './PromoColorPicker': components('PromoColorPicker'),
    '../../featurePalette/featurePalette/contract': contract, '../../featurePalette/featurePalette/menuDefaults': menuDefaults,
    '../../featurePalette/featurePalette/PaletteQuickMenu': components('PaletteQuickMenu'),
    '../../featurePalette/featurePalette/UnreadDot': { UnreadDot: 'UnreadDot', useReducedMotion: () => false },
    '../../goodiesConsumer/components/GoodiesQuickMenuSurface': components('GoodiesQuickMenuSurface'),
    './konsolissPreview/KonsolissQuickMenuView': { default: 'KonsolissQuickMenuView' },
  };
  const { FeaturePaletteEditor } = load(editor, name => imports[name]);
  const render = () => {
    const outer = hooks.render(shell, FeaturePaletteEditor);
    if (typeof outer.type !== 'function') return outer;
    return hooks.render(part, outer.type, outer.props);
  };
  const ready = async () => { render(); await flush(); return render(); };
  const field = (label) => nodes(render()).find(node => node.type === 'CollapsibleColorField' && node.props.label === label);
  const edit = (label, value) => nodes(field(label)).find(node => node.type === 'PromoColorPicker').props.onChange(value);
  const select = (label, value) => nodes(render()).find(node => node.type === 'SelectMenu' && node.props.label === label).props.onChange(value);
  return { versions, calls, session, access, render, ready, edit, field, select };
}

test('a saved draft recovered after a lost response does not need a second write', async () => {
  const app = fixture({ save: async ({payload}, versions) => {
    versions.draft = { id: newDraft, version: 1, payload };
    throw new Error('Synthetic response loss');
  } });
  await app.ready();
  app.edit('Unread notification dot', '#AA1122');
  const save = button(app.render(), 'Save private draft');
  save.props.onPress();
  await flush();
  assert.match(text(app.render()), /Draft save could not be confirmed/);
  assert.equal(button(app.render(), 'Save private draft').props.disabled, true);
  save.props.onPress();
  assert.equal(app.calls.length, 1);
  button(app.render(), 'Reload palettes').props.onPress();
  const recovered = await app.ready();
  assert.equal(app.field('Unread notification dot').props.value, '#AA1122');
  assert.equal(button(recovered, 'Save private draft').props.disabled, true);
  assert.equal(button(recovered, 'Publish saved draft').props.disabled, false);
  assert.equal(app.calls.length, 1);
});

test('confirmed unsaved work survives recovery with separate light and dark settings', async () => {
  const app = fixture();
  await app.ready();
  app.edit('Quick Menu background', '#AA4400');
  app.select('Appearance','Dark');
  app.edit('Unread message dot', '#0022AA');
  button(app.render(), 'Save private draft').props.onPress();
  await flush();
  button(app.render(), 'Reload palettes').props.onPress();
  const recovered = await app.ready();
  assert.equal(button(recovered, 'Save private draft').props.disabled, false);
  assert.equal(app.field('Unread message dot').props.value, '#0022AA');
  app.select('Appearance','Light');
  assert.equal(app.field('Quick Menu background').props.value, '#AA4400');
  assert.deepEqual(app.calls[0].input.payload.features.goodies, {
    light: { menuBackground: '#AA4400' }, dark: { unreadMessageDot: '#0022AA' },
  });
});

test('a different saved draft requires a deliberate choice after recovery', async () => {
  const app = fixture();
  await app.ready();
  app.edit('Message indicator', '#AA1100');
  button(app.render(), 'Save private draft').props.onPress();
  await flush();
  app.versions.draft = { id: 'newer-draft', version: 2, payload: document({ goodies: { light: { messageIndicator: '#116644' } } }) };
  button(app.render(), 'Reload palettes').props.onPress();
  const recovered = await app.ready();
  assert.match(text(recovered), /A different draft is saved/);
  assert.equal(button(recovered, 'Save private draft').props.disabled, true);
  assert.equal(app.field('Message indicator').props.value, '#AA1100');
  button(recovered, 'Load saved draft').props.onPress();
  assert.equal(app.field('Message indicator').props.value, '#116644');
  assert.equal(button(app.render(), 'Publish saved draft').props.disabled, false);
});

test('publication requires fresh published readback and cannot repeat after an uncertain response', async () => {
  const app = fixture();
  app.versions.draft = { id: newDraft, version: 1, payload: document({ goodies: { dark: { menuBackground: '#001122' } } }) };
  const publish = button(await app.ready(), 'Publish saved draft');
  publish.props.onPress();
  await flush();
  assert.match(text(app.render()), /Publication could not be confirmed/);
  assert.doesNotMatch(text(app.render()), /Feature palette published/);
  publish.props.onPress();
  assert.deepEqual(app.calls, [{ method: 'publish', id: newDraft }]);
  app.versions.live = app.versions.draft;
  app.versions.draft = null;
  button(app.render(), 'Reload palettes').props.onPress();
  assert.match(text(await app.ready()), /Published version 1/);
  assert.equal(button(app.render(), 'Publish saved draft').props.disabled, true);
});

test('a confirmed publish reports the exact publication and keeps the approved renderer', async () => {
  const app = fixture({ publish: async (_id, versions) => { versions.live = versions.draft; versions.draft = null; } });
  app.versions.draft = { id: newDraft, version: 1, payload: document({ goodies: { light: { menuBackground: '#001122' } } }) };
  const view = await app.ready();
  assert.equal(nodes(view).find(node => node.type === 'GoodiesQuickMenuSurface').props.palette.menuBackground, '#001122');
  button(view, 'Publish saved draft').props.onPress();
  assert.match(text(await app.ready()), /Feature palette published/);
});

test('a stale editor or publisher grant blocks callbacks before they write', async () => {
  const editing = fixture();
  await editing.ready();
  editing.edit('Message indicator', '#AABBCC');
  const save = button(editing.render(), 'Save private draft');
  editing.access.edit = false;
  save.props.onPress();
  const publishing = fixture();
  publishing.versions.draft = { id: newDraft, version: 1, payload: document({}) };
  const submit = button(await publishing.ready(), 'Publish saved draft');
  publishing.session.userId = 'new-editor';
  submit.props.onPress();
  assert.deepEqual([...editing.calls, ...publishing.calls], []);
});
