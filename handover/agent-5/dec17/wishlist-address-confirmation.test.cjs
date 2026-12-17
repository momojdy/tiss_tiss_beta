const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { hookFixture } = require('../scripts/admin-hook-fixture.cjs');
const { actors } = require('../../agent-4/manifests/member-creator-fixtures.json');

const consumer = path.resolve(process.env.HOME_CONSUMER_ROOT ?? process.cwd());
const admin = path.resolve(process.env.TISS_ADMIN_ROOT ?? '../tiss-admin');
const ts = createRequire(path.join(consumer, 'package.json'))('typescript');
const files = path.join(consumer, 'src/screens/Main/profilePreview');
const sharedKey = 'dictionary.account.social.wishlistaddresssettings';
const settingsKey = 'dictionary.account.social.profilewishesscreen';
const primary = '00000000-0000-4000-8000-000000000521';
const secondary = '00000000-0000-4000-8000-000000000522';
const address = (id, owner = actors.creator) => ({ id, user_id: owner, recipient_name: '', phone_number: '00000000',
  country: 'HT', city: 'Fixture city', street_address: 'Synthetic marker', is_default: id === primary });
const delivery = id => ({ addresses: [address(primary), address(secondary)], selectedId: id });
const source = file => readFileSync(path.join(files, file), 'utf8');
const compile = file => ts.transpileModule(source(file), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const serviceSource = compile('wishlistDelivery.ts');
const screenSource = compile('ProfileWishesScreen.tsx');
const settingsSource = compile('WishlistAddressSettings.tsx');
const flush = () => new Promise(resolve => setImmediate(resolve));

function load(compiled, deps) {
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => deps[name] });
  return module.exports;
}

function service() {
  const calls = [];
  const state = { auth: actors.creator, saved: async () => ({ data: delivery(primary).addresses, error: null }),
    preference: async () => ({ data: { wishlist_delivery_address_id: primary }, error: null }), write: async () => ({ error: null }) };
  const api = load(serviceSource, {
    '../../../lib/supabase': { supabase: {
      auth: { getUser: async () => ({ data: { user: { id: state.auth } }, error: null }) },
      from: table => ({ upsert: async (payload, options) => {
        calls.push(['write', table, payload.user_id, payload.wishlist_delivery_address_id, options.onConflict]);
        return state.write();
      } }),
    } },
    '../../../lib/savedAddresses': {
      isDeliveryContactComplete: row => Boolean(row.street_address && row.city && row.country && row.phone_number),
      readSavedAddresses: owner => { calls.push(['addresses', owner]); return state.saved(); },
      readWishlistAddressPreference: owner => { calls.push(['preference', owner]); return state.preference(); },
    },
  });
  return { state, api, calls };
}

const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value?.props
  ? [value, ...nodes(value.props.children)] : [];
const texts = value => Array.isArray(value) ? value.map(texts).join(' ') : value?.props
  ? texts(value.props.children) : typeof value === 'string' ? value : '';
const component = (tree, type) => nodes(tree).find(node => node.type === type);

