// Requires PostgreSQL 17 binaries on PATH and the pg driver. Never connects to a configured app database.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { Pool } = require('pg');

async function verify(pool) {
  const query = (sql, args) => pool.query(sql, args);
  const rows = async (sql, args) => (await query(sql, args)).rows;
  const one = async (sql, args) => Object.values((await rows(sql, args))[0])[0];
  await query(fs.readFileSync(path.join(__dirname, 'fixture.sql'), 'utf8'));
  // Hold the first transaction open until PostgreSQL reports the contender is blocked.
  async function race(first, second) {
    const a = await pool.connect(),
      b = await pool.connect();
    try {
      await a.query('begin');
      const left = await a.query(first);
      const right = b.query(second);
      let blocked = false;
      for (let i = 0; i < 100 && !blocked; i++)
        blocked = await one('select $1 = any(pg_blocking_pids($2))', [a.processID, b.processID]);
      await a.query('commit');
      const result = await right;
      assert.ok(blocked, 'expected actual lock contention');
      return [left, result].map((r) => Object.values(r.rows[0])[0]);
    } finally {
      await a.query('rollback');
      a.release();
      b.release();
    }
  }
  const balance = (id) => one('select balance from accounts where id=$1', [id]);
  await query("select reserve_offer(1,91,10000,'2027-01-01Z')");
  await assert.rejects(query("select reserve_offer(2,91,100,'2027-01-01Z')"), { code: '23514' });
  assert.equal(await one('select count(*)::int from offers'), 1);
  assert.equal(await one("select respond(1,null,'2027-01-07 23:59:59Z')"), 'open');
  assert.deepEqual(
    await race("select respond(1,null,'2027-01-08Z')", "select respond(1,92,'2027-01-08Z')"),
    ['expired', 'expired'],
  );
  assert.equal(await balance(91), 10000);
  assert.equal(await balance(92), 10000);
  await query(
    "select reserve_offer(2,92,500,'2027-01-01Z'), reserve_offer(3,93,10000,'2027-01-01Z')",
  );
  assert.equal(await one("select respond(2,93,'2027-01-02Z')"), 'insufficient');
  await race("select respond(2,91,'2027-01-07Z')", "select respond(2,null,'2027-01-08Z')");
  assert.equal(await one('select rival from offers where id=2'), 91);
  await race("select respond(3,94,'2027-01-02Z')", "select respond(3,95,'2027-01-02Z')");
  assert.equal(await balance(94), 0);
  assert.equal(await balance(95), 10000);
  assert.equal(await one('select sum(fee)::int from offers'), 0);
  await race('select complete_offer(2,91)', 'select complete_offer(2,91)');
  assert.equal(await balance(91), 10400);
  assert.equal(await one('select fee from offers where id=2'), 100);
  await query(
    "select reserve_offer(4,96,10000,'2027-01-01Z'), reserve_offer(5,97,10000,'2027-01-01Z')",
  );
  assert.deepEqual(
    await race("select respond(4,98,'2027-01-02Z')", "select respond(5,98,'2027-01-02Z')"),
    ['accepted', 'insufficient'],
  );
  assert.equal(await balance(98), 0);
  await query("select respond(5,null,'2027-01-08Z')");
  assert.equal(await balance(97), 10000);
  console.log('PASS expiry, concurrent acceptance, insufficient balance and rollback');

  for (const game of ['rps', 'korido', 'ricochet', 'oddEven', 'gol', 'bout', 'kwos', 'titato']) {
    const id = await one('insert into cups(game,price) values ($1,100) returning id', [game]);
    const tier = await one('insert into cups(game,price) values ($1,500) returning id', [game]);
    await Promise.all([
      query('select register($1,p) from generate_series(1,31) p', [id]),
      query('select register($1,1)', [tier]),
    ]);
    assert.equal(await one('select scheduled from cups where id=$1', [id]), null);
    assert.equal(await one('select register($1,1)', [id]), false);
    assert.deepEqual(
      await race('select register(' + id + ',32)', 'select register(' + id + ',33)'),
      [true, false],
    );
    assert.equal(await balance(33), 10000);
    assert.deepEqual(
      (await rows('select seats from cups where game=$1 order by id', [game])).map((x) => x.seats),
      [32, 1, 0],
    );
    await query("update cups set phase='scheduled',scheduled='2027-01-04Z' where id=$1", [id]);
    const start = (time) => one("select open_vote($1,$2,'UTC')", [id, time]);
    assert.equal(await start('2027-01-01Z'), null);
    await query('update entrants set online=true where cup=$1', [id]);
    assert.equal(await start('2027-01-01Z'), 1);
    await query("select approve($1,1,p,'2027-01-01 00:01Z') from generate_series(1,31)p", [id]);
    for (const p of [1, 33]) await query("select approve($1,1,$2,'2027-01-01 00:02Z')", [id, p]);
    await query("select approve($1,1,32,'2027-01-01 00:05Z')", [id]);
    assert.equal(await one('select count(*)::int from votes where cup=$1', [id]), 31);
    assert.equal(await start('2027-01-01 00:06Z'), 2);
    assert.equal(await start('2027-01-01 00:12Z'), null);
    assert.equal(await start('2027-01-02Z'), 3);
    await query("select approve($1,3,p,'2027-01-02 00:01Z') from generate_series(1,32)p", [id]);
    assert.equal(await one('select phase from cups where id=$1', [id]), 'playing');
    for (let r = 1; r <= 5; r++) {
      await query('select draw_round($1,$2)', [id, r]);
      const pairs = await rows('select * from fixtures where cup=$1 and round_no=$2', [id, r]);
      assert.equal(pairs.length, 32 / 2 ** r);
      assert.equal(new Set(pairs.flatMap((f) => [f.a, f.b])).size, pairs.length * 2);
      if (r === 1) {
        await assert.rejects(query('select draw_round($1,2)', [id]), /incomplete/);
        await query('select draw_round($1,1)', [id]);
      }
      for (const f of pairs) {
        if (r === 1 && f.slot === 0) {
          const before = await balance(f.a);
          await query('select attendance($1,1,0,false,false)', [id]);
          assert.equal(
            await one('select winner from fixtures where cup=$1 and round_no=1 and slot=0', [id]),
            null,
          );
          await query('select attendance($1,1,0,false,true)', [id]);
          assert.equal(
            await one('select winner from fixtures where cup=$1 and round_no=1 and slot=0', [id]),
            f.b,
          );
          assert.equal(await balance(f.a), before);
          continue;
        }
        // Inject a synthetic result, independently of the pairing.
        const winner = f.a;
        const submit = 'select record_win(' + [id, r, f.slot, winner].join(',') + ')';
        if (r === 5) {
          const before = await balance(winner);
          await race(submit, submit);
          assert.equal((await balance(winner)) - before, 2880);
        } else await query(submit);
      }
    }
    assert.equal(await one('select count(winner)::int from fixtures where cup=$1', [id]), 31);
    assert.equal(await one('select fee from cups where id=$1', [id]), 320);
    console.log('PASS', game, '32 entrants, 31 results, one champion and one payout');
  }
  const total = await one(`select (select sum(balance) from accounts) +
    (select sum(fee + case when status='accepted' then stake*2 else 0 end) from offers) +
    (select sum(fee + case when phase='finished' then 0 else seats*price end) from cups)`);
  assert.equal(Number(total), 1000000);
  console.log('PASS all synthetic units reconciled');
  // Exercise repository practice RPCs separately from the fictional cups.
  await query(`create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as
      $$select current_setting('request.jwt.claim.sub')::uuid$$;
    create table public.profiles(id uuid,profile_nickname text,avatar_url text);
    create table public.frenzies_player_stats(user_id uuid, lifetime_points bigint,
      total_games_won int, total_games_played int, updated_at timestamptz);`);
  const migrations = path.resolve(__dirname, '../../supabase/migrations');
  for (const file of fs.readdirSync(migrations).sort()) {
    if (
      file < '20261231093000' ||
      file > '20270101011000_frenzies_phase_one.sql' ||
      !/korido|gol_|ricochet|frenzies_|kwos|bout_power/.test(file)
    )
      continue;
    await query(
      fs
        .readFileSync(path.join(migrations, file), 'utf8')
        .replace(/^select cron.schedule.*$/gm, ''),
    );
  }
  await query(
    fs.readFileSync(path.resolve(__dirname, '../../supabase/tests/frenzies_recovery.sql'), 'utf8'),
  );
  await query(`create function simulated(u uuid,k text,action text,token int,mid uuid,rev int) returns jsonb
    language plpgsql as $$
    begin
      perform set_config('request.jwt.claim.sub',u::text,true);
      return case k
        when 'korido' then public.korido_demo(action,token,mid,rev,100)
        when 'gol' then public.gol_practice(action,token,mid,rev,100)
        when 'ricochet' then public.ricochet_demo(action,token,mid,rev,'100')
        else public.frenzies_practice(k,action,token,mid,rev,'100')
      end;
    end $$`);
  for (const game of ['rps', 'korido', 'ricochet', 'oddEven', 'gol', 'bout', 'kwos', 'titato']) {
    const a = crypto.randomUUID(),
      b = crypto.randomUUID();
    const start = (u) => `select simulated('${u}','${game}','pair',0,null,null)`;
    const [first, duplicate] = await race(start(a), start(a));
    assert.equal(first.balance, 900);
    assert.equal(duplicate.balance, 900);
    assert.equal(duplicate.game.id, first.game.id);
    const second = await one(start(b));
    assert.equal(second.game.id, first.game.id);
    const quit = ['korido', 'gol', 'ricochet'].includes(game) ? 'resign' : 'leave';
    const mid = second.game.id;
    const leave = `select simulated('${a}','${game}','${quit}',1,'${mid}',${second.game.rev ?? second.game.ply ?? 0})`;
    const results = await race(leave, leave);
    for (const result of results) {
      assert.equal(result.balance, 900);
      assert.equal(result.game.phase, 'finished');
    }
    const settled = await one("select simulated($1,$2,'sync',1,$3,0)", [b, game, mid]);
    assert.equal(settled.balance, 1100);
    assert.equal(settled.game.winner, settled.game.side);
    console.log('PASS practice RPC contention', game);
  }
}

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frenzies-'));
  const data = path.join(dir, 'db');
  let started = false;
  try {
    execFileSync('initdb', [
      '-D',
      data,
      '-U',
      'review',
      '-A',
      'trust',
      '--no-locale',
      '-E',
      'UTF8',
    ]);
    execFileSync('pg_ctl', [
      '-D',
      data,
      '-l',
      path.join(dir, 'log'),
      '-o',
      "-c listen_addresses='' -k " + dir + ' -p 5449',
      '-w',
      'start',
    ]);
    started = true;
    const config = {
      host: dir,
      port: 5449,
      database: 'postgres',
      user: 'review',
      ssl: false,
      statement_timeout: 5000,
    };
    const pool = new Pool(config);
    const drill = process.argv.includes('--operations') ? require('./operations.cjs') : null;
    let pending;
    try {
      await verify(pool);
      if (drill) pending = await drill.operations(pool);
    } finally {
      await pool.end();
    }
    if (drill) await drill.restore(config, pending);
  } finally {
    if (started) execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
