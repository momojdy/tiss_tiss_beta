const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../src/features/frenzies/practiceSession.ts'), 'utf8');
const api = {};
new Function('exports', ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(api);
const flush = () => new Promise(resolve => setImmediate(resolve));

async function setup(timeout) {
  const requests = [], accepted = [], failures = [], locks = [];
  const session = api.createSession((cmd, previous, value, signal) =>
    new Promise((resolve, reject) => requests.push({ cmd, previous, value, signal, resolve, reject })),
    'sync', {
      accept: value => accepted.push(value),
      fail: error => failures.push(error),
      lock: busy => locks.push(busy),
    }, timeout);
  session.foreground(true);
  await session.send('pair');
  assert.equal(requests.length, 1);
  requests[0].resolve(1);
  await flush();
  return { session, requests, accepted, failures, locks };
}

test('clock uses server duration and half the round trip without device wall time', () => {
  assert.equal(api.serverEnd(100, 500, { seconds: 25 }), 25300);
  assert.equal(api.serverEnd(100, 500, {
    deadline: '2027-01-01T10:00:15Z', server: '2027-01-01T10:00:00Z',
  }), 15300);
  assert.equal(api.serverEnd(100, 500, {}), 500);
});

test('a move preempts polling and ignores a second tap and a late read', async () => {
  const { session, requests, accepted, failures } = await setup();
  const read = session.send('sync');
  const move = session.send('pick', 3);
  await session.send('pick', 1);
  await session.send('sync');
  assert.equal(requests.length, 3);
  assert.equal(requests[1].signal.aborted, true);
  assert.equal(requests[2].value, 3);
  requests[2].resolve(2);
  requests[1].resolve(1);
  await Promise.all([read, move]);
  assert.deepEqual(accepted, [1, 2]);
  assert.deepEqual(failures, []);
});

test('an ambiguous stake debit blocks writes until the server snapshot recovers', async () => {
  const { session, requests, failures, locks } = await setup(25);
  await session.send('pair', 100);
  assert.equal(requests[1].signal.aborted, true);
  assert.deepEqual(failures, ['connection']);
  assert.equal(locks.at(-1), false);
  await session.send('pair', 100);
  const sync = session.send('sync');
  requests[2].resolve(2);
  await sync;
  requests[1].resolve(1);
  const play = session.send('pick', 2);
  assert.equal(requests[3].previous, 2);
  assert.deepEqual(requests.map(r => r.cmd), ['sync', 'pair', 'sync', 'pick']);
  requests[3].resolve(3);
  await play;
});

test('resume discards background reads and waits for the new revision', async () => {
  const { session, requests, accepted } = await setup();
  const read = session.send('sync');
  session.foreground(false);
  await session.send('sync');
  session.foreground(true);
  await session.send('shoot');
  requests[1].resolve(2);
  requests[2].resolve(3);
  await read;
  await flush();
  assert.deepEqual(accepted, [1, 3]);
  assert.equal(requests.length, 3);
});

test('resume during a shot syncs after submission without repeating it', async () => {
  const { session, requests, locks } = await setup();
  const move = session.send('shoot');
  session.foreground(false);
  session.foreground(true);
  requests[1].resolve(2);
  await move;
  assert.equal(locks.at(-1), true);
  await session.send('shoot');
  assert.deepEqual(requests.map(r => r.cmd), ['sync', 'shoot', 'sync']);
  assert.equal(requests[2].previous, 2);
  requests[2].resolve(3);
  await flush();
  assert.equal(locks.at(-1), false);
});

test('leaving a match ignores late responses and prevents further requests', async () => {
  const { session, requests, accepted, failures } = await setup();
  const submit = session.send('pick', 1);
  session.close();
  requests[1].resolve(2);
  await submit;
  session.foreground(true);
  await session.send('pair');
  assert.equal(requests.length, 2);
  assert.deepEqual(accepted, [1]);
  assert.deepEqual(failures, []);
});

test('paused entry surfaces unavailable and retry only reads the current balance', async () => {
  const { session, requests, failures, accepted } = await setup();
  const start = session.send('pair', 100);
  requests[1].reject({ code: 'PFR01' });
  await start;
  assert.deepEqual(failures, ['unavailable']);
  await session.send('pair', 100);
  const retry = session.send('sync');
  requests[2].resolve(1);
  await retry;
  assert.deepEqual(requests.map(r => r.cmd), ['sync', 'pair', 'sync']);
  assert.deepEqual(accepted, [1, 1]);
});
