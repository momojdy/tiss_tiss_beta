const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = process.env.WANTISS_CONSUMER_ROOT;
const ts = require(path.join(root, 'node_modules/typescript'));
const source = readFileSync(path.join(root, 'src/services/walletActivity.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const fixedDate = '2026-12-11T12:34:56.123456Z';
const make = (id, category = 'money', createdAt = fixedDate) => ({
  id: String(id), activity_category: category, money_amount: '9.93', created_at: createdAt,
});

function harness(pages, sessionIds = ['buyer','buyer']) {
  const calls = [];
  let sessionIndex = 0;
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports, Date, Error,
    require(name) {
      assert.equal(name, '../lib/supabase');
      return { supabase: {
        auth: { getSession: async () => ({
          data: { session: { user: { id: sessionIds[sessionIndex++] } } }, error: null,
        }) },
        rpc(name, args) {
          assert.equal(name, 'get_my_wallet_activity_page');
          const response = pages[calls.length] ?? [];
          calls.push({ args });
          const pending = Promise.resolve(Array.isArray(response)
            ? { data: response, error: null } : { data: null, error: response });
          pending.abortSignal = signal => {
            calls.at(-1).signal = signal;
            return pending;
          };
          return pending;
        },
      }};
    },
  });
  return { calls, load: module.exports.loadWalletActivity };
}

test('loads multiple pages with the exact cursor, one owner and unchanged financial fields', async () => {
  const first = [12,11,10,9,8,7].map(n => make(n)).concat(make(6,'points'));
  const second = [make(6), make(5)];
  const client = harness([first,second]);
  const cancellation = new AbortController();
  const all = await client.load({ cutoff: 0, signal: cancellation.signal });
  assert.equal(all.length, 9);
  assert.equal(all[0].money_amount, '9.93');
  assert.equal(all[6].activity_category, 'points');
  assert.equal(all[7].activity_category, 'money');
  assert.equal(client.calls[1].args.p_before_created_at, fixedDate);
  assert.equal(client.calls[1].args.p_before_id, '6');
  assert.equal(client.calls[1].args.p_before_category, 'points');
  assert.equal(client.calls[1].args.p_expected_owner, 'buyer');
  assert.equal(client.calls[1].signal, cancellation.signal);
});
test('window stops lookups while preserving the requested category', async () => {
  const client = harness([[make(8), make(7,'money','2026-11-09T00:00:00Z'), ...[6,5,4,3,2].map(n=>make(n))]]);
  const all = await client.load({ cutoff: Date.parse('2026-12-01'), filter: 'transfers' });
  assert.equal(all.length, 1);
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].args.p_filter, 'transfers');
});
test('a changed account rejects the entire previous snapshot', async () => {
  const client = harness([[make(1)]], ['buyer','other']);
  await assert.rejects(client.load({ cutoff: 0 }), /session changed/);
});
test('an aborted screen makes no requests', async () => {
  const client = harness([]);
  const cancellation = new AbortController();
  cancellation.abort();
  await assert.rejects(client.load({ cutoff: 0, signal: cancellation.signal }), { name: 'AbortError' });
  assert.equal(client.calls.length, 0);
});
test('a duplicated page fails safely and a remote failure does not return an empty ledger', async () => {
  const first = [7,6,5,4,3,2,1].map(n => make(n));
  await assert.rejects(harness([first,first]).load({ cutoff: 0 }), /did not advance/);
  await assert.rejects(harness([new Error('RPC unavailable')]).load({ cutoff: 0 }), /RPC unavailable/);
});
test('the caller limit remains 500 and no extra request is made', async () => {
  const pages = Array.from({length: 72}, (_, i) => Array.from({length: 7}, (_, j) => make(504-i*7-j)));
  const client = harness(pages);
  assert.equal((await client.load({ cutoff: 0 })).length, 500);
  assert.equal(client.calls.length, 72);
});
