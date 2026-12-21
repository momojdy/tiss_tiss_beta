const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { createRequire } = require('node:module');
const fixtures = require('../dec21/manifests/goodies-builder-fixtures.json');

const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const fileName = path.join(root, 'src/features/Goodies/builders/engine.tsx');
const compiled = ts.transpileModule(readFileSync(fileName, 'utf8'), {
  fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function fixtureConfig(record) {
  return {
    id: record.id, name: record.product, type: record.kind, base: record.price,
    enabled: record.variant !== 'disabled',
    sizes: [
      { id: 'regular', name: 'Regular', add: 0, avail: record.variant !== 'size unavailable' },
      { id: 'large', name: 'Large', add: 2.25, avail: true },
    ],
    groups: [{
      id: 'extras', name: 'Extras', kind: 'many', min: 1, max: 2, inc: 1,
      items: [
        { id: 'first', name: record.option, price: 0.75, avail: record.variant !== 'ingredient unavailable' },
        { id: 'second', name: 'Herb garnish', price: 1.35, avail: true },
      ],
    }],
  };
}

function setup() {
  const stores = Object.fromEntries(fixtures.map(record => [record.id,
    { id: record.id, n: record.shop, businessId: `merchant-${record.id}`, open: true }]));
  const account = { accountId: 'synthetic-buyer-a' };
  const rows = fixtures.map(record =>
    ({ business_id: `merchant-${record.id}`, enabled: record.variant !== 'disabled', config: fixtureConfig(record) }));
  const transport = { reply: async () => ({ data: rows.filter(row => row.enabled) }) };
  const effects = [];
  const opened = [];
  const jsx = (type, props) => ({ type, props });
  const module = { exports: {} };
  const stubs = {
    '../content': { label: (_key, fallback) => fallback },
    '../store': { STB: stores, S: account, emit() {}, hooks: {}, toast: value => effects.push(value),
      push: (...args) => opened.push(args), money: value => String(value) },
    '../../../lib/supabase': { supabase: { from(table) {
      assert.equal(table, 'goodies_builder_configs');
      return { select() { return this; }, in(field, ids) {
        assert.equal(field, 'business_id');
        assert.deepEqual(ids, fixtures.map(row => `merchant-${row.id}`));
        return this;
      }, eq(field, value) {
        assert.deepEqual([field, value], ['enabled', true]);
        return transport.reply();
      } };
    } } },
    '../../../lib/wantissCms': { fetchPublishedWantissContent: async () => ({ assets: [] }) },
    '@react-native-async-storage/async-storage': { getItem: async () => null, setItem: async () => {} },
    react: {}, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Pressable: 'Pressable' },
    '../components/ui': { useTheme: () => ({}), T: 'Text', Tile: 'Tile' },
  };
  new Function('require', 'exports', 'module', compiled)(specifier => {
    assert.ok(Object.hasOwn(stubs, specifier), `Unexpected dependency: ${specifier}`);
    return stubs[specifier];
  }, module.exports, module);
  return { engine: module.exports, account, stores, transport, rows, effects, opened };
}

test('Goodies Builder enforces current merchant, size, ingredient and price state across twelve records', async t => {
  const { engine, stores, effects, opened } = setup();
  await engine.loadBuilders();
  for (const record of fixtures) {
    await t.test(`${record.id} ${record.variant} ${record.kind}`, () => {
      const draft = { sid: record.id, size: 'regular', sel: { extras: ['first'] } };
      if (record.variant === 'disabled') {
        assert.equal(engine.byoOn(record.id), false);
        assert.deepEqual(engine.byoRows(record.id, ''), []);
        assert.equal(engine.bGet(record.id, record.id), undefined);
        engine.byoOpen(record.id, record.id);
        assert.match(effects.at(-1), /not available right now/);
        return;
      }

      assert.equal(engine.byoOn(record.id), true);
      const [row] = engine.byoRows(record.id, '');
      const button = row.type(row.props);
      assert.equal(button.type, 'Pressable');
      assert.equal(button.props.disabled, false);
      button.props.onPress();
      assert.deepEqual(opened.at(-1), ['byo', `${record.id}|${record.id}`]);
      const config = engine.bGet(record.id, record.id);
      const result = engine.bCheck(config, draft);
      if (record.variant === 'size unavailable') {
        assert.equal(result.ok, false);
        assert.match(result.conf.join(' '), /no longer available/);
        draft.size = 'large';
      } else if (record.variant === 'ingredient unavailable') {
        assert.equal(result.ok, false);
        assert.match(result.conf.join(' '), /unavailable/);
        draft.sel.extras = ['second'];
      } else {
        draft.sel.extras.push('second');
      }
      assert.equal(engine.bCheck(config, draft).ok, true);
      const surcharge = { available: 1.35, 'size unavailable': 2.25, 'ingredient unavailable': 0 }[record.variant];
      const line = engine.bLine(config, draft, 2);
      assert.equal(Math.round(line.p * 100), Math.round((record.price + surcharge) * 100));
      assert.equal(line.q, 2);
      assert.equal(engine.lineBad(line), '');
      config.base += 1;
      assert.match(engine.lineBad(line), /new price/);
      stores[record.id].open = false;
      assert.equal(row.type(row.props).props.disabled, true);
      assert.match(engine.lineBad(line), /closed/);
    });
  }
});

test('Goodies Builder clears stale configurations on failure and drops an old account reply', async () => {
  const { engine, transport, account, rows } = setup();
  await engine.loadBuilders();
  assert.equal(engine.byoOn(fixtures[0].id), true);
  transport.reply = async () => ({ error: new Error('Synthetic stale transport') });
  await engine.loadBuilders();
  assert.equal(engine.byoOn(fixtures[0].id), false);
  assert.match(engine.BYO.error, /Could not load custom products/);
  let release;
  transport.reply = () => new Promise(resolve => { release = resolve; });
  const old = engine.loadBuilders();
  await new Promise(setImmediate);
  account.accountId = 'synthetic-buyer-b';
  transport.reply = async () => ({ data: [] });
  await engine.loadBuilders();
  release({ data: rows });
  await old;
  for (const record of fixtures) assert.equal(engine.byoOn(record.id), false);
});
