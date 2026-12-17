const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const wallet = path.resolve(__dirname,'../../agent-1/dec17/wallet');
const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname,'../../..'));
const read = file => fs.readFileSync(file,'utf8');

test('Agent 1 canonical Wallet pagination and rollback on socket-only PostgreSQL', async () => {
  // Read the existing checked SQL here-documents without running provisioning shell.
  const sql = [...read(path.join(wallet,'test-cursor.sh')).matchAll(/<<'SQL'\n([\s\S]*?)\nSQL\n/g)].map(match => match[1]);
  assert.equal(sql.length,3,'Reconcile this adapter when Agent 1 changes the SQL sequence.');
  await isolatedPostgres(async db => {
    await db.query(sql[0]);
    for (const file of [
      path.join(wallet,'activity-fixture.sql'),
      path.join(root,'supabase/migrations/20261216121925_wallet_activity_read_filters.sql'),
      path.join(wallet,'wallet-activity-cursor.unversioned.sql'),
    ]) await db.query(read(file));
    await db.query(sql[1]);
    await db.query(read(path.join(wallet,'wallet-activity-cursor.rollback.sql')));
    await db.query(sql[2]);
  });
});
