const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const root = path.resolve(process.env.WANTISS_QA_CONSUMER ?? process.cwd());
const migration = name => fs.readFileSync(path.join(root, 'supabase/migrations', name), 'utf8');
const original = '20261219134007_wantiss_general_localized_option_display.sql';
const update = '20261225004834_wantiss_general_fit_district_option_display.sql';

const samples = [
  ['冰蓝', 'XXL', ['Ice Blue', 'Ble glas', 'Bleu glacier', 'Azul hielo', '冰蓝']],
  ['23426 Pink', 'M', ['23426 · Pink Sports Shorts', 'Chòt espò 23426 · Woz', 'Short de sport 23426 · Rose', 'Pantalón deportivo 23426 · Rosa', '运动短裤 23426 · 粉色']],
  ['Black + Yellow [Short Sleeves + Shorts]', 'L', ['Black + Yellow [Short Sleeves + Shorts]', 'Nwa + Jòn · Mayo manch kout + chòt', 'Noir + Jaune · Haut à manches courtes + short', 'Negro + Amarillo · Camiseta de manga corta + pantalón corto', '黑色 + 黄色 · 短袖上衣+短裤']],
];

test('General display migration preserves variant identities, role restrictions and replay across five locales', async () => {
  await isolatedPostgres(async db => {
    await db.query(`
      create role anon; create role authenticated; create role service_role;
      create schema wantiss_import_private;
      create table synthetic_skus(id integer, price_minor integer, stock integer, options jsonb);
    `);
    const previous = migration(original);
    const restOfCatalogue = 'create function wantiss_import_private.general_sku_display(';
    assert.equal(previous.split(restOfCatalogue).length, 2);
    await db.query(previous.split(restOfCatalogue)[0]);
    for (const [index, [color, size]] of samples.entries()) {
      await db.query('insert into synthetic_skus values($1,$2,$3,$4)',
        [index + 1, 1999 + index, 3 - index, JSON.stringify({ color, size })]);
    }
    const facts = async () => (await db.query('select * from synthetic_skus order by id')).rows;
    const sourceFacts = await facts();
    await db.query(migration(update));
    const localizations = 'wantiss_import_private.general_option_localizations';
    const beforeReplay = Number((await db.query(`select count(*) from ${localizations}`)).rows[0].count);
    await db.query(migration(update));
    assert.equal(Number((await db.query(`select count(*) from ${localizations}`)).rows[0].count), beforeReplay);
    for (const [index, locale] of ['en', 'ht', 'fr', 'es', 'zh-Hans'].entries()) {
      const result = await db.query(`select wantiss_import_private.general_option_display(options,$1) as display
        from synthetic_skus order by id`, [locale]);
      assert.deepEqual(result.rows.map(row => row.display), samples.map(([, size, expected]) => ({ color: expected[index], size })));
    }
    const unmapped = JSON.stringify({ color: 'Synthetic unmapped tone', size: 'Synthetic cut' });
    assert.deepEqual((await db.query('select wantiss_import_private.general_option_display($1,$2) as display',
      [unmapped, 'fr'])).rows[0].display, JSON.parse(unmapped));
    const grants = await db.query(`select rolname,
      has_table_privilege(rolname,$1,'SELECT') as reads,
      has_function_privilege(rolname,'wantiss_import_private.general_option_display(jsonb,text)','EXECUTE') as calls
      from pg_roles where rolname in ('anon','authenticated','service_role')`, [localizations]);
    assert.equal(grants.rows.length, 3);
    for (const row of grants.rows) assert.deepEqual([row.reads, row.calls], [false, false]);
    assert.equal((await db.query('select relrowsecurity from pg_class where oid=$1::regclass', [localizations])).rows[0].relrowsecurity, true);
    assert.deepEqual(await facts(), sourceFacts);
  });
});
