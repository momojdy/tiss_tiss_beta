const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname, '../../..'));
const migrations = [
  '20261102120000_business_feature_activation_rpcs.sql',
  '20261217101239_wantiss_product_import_phase1_foundation.sql',
  '20261217101409_wantiss_product_import_phase1_access_index.sql',
  '20261217103003_wantiss_general_import_phase2_admin.sql',
  '20261217103351_wantiss_general_import_phase2_status_gate.sql',
  '20261217104743_wantiss_product_import_phase3_jobs.sql',
];
const checks = [
  ['verify_general_import_phase2.sql', 'phase2_assertions_passed_and_rolled_back'],
  ['verify_general_import_roles.sql', 'phase2_real_role_assertions_passed'],
  ['verify_import_jobs.sql', 'phase3_assertions_passed_and_rolled_back'],
  ['verify_import_job_roles.sql', 'phase3_real_role_assertions_passed'],
];

test('General importer SQL exercises activation and private jobs without persistent rows', async t => {
  await isolatedPostgres(async db => {
    await db.query(readFileSync(path.join(__dirname, '../fixtures/general-import-boundary.sql'), 'utf8'));
    for (const migration of migrations) {
      try {
        await db.query(readFileSync(path.join(root, 'supabase/migrations', migration), 'utf8'));
      } catch (error) {
        throw new Error(migration, { cause: error });
      }
    }
    for (const [file, result] of checks) {
      await t.test(file, async () => {
        const sql = readFileSync(path.join(root, 'supabase/operations', file), 'utf8');
        try {
          const results = await db.query(sql);
          assert.equal(results.at(-1).rows[0][result], true);
        } catch (error) {
          await db.query('rollback');
          throw error;
        }
      });
    }
  });
});
