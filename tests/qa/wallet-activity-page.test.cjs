const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../../src/lib/walletActivityPage.ts'), 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const owner = 'synthetic-wallet-owner';
const cursorRpc = 'get_my_wallet_activity_page';
const offsetRpc = 'get_my_wallet_activity';
const rows = Array.from({ length: 7 }, (_, index) => ({
  id: String(7 - index), activity_category: 'money', created_at: '2026-12-17T01:02:03.123456Z',
}));

function harness(respond) {
  const calls = [];
  let currentOwner = owner;
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { user: { id: currentOwner } } } }) },
    rpc(name, args) {
      calls.push({ name, args });
      return respond(name, args);
    },
  };
  const loaded = { exports: {} };
  new Function('require', 'exports', code)(id => {
    assert.equal(id, './supabase');
    return { supabase };
  }, loaded.exports);
  return { calls, read: loaded.exports.readWalletActivityPage, switchAccount() { currentOwner = 'other-owner'; } };
}

test('Wallet paging binds the account, filter and lossless cursor to its next request', async () => {
  const h = harness((_name, args) => ({ data: args.p_before_id ? [] : rows }));
  const first = await h.read(owner, 'transfers', null);
  assert.deepEqual(first.rows, rows);
  assert.deepEqual(h.calls[0].args, {
    p_expected_owner: owner, p_filter: 'transfers', p_before_created_at: null,
    p_before_id: null, p_before_category: null,
  });
  assert.equal((await h.read(owner, 'transfers', first.next)).next, null);
  assert.deepEqual(h.calls[1], { name: cursorRpc, args: {
    p_expected_owner: owner, p_filter: 'transfers', p_before_created_at: rows.at(-1).created_at,
    p_before_id: '1', p_before_category: 'money',
  } });
});

test('A missing cursor routine falls back once to the real legacy offset endpoint', async () => {
  const h = harness((name, args) => name === cursorRpc ? { error: { code: 'PGRST202' } }
    : { data: args.p_offset === 0 ? rows : [] });
  const first = await h.read(owner, 'points', null);
  assert.deepEqual(first.next, { offset: 7 });
  assert.equal((await h.read(owner, 'points', first.next)).next, null);
  assert.deepEqual(h.calls.slice(1), [0, 7].map(offset => ({
    name: offsetRpc, args: { p_filter: 'points', p_limit: 7, p_offset: offset },
  })));
});

test('Permission and mid-list routine errors never switch to the legacy endpoint', async () => {
  for (const [position, code] of [[null, '42501'], [{ cursor: rows.at(-1) }, 'PGRST202']]) {
    const failure = { code };
    const h = harness(() => ({ error: failure }));
    await assert.rejects(h.read(owner, 'all', position), error => error === failure);
    assert.deepEqual(h.calls.map(call => call.name), [cursorRpc]);
  }
});

test('A changing account prevents both delayed results and a legacy fallback from exposing a previous page', async () => {
  for (const result of [{ data: rows }, { error: { code: 'PGRST202' } }]) {
    let release;
    const h = harness(() => new Promise(resolve => { release = resolve; }));
    const first = h.read(owner, 'all', null);
    await new Promise(setImmediate);
    h.switchAccount();
    release(result);
    await assert.rejects(first, /Wallet session changed/);
    await assert.rejects(h.read(owner, 'all', null), /Wallet session changed/);
    assert.deepEqual(h.calls.map(call => call.name), [cursorRpc]);
  }
});

test('Konsoliss ledger titles identify the feature exactly once without relabeling other services', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../../src/lib/walletActivityTitle.ts'), 'utf8');
  const exported = {};
  new Function('exports', ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(exported);
  const label = exported.walletActivityTitle;
  assert.equal(label('Konsoliss','Storage'),'Konsoliss · Storage');
  assert.equal(label('konsoliss','Konsoliss warehouse service refund'),'Konsoliss warehouse service refund');
  assert.equal(label('other','Storage'),'Storage');
});
