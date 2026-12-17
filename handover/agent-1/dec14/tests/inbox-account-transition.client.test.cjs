const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = process.env.WANTISS_CONSUMER_ROOT;
const ts = require(path.join(root, 'node_modules/typescript'));

function load(relativePath, imports = {}) {
  const source = readFileSync(path.join(root, relativePath), 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', result.outputText)(module, module.exports, id => {
    assert.ok(id in imports, 'Unexpected module ' + id);
    return imports[id];
  });
  return module.exports;
}

const paging = load('src/shared/inbox/unread.ts');
const firstPage = Array.from({ length: 250 }, (_, i) => ({
  conversation_id: String(i + 1).padStart(4, '0'), unread_count: 2,
}));

function reader(transition) {
  let active = 'account-one';
  const owners = [];
  const supabase = {
    auth: {
      async getSession() {
        return { data: { session: active ? { user: { id: active } } : null }, error: null };
      },
    },
    rpc(name, { p_expected_owner: expectedOwner }) {
      assert.equal(name, 'wantiss_unread_message_counts');
      owners.push(expectedOwner);
      const index = owners.length;
      const builder = {
        order() { return builder; },
        limit() { return builder; },
        gt(column, cursor) {
          assert.equal(column, 'conversation_id');
          assert.equal(cursor, '0250');
          return builder;
        },
        then(resolve) {
          const error = expectedOwner !== active ? new Error('Inbox session changed') : null;
          const data = index === 1 ? firstPage : [{ conversation_id: '0251', unread_count: 5 }];
          active = transition(index, active);
          resolve({ data: error ? null : data, error });
        },
      };
      return builder;
    },
  };
  return {
    owners,
    ...load('src/services/inboxReadState.ts', { '../lib/supabase': { supabase }, '../shared/inbox/unread': paging }),
  };
}

test('every page carries the original account and an intervening account switch rejects the whole load', async () => {
  const client = reader((page, active) => page === 1 ? 'account-two' : active);
  await assert.rejects(client.loadMessageUnreadCounts(), /Inbox session changed/);
  assert.deepEqual(client.owners, ['account-one', 'account-one']);
});

test('expiry or sign-out after a valid final page still discards the owner result', async () => {
  const client = reader((page, active) => page === 2 ? null : active);
  await assert.rejects(client.loadMessageUnreadCounts(), /Inbox session unavailable/);
  assert.deepEqual(client.owners, ['account-one', 'account-one']);
});

test('the active account receives all ordered pages', async () => {
  const client = reader((_page, active) => active);
  const counts = await client.loadMessageUnreadCounts();
  assert.equal(counts.size, 251);
  assert.equal(counts.get('0251'), 5);
  assert.deepEqual(client.owners, ['account-one', 'account-one']);
});
