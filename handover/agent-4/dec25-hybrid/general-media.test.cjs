const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');

const migrations = path.resolve(process.env.WANTISS_QA_CONSUMER ?? process.cwd(), 'supabase/migrations');
const read = file => fs.readFileSync(path.join(migrations, file), 'utf8');
const privateSchema = 'wantiss_import_private';

test('real General gallery and photo-label migrations preserve exact media identities in an isolated catalog', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema ${privateSchema};
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('qc.actor',true),'')::uuid$$;
      create table ${privateSchema}.authority(business_id uuid, actor_id uuid, market_id uuid);
      create table ${privateSchema}.general_drafts(id uuid primary key,business_id uuid,status text,rights_confirmed boolean,
        photo_order uuid[],revision bigint,updated_at timestamptz);
      create table ${privateSchema}.general_catalogue(id uuid primary key,draft_id uuid,business_id uuid,status text,updated_at timestamptz);
      create table ${privateSchema}.general_media(id uuid primary key,draft_id uuid,state text,sha256 text,width integer,height integer);
      create table ${privateSchema}.general_catalogue_media(product_id uuid,media_id uuid,position integer,primary key(product_id,media_id));
      create function ${privateSchema}.general_member(business uuid, actor uuid) returns boolean language sql as
        $$select exists(select from ${privateSchema}.authority where business_id=business and actor_id=actor)$$;
      create function ${privateSchema}.account_allowed(actor uuid) returns boolean language sql as
        $$select exists(select from ${privateSchema}.authority where actor_id=actor)$$;
      create function ${privateSchema}.catalogue_visible(product uuid, market uuid, actor uuid) returns boolean language sql as
        $$select exists(select from ${privateSchema}.general_catalogue c join ${privateSchema}.authority a using(business_id)
                          where c.id=product and a.market_id=market and a.actor_id=actor)$$;
    `);
    const v1 = read('20261225085823_wantiss_general_reviewed_media_text_labels.sql');
    const adminReader = 'CREATE OR REPLACE FUNCTION public.wantiss_general_admin_translation_work';
    assert.equal(v1.split(adminReader).length, 2);
    await db.query(v1.split(adminReader)[0]);
    await db.query(read('20261225092511_wantiss_general_reviewed_photo_regions.sql'));
    await db.query(read('20261225083538_wantiss_general_published_gallery_prefix_compatibility.sql'));
    const [business, actor, market, wrongMarket, outsider] = [9001,9002,9003,9004,9005].map(id);
    await db.query(`insert into ${privateSchema}.authority values($1,$2,$3)`, [business, actor, market]);
    const buyer = await open();
    await buyer.query('set role authenticated');
    await buyer.query("select set_config('qc.actor',$1,false)", [actor]);
    const mediaReader = await open();
    await mediaReader.query('set role service_role');
    const labels = async (client, ids, session = actor, marketId = market) => (await client.query(
      'select wantiss_general_buyer_media_text_labels($1,$2,$3) as labels', [session, marketId, ids])).rows[0].labels;
    const originalHash = 'd'.repeat(64);
    const region = { x: 12, y: 20, w: 200, h: 120, tone: 'light', copy: { en: 'Sleeve', fr: 'Manche', ht: 'Manch', es: 'Manga' } };
    for (const [index, count] of [26, 36, 48].entries()) {
      const [product, draft] = [100 + index, 200 + index].map(id);
      const ids = Array.from({ length: count }, (_, position) => id(1000 + index * 50 + position));
      await db.query(`insert into ${privateSchema}.general_drafts values($1,$2,'published',true,$3,1,now())`, [draft, business, ids]);
      await db.query(`insert into ${privateSchema}.general_catalogue values($1,$2,$3,'published',now())`, [product, draft, business]);
      await db.query(`insert into ${privateSchema}.general_media select x,$1,'ready',$2,800,600 from unnest($3::uuid[]) x`, [draft, originalHash, ids]);
      await db.query(`insert into ${privateSchema}.general_catalogue_media select $1,media,position from unnest($2::uuid[]) with ordinality x(media,position)`, [product, ids]);
      const prefix = ids.slice(0, 24).reverse();
      const full = [...prefix, ...ids.slice(24)];
      const reorder = (revision, media) => buyer.query('select wantiss_general_order_media($1,$2,$3,$4) as revision', [business, draft, revision, media]);
      assert.deepEqual((await reorder(1, prefix)).rows, [{ revision: '2' }]);
      assert.deepEqual((await reorder(2, prefix)).rows, [{ revision: '2' }]);
      await assert.rejects(reorder(1, prefix), { code: '40001' });
      await assert.rejects(reorder(2, [outsider, ...prefix.slice(1)]), { code: '22023' });
      await assert.rejects(reorder(2, [prefix[1], ...prefix.slice(1)]), { code: '22023' });
      assert.deepEqual((await db.query(`select media_id from ${privateSchema}.general_catalogue_media where product_id=$1 order by position`, [product])).rows.map(row => row.media_id), full);

      const regions = [region, { ...region, x: 260, tone: 'dark' }];
      await db.query(`insert into ${privateSchema}.general_media_text_labels(product_id,media_id,source_sha256,kind,x,y,w,h,regions)
        values($1,$2,$3,'reviewed_regions',0,0,1,1,$4),($1,$5,$3,'supplier_china_stock',1,1,20,20,null)`,
        [product, ids[0], originalHash, JSON.stringify(regions), ids[1]]);
      const visible = await labels(mediaReader, ids);
      assert.deepEqual(visible[ids[0]], { version: 2, width: 800, height: 600, regions });
      assert.equal(visible[ids[1]].version, 1);
      await assert.rejects(labels(buyer, ids), { code: '42501' });
      assert.deepEqual(await labels(mediaReader, ids, outsider), {});
      assert.deepEqual(await labels(mediaReader, ids, actor, wrongMarket), {});
      await db.query(`update ${privateSchema}.general_media set sha256=$1 where id=$2`, ['e'.repeat(64), ids[0]]);
      assert.equal(Object.hasOwn(await labels(mediaReader, ids), ids[0]), false);
      await db.query(`update ${privateSchema}.general_drafts set rights_confirmed=false where id=$1`, [draft]);
      assert.deepEqual(await labels(mediaReader, ids), {});
      await assert.rejects(reorder(2, prefix), { code: '22023' });
    }
  });
});
