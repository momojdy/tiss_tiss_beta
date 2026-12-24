const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

const children = [];
const executable = { auth: 'auth', rest: 'postgrest' };
const pinned = {
  auth: 'f2aa147268461f74784ddc8b2240aa446ee71ceb9633bac41c30e7b852a860aa',
  rest: 'e62299f98f67938f754291340b2fc07b69685546e6017b455ef3e776daef45ee',
};
const bind = async server => {
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  return server.address().port;
};

async function service(kind, settings, socket, state, env) {
  assert.equal(os.arch(), 'x64');
  const binary = path.join(process.env.WANTISS_EVENING_SERVICES, executable[kind]);
  const { createHash } = require('node:crypto');
  assert.equal(createHash('sha256').update(fs.readFileSync(binary)).digest('hex'), pinned[kind]);
  const reservation = http.createServer();
  const port = await bind(reservation);
  await new Promise(resolve => reservation.close(resolve));
  const config = Object.fromEntries(Object.entries(settings).map(([key, value]) =>
    [key, String(value).replace('/run/goodies-db', socket)]));
  Object.assign(config, kind === 'auth'
    ? { GOTRUE_API_HOST: '127.0.0.1', GOTRUE_API_PORT: String(port) }
    : { PGRST_SERVER_HOST: '127.0.0.1', PGRST_SERVER_PORT: String(port) });
  const file = fs.openSync(path.join(state, kind + '.log'), 'w', 0o600);
  let child;
  try {
    child = spawn(binary, [], { cwd: state, env: { ...env, ...config }, stdio: ['ignore', file, file] });
  } finally {
    fs.closeSync(file);
  }
  children.push(child);
  await once(child, 'spawn');
  return { child, port };
}

async function ready(target, endpoint) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (target.child) assert.equal(target.child.exitCode, null, 'Local service exited during startup');
    try {
      const response = await fetch('http://127.0.0.1:' + target.port + endpoint, { signal: AbortSignal.timeout(300) });
      await response.arrayBuffer();
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Local readiness timed out for ' + endpoint);
}

async function transport(auth, rest) {
  const server = http.createServer((incoming, outgoing) => {
    const prefix = incoming.url.match(/^\/(?:auth|rest)\/v1(?=\/)/)?.[0];
    if (!prefix) return outgoing.writeHead(404).end();
    const target = prefix === '/auth/v1' ? auth : rest;
    const request = http.request({
      hostname: '127.0.0.1', port: target.port, method: incoming.method, path: incoming.url.slice(prefix.length),
      headers: { ...incoming.headers, connection: 'close' },
    }, response => {
      outgoing.writeHead(response.statusCode, response.headers);
      response.pipe(outgoing);
    });
    request.on('error', () => outgoing.writeHead(502).end());
    incoming.pipe(request);
  });
  return { server, port: await bind(server) };
}

async function finish() {
  await Promise.all(children.map(async child => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    try { await exited; } finally { clearTimeout(timer); }
  }));
}

module.exports = { service, transport, ready, finish };
