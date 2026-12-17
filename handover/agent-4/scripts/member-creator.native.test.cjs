const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');
const manifest = require('../manifests/member-creator-fixtures.json');

const root = path.resolve(process.env.WANTISS_CONSUMER_ROOT || path.join(__dirname,'../../..'));
const { creator, connectedBuyer, unrelatedBuyer } = manifest.actors;
const fixture = readFileSync(path.join(__dirname,'../fixtures/member-creator.sql'),'utf8');
const unavailable = { code:'22023',message:'Content unavailable' };
const migrations = [
  '20261214082200_wantiss_profile_connections.sql',
  '20261214124825_wantiss_private_wishlist_address.sql',
  '20261215113554_wantiss_server_profile_activity.sql',
  '20261215135500_wantiss_work_editor.sql',
  '20261215170000_wantiss_work_reaction_emojis.sql',
  '20261215174500_wantiss_content_discussion.sql',
  '20261215191500_wantiss_creator_work_insights.sql',
  '20261215191600_wantiss_contact_moment_video.sql',
  '20261215193000_wantiss_creator_analytics_ranges.sql',
  '20261215200000_wantiss_creator_drafts_and_privacy.sql',
  '20261215201500_wantiss_creator_analytics_series.sql',
  '20261215203000_wantiss_creator_work_views.sql',
];
async function value(db, statement, params = []) {
  return (await db.query(statement,params)).rows[0].result;
}
async function actor(open, user) {
  const db = await open();
  await db.query('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  return db;
}

test('Tracked member and Creator migrations retain scoped source and media access', async t => {
  await isolatedPostgres(async (db,open) => {
    await db.query(fixture);
    for (const name of migrations) {
      try {
        await db.query(readFileSync(path.join(root,'supabase/migrations',name),'utf8'));
      } catch (error) {
        throw Error(`${name} ${error.message}`, { cause:error });
      }
    }
    for (const [uid, name] of [[creator,'Synthetic Creator'],[connectedBuyer,'Synthetic Buyer'],[unrelatedBuyer,'Synthetic Visitor']]) {
      await db.query('insert into auth.users values($1)',[uid]);
      await db.query('insert into public.profiles(id,full_name,wantiss_number,membership_tier) values($1,$2,$3,\'founder\')',[uid,name,uid.slice(-12)]);
      await db.query('insert into public.user_profile_visibility(user_id,membership_visibility,discover_wantiss_id) values($1,\'private\',false)',[uid]);
    }
    const owner = await actor(open,creator), buyer = await actor(open,connectedBuyer), visitor = await actor(open,unrelatedBuyer);
    const action = (client, user, name) => client.query('select public.wantiss_connection_action($1,$2)',[user,name]);
    const list = (client,user) => value(client,"select public.wantiss_connections('person',$1) result",[user]);
    await t.test('connections hide private fields and private wishlist destinations stay owner-scoped', async () => {
      await action(buyer,creator,'request');
      await action(owner,connectedBuyer,'accept');
      assert.equal((await list(buyer,creator)).people[0].friendship,'friends');
      assert.equal((await list(buyer,creator)).people[0].wantiss_number,null);
      assert.equal((await list(buyer,creator)).people[0].membership_tier,null);
      assert.deepEqual((await list(visitor,creator)).people,[]);
      await db.query(`insert into public.user_addresses values($1,$2,'Synthetic address marker','Fixture city','HT','00000000')`,[id(521),creator]);
      await owner.query('update public.user_profile_visibility set wishlist_delivery_address_id=$1 where user_id=$2',[id(521),creator]);
      await assert.rejects(buyer.query('update public.user_profile_visibility set wishlist_delivery_address_id=$1 where user_id=$2',[id(521),connectedBuyer]),{code:'22023'});
      assert.equal((await buyer.query('select wishlist_delivery_address_id from public.user_profile_visibility where user_id=$1',[creator])).rowCount,0);
      assert.equal((await buyer.query('select * from public.user_addresses where id=$1',[id(521)])).rowCount,0);
    });

    const save = (client,item,request,expected,isPrivate,publish) => value(client,
      "select public.wantiss_save_unpublished_work($1,$2,$3,$4,null,$5,false,'auto',null,false,$6) result",
      [item[0],request,expected,item[1],isPrivate,publish]);
    const works = client => value(client,'select public.wantiss_read_profile_works($1) result',[creator]);
    const featured = manifest.works.public[0][0], hidden = manifest.works.private[0][0];
    await t.test('three deterministic records per draft, private Work and public Work stay correctly scoped', async () => {
      for (const [variant, items] of Object.entries(manifest.works)) {
        for (const item of items) {
          const version = id(Number(item[0].slice(-3))+100);
          const saved = await save(owner,item,version,null,variant!=='public',variant!=='draft');
          assert.equal(saved.id,item[0]);
        }
      }
      const drafts = client => value(client,'select public.wantiss_work_drafts_list() result');
      assert.equal((await drafts(owner)).length,3);
      assert.deepEqual(await drafts(buyer),[]);
      assert.equal((await works(owner)).length,6);
      assert.equal((await works(buyer)).length,3);
      assert.equal((await works(visitor)).length,3);
      await assert.rejects(save(buyer,manifest.works.draft[0],id(653),null,true,false),{code:'42501'});
      await assert.rejects(save(owner,manifest.works.draft[0],id(654),id(666),true,false),{code:'40001'});
      await assert.rejects(buyer.query('select public.wantiss_set_published_work_privacy($1,true)',[featured]),{code:'42501'});
    });
    await t.test('discussion and reactions honor ownership, privacy, replay and block state', async () => {
      const post = (client, work, text) => value(client,"select public.wantiss_content_comment_post('work',$1,$2,$3) result",[work,id(522),text]);
      const discussion = (client,work) => value(client,"select public.wantiss_content_comments_read('work',$1) result",[work]);
      const react = (client,user,work,emoji) => value(client,'select public.wantiss_set_work_reaction($1,$2,$3) result',[user,work,emoji]);
      await assert.rejects(post(buyer,hidden,'Private Work'),unavailable);
      await assert.rejects(post(buyer,id(699),'Unknown Work'),unavailable);
      assert.equal(await post(buyer,featured,'Synthetic response'),id(522));
      assert.equal(await post(buyer,featured,'Synthetic response'),id(522));
      assert.equal((await discussion(owner,featured)).length,1);
      assert.equal(await react(buyer,connectedBuyer,featured,'heart'),'heart');
      await assert.rejects(react(buyer,creator,featured,'thanks'),{code:'42501'});
      await assert.rejects(react(buyer,connectedBuyer,featured,'invalid'),{code:'22023'});
      await assert.rejects(react(buyer,connectedBuyer,hidden,'heart'));
      assert.equal(await value(visitor,"select public.wantiss_content_comment_delete('work',$1,$2) result",[featured,id(522)]),false);
    });
    await t.test('views deduplicate per time slot and analytics expose only the creator’s totals', async () => {
      const view = (client,work) => client.query('select public.wantiss_record_work_view($1)',[work]);
      const analytics = (client,work) => value(client,'select public.wantiss_creator_insights_range($1,null,null) result',[work]);
      await view(owner,featured);
      await view(buyer,featured);
      await view(buyer,featured);
      await assert.rejects(view(buyer,hidden),unavailable);
      const report = await analytics(owner,featured);
      assert.equal(report.owner_view,true);
      assert.equal(report.audience.views,1);
      assert.equal(report.audience.unique_viewers,1);
      assert.equal(report.audience.engagement_rate,1);
      assert.equal((await analytics(buyer,featured)).owner_view,false);
      assert.equal((await analytics(buyer,featured)).audience,undefined);
      await db.query("update public.user_friendships set status='blocked' where requester_id=$1 and recipient_id=$2",[connectedBuyer,creator]);
      assert.deepEqual(await works(buyer),[]);
      await assert.rejects(view(buyer,featured),unavailable);
      assert.equal((await analytics(owner,featured)).audience.unique_viewers,0);
    });
    await t.test('explicit private Moment video denies outside metadata access and keeps attachment immutable', async () => {
      const moment = id(523), media = `${creator}/${id(524)}.mp4`;
      const insert = duration => db.query(`insert into public.wantiss_moments(id,user_id,body,media_path,media_type,duration_ms,privacy_override)
        values($1,$2,'Synthetic video description',$3,'video',$4,'public')`,[moment,creator,media,duration]);
      await assert.rejects(insert(45001),{code:'23514'});
      await insert(45000);
      await db.query("insert into storage.objects values('wantiss-moments',$1,$2)",[media,creator]);
      const mediaRead = client => client.query("select name from storage.objects where bucket_id='wantiss-moments' and name=$1",[media]);
      assert.equal((await mediaRead(visitor)).rowCount,1);
      assert.equal((await mediaRead(buyer)).rowCount,0);
      await assert.rejects(visitor.query("select public.wantiss_set_contact_moment_privacy($1,'private')",[moment]),{code:'42501'});
      await owner.query("select public.wantiss_set_contact_moment_privacy($1,'private')",[moment]);
      assert.equal((await mediaRead(visitor)).rowCount,0);
      assert.equal((await mediaRead(owner)).rowCount,1);
      await assert.rejects(db.query("update public.wantiss_moments set body='changed' where id=$1",[moment]));
    });
  });
});
