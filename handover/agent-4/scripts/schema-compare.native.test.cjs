const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const agent1 = path.resolve(__dirname, '../../agent-1');
const catalog = path.join(agent1, 'delivery3/baseline/catalog.sql');
const permissions = path.join(agent1, 'baseline-gate/baseline/effective-permissions.sql');
const comparator = path.join(agent1, 'baseline-gate/baseline/compare-snapshots.py');

test('Socket-only schema restore preserves effective permissions and detects drift', async () => {
  await isolatedPostgres(async db => {
    const state = mkdtempSync(path.join(tmpdir(), 'wantiss-schema-compare-'));
    try {
      await db.query(`
        create role anon;
        create role authenticated;
        create role service_role bypassrls;
        create role authenticator noinherit login;
        grant anon,authenticated,service_role to authenticator;
      `);
      await db.query('create database snapshot_source');
      await db.query('create database snapshot_restore');
      const bin = process.env.WANTISS_PG_CLIENT_BIN || process.env.WANTISS_NATIVE_PG_BIN;
      const env = { ...process.env,
        PGHOST: db.connectionParameters.host, PGPORT: String(db.connectionParameters.port), PGUSER: 'postgres' };
      assert.ok(env.PGHOST.startsWith('/'), 'The snapshot must use the socket-only disposable server');
      const pg = (command, args, input) => execFileSync(path.join(bin, command), args, {
        env, input, encoding: 'utf8', timeout: 15000,
      });
      const sql = (database, input) => pg('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', database], input).trim();
      for (const database of ['snapshot_source', 'snapshot_restore']) {
        sql(database, `
          create schema auth;
          create table auth.users(id uuid primary key);
          create schema storage;
          create table storage.buckets(id text primary key,name text,public boolean,
            file_size_limit integer,allowed_mime_types text[]);
          insert into storage.buckets values('fixture-images','fixture-images',false,100,array['image/png']);
          create schema supabase_migrations;
          create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
          insert into supabase_migrations.schema_migrations values('20000101000000','synthetic',array['select 1']);
        `);
      }
      sql('snapshot_source', `
        create schema private;
        create table public.fixture_cases(id bigint primary key, title text);
        alter table public.fixture_cases enable row level security;
        create policy fixture_reader on public.fixture_cases for select to authenticated using (title is not null);
        grant select on public.fixture_cases to authenticated;
        create function private.fixture_hook() returns trigger language plpgsql as $$begin return new;end$$;
        create trigger fixture_auth_hook after insert on auth.users for each row execute function private.fixture_hook();
        insert into public.fixture_cases values(1,'synthetic row excluded by schema-only backup');
      `);

      const dump = path.join(state, 'schema.dump');
      pg('pg_dump', ['-d', 'snapshot_source', '--schema-only', '--format=custom', '--schema=public', '--schema=private', '-f', dump]);
      const toc = pg('pg_restore', ['-l', dump]);
      assert.doesNotMatch(toc, /TABLE DATA|SEQUENCE SET/);
      assert.equal(toc.split('\n').filter(line => /^\d+; \d+ \d+ SCHEMA - public /.test(line)).length, 1);
      const restoreList = path.join(state, 'restore.list');
      writeFileSync(restoreList, toc.replace(/^(\d+; \d+ \d+ SCHEMA - public .*)$/m, ';$1'));
      pg('pg_restore', ['-d', 'snapshot_restore', '--exit-on-error', '--single-transaction', '-L', restoreList, dump]);
      sql('snapshot_restore', 'create trigger fixture_auth_hook after insert on auth.users for each row execute function private.fixture_hook()');
      assert.equal(sql('snapshot_restore', 'select count(*) from public.fixture_cases'), '0');

      const snapshot = (database, name) => {
        const directory = path.join(state, name);
        mkdirSync(directory);
        writeFileSync(path.join(directory, 'application-and-platform-catalog.json'), sql(database, readFileSync(catalog)));
        writeFileSync(path.join(directory, 'effective-permissions.json'), sql(database, readFileSync(permissions)));
        return directory;
      };
      const source = snapshot('snapshot_source', 'reference');
      const compare = other => spawnSync('python3', [comparator, source, other, '--expect-tables', '1', '--expect-routines', '1'],
        { encoding: 'utf8', timeout: 15000 });
      const clean = compare(snapshot('snapshot_restore', 'restored'));
      assert.equal(clean.status, 0, clean.stderr || clean.stdout);
      assert.equal(JSON.parse(clean.stdout).compared_sections, 18);
      sql('snapshot_restore', `
        grant select(title) on public.fixture_cases to anon;
        alter policy fixture_reader on public.fixture_cases using (true);
      `);
      const drift = compare(snapshot('snapshot_restore', 'drifted'));
      assert.equal(drift.status, 1, drift.stderr || drift.stdout);
      const { differences } = JSON.parse(drift.stdout);
      assert.ok(differences.some(row => row.section === 'permissions.column_overrides' && row.status === 'extra'));
      assert.ok(differences.some(row => row.section === 'catalog.policies' && row.status === 'changed'));
      console.log('PASS: schema-only restore matches 18 sections with zero rows; comparator rejects grant and policy drift.');
    } finally {
      rmSync(state, { recursive: true, force: true });
    }
  });
});
