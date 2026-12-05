// Local-only launcher. No deployment, file writes, credentials or challenge logging.
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { createRequire } = require('node:module');
const path = require('node:path');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function launchEnv(base, challenge) {
  if (!UUID.test(challenge)) throw new Error('Enter the operator-issued verification UUID.');
  const env = { ...base, EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW: '1', EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PROOF: challenge };
  delete env.EXPO_NO_CLIENT_ENV_VARS;
  return env;
}
async function main() {
  const root = path.resolve(__dirname, '..');
  const projectRequire = createRequire(path.join(root, 'package.json'));
  const expo = projectRequire.resolve('expo/bin/cli');
  const prompt = createInterface({ input: stdin, output: stdout });
  let challenge;
  try { challenge = (await prompt.question('Enter your existing internal verification challenge: ')).trim(); }
  finally { prompt.close(); }
  const env = launchEnv(process.env, challenge);
  console.log('[Goodies internal launcher] Preview enabled; proof configured. Open the app using THIS Expo server QR code.');
  const child = spawn(process.execPath, [expo, 'start', '--clear', ...process.argv.slice(2)], { cwd: root, env, stdio: 'inherit' });
  child.on('error', () => { console.error('Unable to start the local Expo server.'); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}
module.exports = { launchEnv };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
