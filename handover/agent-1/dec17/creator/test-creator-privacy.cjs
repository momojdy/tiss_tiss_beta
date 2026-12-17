const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { isolatedPostgres, id } = require(process.env.WANTISS_NATIVE_TEST_HELPER || '../../delivery3/tests/native-postgres.cjs');

const repo = process.env.WANTISS_CONSUMER_ROOT;
const read = name => fs.readFileSync(path.join(repo, 'supabase/migrations', name), 'utf8');
const activity = read('20261215113554_wantiss_server_profile_activity.sql');
const drafts = read('20261215200000_wantiss_creator_drafts_and_privacy.sql');
const discussion = read('20261215174500_wantiss_content_discussion.sql');

function part(sql, start, end) {
  const first = sql.indexOf(start);
  const last = sql.indexOf(end, first+start.length);
  assert.ok(first >= 0 && last > first, start);
  return sql.slice(first,last);
}

const scalar = async (client, expression, params) =>
  (await client.query('select ' + expression + ' as result',params)).rows[0].result;

test('Creator analytics, content interactions and media use current owner and relationship permissions', async () => {
  await isolatedPostgres(async (db, open) => {
    await db.query(fs.readFileSync(path.join(__dirname,'creator-fixture.sql'),'utf8'));
    await db.query(`
      drop table private.wantiss_content_comments;
      alter table public.profiles add column profile_nickname text,add column full_name text,add column avatar_url text;
      create table public.wantiss_moments(id uuid primary key,user_id uuid,body text,image_url text,media_path text,
        created_at timestamptz default now());
      create table public.flyz_moments(id uuid primary key,user_id uuid,visibility text);
      create table public.wantiss_contact_visibility(owner_id uuid, contact_id uuid, hide_my_moments boolean, hide_their_moments boolean);
      create table storage.buckets(id text primary key,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      insert into storage.buckets values ('wantiss-moments',false,null,null);
      create function public.wantiss_can_view_moments(owner uuid) returns boolean language sql stable as
        $$ select owner=auth.uid() $$;
      create function public.can_view_flyz_moment(owner uuid,visibility text) returns boolean language sql stable as
        $$ select owner=auth.uid() or visibility='public' $$;
      alter table public.wantiss_moments enable row level security;
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant select on public.wantiss_moments,storage.objects to authenticated;
      create policy "privacy controlled moments read" on public.wantiss_moments for select to authenticated using(false);
      create policy "authorized moment viewers read media" on storage.objects for select to authenticated using(false);
    `);
    await db.query(part(activity,'create function private.wantiss_profile_activity_actor','create function private.wantiss_get_profile_activity'));
    await db.query(part(activity,'create function private.wantiss_profile_work_media_visible','create function public.wantiss_get_profile_activity'));
    await db.query(part(discussion,'create table private.wantiss_content_comments','-- Existing verified reviews'));
    await db.query(read('20261215170000_wantiss_work_reaction_emojis.sql'));
    await db.query(read('20261215191600_wantiss_contact_moment_video.sql'));
    await db.query("alter table public.wantiss_moments add column privacy_override text");
    await db.query(part(drafts,'create function private.wantiss_can_view_contact_moment','create function private.wantiss_freeze_published_moment'));
    await db.query(part(drafts,'CREATE OR REPLACE FUNCTION private.wantiss_discussion_owner','commit;'));
    await db.query(read('20261215193000_wantiss_creator_analytics_ranges.sql'));
    await db.query(read('20261215201500_wantiss_creator_analytics_series.sql'));
    await db.query(read('20261215203000_wantiss_creator_work_views.sql'));

    const [author, viewer, stranger, work, video, comment] = [1,2,3,4,5,6].map(id);
    const imagePath=author+'/'+id(7)+'.jpg', videoPath=author+'/'+id(8)+'.mp4';
    await db.query('insert into auth.users(id) values($1),($2),($3)',[author,viewer,stranger]);
    await db.query("insert into public.profiles(id,full_name) values($1,'Synthetic creator'),($2,'Synthetic viewer'),($3,'Synthetic stranger')",[author,viewer,stranger]);
    await db.query("insert into private.wantiss_profile_targets values($1,'work',$2,$3)",[work,work,author]);
    await db.query("insert into private.wantiss_profile_works(id,user_id,caption,media_path,private_work) values($1,$2,'Synthetic Work',$3,false)",[work,author,imagePath]);
    await db.query("insert into public.wantiss_moments(id,user_id,body,media_path,media_type,duration_ms,privacy_override) values($1,$2,'',$3,'video',5000,'public')",[video,author,videoPath]);
    await db.query("insert into storage.objects values ('wantiss-works',$1,$2),('wantiss-moments',$3,$2)",[imagePath,author,videoPath]);

    async function actor(subject, role='authenticated') {
      const client=await open();
      await client.query('set role '+role);
      await client.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);
      return client;
    }
    const creator=await actor(author), audience=await actor(viewer), third=await actor(stranger), anon=await actor('','anon');
    const readMedia=async (client,media) => (await client.query('select name from storage.objects where name=$1',[media])).rowCount;
    const range=(client)=>scalar(client,'public.wantiss_creator_insights_range($1,null,null)',[work]);
    const view=(client)=>scalar(client,'public.wantiss_record_work_view($1)',[work]);
    const commentOn=(client)=>scalar(client,"public.wantiss_content_comment_post('work',$1,$2,'Fixture comment')",[work,comment]);
    const comments=client=>scalar(client,"public.wantiss_content_comments_read('work',$1,null,null)",[work]);
    const react=(client,user)=>scalar(client,"public.wantiss_set_work_reaction($1,$2,'heart')",[user,work]);

    assert.equal(await readMedia(audience,imagePath),1);
    assert.equal(await readMedia(audience,videoPath),1);
    await view(creator);
    await view(audience);
    await view(audience);
    assert.equal(await react(audience,viewer),'heart');
    await commentOn(audience);
    await commentOn(audience);
    const stats=await range(creator);
    assert.equal(stats.audience.views,1);
    assert.equal(stats.audience.unique_viewers,1);
    assert.equal(stats.works[0].comments,1);
    assert.equal(stats.works[0].reactions,1);
    const visiblePreview=await range(third);
    assert.equal(visiblePreview.owner_view,false);
    assert.equal('audience' in visiblePreview,false);
    assert.deepEqual(visiblePreview.works,[]);
    assert.equal(visiblePreview.preview.id,work);
    await assert.rejects(range(anon),{code:'42501'});
    assert.equal((await comments(third)).length,1);
    assert.equal(await scalar(third,"public.wantiss_content_comment_delete('work',$1,$2)",[work,comment]),false);

    await db.query("insert into public.user_friendships values ($1,$2,'blocked')",[viewer,author]);
    await assert.rejects(range(audience),{code:'22023'});
    await assert.rejects(view(audience),{code:'22023'});
    await assert.rejects(react(audience,viewer),{code:'22023'});
    await assert.rejects(commentOn(audience),{code:'22023'});
    assert.equal(await readMedia(audience,imagePath),0);
    assert.equal(await readMedia(audience,videoPath),0);
    const filtered=await range(creator);
    assert.equal(filtered.audience.views,0);
    assert.equal(filtered.works[0].comments,0);
    assert.equal(filtered.works[0].reactions,0);
    assert.deepEqual(await comments(third),[]);

    await db.query('update private.wantiss_profile_works set private_work=true where id=$1',[work]);
    await assert.rejects(range(third),{code:'22023'});
    assert.equal(await readMedia(third,imagePath),0);
    await assert.rejects(scalar(third,"public.wantiss_set_contact_moment_privacy($1,'private')",[video]),{code:'42501'});
    assert.equal(await scalar(creator,"public.wantiss_set_contact_moment_privacy($1,'private')",[video]),'private');
    assert.equal(await readMedia(third,videoPath),0);
    assert.equal(await readMedia(creator,videoPath),1);
    console.log('PASS: owner-only analytics, same-slot view and comment replay, blocked reactions and discussion, and private Work and video storage row access.');
  });
});