function screen() {
  const hook = hookFixture(), shell = { hooks: [] };
  let body = { hooks: [] }, scope;
  const props = { person: actors.creator, viewerId: actors.creator, name: 'Synthetic profile',
    owner: true, pane: 'wishlist', direction: 'received', onDirection() {} };
  const state = { read: async () => delivery(primary), save: async () => {} };
  const calls = [], copy = new Map();
  const native = { ...Object.fromEntries(['ActivityIndicator', 'Image', 'Modal', 'Pressable', 'ScrollView', 'Text', 'View']
    .map(name => [name, name])), StyleSheet: { create: value => value, hairlineWidth: 1 } };
  const deps = {
    react: hook.react, 'react/jsx-runtime': hook.jsxRuntime, 'react-native': native,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@expo/vector-icons': { MaterialCommunityIcons: 'Icon' },
    '../../../shared/appearance/useAppearance': { useMainAppearance: () => ({ dark: false }) },
    '../../../lib/wantissLanguage': { useWantissLanguage: () => ({ t: value => value }) },
    '../../../lib/useManagedAccountCopy': { useManagedAccountCopy: key => (field, fallback) => copy.get(key + ':' + field) ?? fallback },
    '../../../shared/addresses/SavedAddressRow': { SavedAddressRow: 'SavedAddressRow' },
    './profilePrimitives': { palette: () => ({}), Pill: 'Pill' },
    '../home/discovery/PreviewWishlistScreen': { WishRecognitionIcons: 'Recognition' },
    './wishRecognition': { readWishRecognition: async () => null },
    './GoodiesWishlist': { GoodiesWishlist: 'GoodiesWishlist' },
    './WishCards': { WishProductPhoto: 'WishProductPhoto', WishVisibilityButton: 'WishVisibilityButton' },
    '../mainAddressesScreen': { __esModule: true, default: 'AddressesScreen' },
    '../mainProfilePrivacyScreen': { __esModule: true, default: 'ProfilePrivacyScreen' },
    './WishlistAddressSettings': { WishlistAddressSettings: 'WishlistAddressSettings' },
    './profileWishes': {},
    './wishlistDelivery': {
      isWishlistAddressComplete: value => Boolean(value.street_address),
      readWishlistDelivery: owner => { calls.push(['read', owner]); return state.read(); },
      selectWishlistDelivery: (owner, id) => { calls.push(['save', owner, id]); return state.save(); },
    },
  };
  const { ProfileWishesScreen } = load(screenSource, deps);
  const { WishlistAddressSettings } = load(settingsSource, deps);
  const render = () => {
    const route = hook.render(shell, ProfileWishesScreen, props);
    if (typeof route.type !== 'function') return route;
    if (route.key !== scope) {
      hook.unmount(body);
      body = { hooks: [] };
      scope = route.key;
    }
    return hook.render(body, route.type, route.props);
  };
  const ready = async () => {
    const first = render();
    nodes(first).find(node => node.props.testID === 'wishlist-settings').props.onPress();
    await flush();
    return render();
  };
  const settings = tree => component(tree, 'WishlistAddressSettings')?.props;
  const choice = tree => component(tree, 'GoodiesWishlist')?.props.addressId;
  return { props, state, copy, calls, render, ready, settings, choice,
    settingsTree: props => hook.render({ hooks: [] }, WishlistAddressSettings, props) };
}

test('A5-WISHLIST-ADDRESS-01 confirms exact persisted preference after a lost write response', async () => {
  const fixture = service();
  fixture.state.write = async () => {
    fixture.state.preference = async () => ({ data: { wishlist_delivery_address_id: secondary }, error: null });
    throw Error('Synthetic lost response');
  };
  await fixture.api.selectWishlistDelivery(actors.creator, secondary);
  assert.deepEqual(fixture.calls, [
    ['write', 'user_profile_visibility', actors.creator, secondary, 'user_id'],
    ['preference', actors.creator],
  ]);
});

test('A5-WISHLIST-ADDRESS-02 rejects a different setting or an account switch before confirmation', async () => {
  const fixture = service();
  await assert.rejects(fixture.api.selectWishlistDelivery(actors.creator, secondary), /Could not save/);
  fixture.state.preference = async () => {
    fixture.state.auth = actors.unrelatedBuyer;
    return { data: { wishlist_delivery_address_id: secondary }, error: null };
  };
  await assert.rejects(fixture.api.selectWishlistDelivery(actors.creator, secondary), /Sign in/);
  assert.equal(fixture.calls.filter(([kind]) => kind === 'write').length, 2);
  await assert.rejects(fixture.api.selectWishlistDelivery(actors.creator, secondary), /Sign in/);
  assert.equal(fixture.calls.filter(([kind]) => kind === 'write').length, 2);
});

test('A5-WISHLIST-ADDRESS-03 preserves the existing complete default and rejects malformed or foreign rows', async () => {
  const fixture = service();
  fixture.state.preference = async () => ({ data: null, error: null });
  assert.equal((await fixture.api.readWishlistDelivery(actors.creator)).selectedId, primary);
  for (const data of [null, [address(primary, actors.unrelatedBuyer)]]) {
    fixture.state.saved = async () => ({ data, error: null });
    await assert.rejects(fixture.api.readWishlistDelivery(actors.creator), /Could not load/);
  }
  fixture.state.saved = async () => {
    fixture.state.auth = actors.unrelatedBuyer;
    return { data: [address(primary)], error: null };
  };
  await assert.rejects(fixture.api.readWishlistDelivery(actors.creator), /Sign in/);
});

