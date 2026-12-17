/* Loopback fixture. No mail or provider activity. */
const assert = require('node:assert/strict');
const http = require('node:http');
const server = http.createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname;
  response.setHeader('Content-Type', 'application/json');
  if (request.method !== 'POST' || path !== '/auth/v1/recover') {
    response.writeHead(404).end('{"message":"Unconfigured isolated route"}');
    return;
  }
  try {
    let payload = '';
    for await (const chunk of request) {
      payload += chunk;
      assert.ok(payload.length <= 8192);
    }
    assert.equal(JSON.parse(payload).email, 'buyer@example.test');
    response.end('{}');
    console.log('POST /auth/v1/recover accepted for the synthetic fixture');
  } catch {
    response.writeHead(400).end('{"message":"Expected the synthetic fixture address"}');
  }
});
server.listen(5079, '127.0.0.1', () => console.log('Native Auth fixture listening on loopback'));
