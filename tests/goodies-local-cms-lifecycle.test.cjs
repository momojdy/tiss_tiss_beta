const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const start = require('../scripts/goodies-local-cms.cjs');

test('stopping an npm-style CMS launcher closes its child process stdout', { timeout: 10000 }, async t => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'wantiss-cms-stop-'));
  const launcher = path.join(state, 'deno-fixture');
  const childPid = path.join(state, 'child.pid');
  t.after(() => {
    try { process.kill(Number(fs.readFileSync(childPid, 'utf8')), 'SIGKILL'); } catch {}
    fs.rmSync(state, { recursive: true, force: true });
  });

  const nested = [
    "require('node:fs').writeFileSync(" + JSON.stringify(childPid) + ", String(process.pid));",
    "console.log('GOODIES_LOCAL_EDGE_PORT:54321');",
    'setInterval(() => {}, 1000);',
  ].join('\n');
  fs.writeFileSync(launcher, [
    '#!' + process.execPath,
    "require('node:child_process').spawnSync(process.execPath, ['-e', " + JSON.stringify(nested) + "], { stdio: 'inherit' });",
    '',
  ].join('\n'), { mode: 0o700 });

  const runtime = await start({ denoBin: launcher, state, env: process.env,
    base: 'http://127.0.0.1:1', serviceKey: 'local-fixture' });
  assert.equal(runtime.port, 54321);
  await runtime.stop();
  await runtime.stop();
});
