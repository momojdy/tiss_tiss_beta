import { PGlite } from 'npm:@electric-sql/pglite@0.3.14';
import assert from 'node:assert/strict';

const id = (n:number) => 'a0000000-0000-4000-8000-' + String(n).padStart(12,'0');
const [owner,viewer,other,publicWork,draftWork] = [1,2,3,4,5].map(id);
const media = owner+'/'+publicWork+'.jpg';

Deno.test('account activity, Works visibility and private photo deletion', async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role authenticated;create role anon;create role service_role;
   create schema auth;create schema private;create schema storage;
   grant usage on schema auth, private, storage to authenticated,anon;
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
   create table auth.users(id uuid primary key);
   create table public.profiles(id uuid primary key,profile_signature_ink text);
   create table public.user_friendships(requester_id uuid,recipient_id uuid,status text);
   create table storage.buckets(id text primary key,name text,public bool,file_size_limit int,allowed_mime_types text[]);
   create table storage.objects(bucket_id text,name text,owner_id text,primary key(bucket_id,name));
   alter table storage.objects enable row level security;
   grant select,insert,delete on storage.objects to authenticated;
  `);
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215113554_wantiss_server_profile_activity.sql', import.meta.url)));
  const rows=async(sql:string,args:unknown[]=[]) => (await db.query<Record<string,any>>(sql,args)).rows;
  const as=async(role:string,user='',claims='{}')=>{
   await db.exec('reset role');
   await rows("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[user,claims]);
   await db.exec('set role '+role);
  };
  const own=await rows('select count(*)::int as count from private.wantiss_profile_targets');
  assert.equal(own[0].count,103);
  for(const actor of [owner,viewer,other])await rows('insert into auth.users(id) values($1)',[actor]);
  await rows("insert into public.profiles values($1,'M14 20 L100 250')",[owner]);
  const read=async(user:string,likes:string[]=[],collections:string[]=[]) => (await rows('select public.wantiss_get_profile_activity($1,$2::text[],$3::text[]) as data',[user,likes,collections]))[0].data;
  const set=async(user:string,source:string,key:string,kind:string,on=true) => (await rows('select public.wantiss_set_profile_selection($1,$2,$3,$4,$5) as selected',[user,source,key,kind,on]))[0].selected;
  const works=async(user:string)=> (await rows('select public.wantiss_read_profile_works($1) as data',[user]))[0].data;
  await as('anon');
  await assert.rejects(read(owner),{code:'42501'});
  await assert.rejects(works(owner),{code:'42501'});
  await as('authenticated',owner,'{"is_anonymous":true}');
  await assert.rejects(read(owner),{code:'42501'});
  await as('authenticated',owner);
  await assert.rejects(read(viewer),{code:'42501'});
  await assert.rejects(rows('select * from private.wantiss_profile_selections'),{code:'42501'});
  await assert.rejects(set(viewer,'following','corner','liked'),{code:'42501'});
  await assert.rejects(set(owner,'following','made-up-id','liked'),{code:'22023'});
  await assert.rejects(set(owner,'arts_lits','p01','reacted'),{code:'22023'});
  assert.equal((await read(owner,['corner','bad-id'],['p01'])).selections.length,2);
  assert.equal(await set(owner,'following','corner','liked',false),false);
  assert.equal((await read(owner,['corner'],['p01'])).selections.length,1);
  const publish=async(user:string,work:string,path:string|null,privateWork:boolean,sign=false)=> (await rows('select public.wantiss_publish_profile_work($1,$2,$3,$4,$5,$6) as data',[user,work,'A meaningful title',path,privateWork,sign]))[0].data;
  await assert.rejects(publish(owner,publicWork,media,false,true),{code:'22023'});
  await rows("insert into storage.objects values('wantiss-works',$1,$2)",[media,owner]);
  const published=await publish(owner,publicWork,media,false,true);
  assert.equal(published.creator_signature,'M14 20 L100 250');
  assert.deepEqual(await publish(owner,publicWork,media,false,true),published);
  await publish(owner,draftWork,null,true);
  assert.equal((await works(owner)).length,2);
  await as('authenticated',viewer);
  assert.deepEqual((await works(owner)).map((w:{id:string})=>w.id),[publicWork]);
  assert.equal((await rows("select name from storage.objects where bucket_id='wantiss-works'")).length,1);
  assert.equal(await set(viewer,'work',publicWork,'reacted'),true);
  assert.equal(await set(viewer,'work',publicWork,'reacted'),true);
  assert.equal((await read(viewer)).selections.length,1);
  assert.equal((await read(viewer)).works[0].id,publicWork);
  await assert.rejects(set(viewer,'work',draftWork,'reacted'),{code:'22023'});
  await assert.rejects(publish(viewer,publicWork,null,false),{code:'42501'});
  await as('postgres');
  await rows("insert into public.user_friendships values($1,$2,'blocked')",[owner,viewer]);
  await as('authenticated',viewer);
  assert.deepEqual(await works(owner),[]);
  assert.deepEqual((await read(viewer)).selections,[]);
  assert.equal((await rows("select name from storage.objects where bucket_id='wantiss-works'")).length,0);
  await as('authenticated',owner);
  assert.equal((await rows("delete from storage.objects where name=$1 returning name",[media])).length,0);
  assert.equal((await rows('select * from public.wantiss_delete_profile_works($1,$2)',[owner,[publicWork]]))[0].media_path,media);
  assert.equal((await rows("delete from storage.objects where name=$1 returning name",[media])).length,1);
  await as('postgres');
  assert.equal((await rows("select count(*)::int as count from private.wantiss_profile_selections where user_id=$1",[viewer]))[0].count,0);
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215135500_wantiss_work_editor.sql', import.meta.url)));
  await rows('delete from public.user_friendships where requester_id=$1 and recipient_id=$2',[owner,viewer]);
  const [artwork,firstEdit,nextEdit,staleEdit] = [11,12,13,14].map(id);
  const originalArtwork=owner+'/'+firstEdit+'.jpg';
  const croppedArtwork=owner+'/'+nextEdit+'.jpg';
  const save=async(actor:string,request:string,expected:string|null,edit:boolean,path:string|null,privateWork=false) => (await rows(
    'select public.wantiss_save_work_artwork($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as data',
    [actor,artwork,request,expected,edit,'',path,privateWork,true,'auto','#221926'],
  ))[0].data;
  await as('authenticated',owner);
  await assert.rejects(save(owner,firstEdit,null,false,null),{code:'22023'});
  await rows("insert into storage.objects values('wantiss-works',$1,$2)",[originalArtwork,owner]);
  const preview=await save(owner,firstEdit,null,false,originalArtwork);
  assert.equal(preview.caption,'');
  assert.equal(preview.creator_signature_color,'#221926');
  assert.deepEqual(await save(owner,firstEdit,null,false,originalArtwork),preview);
  await as('authenticated',viewer);
  assert.equal(await set(viewer,'work',artwork,'reacted'),true);
  await assert.rejects(save(viewer,staleEdit,firstEdit,true,originalArtwork),{code:'42501'});
  await as('authenticated',owner);
  await rows("insert into storage.objects values('wantiss-works',$1,$2)",[croppedArtwork,owner]);
  const cropped=await save(owner,nextEdit,firstEdit,true,croppedArtwork);
  assert.equal(cropped.id,artwork);
  assert.equal(cropped.media_path,croppedArtwork);
  assert.equal(cropped.caption,'');
  assert.deepEqual(await save(owner,nextEdit,firstEdit,true,croppedArtwork),cropped);
  await assert.rejects(save(owner,staleEdit,firstEdit,true,croppedArtwork),{code:'40001'});
  assert.equal((await rows("delete from storage.objects where name=$1 returning name",[croppedArtwork])).length,0);
  assert.equal((await rows("delete from storage.objects where name=$1 returning name",[originalArtwork])).length,1);
  await as('authenticated',viewer);
  assert.equal((await read(viewer)).selections[0].id,artwork);
  assert.equal((await works(owner)).find((work:{id:string})=>work.id===artwork).caption,'');
  await as('authenticated',owner);
  await save(owner,staleEdit,nextEdit,true,croppedArtwork,true);
  await as('authenticated',viewer);
  assert.deepEqual(await works(owner),[]);
  assert.equal((await rows("select name from storage.objects where name=$1",[croppedArtwork])).length,0);
  await as('postgres');
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215170000_wantiss_work_reaction_emojis.sql', import.meta.url)));
  const reactionWork=id(20);
  await as('authenticated',owner);
  await publish(owner,reactionWork,null,false);
  const react=async(user:string,work:string,emoji:string|null)=>
   (await rows('select public.wantiss_set_work_reaction($1,$2,$3) as value',[user,work,emoji]))[0].value;

  await as('authenticated',viewer);
  await assert.rejects(react(owner,reactionWork,'heart'),{code:'42501'});
  await assert.rejects(react(viewer,artwork,'laugh'),{code:'22023'});
  await assert.rejects(react(viewer,reactionWork,'invalid'),{code:'22023'});
  assert.equal(await set(viewer,'work',reactionWork,'reacted'),true);
  assert.equal((await read(viewer)).selections.find((item:{id:string})=>item.id===reactionWork).reaction,null);
  assert.equal(await react(viewer,reactionWork,'laugh'),'laugh');
  assert.equal(await react(viewer,reactionWork,'heart'),'heart');
  const choices=(await read(viewer)).selections.filter((item:{id:string;kind:string})=>item.id===reactionWork&&item.kind==='reacted');
  assert.equal(choices.length,1);
  assert.equal(choices[0].reaction,'heart');
  assert.equal(await react(viewer,reactionWork,null),null);
  assert.equal((await read(viewer)).selections.some((item:{id:string})=>item.id===reactionWork),false);
  await react(viewer,reactionWork,'thanks');
  assert.equal(await set(viewer,'work',reactionWork,'reacted',false),false);
  await set(viewer,'work',reactionWork,'reacted',true);
  assert.equal((await read(viewer)).selections.find((item:{id:string})=>item.id===reactionWork).reaction,null);
  await as('anon');
  await assert.rejects(react(viewer,reactionWork,'sad'),{code:'42501'});

  await as('postgres');
  await db.exec(`
   alter table public.profiles add column profile_nickname text, add column full_name text, add column avatar_url text,
     add column profile_bio text, add column wantiss_number text, add column membership_tier text;
   alter table public.user_friendships add column id uuid default gen_random_uuid(), add column updated_at timestamptz default now(),
     add unique(requester_id,recipient_id);
   create table public.wantiss_follows(follower_id uuid, followed_id uuid, created_at timestamptz default now(), primary key(follower_id,followed_id));
   create table public.notifications(id uuid primary key default gen_random_uuid(), user_id uuid, vendor_id uuid default gen_random_uuid(),
     title text, body text, feature_name text, notification_type text, destination text, metadata jsonb, read boolean, created_at timestamptz default now());
   create table public.wantiss_moments(id uuid primary key,user_id uuid,body text not null default '',created_at timestamptz default now(),
     media_path text,image_url text,constraint wantiss_moments_check check (char_length(btrim(body))>0 or image_url is not null));
   create table public.flyz_moments(id uuid primary key,user_id uuid,visibility text,media_type text,media_url text);
   create table public.wantiss_contact_visibility(owner_id uuid,contact_id uuid,hide_my_moments boolean,hide_their_moments boolean);
   create table public.user_profile_visibility(user_id uuid primary key,moments_visibility text,
     discover_wantiss_id boolean, membership_visibility text, membership_visibility_confirmed boolean);
   create table public.goodies_order_reviews(order_id uuid,customer_id uuid,business_id uuid,review_target text,review_status text);
   create table public.goodies_store_schedules(business_id uuid, store_id text, is_live boolean);
${"CREATE OR REPLACE FUNCTION public.wantiss_can_view_moments(p_owner uuid)\n RETURNS boolean\n LANGUAGE sql\n STABLE SECURITY DEFINER\n SET search_path TO ''\nAS $function$\nselect auth.uid() is not null and (p_owner=auth.uid() or\n(coalesce((select moments_visibility from public.user_profile_visibility where user_id=p_owner),'friends')='public'\nor (coalesce((select moments_visibility from public.user_profile_visibility where user_id=p_owner),'friends')='friends'\nand exists(select 1 from public.user_friendships f where f.status='accepted' and ((f.requester_id=p_owner and f.recipient_id=auth.uid()) or (f.recipient_id=p_owner and f.requester_id=auth.uid())))))\nand not exists(select 1 from public.wantiss_contact_visibility v where v.owner_id=p_owner and v.contact_id=auth.uid() and v.hide_my_moments)\nand not exists(select 1 from public.wantiss_contact_visibility v where v.owner_id=auth.uid() and v.contact_id=p_owner and v.hide_their_moments)) $function$\n;"}
  `);
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215100048_align_flyz_moments_privacy.sql', import.meta.url)));
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261214082200_wantiss_profile_connections.sql', import.meta.url)));
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215174500_wantiss_content_discussion.sql', import.meta.url)));
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215191500_wantiss_creator_work_insights.sql', import.meta.url)));
  await rows("insert into storage.buckets values('wantiss-moments','wantiss-moments',false,10485760,array['image/jpeg'])");
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215191600_wantiss_contact_moment_video.sql', import.meta.url)));
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215193000_wantiss_creator_analytics_ranges.sql', import.meta.url)));
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215201500_wantiss_creator_analytics_series.sql', import.meta.url)));
  const [photoWork,momentId,flyzId,orderId]=[21,22,23,24].map(id);
  await rows("insert into public.profiles(id,profile_nickname,full_name) values($1,'Viewer Nickname','Personal Name'),($2,'Other',null)",[viewer,other]);
  await rows("insert into public.wantiss_moments(id,user_id,media_path) values($1,$2,$3)",[momentId,owner,owner+'/photo.jpg']);
  const postVideo=async(path:string,duration:number)=>rows(
    "insert into public.wantiss_moments(id,user_id,media_path,media_type,duration_ms) values($1,$2,$3,'video',$4)",
    [id(44),owner,path,duration],
  );
  await assert.rejects(postVideo(owner+'/long.mp4',45001),{code:'23514'});
  await assert.rejects(postVideo(viewer+'/other.mp4',45000),{code:'23514'});
  await postVideo(owner+'/valid.mp4',45000);
  const momentBucket=(await rows("select allowed_mime_types,public from storage.buckets where id='wantiss-moments'"))[0];
  assert.equal(momentBucket.public,false);
  assert.ok(momentBucket.allowed_mime_types.includes('video/mp4'));
  await rows("insert into public.flyz_moments(id,user_id,visibility,media_type) values($1,$2,'private','image')",[flyzId,owner]);
  await assert.rejects(rows("insert into public.flyz_moments(id,user_id,media_type,duration_ms) values($1,$2,'video',45001)",[id(25),owner]),{code:'22023'});
  await assert.rejects(rows("insert into public.flyz_moments(id,user_id,media_type) values($1,$2,'video')",[id(25),owner]),{code:'22023'});
  await rows("insert into public.flyz_moments(id,user_id,media_type,duration_ms) values($1,$2,'video',45000)",[id(25),owner]);
  await rows("insert into public.user_profile_visibility(user_id,moments_visibility) values($1,'friends'),($2,'private')",[owner,viewer]);
  await rows("insert into public.goodies_order_reviews values($1,$2,$3,'store','approved')",[orderId,viewer,other]);
  await rows("insert into public.goodies_store_schedules values($1,'verified-store',true)",[other]);
  const connection=async(person:string,action:string)=>rows('select public.wantiss_connection_action($1,$2)',[person,action]);
  const readFollowing=async()=> (await rows("select public.wantiss_connections('following') as value"))[0].value;
  const comments=async(kind:string,target:string)=> (await rows("select public.wantiss_content_comments_read($1,$2) as value",[kind,target]))[0].value;
  const post=async(kind:string,target:string,comment:string,body:string)=> (await rows(
    "select public.wantiss_content_comment_post($1,$2,$3,$4) as value",[kind,target,comment,body],
  ))[0].value;
  const deleteComment=async(kind:string,target:string,comment:string)=> (await rows(
    "select public.wantiss_content_comment_delete($1,$2,$3) as value",[kind,target,comment],
  ))[0].value;
  const header=async(ids:string[])=> (await rows("select public.wantiss_creator_header($1) as value",[ids]))[0].value;
  const reviewers=async()=> rows("select * from public.wantiss_goodies_review_profiles('verified-store',$1)",[[orderId]]);

  await as('authenticated',owner);
  const artworkPath=owner+'/'+photoWork+'.jpg';
  await rows("insert into storage.objects values('wantiss-works',$1,$2)",[artworkPath,owner]);
  await publish(owner,photoWork,artworkPath,false);
  await as('authenticated',viewer);
  assert.deepEqual(await reviewers(),[]);
  await assert.rejects(comments('moment',momentId),{code:'22023'});
  await assert.rejects(comments('flyz_moment',flyzId),{code:'22023'});
  await assert.rejects(post('work',artwork,id(30),'The private Work is unavailable'),{code:'22023'});
  await assert.rejects(post('work',photoWork,id(30),'  '),{code:'22023'});
  await connection(owner,'follow');
  assert.equal((await readFollowing()).counts.following,1);
  await connection(owner,'request');
  await as('authenticated',owner);
  const notices=(await rows("select public.wantiss_connection_notifications() as value"))[0].value;
  assert.equal(notices.items[0].actor_name,'Viewer Nickname');
  await connection(viewer,'accept');
  assert.equal((await readFollowing()).counts.friends,1);
  assert.equal((await readFollowing()).counts.following,1);
  await connection(viewer,'unfollow');
  assert.equal((await readFollowing()).counts.friends,1);
  assert.equal((await readFollowing()).counts.following,0);

  await as('authenticated',viewer);
  assert.equal(await post('moment',momentId,id(30),'A shared Moment'),id(30));
  for(let i=31;i<=36;i++)assert.equal(await post('work',photoWork,id(i),'Creator comment '+i),id(i));
  assert.equal(await post('work',photoWork,id(31),'Creator comment 31'),id(31));
  await assert.rejects(post('work',photoWork,id(31),'Replacement text'),{code:'22023'});
  assert.equal((await comments('work',photoWork)).length,6);
  assert.equal((await comments('work',photoWork))[0].name,'Viewer Nickname');
  assert.equal((await comments('work',photoWork))[0].email,undefined);
  assert.equal(await react(viewer,photoWork,'heart'),'heart');
  assert.equal(await set(viewer,'work',photoWork,'liked',true),true);
  assert.deepEqual((await header([photoWork])).comments,[]);
  await as('authenticated',other);
  assert.equal(await deleteComment('work',photoWork,id(31)),false);

  await as('authenticated',owner);
  const highlights=await header([photoWork,artwork]);
  assert.equal(highlights.comments.length,5);
  assert.ok(highlights.comments.every((item:{target:string})=>item.target===photoWork));
  assert.deepEqual(highlights.reactions,[
    {target:photoWork,reaction:'heart',total:1},
    {target:artwork,reaction:'thumbs_up',total:1},
  ]);
  assert.equal(highlights.likes,1);
  assert.equal(await deleteComment('work',photoWork,id(31)),true);

  const defaultPrivacy=async()=> (await rows("select public.wantiss_default_work_privacy() as value"))[0].value;
  const saveDefault=async(user:string,work:string,requestId:string,privateWork:boolean)=> (await rows(
    "select public.wantiss_save_work_with_privacy($1,$2,$3,null,false,'Text artwork',null,$4,false,'auto',null) as value",
    [user,work,requestId,privateWork],
  ))[0].value;
  const insights=async(work:string|null)=> (await rows("select public.wantiss_creator_insights($1) as value",[work]))[0].value;
  const creatorNotices=async()=> (await rows("select public.wantiss_connection_notifications() as value"))[0].value.items;
  assert.equal(await defaultPrivacy(),true);
  assert.equal((await saveDefault(owner,id(26),id(27),false)).private_work,false);
  assert.equal(await defaultPrivacy(),false);
  await saveDefault(owner,id(28),id(29),true);
  await saveDefault(owner,id(26),id(27),false);
  assert.equal(await defaultPrivacy(),true);
  await as('authenticated',viewer);
  assert.equal(await defaultPrivacy(),true);
  await assert.rejects(saveDefault(owner,id(41),id(42),false),{code:'42501'});
  assert.equal((await insights(photoWork)).owner_view,false);
  assert.deepEqual((await insights(photoWork)).works,[]);
  await set(viewer,'work',photoWork,'collected',true);
  await as('authenticated',other);
  await set(other,'work',photoWork,'collected',true);
  await rows("select public.wantiss_like_work_comment($1,$2,true)",[photoWork,id(32)]);
  assert.equal((await comments('work',photoWork)).find((item:{id:string})=>item.id===id(32)).likes,1);
  await as('authenticated',viewer);
  assert.ok((await creatorNotices()).some((notice:{notification_type:string})=>notice.notification_type==='creator_work_comment_liked'));
  await as('authenticated',owner);
  const ownerInsights=await insights(photoWork);
  assert.equal(ownerInsights.days.length,30);
  assert.deepEqual(ownerInsights.works.map(({likes,collections,comments,reactions}:Record<string,number>)=>
    ({likes,collections,comments,reactions})),[{likes:1,collections:2,comments:5,reactions:1}]);
  const collected=(await creatorNotices()).filter((notice:{notification_type:string})=>notice.notification_type==='creator_work_collected');
  assert.equal(collected.length,1);
  assert.equal(collected[0].work_count,2);
  assert.equal(collected[0].actor_id,null);
  assert.equal(collected[0].work_id,photoWork);
  await as('postgres');
  const alert=(await rows("select metadata, read from public.notifications where id=$1",[collected[0].id]))[0];
  assert.equal(alert.metadata.sender_id,undefined);
  assert.equal(alert.read,false);
  await rows("update public.notifications set read=true where id=$1",[collected[0].id]);
  await as('authenticated',viewer);
  await set(viewer,'work',photoWork,'collected',false);
  await as('authenticated',owner);
  const afterRead=(await creatorNotices()).find((notice:{id:string})=>notice.id===collected[0].id);
  assert.equal(afterRead.read,true);
  assert.equal(afterRead.work_count,1);

  const dateRange=async(work:string|null,days:number,offset=0)=> (await rows(
    "select public.wantiss_creator_insights_range($1, (now() at time zone 'UTC')::date-($2::integer+$3::integer-1), (now() at time zone 'UTC')::date-$3::integer) as value",
    [work,days,offset],
  ))[0].value;
  await as('postgres');
  await rows("update private.wantiss_profile_selections set updated_at = ((now() at time zone 'UTC')::date-8+time '10:00') at time zone 'UTC' where target_id=$1 and kind='liked'",[photoWork]);
  await rows("update private.wantiss_content_comments set created_at = ((now() at time zone 'UTC')::date-40+time '10:00') at time zone 'UTC' where id=$1",[id(36)]);
  await as('authenticated',owner);
  const week=await dateRange(photoWork,7);
  assert.equal(week.days.length,7);
  assert.deepEqual(week.works.map(({likes,collections,comments,reactions}:Record<string,number>)=>
    ({likes,collections,comments,reactions})),[{likes:0,collections:1,comments:4,reactions:1}]);
  const threeWeeks=await dateRange(photoWork,21);
  assert.equal(threeWeeks.days.length,21);
  assert.equal(threeWeeks.works[0].likes,1);
  assert.equal(threeWeeks.works[0].comments,4);
  const year=await dateRange(photoWork,365);
  assert.ok(year.days.length>=12&&year.days.length<=13);
  assert.equal(year.works[0].comments,5);
  assert.equal(year.days.reduce((sum:number,point:{total:number})=>sum+point.total,0),8);
  const oneDay=await dateRange(photoWork,1,8);
  assert.equal(oneDay.days.length,1);
  assert.equal(oneDay.days[0].day,oneDay.days[0].through);
  assert.equal(oneDay.days[0].total,1);
  const {likes,collections,reactions,comments:workComments}=oneDay.days[0];
  assert.deepEqual([likes,collections,reactions,workComments],[1,0,0,0]);
  const series=['likes','collections','reactions','comments'];
  for(const bucket of year.days){
   assert.equal(bucket.total,series.reduce((sum,key)=>sum+bucket[key],0));
  }
  for(const key of series){
   assert.equal(year.days.reduce((sum:number,bucket:Record<string,number>)=>sum+bucket[key],0),year.works[0][key]);
  }
  const allWorks=(await dateRange(null,7)).works;
  assert.ok(allWorks.length>1);
  const dates=allWorks.map((work:{created_at:string})=>Date.parse(work.created_at));
  assert.ok(dates.every((date:number,i:number)=>Number.isFinite(date)&&(i===0||date<=dates[i-1])));
  assert.equal(oneDay.works[0].likes,1);
  assert.equal(oneDay.works[0].collections,0);
  await assert.rejects(dateRange(photoWork,0),{code:'22023'});
  await assert.rejects(dateRange(photoWork,1,-1),{code:'22023'});
  await as('authenticated',viewer);
  const visitorActivity=await dateRange(photoWork,7);
  assert.deepEqual(visitorActivity.works,[]);
  assert.ok(visitorActivity.days.every((bucket:Record<string,number>)=>series.every(key=>bucket[key]===0)));
  await as('anon');
  await assert.rejects(dateRange(photoWork,7),{code:'42501'});

  await as('postgres');
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215203000_wantiss_creator_work_views.sql', import.meta.url)));
  const recordView=(work:string)=>rows('select public.wantiss_record_work_view($1)',[work]);
  await as('authenticated',owner);
  await recordView(photoWork);
  const noAudience=(await dateRange(photoWork,7)).audience;
  assert.equal(noAudience.views,0);
  assert.equal(noAudience.engagement_rate,null);
  const beforeTracking=(await dateRange(photoWork,1,1)).audience;
  assert.equal(beforeTracking.views,null);
  assert.deepEqual(beforeTracking.days,[]);
  await assert.rejects(rows('select viewer_id from private.wantiss_work_view_days'),{code:'42501'});

  await as('authenticated',viewer);
  await recordView(photoWork);
  await recordView(photoWork);
  await recordView(id(26));
  await assert.rejects(recordView(id(28)),{code:'22023'});
  assert.equal((await dateRange(photoWork,7)).audience,undefined);
  assert.equal((await dateRange(null,7)).audience.views,0);
  await assert.rejects(rows("select private.wantiss_creator_work_audience($1,'[]'::jsonb)",[photoWork]),{code:'42501'});
  await react(viewer,photoWork,'laugh');

  await as('authenticated',other);
  await recordView(photoWork);
  assert.equal((await dateRange(photoWork,7)).audience,undefined);
  await as('anon');
  await assert.rejects(recordView(photoWork),{code:'42501'});
  await as('authenticated',viewer,'{"is_anonymous":true}');
  await assert.rejects(recordView(photoWork),{code:'42501'});

  await as('authenticated',owner);
  const audience=(await dateRange(photoWork,7)).audience;
  assert.equal(audience.views,2);
  assert.equal(audience.unique_viewers,2);
  assert.equal(audience.engagement_rate,0.5);
  assert.deepEqual(audience.days,[{day:week.days.at(-1).day,views:2,unique_viewers:2}]);
  assert.equal((await dateRange(null,7)).audience.views,3);
  assert.equal((await dateRange(null,7)).audience.unique_viewers,2);
  assert.ok(!JSON.stringify(audience).includes(viewer));

  // Model an earlier tracked day so repeat views count across dates without inflating unique viewers.
  await as('postgres');
  await rows("update private.wantiss_work_view_tracking set started_at=started_at-interval '1 day'");
  await rows("insert into private.wantiss_work_view_days(work_id,view_day,viewer_id,views,last_slot) values($1,(now() at time zone 'UTC')::date-1,$2,2,6)",[photoWork,viewer]);
  await as('authenticated',owner);
  const twoDayAudience=(await dateRange(photoWork,2)).audience;
  assert.equal(twoDayAudience.views,4);
  assert.equal(twoDayAudience.unique_viewers,2);
  assert.equal(twoDayAudience.days[0].unique_viewers,1);
  assert.equal((await dateRange(photoWork,1,1)).audience.engagement_rate,0);

  await as('postgres');
  await rows("update public.user_profile_visibility set show_profile_on_goodies_reviews=true where user_id=$1",[viewer]);
  await rows("insert into public.wantiss_contact_visibility values($1,$2,true,false)",[owner,viewer]);
  await as('authenticated',other);
  assert.equal((await reviewers())[0].author_id,viewer);
  await as('authenticated',viewer);
  await assert.rejects(comments('moment',momentId),{code:'22023'});
  await as('postgres');
  await rows("update public.user_friendships set status='blocked' where requester_id=$1 and recipient_id=$2",[viewer,owner]);
  await as('authenticated',viewer);
  await assert.rejects(comments('work',photoWork),{code:'22023'});
  await assert.rejects(recordView(photoWork),{code:'22023'});
  await assert.rejects(post('work',photoWork,id(37),'Blocked'),{code:'22023'});
  await as('authenticated',owner);
  assert.deepEqual((await header([photoWork])).comments,[]);
  assert.deepEqual((await header([photoWork])).reactions,[]);
  assert.deepEqual(await reviewers(),[]);
  await as('anon');
  await assert.rejects(comments('work',photoWork),{code:'42501'});
  await as('authenticated',viewer,'{"is_anonymous":true}');
  await assert.rejects(comments('work',photoWork),{code:'42501'});

  await as('postgres');
  await db.exec(`
    alter table public.wantiss_moments enable row level security;
    alter table public.flyz_moments enable row level security;
    grant select on public.wantiss_moments to authenticated;
    grant select,update on public.flyz_moments to authenticated;
    create policy "privacy controlled moments read" on public.wantiss_moments for select using (public.wantiss_can_view_moments(user_id));
    create policy "moment owner full access" on public.flyz_moments using(auth.uid()=user_id) with check(auth.uid()=user_id);
    create policy "authorized moment viewers read media" on storage.objects for select using (bucket_id='wantiss-moments');
    create policy "moment owners delete media" on storage.objects for delete using (bucket_id='wantiss-moments' and owner_id=auth.uid()::text);
  `);
  await rows("insert into storage.objects values('wantiss-moments',$1,$2)",[owner+'/photo.jpg',owner]);
  await db.exec(await Deno.readTextFile(new URL('../../migrations/20261215200000_wantiss_creator_drafts_and_privacy.sql',import.meta.url)));
  const storeDraft=async(work:number,request:number,expected:number|null,publish=false,attachment:string|null=null)=>
    (await rows("select public.wantiss_save_unpublished_work($1,$2,$3,'Draft caption',$4,true,false,'auto',null,false,$5) as value",
      [id(work),id(request),expected===null?null:id(expected),attachment,publish]))[0].value;
  const draftList=async()=> (await rows("select public.wantiss_work_drafts_list() as value"))[0].value;

  await as('authenticated',owner);
  const attachment=owner+'/'+id(70)+'.jpg';
  await rows("insert into storage.objects values('wantiss-works',$1,$2)",[attachment,owner]);
  for(let i=0;i<5;i++) await storeDraft(60+i,70+i,null,false,i===0?attachment:null);
  assert.equal((await draftList()).length,5);
  assert.equal((await works(owner)).some((work:{id:string})=>work.id===id(60)),false);
  await assert.rejects(storeDraft(65,75,null),{code:'54000'});
  assert.equal((await storeDraft(60,70,null,false,attachment)).edit_version,id(70));
  assert.equal((await storeDraft(60,76,70,false,attachment)).edit_version,id(76));
  await assert.rejects(storeDraft(60,77,70,false,attachment),{code:'40001'});
  assert.equal((await rows("delete from storage.objects where name=$1 returning name",[attachment])).length,0);
  await as('authenticated',other);
  assert.deepEqual(await draftList(),[]);
  await assert.rejects(storeDraft(60,78,76,true,attachment),{code:'40001'});
  await assert.rejects(rows("select public.wantiss_set_published_work_privacy($1,false)",[photoWork]),{code:'42501'});
  await as('authenticated',owner);
  assert.equal((await storeDraft(60,79,76,true,attachment)).id,id(60));
  assert.equal((await storeDraft(60,79,76,true,attachment)).id,id(60));
  assert.equal((await draftList()).length,4);
  await storeDraft(65,75,null);
  await rows("select public.wantiss_remove_work_draft($1,$2)",[id(65),id(75)]);
  assert.equal((await draftList()).length,4);
  await assert.rejects(rows("select public.wantiss_save_work_artwork($1,$2,$3,$4,true,'Replacement caption',$5,true,false,'auto',null)",
    [owner,id(60),id(80),id(79),attachment]),{code:'22023'});
  await rows("select public.wantiss_set_published_work_privacy($1,false)",[id(60)]);
  await rows("select public.wantiss_set_contact_moment_privacy($1,'public')",[momentId]);
  await rows("update public.flyz_moments set visibility='public' where id=$1",[flyzId]);
  await assert.rejects(rows("update public.flyz_moments set media_url='different.jpg' where id=$1",[flyzId]),{code:'22023'});
  assert.equal((await rows("delete from storage.objects where bucket_id='wantiss-moments' and name=$1 returning name",[owner+'/photo.jpg'])).length,0);
  await as('authenticated',other);
  assert.equal((await works(owner)).some((work:{id:string})=>work.id===id(60)),true);
  assert.equal((await rows("select id from public.wantiss_moments where id=$1",[momentId])).length,1);
  assert.deepEqual(await comments('moment',momentId),[]);
  assert.equal((await rows("select id from public.wantiss_get_person_moments($1) where id=$2",[owner,momentId])).length,1);
  await assert.rejects(rows("select public.wantiss_set_contact_moment_privacy($1,'private')",[momentId]),{code:'42501'});
  await as('authenticated',viewer);
  assert.equal((await rows("select id from public.wantiss_moments where id=$1",[momentId])).length,0);
  await as('authenticated',owner);
  await rows("select public.wantiss_set_contact_moment_privacy($1,'private')",[momentId]);
  await as('authenticated',other);
  assert.equal((await rows("select id from public.wantiss_moments where id=$1",[momentId])).length,0);
  assert.equal((await rows("select id from public.wantiss_get_person_moments($1) where id=$2",[owner,momentId])).length,0);
  await assert.rejects(comments('moment',momentId),{code:'22023'});
  await as('postgres');
  await assert.rejects(rows("update public.wantiss_moments set body='Replacement text' where id=$1",[momentId]),{code:'22023'});
  await rows('delete from auth.users where id=$1',[owner]);
  assert.equal((await rows("select count(*)::int as count from private.wantiss_profile_targets where source='work'"))[0].count,0);
 } finally { await db.close(); }
});