test('A5-WISHLIST-ADDRESS-04 exposes no address to a new viewer and ignores old owner callbacks', async () => {
  const fixture = screen();
  const current = await fixture.ready();
  assert.equal(fixture.choice(current), primary);
  const old = fixture.settings(current);
  fixture.props.owner = false;
  fixture.props.viewerId = actors.unrelatedBuyer;
  const foreign = fixture.render();
  assert.equal(fixture.choice(foreign), undefined);
  assert.equal(fixture.settings(foreign), undefined);
  old.onChange(secondary);
  assert(!fixture.calls.some(([kind]) => kind === 'save'));
});

test('A5-WISHLIST-ADDRESS-05 locks repeated selections and waits for a fresh read before new wishes use the address', async () => {
  const fixture = screen();
  const current = await fixture.ready();
  let finishSave, finishRead;
  fixture.state.save = () => new Promise(resolve => { finishSave = resolve; });
  fixture.state.read = () => new Promise(resolve => { finishRead = resolve; });
  const actions = fixture.settings(current);
  actions.onChange(secondary);
  actions.onChange(secondary);
  assert.deepEqual(fixture.calls.filter(([kind]) => kind === 'save'), [['save', actors.creator, secondary]]);
  assert.equal(fixture.choice(fixture.render()), undefined);
  finishSave();
  await flush();
  assert.equal(fixture.choice(fixture.render()), undefined);
  finishRead(delivery(secondary));
  await flush();
  assert.equal(fixture.choice(fixture.render()), secondary);
});

test('A5-WISHLIST-ADDRESS-06 keeps the add-address handoff scoped and uses managed save notices', async () => {
  const fixture = screen();
  fixture.copy.set(settingsKey + ':copy_added_address_unselected', 'Synthetic localized add notice');
  fixture.copy.set(sharedKey + ':copy_save_address_failed', 'Synthetic localized save notice');
  fixture.copy.set(sharedKey + ':copy_saved_address', 'Synthetic localized address caption');
  fixture.state.save = async () => { throw Error('Synthetic unknown save outcome'); };
  const start = await fixture.ready();
  const settings = fixture.settings(start);
  const row = component(fixture.settingsTree(settings), 'SavedAddressRow');
  assert.equal(row.props.address.name, 'Synthetic localized address caption');
  settings.onChange(secondary);
  await flush();
  const failed = fixture.render();
  assert(texts(fixture.settingsTree(fixture.settings(failed))).includes('Synthetic localized save notice'));
  fixture.settings(failed).onAdd();
  const editor = component(fixture.render(), 'AddressesScreen');
  assert.equal(editor.props.accountOwner, actors.creator);
  editor.props.onAddressSaved(secondary);
  await flush();
  assert(texts(fixture.render()).includes('Synthetic localized add notice'));
});

test('A5-WISHLIST-ADDRESS-07 exposes only the three new presentation fields in the paired Account Studio registries', () => {
  const registries = [
    path.join(consumer, 'src/content/accountSurfaceCopy.json'),
    path.join(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'),
  ].map(file => JSON.parse(readFileSync(file, 'utf8')));
  const keys = [sharedKey, settingsKey];
  for (const key of keys) assert.deepEqual(registries[0].find(row => row.key === key), registries[1].find(row => row.key === key));
  const expected = [
    [sharedKey, 'copy_saved_address', 'Saved address', 'WishlistAddressSettings.tsx'],
    [sharedKey, 'copy_save_address_failed', 'Could not save this wishlist address.', 'WishlistAddressSettings.tsx'],
    [settingsKey, 'copy_added_address_unselected', 'Address added. Choose it below to use it for your wishlist.', 'ProfileWishesScreen.tsx'],
  ];
  for (const [key, id, fallback, file] of expected) {
    assert.deepEqual(registries[1].find(row => row.key === key).fields.find(field => field.id === id), { id, fallback });
    assert(source(file).includes(JSON.stringify(id)));
  }
});
