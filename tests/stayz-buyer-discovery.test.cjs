const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, dirname, resolve } = require('node:path');
const ts = require('typescript');

const root = join(__dirname, '..');
const modules = new Map();
function load(file, mocks = {}) {
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} };
  modules.set(file, module);
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'exports', 'module', code)(name => {
    if (name in mocks) return mocks[name];
    return load(resolve(dirname(file), name + '.ts'));
  }, module.exports, module);
  return module.exports;
}

const { readStayzDiscovery } = load(join(root, 'src/lib/homeStayzDiscovery.ts'));
const { createSupabaseApi } = load(join(root, 'src/screens/Stayz/stayzSupabaseApi.ts'));
const marketId = '30000000-0000-4000-8000-000000000001';
const otherMarket = '30000000-0000-4000-8000-000000000002';
const sourceId = '20000000-0000-4000-8000-000000000010';
const contextRevision = 'a'.repeat(64);
const sourceRevision = 'b'.repeat(64);
const serverTime = '2026-12-06T16:11:00.000Z';
const validUntil = '2026-12-06T16:11:05.000Z';
const ref = { feature: 'stayz', kind: 'property', sourceId };
const entry = {
  type: 'listing', entryId: JSON.stringify(['stayz', 'property', sourceId]),
  listing: {
    ref, sourceRevision, title: 'Garden House', categoryIds: [], media: [], availability: 'scheduleRequired',
    marketIds: [marketId], sourceUpdatedAt: serverTime, observedAt: serverTime, validUntil,
    target: { type: 'listing', ref },
  },
};

function transport(overrides = {}) {
  const calls = [];
  return {
    calls,
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === 'wantiss_discovery_context_v1') {
        return { error: null, data: { v: 1, marketId, contextRevision, serverTime, validUntil } };
      }
      return { error: null, data: {
        v: 1, contextRevision, serverTime, validUntil, next: null, entries: [entry], ...overrides,
      } };
    },
  };
}
const signal = () => new AbortController().signal;

test('buyer requests distinguish undated Home, search and exact listing resolution', async () => {
  const t = transport();
  const home = await readStayzDiscovery(t.rpc, { marketId, surface: 'discover' }, signal());
  assert.equal(home.entries[0].listing.availability, 'scheduleRequired');
  assert.equal(t.calls[1].args.p_query, null);
  await readStayzDiscovery(t.rpc, { marketId, surface: 'search', query: 'garden' }, signal());
  assert.equal(t.calls[3].args.p_query, 'garden');
  const route = { id: sourceId, sourceRevision, contextRevision };
  await readStayzDiscovery(t.rpc, { marketId, surface: 'search' }, signal(), route);
  assert.equal(t.calls[5].args.p_listing, sourceId);
  assert.equal(t.calls[5].args.p_source_revision, sourceRevision);
});

test('buyer rejects cross-market, stale and substituted listing authority', async () => {
  const t = transport({ entries: [{ ...entry, listing: { ...entry.listing, marketIds: [otherMarket] } }] });
  await assert.rejects(readStayzDiscovery(t.rpc, { marketId, surface: 'discover' }, signal()), /INVALID_RESPONSE/);
  const stale = transport({ validUntil: serverTime });
  await assert.rejects(readStayzDiscovery(stale.rpc, { marketId, surface: 'discover' }, signal()), /EXPIRED/);
  const route = { id: sourceId, sourceRevision: 'c'.repeat(64), contextRevision };
  await assert.rejects(readStayzDiscovery(transport().rpc, { marketId, surface: 'discover' }, signal(), route), /UNAVAILABLE/);
  await assert.rejects(readStayzDiscovery(transport().rpc, { marketId, surface: 'discover' }, signal(),
    { ...route, contextRevision: 'd'.repeat(64) }), /CONTEXT_CHANGED/);
});

test('the property checks the selected booking mode and dates through the existing Stayz availability RPC', async () => {
  const calls = [];
  const api = createSupabaseApi({ rpc: async (name, args) => {
    calls.push({ name, args });
    return { data: [sourceId], error: null };
  } });
  const result = await api.checkAvailability(sourceId, { mode: 'overnight', start: '2026-12-11', end: '2026-12-13' });
  assert.equal(result, false);
  assert.deepEqual(calls, [{
    name: 'stayz_unavailable_listings',
    args: { p_mode: 'overnight', p_start: '2026-12-11', p_end: '2026-12-13' },
  }]);
});

test('verified Stayz entries can use Home For You while the Goodies source is closed', () => {
  const element = (type, props) => ({ type, props });
  const { HomeFeed } = load(join(root, 'src/screens/Main/home/HomeFeed.tsx'), {
    react: {},
    'react/jsx-runtime': { jsx: element, jsxs: element, Fragment: 'Fragment' },
    '../../../lib/HomeStateSurface': { HomeStateSurface: 'HomeStateSurface' },
    '../../../lib/homeStatePresentation': { selectHomeVisualState: () => 'unavailable' },
    './HomeContentContext': { useHome: () => ({ copy: {} }) },
  });
  const resource = { channel: 'forYou', status: 'unavailable', error: { code: 'UNAVAILABLE' } };
  const card = { type: 'StayzCard', props: {} };
  const closed = HomeFeed({ channel: 'forYou', resource });
  const withStayz = HomeFeed({ channel: 'forYou', resource, additionalResults: card });
  assert.equal(closed.props.state, 'unavailable');
  assert.equal(withStayz.props.state, 'ready');
  assert.equal(withStayz.props.children, card);
});

test('measured Stayz covers and source USD base rates decode without an availability claim', async () => {
  const { stayzCoverUrl, stayzNightlyPrice } = load(join(root, 'src/lib/homeStayzDiscovery.ts'));
  const cover = {
    id: '90000000-0000-4000-8000-000000000001', type: 'image', width: 640, height: 480,
    thumbnailUrl: 'https://ycbirmgppwavorwudlrv.supabase.co/storage/v1/object/public/listing-photos/'
      + '20000000-0000-4000-8000-000000000011/' + sourceId + '/photos/cover.jpg',
    version: 'source-v1', access: 'public',
  };
  const price = {
    kind: 'exact', unit: 'night', indicative: true, observedAt: serverTime,
    amount: { currency: 'USD', minor: '11530', exponent: 2 },
  };
  const valid = { ...entry, listing: { ...entry.listing, price, media: [cover] } };
  const page = await readStayzDiscovery(transport({ entries: [valid] }).rpc, { marketId, surface: 'discover' }, signal());
  assert.equal(stayzNightlyPrice(page.entries[0].listing.price), 'USD 115.30');
  assert.equal(stayzCoverUrl(page.entries[0]), cover.thumbnailUrl + '?wantiss_v=source-v1');
  assert.equal(page.entries[0].listing.availability, 'scheduleRequired');

  const swapped = { ...cover, thumbnailUrl: cover.thumbnailUrl.replace(sourceId, otherMarket) };
  const wrongObject = { ...entry, listing: { ...entry.listing, media: [swapped] } };
  await assert.rejects(readStayzDiscovery(transport({ entries: [wrongObject] }).rpc, { marketId, surface: 'discover' }, signal()), /INVALID_RESPONSE/);
  const wrongRate = { ...entry, listing: { ...entry.listing, price: { ...price, unit: 'day' } } };
  await assert.rejects(readStayzDiscovery(transport({ entries: [wrongRate] }).rpc, { marketId, surface: 'discover' }, signal()), /INVALID_RESPONSE/);
});
