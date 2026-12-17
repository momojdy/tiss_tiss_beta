const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const source = readFileSync(path.join(__dirname, '../src/lib/profileActivityBackend.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function fixture(user) {
  const calls = [];
  const sdk = {
    auth: { getSession: async () => ({ data: { session: { user: { id: user }, access_token: 'synthetic-draft-token' } } }) },
    rpc(name) {
      calls.push(name);
      return {
        setHeader(key, value) { calls.push([key, value]); return this; },
        async abortSignal() {
          return { data: [
            { id: 'owned', media_path: 'creator/synthetic.png' },
            { id: 'foreign-path', media_path: 'different/synthetic.png' },
          ] };
        },
      };
    },
    storage: { from: () => ({ createSignedUrls: async paths => { calls.push(paths); return { data: [] }; } }) },
  };
  const module = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(module, module.exports, name =>
    name === './supabase' ? { supabase: sdk } : {});
  return { calls, load: module.exports.listProfileWorkDrafts };
}

test('draft read carries the current owner token and asks Storage only for that owner’s paths', async () => {
  const { calls, load } = fixture('creator');
  await load(new AbortController().signal, 'creator');
  assert.deepEqual(calls, [
    'wantiss_work_drafts_list',
    ['Authorization', 'Bearer synthetic-draft-token'],
    ['creator/synthetic.png'],
  ]);
});

test('a changed owner or cancelled read is rejected before loading drafts', async () => {
  const changed = fixture('different');
  await assert.rejects(changed.load(new AbortController().signal, 'creator'), /session unavailable/);
  assert.deepEqual(changed.calls, []);
  const cancelled = fixture('creator');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(cancelled.load(controller.signal, 'creator'), /session unavailable/);
  assert.deepEqual(cancelled.calls, []);
});
