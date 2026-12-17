const assert = require('node:assert/strict');
const { spawn, spawnSync, execFileSync } = require('node:child_process');
const { createHmac, randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');

const postgresImage = 'postgres:17.6-bookworm@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3';
const realtimeImage = 'supabase/realtime:v2.177.1@sha256:d7592d8b5dc9dff915ffe4494b32b55cd3e3453f8a60a36ca24e0a97d46b600d';
const authImage = 'supabase/gotrue:v2.197.0@sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b';
const restImage = 'postgrest/postgrest:v14.18@sha256:c7cd7e265a85b05248abf53f4473fcec7e327c282d0bd0cf60f1551996d09fcf';
const canonical = process.env.WANTISS_MESSAGING_CAPTURE;
const relayImage = 'haproxy:3.2-alpine@sha256:7816a9801a6846b912bc37e48529808e2fa87c3c47992441940f68e393ebcfeb';
const dockerHost = '--host=unix:///var/run/docker.sock';
const root = path.resolve(__dirname,'..');
const sql = name => readFileSync(path.join(root,name),'utf8');
const { createClient } = require(path.join(process.env.WANTISS_CONSUMER_ROOT,'node_modules/@supabase/supabase-js'));
const docker = (args, input) => execFileSync('docker',[dockerHost,...args],{
  input,encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:20000,
}).trim();

test('real Supabase Realtime sockets authorize one account and transport an opaque private refresh', async () => {
  const network = 'wantiss-wp05-realtime-' + randomBytes(6).toString('hex');
  const database = network+'-db', realtime = network+'-rt', relay = network+'-relay';
  const target = 'realtime-dev.supabase-realtime';
  const authServer=network+'-auth', restServer=network+'-rest';
  const jwtSecret = randomBytes(32).toString('hex');
  const encrypt = randomBytes(8).toString('hex');
  const serverSecret = randomBytes(48).toString('hex');
  const clusterCookie = randomBytes(20).toString('hex');
  const relayProcesses = new Set(), upgradedSockets = new Set(), clients = [];
  let buyer = '00000000-0000-4000-8000-000000000001';
  let other = '00000000-0000-4000-8000-000000000002';
  const group = '00000000-0000-4000-8000-000000000003';
  const signature = (role,sub) => {
    const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
    const payload = { role, aud:role, exp:Math.floor(Date.now()/1000)+300 };
    if (sub) payload.sub = sub;
    const unsigned = encode({ alg:'HS256',typ:'JWT' })+'.'+encode(payload);
    return unsigned+'.'+createHmac('sha256',jwtSecret).update(unsigned).digest('base64url');
  };
  const pg = statement => docker(['exec','-i',database,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],statement);
  const listener = createServer((req,res) => res.writeHead(404).end());
  function http(host,port,route,body,token,method = body === undefined ? 'GET' : 'POST',extraHeaders = {}) {
    assert.ok(['GET','POST'].includes(method));
    const headers = {'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token}),...extraHeaders};
    const response=spawnSync('docker',[dockerHost,'exec',relay,'/bin/busybox','wget','-Y','off','-T','4','-S','-O','-',
      ...Object.entries(headers).flatMap(([key,value])=>['--header',key+': '+value]),
      ...(body===undefined?[]:['--post-data',JSON.stringify(body)]),'http://'+host+':'+port+route],
    {encoding:'utf8',timeout:12000});
    const status=Number(response.stderr?.match(/HTTP\/1\.[01] (\d+)/)?.[1]);
    const raw=response.stdout;
    return {status,json:raw ? JSON.parse(raw) : null};
  }
  async function waitFor(check, description, milliseconds = 15000) {
    const end = Date.now()+milliseconds;
    do {
      const value = await check();
      if (value) return value;
      await delay(160);
    } while (Date.now() < end);
    throw new Error(description+' did not become ready.');
  }
  function environment(values) {
    return Object.entries(values).flatMap(([key,value])=>['-e',key+'='+value]);
  }

  try {
    docker(['network','create','--internal',network]);
    assert.equal(docker(['network','inspect','-f','{{.Internal}}',network]),'true');
    docker(['run','-d','--name',database,'--network',network,'--network-alias','db',
      '-e','POSTGRES_HOST_AUTH_METHOD=trust',postgresImage,'-c','wal_level=logical']);
    await waitFor(() => {
      try { return docker(['logs',database]).includes('PostgreSQL init process complete; ready for start up.') &&
        pg("select current_setting('wal_level');") === 'logical'; } catch { return false; }
    },'Local PostgreSQL');
    pg(`create role anon; create role authenticated; create role service_role;
        create role dashboard_user; create role supabase_admin;
        create role supabase_realtime_admin;
        create schema _realtime; create schema realtime; create schema private; create schema auth;
        grant usage on schema auth to anon, authenticated, service_role;
        create function auth.uid() returns uuid language sql stable as $$
          select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
        $$;
        create table public.conversations(id uuid primary key,participant_ids uuid[] not null,feature text);
        create table public.message_participant_state(conversation_id uuid,user_id uuid,last_read_at timestamptz,
          primary key(conversation_id,user_id));
        create publication supabase_realtime;`);
    docker(['run','-d','--name',relay,'--network',network,'--entrypoint','/bin/busybox',
      relayImage,'sleep','600']);
    docker(['run','-d','--name',realtime,'--network',network,'--network-alias',target,
      ...environment({
        PORT:'4000', DB_HOST:'db', DB_PORT:'5432', DB_USER:'postgres', DB_PASSWORD:'local_fixture_only',
        DB_NAME:'postgres', DB_AFTER_CONNECT_QUERY:'SET search_path TO _realtime', DB_ENC_KEY:encrypt,
        API_JWT_SECRET:jwtSecret, METRICS_JWT_SECRET:jwtSecret, SECRET_KEY_BASE:serverSecret,
        RELEASE_COOKIE:clusterCookie, DB_SSL:'false',
        APP_NAME:'realtime', SEED_SELF_HOST:'true', RUN_JANITOR:'true', RLIMIT_NOFILE:'10000',
        ERL_AFLAGS:'-proto_dist inet_tcp +S 2:2', GEN_RPC_SOCKET_IP:'127.0.0.1', CLUSTER_STRATEGIES:'',
      }),realtimeImage]);
    // The managed tenant creates its actual message table and partition.
    await waitFor(()=>{
      try {
        return pg("select to_regclass('realtime.messages') is not null and exists "+
          "(select 1 from pg_inherits where inhparent=to_regclass('realtime.messages')) and "+
          "to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null;") === 't';
      } catch { return false; }
    },'Local Realtime tenant',35000);
    const anonymous = signature('anon');
    await waitFor(() => {
      try {
        const request = 'GET /api/tenants/realtime-dev/health HTTP/1.1\r\nHost: ' + target +
          '\r\nAuthorization: Bearer ' + anonymous +'\r\nConnection: close\r\n\r\n';
        const response=docker(['exec','-i',relay,'/bin/busybox','nc','-w','2',target,'4000'],request);
        return /^HTTP\/1\.[01] 200 /.test(response);
      } catch { return false; }
    },'Local Realtime HTTP endpoint',30000);
    pg(`grant usage on schema realtime to anon,authenticated,service_role;
        grant select,insert,update on realtime.messages to anon,authenticated,service_role;`);
    pg(sql('private-inbox-refresh.unversioned.sql'));
    let tokens;
    if (canonical) {
      const setup = require('../../next/messaging/canonical-inbox-auth.cjs');
      const startService = (alias, values) => {
        const [name,image] = alias==='auth-fixture' ? [authServer,authImage] : [restServer,restImage];
        docker(['run','-d','--name',name,'--network',network,'--network-alias',alias,...environment(values),image]);
      };
      const postgresAddress=docker(['inspect','-f','{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}',database]);
      assert.match(postgresAddress,/^\d+\.\d+\.\d+\.\d+$/);
      tokens = await setup({capturedPath:canonical,root,pg,startService,http,waitFor,jwtSecret,group,postgresAddress,
        serviceToken:signature('service_role')});
      ({buyer,other}=tokens);
    } else {
      pg(`insert into public.conversations values ('${group}',array['${buyer}','${other}']::uuid[],'group');`);
    }

    listener.on('upgrade',(request,socket,head)=>{
      if (!request.url.startsWith('/realtime/v1/websocket?')) { socket.destroy();return; }
      upgradedSockets.add(socket);
      const ref = spawn('docker',[dockerHost,'exec','-i',relay,'/bin/busybox','nc',target,'4000'],
        {stdio:['pipe','pipe','pipe']});
      relayProcesses.add(ref);
      ref.stderr.resume();
      const headers = request.rawHeaders;
      const forwarded=[request.method+' /socket'+request.url.slice('/realtime/v1'.length)+' HTTP/'+request.httpVersion];
      for (let i=0;i<headers.length;i+=2) {
        if(headers[i].toLowerCase()!=='host') forwarded.push(headers[i]+': '+headers[i+1]);
      }
      forwarded.push('Host: '+target,'\r\n');
      ref.stdin.write(forwarded.join('\r\n'));
      if(head.length)ref.stdin.write(head);
      ref.stdout.pipe(socket);socket.pipe(ref.stdin);
      ref.stdin.on('error',()=>socket.destroy());
      ref.on('error',()=>socket.destroy());
      ref.on('close',()=>{relayProcesses.delete(ref);socket.destroy();});
      socket.on('error',()=>ref.kill());
      socket.on('close',()=>{upgradedSockets.delete(socket);ref.kill();});
    });
    await new Promise((resolve,reject)=>listener.listen(0,'127.0.0.1',resolve).on('error',reject));
    const origin = 'http://127.0.0.1:'+listener.address().port;
    const topic = 'wantiss:inbox:'+buyer;
    async function subscribe(token, privateChannel, selectedTopic = topic) {
      const sdk=createClient(origin,anonymous,{ auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false} });
      clients.push(sdk);
      await sdk.realtime.setAuth(token);
      const received=[];
      const channel=sdk.channel(selectedTopic,{ config:{ private:privateChannel,broadcast:{ack:true} } })
        .on('broadcast',{event:'cursor_changed'}, message=>received.push(message));
      const status=await new Promise(resolve=>{
        const timer=setTimeout(()=>resolve('NO_REPLY'),10000);
        channel.subscribe((value,error)=>{
          if (['SUBSCRIBED','CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(value)) {
            clearTimeout(timer);
            resolve(error?.message?value+' '+error.message:value);
          }
        });
      });
      return {channel,received,status};
    }
    const ownerToken=tokens?.first ?? signature('authenticated',buyer);
    const otherToken=tokens?.peer ?? signature('authenticated',other);
    const [first,second] = await Promise.all([subscribe(ownerToken,true),subscribe(tokens?.second ?? ownerToken,true)]);
    assert.deepEqual([first.status,second.status],['SUBSCRIBED','SUBSCRIBED']);
    const [foreign,anonymousJoin,publicWatch,otherOwn] = await Promise.all([
      subscribe(tokens?.foreign ?? otherToken,true),subscribe(anonymous,true),subscribe(otherToken,false),
      subscribe(otherToken,true,'wantiss:inbox:'+other),
    ]);
    assert.match(foreign.status,/^CHANNEL_ERROR/);
    const peerOnOwnerTopic = canonical ? await subscribe(otherToken,true) : foreign;
    assert.match(peerOnOwnerTopic.status,/^CHANNEL_ERROR/);
    assert.match(anonymousJoin.status,/^CHANNEL_ERROR/);
    assert.equal(publicWatch.status,'SUBSCRIBED');
    assert.equal(otherOwn.status,'SUBSCRIBED');
    const spoof = await first.channel.send({type:'broadcast',event:'cursor_changed',payload:{}});
    assert.notEqual(spoof,'ok');

    const rpc = (name,token,args) => http('rest-fixture',3000,'/rpc/'+name,args,token);
    const secure = (token, conversation) => rpc('wantiss_secure_messages',token,{p_conversation_id:conversation});
    const count = (token, who) => {
      const result = rpc('wantiss_unread_message_counts',token,{p_expected_owner:who});
      assert.equal(result.status,200);
      return result.json.filter(row=>row.conversation_id===group).map(row=>Number(row.unread_count));
    };
    const cutoff = new Date().toISOString();
    const cursor = (token,who,time) => http('rest-fixture',3000,
      '/message_participant_state?on_conflict=conversation_id,user_id',
      {conversation_id:group,user_id:who,last_read_at:time},token,'POST',{Prefer:'resolution=merge-duplicates'});
    if (canonical) {
      assert.deepEqual(count(ownerToken,buyer),[1]);
      assert.deepEqual(count(tokens.second,buyer),[1]);
      assert.deepEqual(secure(tokens.foreign,group).json,[]);
      assert.equal(rpc('wantiss_unread_message_counts',tokens.foreign,{p_expected_owner:buyer}).status,403);
      assert.equal(cursor(otherToken,buyer,cutoff).status,403);
      assert.equal(cursor(ownerToken,buyer,cutoff).status,201);
    } else {
      pg(`insert into public.message_participant_state values ('${group}','${buyer}',now());`);
    }
    await waitFor(()=>first.received.length===1&&second.received.length===1,'Two private viewer devices');
    for (const event of [first.received[0],second.received[0]]) {
      assert.equal(event.event,'cursor_changed');
      assert.deepEqual(Object.keys(event.payload),['id']);
      assert.match(event.payload.id,/^[a-f0-9-]{36}$/i);
    }
    assert.equal(first.received[0].payload.id,second.received[0].payload.id);
    if (canonical) {
      assert.deepEqual(count(ownerToken,buyer),[]);
      assert.deepEqual(count(tokens.second,buyer),[]);
      assert.equal(cursor(tokens.second,buyer,cutoff).status,200);
      assert.equal(secure(ownerToken,tokens.friend).json[0].read_at,null);
      assert.equal(secure(otherToken,tokens.friend).json.length,1);
      pg(`update public.user_profile_visibility set show_read_receipts=true where user_id='${other}';`);
      assert.ok(secure(ownerToken,tokens.friend).json[0].read_at);
      assert.equal(http('rest-fixture',3000,'/messages?select=id,read_at',undefined,ownerToken).status,403);
      assert.deepEqual(http('rest-fixture',3000,'/message_participant_state?select=user_id,last_read_at',undefined,otherToken).json,[]);
      assert.equal(secure(ownerToken,tokens.store).json.length,1);
      pg(`delete from public.business_members where user_id='${buyer}';
        update public.conversations set participant_ids=array['${other}']::uuid[] where id='${group}';`);
      assert.deepEqual(secure(ownerToken,tokens.store).json,[]);
      assert.deepEqual(secure(tokens.second,group).json,[]);
      assert.equal(cursor(ownerToken,buyer,new Date().toISOString()).status,403);
      assert.deepEqual(http('rest-fixture',3000,'/message_participant_state?select=user_id',undefined,ownerToken).json,[]);
    } else {
      pg(`update public.message_participant_state set last_read_at=last_read_at where user_id='${buyer}';`);
    }
    await delay(500);
    assert.equal(first.received.length,1);
    assert.equal(second.received.length,1);
    for(const connection of [foreign,peerOnOwnerTopic,anonymousJoin,publicWatch,otherOwn]) assert.equal(connection.received.length,0);
    assert.equal(pg("select count(*) from pg_publication_tables where schemaname='public' and tablename='message_participant_state';"),'0');
    if (canonical) {
      pg(sql('private-inbox-refresh.rollback.sql'));
      pg(`update public.conversations set participant_ids=array['${buyer}','${other}']::uuid[] where id='${group}';`);
      assert.equal(cursor(tokens.second,buyer,new Date().toISOString()).status,200);
      assert.deepEqual(count(ownerToken,buyer),[]);
      await delay(500);
      assert.equal(first.received.length,1);
      assert.equal(second.received.length,1);
      console.log('PASS: two independent GoTrue sessions, real PostgREST unread readback, group and business revocation, receipt privacy and rollback.');
    }
    console.log('PASS: two real same-account WebSockets, owner-only join, no public or peer event, no spoof, opaque event ID.');
  } catch (error) {
    try {
      const logs=[realtime,...(canonical?[authServer,restServer]:[])].map(name=>{
        const report=spawnSync('docker',[dockerHost,'logs','--tail','8',name],{encoding:'utf8',timeout:5000});
        return (report.stdout??'')+'\n'+(report.stderr??'');
      }).join('\n');
      console.error(logs.replaceAll(jwtSecret,'[test secret]').replaceAll(encrypt,'[test secret]').replaceAll(serverSecret,'[test secret]').replaceAll(clusterCookie,'[test secret]'));
    } catch {}
    throw error;
  } finally {
    for(const sdk of clients) sdk.realtime.disconnect();
    for(const sock of upgradedSockets)sock.destroy();
    for(const proc of relayProcesses)proc.kill();
    if(listener.listening)await new Promise(resolve=>listener.close(resolve));
    for(const name of [authServer,restServer,relay,realtime,database])try{docker(['rm','-fv',name]);}catch{}
    try{docker(['network','rm',network]);}catch{}
  }
});
