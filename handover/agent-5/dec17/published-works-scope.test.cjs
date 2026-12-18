const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');
const fixture = require('../../agent-4/manifests/member-creator-fixtures.json');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const file = 'src/screens/Main/profilePreview/ProfilePublishedWorks.tsx';
const source = readFileSync(path.join(consumer, file), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const { creator, connectedBuyer, unrelatedBuyer } = fixture.actors;
const makeWork = ([id, caption], isPrivate) => ({ id, caption, user_id: creator, private_work: isPrivate,
  media_path: null, image_url: 'https://example.test/wantiss-work.png' });
const published = makeWork(fixture.works.public[0], false);
const privateWork = makeWork(fixture.works.private[0], true);
const key = 'dictionary.account.social.profilepublishedworks';
const flush = () => new Promise(resolve => setImmediate(resolve));

const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value?.props
  ? [value, ...nodes(value.props.children)] : [];
const heading = value => nodes(value).find(node => node.type === 'Text')?.props.children;
const gallery = value => nodes(value).find(node => node.type === 'ProfileWorksGallery');
const retry = value => nodes(value).find(node => node.type === 'Pill');
const rowIds = value => Array.from(gallery(value)?.props.works ?? [], row => row.id);

function app(viewer = connectedBuyer) {
  const hook = hookFixture(), part = { hooks: [] };
  const listeners = new Set(), readCalls = [], actionCalls = [], alerts = [], copy = new Map();
  const props = { person: creator, viewer, nickname: 'Synthetic Creator' };
  const state = { auth: viewer, rows: async () => [published], action: async () => true };
  const activity = {
    backend: 'server', workSelections: [],
    toggleWork: (...args) => { actionCalls.push(['toggle', ...args]); return state.action(); },
    reactToWork: (...args) => { actionCalls.push(['react', ...args]); return state.action(); },
  };
  const deps = {
    react: hook.react, 'react/jsx-runtime': hook.jsxRuntime,
    'react-native': { Text: 'Text', View: 'View', Alert: { alert: text => alerts.push(text) },
      AppState: { addEventListener: (_event, fn) => {
        listeners.add(fn);
        return { remove: () => listeners.delete(fn) };
      } } },
    '../../../lib/profileActivityBackend': {
      readPublishedWorks: (...args) => { readCalls.push(args); return state.rows(); },
      readPublishedWorkImage: () => {},
    },
    '../../../lib/profileActivityStore': { selectedWorkReaction: () => null },
    '../../../lib/supabase': { supabase: { auth: {
      getUser: async () => ({ data: { user: { id: state.auth } }, error: null }),
    } } },
    '../../../lib/useProfileActivity': { useProfileActivity: () => activity },
    '../../../lib/useManagedAccountCopy': {
      useManagedAccountCopy: screen => {
        assert.equal(screen, key);
        return (field, fallback) => copy.get(field) ?? fallback;
      },
    },
    '../../../lib/wantissLanguage': { useWantissLanguage: () => ({ t: value => 'Locale fallback: ' + value, locale: 'fr' }) },
    '../../../shared/appearance/useAppearance': { useMainAppearance: () => ({ dark: true }) },
    './ProfileWorksGallery': { ProfileWorksGallery: 'ProfileWorksGallery', profileWorksPreviewLimit: 12 },
    './use-creator-work-title': { useCreatorWorkTitle: (_locale, name) => name + '’s works' },
    './profilePrimitives': { palette: () => ({}), Pill: 'Pill' },
  };
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => deps[name] });
  const render = () => hook.render(part, module.exports.ProfilePublishedWorks, props);
  const ready = async () => { render(); await flush(); return render(); };
  const resume = () => [...listeners].forEach(listener => listener('active'));
  return { props, state, copy, render, ready, resume, readCalls, actionCalls, alerts };
}

