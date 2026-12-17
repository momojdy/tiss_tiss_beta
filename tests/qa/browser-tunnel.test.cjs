const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const net = require('node:net');
const { test } = require('node:test');
const rejectBrowserTunnel = require('../../scripts/reject-browser-tunnel.cjs');

test('a reset tunnel stays denied without crashing the local verification server', async t => {
  const server = http.createServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  let attempts = 0;
  server.on('connect', (_request, socket) => {
    rejectBrowserTunnel(socket);
    if (++attempts === 1) {
      // Reproduce the detached socket's read error independently of the kernel timing.
      socket.emit('error', Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }));
      assert.equal(socket.destroyed, true);
    }
  });

  async function connect() {
    const socket = net.createConnection({ host: '127.0.0.1', port: server.address().port });
    let response = '';
    socket.on('data', chunk => { response += chunk; });
    socket.on('connect', () => socket.write('CONNECT blocked.example:443 HTTP/1.1\r\nHost: blocked.example:443\r\n\r\n'));
    await once(socket, 'close');
    return response;
  }

  await connect();
  assert.match(await connect(), /^HTTP\/1\.1 403 Forbidden\r\n/);
  assert.equal(attempts, 2);
});
