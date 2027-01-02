// Local PostgreSQL only. Model two equally informed strategies, never contact player accounts.
const { PGlite } = require('@electric-sql/pglite'),
  fs = require('fs');
(async () => {
  let db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create schema auth;create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub')::uuid$$;",
  );
  await db.exec(`
    create table public.profiles(id uuid, profile_nickname text, avatar_url text);
    create table public.frenzies_player_stats(user_id uuid, lifetime_points bigint, total_games_won int, total_games_played int, updated_at timestamptz);
  `);
  // Use the same versioned physics as practice, including later rule changes.
  const dir = 'supabase/migrations/';
  for (const name of fs.readdirSync(dir).sort()) {
    if (name < '20261231093000' || !/korido|gol_|ricochet|frenzies_|kwos|bout_power/.test(name)) continue;
    const sql = fs.readFileSync(dir + name, 'utf8').replace(/^select cron.schedule.*$/gm, '');
    await db.exec(sql);
  }
  for (const mode of ['accurate', 'casual', 'nearest']) {
    const totals = { first: 0, second: 0, last: 0, doubles: 0 };
    let seed = Number(process.env.BOUT_SEED || 24491);
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let n = 0; n < Number(process.env.BOUT_TRIALS || 300); n++) {
      let first = 1 + (n % 2),
        side = first,
        board = [
          [65, 315],
          [150, 315],
          [235, 315],
          [65, 85],
          [150, 85],
          [235, 85],
        ];
      for (let round = 1; round <= 12; round++) {
        let choices = [];
        board.forEach((p, i) => {
          if (p && Math.floor(i / 3) + 1 === side)
            board.forEach((q, j) => {
              if (q && Math.floor(j / 3) + 1 !== side) choices.push([i + 1, q[0] - p[0], q[1] - p[1]]);
            });
        });
        if (mode === 'nearest') {
          const distance = ([, x, y]) => x * x + y * y;
          const min = Math.min(...choices.map(distance));
          choices = choices.filter((shot) => distance(shot) === min);
        }
        const [p, x, y] = choices[Math.floor(random() * choices.length)],
          angle = Math.atan2(y, x) + (random() - 0.5) * (mode === 'accurate' ? 0 : mode === 'nearest' ? 0.12 : 0.32),
          v = mode === 'accurate' ? 100 : mode === 'nearest' ? 80 + random() * 20 : 70 + random() * 30;
        const res = await db.query(
          "select to_jsonb(practice_arena.flick(jsonb_populate_record(null::practice_arena.matches,$1),$2,$3,$4)) - 'replay' as g",
          [
            JSON.stringify({ round, board, turn: side, history: [] }),
            p,
            Math.round(Math.cos(angle) * v),
            Math.round(Math.sin(angle) * v),
          ],
        );
        const g = res.rows[0].g;
        board = g.board;
        if (round === 12) totals.last++;
        if (g.winner) {
          totals[g.winner === first ? 'first' : 'second']++;
          if (g.reason === 'both') totals.doubles++;
          break;
        }
        side = 3 - side;
      }
    }
    if (totals.first + totals.second !== Number(process.env.BOUT_TRIALS || 300))
      throw Error('Unresolved match');
    console.log(mode, totals);
  }
  await db.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