test('A5-PUBLISHED-WORKS-01 uses paired copy with the existing locale and title fallbacks', async () => {
  const paths = [path.join(consumer, 'src/content/accountSurfaceCopy.json'),
    path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json')];
  const surfaces = paths.map(file => JSON.parse(readFileSync(file, 'utf8')).find(surface => surface.key === key));
  assert.deepEqual(surfaces[0], surfaces[1]);
  const expected = {
    copy_loading_works: 'Loading works…', copy_gallery_heading: 'Works', copy_gallery_see_more: 'See more',
    copy_gallery_open_work: 'Open work', copy_gallery_private_work: 'Private work', copy_gallery_comments: 'Comments',
  };
  for (const [id, fallback] of Object.entries(expected)) {
    assert.deepEqual(surfaces[0].fields.find(field => field.id === id), { id, fallback });
  }
  const client = app();
  client.copy.set('copy_loading_works', 'Synthetic localized loading label');
  client.copy.set('copy_gallery_open_work', 'Synthetic localized open action');
  assert.equal(heading(client.render()), 'Synthetic localized loading label');
  const section = gallery(await client.ready()).props;
  assert.equal(section.t('Open work'), 'Synthetic localized open action');
  assert.equal(section.t('Comments'), 'Locale fallback: Comments');
  assert.equal(section.title, 'Synthetic Creator’s works');
  assert.equal(section.works[0].caption, published.caption);
});

test('A5-PUBLISHED-WORKS-02 suspends old rows and actions until foreground refresh returns', async () => {
  const client = app();
  const before = gallery(await client.ready()).props;
  let complete;
  client.state.rows = () => new Promise(resolve => { complete = resolve; });
  client.resume();
  assert.equal(gallery(client.render()), undefined);
  assert.equal(heading(client.render()), 'Loading works…');
  before.activity.toggle(published.id, 'liked', true);
  assert.deepEqual(client.actionCalls, []);
  await flush();
  complete([]);
  await flush();
  assert.equal(client.render(), null);
});

test('A5-PUBLISHED-WORKS-03 recovers from a failed read with no previous rows or retry actions during reload', async () => {
  const client = app();
  client.state.rows = async () => null;
  const failed = await client.ready();
  assert.equal(heading(failed), 'Locale fallback: Could not load works.');
  client.state.rows = async () => [published];
  retry(failed).props.onPress();
  const pending = client.render();
  assert.equal(retry(pending), undefined);
  assert.equal(heading(pending), 'Loading works…');
  await flush();
  assert.deepEqual(rowIds(client.render()), [published.id]);
});

test('A5-PUBLISHED-WORKS-04 keeps the existing owner-only boundary and rejects wrong-profile rows', async () => {
  const guest = app();
  guest.state.rows = async () => [privateWork, published];
  assert.deepEqual(rowIds(await guest.ready()), [published.id]);
  const owner = app(creator);
  owner.state.rows = async () => [privateWork, published];
  assert.deepEqual(rowIds(await owner.ready()), [privateWork.id, published.id]);
  assert.equal(gallery(owner.render()).props.trackViews, false);
  guest.state.rows = async () => [{ ...published, user_id: unrelatedBuyer }];
  guest.resume();
  await flush();
  assert.ok(retry(guest.render()));
});

test('A5-PUBLISHED-WORKS-05 rejects unresolved or changed viewer sessions before rendering the gallery', async () => {
  const client = app();
  client.state.auth = unrelatedBuyer;
  assert.ok(retry(await client.ready()));
  assert.equal(client.readCalls.length, 0);
  client.state.auth = connectedBuyer;
  client.state.rows = async () => { client.state.auth = unrelatedBuyer; return [published]; };
  retry(client.render()).props.onPress();
  const pending = await client.ready();
  assert.ok(retry(pending));
  assert.equal(gallery(pending), undefined);
  assert.deepEqual(client.readCalls, [[creator, 12]]);
});

test('A5-PUBLISHED-WORKS-06 discards overlapping results and ignores activity completion after viewer change', async () => {
  const client = app();
  const before = gallery(await client.ready()).props;
  let completeAction;
  client.state.action = () => new Promise(resolve => { completeAction = resolve; });
  before.activity.react(published.id, 'heart');
  assert.deepEqual(client.actionCalls, [['react', published.id, 'heart']]);
  const finish = [];
  client.state.rows = () => new Promise(resolve => finish.push(resolve));
  client.resume();
  await flush();
  client.props.viewer = unrelatedBuyer;
  client.state.auth = unrelatedBuyer;
  client.render();
  await flush();
  finish[1]([]);
  completeAction(false);
  await flush();
  finish[0]([published]);
  await flush();
  assert.equal(client.render(), null);
  assert.deepEqual(client.alerts, []);
});
