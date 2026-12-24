// Run from Consumer root. No host ports, network egress, outside identities or media files.
const {execFileSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const {randomBytes,createHmac}=require('node:crypto');
const assert=require('node:assert/strict');
const read=p=>readFileSync(p,'utf8');
const storageImage=read('scripts/test-goodies-local-api.cjs').match(/images.storage='(supabase\/storage-api:[^']+)'/)[1];
const db='d24-voice-'+randomBytes(6).toString('hex'),api=db+'-api';
function docker(args,input){
 try{return execFileSync('docker',['--host=unix:///var/run/docker.sock',...args],{input,encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:240000}).trim();}
 catch(e){throw new Error('Disposable '+args[0]+' failed '+(args.includes('psql')?String(e.stderr).split('\n')[0]:'check pinned local images and Docker'));}
}
const sql=q=>docker(['exec','-i',db,'psql','-XAtq','-U','postgres','-v','ON_ERROR_STOP=1'],q);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const secret=randomBytes(48).toString('hex');
function jwt(role,sub){
 const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 const body=enc({alg:'HS256',typ:'JWT'})+'.'+enc({role,sub,exp:Math.floor(Date.now()/1000)+900});
 return body+'.'+createHmac('sha256',secret).update(body).digest('base64url');
}
const uid=n=>'00000000-0000-4000-8000-00000000000'+n;
const [sender,peer,other,thread,mid]=[1,2,3,4,5].map(uid);
const key='wantiss-voice-notes/'+thread+'/'+sender+'/'+mid+'.ogg';
function call(method,url,user,body,mime='application/json'){
 const token=user==='service'?jwt('service_role'):user?jwt('authenticated',user):null;
 const script=`(async()=>{
 const r=await fetch('http://127.0.0.1:5000'+${JSON.stringify(url)},{method:${JSON.stringify(method)},headers:${JSON.stringify({
 'Content-Type':mime,...(token?{Authorization:'Bearer '+token}:{})})},body:${typeof body==='number'?'Buffer.alloc('+body+')':body?'JSON.stringify('+JSON.stringify(body)+')':'undefined'}});
 let data=null;if((r.headers.get('content-type')||'').includes('json'))data=await r.json();
 console.log(JSON.stringify({status:r.status,signed:data?.signedURL,error:data?.error,code:data?.statusCode}));
 })()`;
 return JSON.parse(docker(['exec','-i',api,'node','-'],script));
}
const sign=(user,ttl=300)=>call('POST','/object/sign/'+key,user,{expiresIn:ttl});
let step=0;const denied=r=>assert.ok([400,401,403,404,413,415].includes(r.status),'Expected denial '+(++step)+', got '+r.status+' code '+r.code);
(async()=>{
 docker(['run','-d','--network','none','--name',db,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17.6-bookworm@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3']);
 for(let i=0;i<80;i++){try{docker(['exec',db,'pg_isready','-q','-U','postgres','-h','127.0.0.1']);break;}catch{await wait(250);}}
 sql(`create schema auth;create schema extensions;create schema private;create role anon;create role authenticated;create role service_role bypassrls;
 grant usage on schema auth to anon,authenticated,service_role;
 create function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;`);
 const env={ANON_KEY:jwt('anon'),SERVICE_KEY:jwt('service_role'),AUTH_JWT_SECRET:secret,DATABASE_URL:'postgres://postgres@127.0.0.1/postgres',DATABASE_SEARCH_PATH:'storage,public,extensions',DB_INSTALL_ROLES:true,STORAGE_BACKEND:'file',FILE_STORAGE_BACKEND_PATH:'/tmp/files',GLOBAL_S3_BUCKET:'fixture',TENANT_ID:'fixture',REGION:'local',ENABLE_IMAGE_TRANSFORMATION:false,PG_QUEUE_ENABLE:false,VECTOR_ENABLED:false,WORKERS_NUM:1,SERVER_PORT:5000,SERVER_HOST:'127.0.0.1'};
 docker(['run','-d','--name',api,'--network','container:'+db,...Object.entries(env).flatMap(([k,v])=>['-e',k+'='+v]),storageImage]);
 for(let i=0;i<100;i++){
  if(docker(['inspect','-f','{{.State.Running}}',api])!=='true')throw Error('Storage exited');
  if(sql("select to_regclass('storage.migrations') is not null")==='t'&&sql('select max(id) from storage.migrations')==='79')break;
  await wait(250);
 }
 assert.equal(sql('select max(id) from storage.migrations'),'79');
 sql(`grant usage on schema storage to authenticated,anon,service_role; grant all on storage.objects to service_role; create table conversations(id uuid,participant_ids uuid[],business_id uuid,status text,customer_id uuid,feature text);
 create table business_members(user_id uuid,business_id uuid);
 create table message_hidden_for_user(user_id uuid,message_id uuid);
 create table messages(id uuid primary key,sender_id uuid,conversation_id uuid,body text,recalled_at timestamptz,reply_to_id uuid);
 grant insert on messages to authenticated;grant select on conversations,business_members,message_hidden_for_user,messages to authenticated;
 insert into conversations values('${thread}',array['${sender}','${peer}']::uuid[],null,'active',null,'group');`);
 for(const f of ['20261221163813_wantiss_voice_notes','20261221164039_wantiss_voice_note_visibility'])sql(read('supabase/migrations/'+f+'.sql'));
 sql(read(__dirname+'/../forward/voice.unversioned.sql'));
 const upload=(who,n,mime='audio/ogg')=>call('POST','/object/'+key,who,n,mime);
 denied(upload(other,20));denied(upload(sender,20,'text/plain'));const excessive=upload(sender,6291457);
 if(excessive.status===200){
  console.log('Storage accepted oversize request, persisted bytes',sql("select metadata->>'size' from storage.objects"));
  const rejected=sql(`set role authenticated;set request.jwt.claim.sub='${sender}';do $$begin
   perform wantiss_send_voice_message('${thread}','${mid}','audio/ogg',500,null);
   raise exception 'Oversize send accepted'; exception when invalid_parameter_value then null;end$$;select count(*) from messages;`);
  assert.equal(rejected,'0');denied(sign(peer));
  assert.equal(call('DELETE','/object/wantiss-voice-notes','service',{prefixes:[key.split('/').slice(1).join('/')]}).status,200);
 }else denied(excessive);
 const sent=upload(sender,20);assert.equal(sent.status,200);
 denied(upload(sender,20));denied(sign(peer));denied(sign(other));
 assert.equal(sign(sender).status,200); console.log('PASS staged sender, denied recipients, duplicate upload, MIME and oversize send rejection');
 sql(`set role authenticated;select set_config('request.jwt.claim.sub','${sender}',false);select wantiss_send_voice_message('${thread}','${mid}','audio/ogg',500,null);`);
 denied(sign(other));const short=sign(peer,8);assert.equal(short.status,200);
 assert.ok(short.signed?.startsWith('/object/sign/'));
 const playback=()=>call('GET',short.signed,null).status;
 assert.equal(playback(),200); console.log('PASS signed playback after message commit');
 sql(`insert into message_hidden_for_user values('${peer}','${mid}');`);
 denied(sign(peer));await wait(9300);
 assert.ok([400,401,403].includes(playback()));
 sql(`delete from message_hidden_for_user; update conversations set participant_ids=array['${sender}']::uuid[];`);
 denied(sign(peer));
 assert.equal(call('DELETE','/object/wantiss-voice-notes','service',{prefixes:[key.split('/').slice(1).join('/')]}).status,200);
 assert.equal(sql('select count(*) from storage.objects'),'0');
 console.log('PASS pinned local Storage, 79 migrations, upload RLS, MIME and size, duplicate denial, stage and hide gates, signed read and expiry, revocation and fixture cleanup');
})().finally(()=>{for(const name of [api,db])try{docker(['rm','-fv',name]);}catch{}}).catch(e=>{console.error(e.message,e.stack.split('\n').filter(x=>x.includes('storage.cjs')).map(x=>x.slice(x.indexOf('storage.cjs'))));process.exitCode=1;});
