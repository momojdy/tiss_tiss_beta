// Runs only inside the ephemeral cluster created by run.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const games = ['rps', 'oddEven', 'kwos', 'titato', 'bout', 'korido', 'gol', 'ricochet'];
const migrations = path.join(__dirname, '../../supabase/migrations');
const migration = fs.readFileSync(
  path.join(migrations, '20270101011100_frenzies_practice_operations.sql'),
  'utf8',
);
const rollback = fs.readFileSync(path.join(__dirname, 'rollback-operations.sql'), 'utf8');
const support = fs.readFileSync(path.join(__dirname, 'support.sql'), 'utf8');
const schemas = { korido: 'rivaj', gol: 'golgol', ricochet: 'lagoon' };
const quit = (game) => (schemas[game] ? 'resign' : 'leave');

async function rpc(db, user, game, cmd = 'sync', match = null) {
  const params = [user, game, cmd, match ? 1 : 0, match?.id, match?.rev ?? match?.ply ?? 0];
  const result = await db.query('select simulated($1,$2,$3,$4,$5,$6) as snapshot', params);
  return result.rows[0].snapshot;
}

async function checkAdmission(db, game) {
  const [a, b, waiting, visitor] = Array.from({ length: 4 }, () => crypto.randomUUID());
  await rpc(db, a, game, 'pair');
  const joined = await rpc(db, b, game, 'pair');
  const queued = await rpc(db, waiting, game, 'pair');
  assert.equal(queued.game.phase, 'waiting');
  await db.query('update frenzies_ops.admission set paused=true where game=$1', [game]);
  for (const cmd of ['computer', 'pair']) {
    await assert.rejects(rpc(db, visitor, game, cmd), { code: 'PFR01' });
    const blocked = await rpc(db, visitor, game);
    assert.equal(blocked.balance, 1000);
    assert.ok(!blocked.game);
  }
  assert.equal((await rpc(db, a, game, quit(game), joined.game)).balance, 900);
  assert.equal((await rpc(db, b, game)).balance, 1100);
  assert.equal((await rpc(db, waiting, game, 'cancel', queued.game)).balance, 1000);
  for (const [user, net] of [
    [a, -100],
    [b, 100],
  ]) {
    const result = await db.query(support, [joined.game.id, user]);
    assert.equal(result.rows[0].expected_net, net);
  }
  assert.equal((await db.query(support, [joined.game.id, visitor])).rowCount, 0);
  await db.query('update frenzies_ops.admission set paused=false where game=$1', [game]);
  const reopened = await rpc(db, visitor, game, 'pair');
  assert.equal(reopened.balance, 900);
  assert.equal((await rpc(db, visitor, game, 'cancel', reopened.game)).balance, 1000);
}

async function load(pool) {
  const samples = {};
  const timed = async (op, ...args) => {
    const start = performance.now();
    const result = await rpc(pool, ...args);
    (samples[op] ??= []).push(performance.now() - start);
    return result;
  };
  const people = games.flatMap((game) =>
    Array.from({ length: 32 }, () => ({ game, user: crypto.randomUUID() })),
  );
  const matches = new Map();
  await Promise.all(
    people.map(async (p) => {
      const { game, balance } = await timed('entry', p.user, p.game, 'pair');
      assert.equal(balance, 900);
      const seats = matches.get(game.id) ?? [];
      seats.push(p);
      matches.set(game.id, seats);
    }),
  );
  assert.equal(matches.size, 128);
  for (let i = 0; i < 4; i++) {
    await Promise.all(
      people.map(async (p) => {
        const { game, balance } = await timed('poll', p.user, p.game);
        assert.equal(balance, 900);
        assert.ok(matches.get(game.id).includes(p));
        assert.ok(!game.bot && game.phase !== 'waiting');
        p.match = game;
      }),
    );
  }
  await Promise.all(
    [...matches.values()].map(async (seats) => {
      assert.equal(seats.length, 2);
      const [a, b] = seats;
      assert.equal(a.game, b.game);
      assert.notEqual(a.match.side, b.match.side);
      const lost = await timed('settle', a.user, a.game, quit(a.game), a.match);
      assert.equal(lost.balance, 900);
      assert.equal(lost.game.phase, 'finished');
      const won = await timed('receipt', b.user, b.game);
      assert.equal(won.balance, 1100);
      assert.equal(won.game.winner, b.match.side);
    }),
  );
  for (const [operation, values] of Object.entries(samples)) {
    values.sort((a, b) => a - b);
    const percentile = (fraction) => values[Math.ceil(fraction * values.length) - 1].toFixed(1);
    console.log(
      operation,
      values.length,
      'p50',
      percentile(0.5),
      'p95',
      percentile(0.95),
      'p99',
      percentile(0.99),
      'ms including pool wait',
    );
  }
}

