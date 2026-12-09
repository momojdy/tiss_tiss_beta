const assert = require('node:assert/strict');
const { execFile, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);

async function verifyAndroid({ serial, base, adminRepo, state, actor, scenario, report, redact }) {
  assert.match(serial, /^emulator-\d+$/);
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
  const flow = path.join(adminRepo, 'tests/native/admin-ecosystem-expo-go.yaml');
  const output = path.join(state, 'android-maestro');
  const adb = (...args) => execFileSync('adb', ['-s', serial, ...args], { encoding: 'utf8', timeout: 20000 }).trim();
  const local = 'tcp:5079';
  const remote = 'tcp:' + new URL(base).port;
  const mapping = () => adb('reverse', '--list').split('\n').map(row => row.split(/\s+/)).find(row => row[1] === local)?.[2];
  await scenario('Android staff signs in through isolated Auth and recovers from denied Finance', async () => {
    assert.equal(mapping(), undefined, 'The emulator loopback port is already mapped.');
    fs.mkdirSync(output, { mode: 0o700 });
    adb('reverse', local, remote);
    try {
      const resultPath = path.join(output, 'report.xml');
      await run('maestro', [
        '--device', serial, 'test', '--format', 'JUNIT', '--output', resultPath,
        '--debug-output', output, '--test-output-dir', output,
        '-e', 'STAFF_EMAIL=' + actor.email, '-e', 'STAFF_PASSWORD=' + actor.password, flow,
      ], { encoding: 'utf8', timeout: 480000, env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1' } });
      const junit = fs.readFileSync(resultPath, 'utf8');
      assert.match(junit, /<testcase\b/);
      assert.doesNotMatch(junit, /<(?:failure|error|skipped)\b/);
      report.adminAndroid = { flow: path.basename(flow), serial, classification: 'PASS' };
    } catch (error) {
      const resultPath = path.join(output, 'report.xml');
      const details = fs.existsSync(resultPath)
        ? fs.readFileSync(resultPath, 'utf8').match(/<failure\b[^>]*(?:\/>|>[\s\S]*?<\/failure>)/)?.[0] || error.message
        : [error.stdout, error.stderr].filter(Boolean).join('\n') || error.message;
      throw new Error(redact(details).slice(-5000));
    } finally {
      if (mapping() === remote) adb('reverse', '--remove', local);
    }
  });
}

module.exports = verifyAndroid;