async function voteLoad(pool) {
  // Reuse only the fictional tournament tables in the disposable cluster.
  const players = Array.from({ length: 32 }, (_, i) => i + 1);
  const start = performance.now();
  await Promise.all(
    games.map(async (game) => {
      const {
        rows: [cup],
      } = await pool.query("select id from cups where game=$1 and price=100 and phase='filling'", [
        game,
      ]);
      await Promise.all(players.map((p) => pool.query('select register($1,$2)', [cup.id, p])));
      await pool.query("update cups set phase='scheduled',scheduled='2027-01-05Z' where id=$1", [
        cup.id,
      ]);
      await Promise.all(
        players.map((p) =>
          pool.query('update entrants set online=true where cup=$1 and player=$2', [cup.id, p]),
        ),
      );
      await pool.query("select open_vote($1,'2027-01-04Z','UTC')", [cup.id]);
      await Promise.all(
        [...players, ...players].map((p) =>
          pool.query("select approve($1,1,$2,'2027-01-04 00:01Z')", [cup.id, p]),
        ),
      );
      const {
        rows: [result],
      } = await pool.query(
        'select phase,(select count(*)::int from votes where cup=$1) as n from cups where id=$1',
        [cup.id],
      );
      assert.deepEqual(result, { phase: 'playing', n: 32 });
    }),
  );
  console.log(
    'PASS 256 simulated presence changes, 512 vote deliveries, 256 unique votes in',
    Math.round(performance.now() - start),
    'ms',
  );
}

async function operations(pool) {
  await pool.query(migration);
  for (const role of ['anon', 'authenticated']) {
    const access = await pool.query(
      "select has_schema_privilege($1,'frenzies_ops','usage') allowed",
      [role],
    );
    assert.equal(access.rows[0].allowed, false);
  }
  for (const g of games) await checkAdmission(pool, g);
  console.log('PASS pause, drain, cancellation, resume and rejected entry balances in eight games');
  await load(pool);
  await voteLoad(pool);
  const pending = [];
  for (const g of games) {
    const id = crypto.randomUUID();
    const { game } = await rpc(pool, id, g, 'pair');
    const table = schemas[g] ? schemas[g] + '.games' : 'practice_arena.matches';
    await pool.query(
      'update ' + table + " set deadline=clock_timestamp()-interval '1 minute' where id=$1",
      [game.id],
    );
    pending.push({ id, g, match: game.id });
  }
  const { rows } = await pool.query('select * from frenzies_ops.health');
  assert.equal(rows.length, 8);
  for (const row of rows) {
    assert.equal(Number(row.overdue), 1);
    assert.ok(Number(row.estimated_queue_age_seconds) >= 120);
    assert.ok(Number(row.oldest_overdue_seconds) >= 60);
  }
  const monitor = fs.readFileSync(
    path.join(migrations, '20270101011200_frenzies_practice_monitor.sql'),
    'utf8',
  );
  const fixture = fs.readFileSync(path.join(__dirname, 'monitor-test.sql'), 'utf8');
  await pool.query(
    'begin; set local plpgsql.check_asserts=on;\n' +
      fixture.replace('-- MONITOR FUNCTION', () =>
        monitor.replace(/^select cron.schedule.*$/m, ''),
      ) +
      '\nrollback;',
  );
  console.log(
    'PASS monitor permissions, retention, overdue games, paused jobs, failures and recovery',
  );
  return pending;
}

async function restore(config, pending) {
  // Copy only the isolated database after draining all its connections.
  const admin = new Client({ ...config, database: 'template1' });
  await admin.connect();
  try {
    await admin.query('create database snapshot template postgres');
    await admin.query('create database restored template snapshot');
  } finally {
    await admin.end();
  }
  const db = new Client({ ...config, database: 'restored' });
  await db.connect();
  try {
    for (const { g, id, match } of pending) {
      const table = schemas[g] ? schemas[g] + '.players' : 'practice_arena.users';
      const before = await db.query('select balance from ' + table + ' where uid=$1', [id]);
      assert.equal(Number(before.rows[0].balance), 900);
      assert.ok(match);
    }
    for (let i = 0; i < 2; i++) {
      for (const schema of ['practice_arena', ...Object.values(schemas)])
        await db.query('select ' + schema + '.sweep()');
      for (const { g, id, match } of pending) {
        // Check persisted cancellation before sync can itself advance the match.
        const table = schemas[g] ? schemas[g] + '.games' : 'practice_arena.matches';
        const stored = await db.query('select phase from ' + table + ' where id=$1', [match]);
        assert.equal(stored.rows[0].phase, 'cancelled', g);
        const result = await rpc(db, id, g);
        assert.equal(result.balance, 1000, g);
        if (result.game) {
          assert.equal(result.game.id, match);
          assert.equal(result.game.phase, 'cancelled');
        }
      }
    }
    const health = await db.query('select * from frenzies_ops.health');
    assert.ok(
      health.rows.every(
        (row) => Number(row.overdue) + Number(row.waiting) + Number(row.playing) === 0,
      ),
    );
    await db.query("update frenzies_ops.admission set paused=true where game='rps'");
    await assert.rejects(db.query(rollback), /Resolve the admission pause/);
    await db.query("update frenzies_ops.admission set paused=false where game='rps'");
    await db.query(rollback);
    assert.equal(
      (await db.query("select to_regnamespace('frenzies_ops')")).rows[0].to_regnamespace,
      null,
    );
    await db.query(migration);
    for (const { g, id } of pending) assert.equal((await rpc(db, id, g)).balance, 1000);
    console.log(
      'PASS local database snapshot, restore, overdue detection, repeat sweeps, refunds, rollback and reinstall',
    );
  } finally {
    await db.end();
  }
}
module.exports = { operations, restore };
