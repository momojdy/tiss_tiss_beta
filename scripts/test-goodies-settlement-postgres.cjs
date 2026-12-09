/* Native PostgreSQL races: a validated network-isolated container or a self-created socket-only temporary cluster. No database URL is accepted. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn,execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),nativeIndex=process.argv.indexOf('--native-bin'),native=nativeIndex>=0;
const container=process.argv[process.argv.indexOf('--container')+1];
if(!native&&(!process.argv.includes('--container')||!/^wantiss-goodies-settlement-[a-z0-9-]+$/.test(container||'')))throw Error('Use a named isolated test container or --native-bin for a self-created temporary cluster; database URLs are never accepted.');
const database=process.argv.includes('--database')?process.argv[process.argv.indexOf('--database')+1]:'postgres';if(database!=='postgres'&&!/^goodies_[a-z0-9_]+$/.test(database))throw Error('Only synthetic goodies_* database names are accepted.');
let env={...process.env};for(const key of ['DOCKER_HOST','DOCKER_CONTEXT','DOCKER_TLS','DOCKER_TLS_VERIFY','DOCKER_CERT_PATH'])delete env[key];
const base=['--host=unix:///var/run/docker.sock'];
const docker=(args)=>execFileSync('docker',[...base,...args],{env,encoding:'utf8',maxBuffer:8*1024*1024});
let nativeBin,nativeRoot,socket,stopped=false;
function cleanupNative(){if(!nativeRoot||stopped)return;stopped=true;try{execFileSync(path.join(nativeBin,'pg_ctl'),['-D',path.join(nativeRoot,'data'),'-m','fast','-w','stop'],{env,stdio:'ignore'});fs.rmSync(nativeRoot,{recursive:true,force:true});}catch{console.warn('Synthetic cluster retained for inspection:',nativeRoot);}}
let execute,queryArgs;
if(native){
 if(database!=='postgres')throw Error('The native mode always creates its own fresh postgres database.');
 nativeBin=fs.realpathSync(process.argv[nativeIndex+1]);
 for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','SUPABASE_DB_URL','SUPABASE_SERVICE_ROLE_KEY','STRIPE_SECRET_KEY'].includes(key))delete env[key];
 env={...env,LANG:'C.UTF-8',LC_ALL:'C.UTF-8',TZ:'UTC',LD_LIBRARY_PATH:[path.resolve(nativeBin,'../lib'),env.LD_LIBRARY_PATH].filter(Boolean).join(':'),PGPASSFILE:'/dev/null',PGSERVICEFILE:'/dev/null'};
 assert.match(execFileSync(path.join(nativeBin,'postgres'),['--version'],{env,encoding:'utf8'}),/PostgreSQL\) 17\.6\s*$/);
 nativeRoot=fs.mkdtempSync(path.join(os.tmpdir(),'wantiss-goodies-postgres-'));fs.chmodSync(nativeRoot,0o700);socket=path.join(nativeRoot,'socket');fs.mkdirSync(socket,{mode:0o700});
 execFileSync(path.join(nativeBin,'initdb'),['-D',path.join(nativeRoot,'data'),'-U','postgres','--auth=trust','--no-locale','--encoding=UTF8','--no-sync'],{env,stdio:'ignore'});
 execFileSync(path.join(nativeBin,'pg_ctl'),['-D',path.join(nativeRoot,'data'),'-l',path.join(nativeRoot,'server.log'),'-o',`-k ${socket} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{env,stdio:'ignore'});
 process.on('exit',cleanupNative);
 execute=process.execPath;queryArgs=[path.join(__dirname,'goodies-postgres-client.cjs'),'-h',socket,'-U','postgres','-d','postgres','-X','-q','-tA','-v','ON_ERROR_STOP=1'];
}else{
 const info=JSON.parse(docker(['inspect',container]))[0];assert.equal(info.HostConfig.NetworkMode,'none','Test container must have no network');assert.match(info.Config.Image,/^postgres:17\.6-alpine/);assert.ok(!info.Mounts.some(m=>m.Type==='bind'),'Host-mounted data is prohibited');
 execute='docker';queryArgs=[...base,'exec',container,'psql','-U','postgres','-d',database,'-X','-q','-tA','-v','ON_ERROR_STOP=1'];
 let ready=false;for(let attempt=0;attempt<80;attempt++){try{docker(['exec',container,'pg_isready','-h','127.0.0.1','-U','postgres']);ready=true;break;}catch{Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250);}}assert.ok(ready,'Synthetic PostgreSQL did not become ready');
}
const sql=query=>execFileSync(execute,[...queryArgs,'-c',query],{env,encoding:'utf8',maxBuffer:8*1024*1024}).trim();
assert.equal(sql("begin;select 'goodies_query_transport_ready';commit;"),'goodies_query_transport_ready','The query transport must return rows without PostgreSQL command-status tags.');
if(native){assert.equal(sql('show listen_addresses'),'');assert.equal(sql('show unix_socket_directories'),socket);assert.equal(fs.realpathSync(sql('show data_directory')),fs.realpathSync(path.join(nativeRoot,'data')));assert.equal(fs.statSync(nativeRoot).uid,process.getuid());}
assert.equal(sql("select count(*) from pg_namespace where nspname='auth'"),'0','Use a fresh synthetic test database; existing data is never reset.');
const reaudit=process.argv.includes('--reaudit'),sharedBill=process.argv.includes('--shared-bill')||reaudit;
const {bootstrap,files,upstreamFiles,forwardFiles}=require('./goodies-isolated-schema.cjs')({reaudit,sharedBill,courierBaseline:process.argv.includes('--courier-baseline')});
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'goodies-native-settlement-')),file=path.join(temp,'bootstrap.sql');fs.writeFileSync(file,bootstrap);
try{if(native)execFileSync(execute,[...queryArgs,'-f',file],{env,encoding:'utf8',maxBuffer:8*1024*1024});else{docker(['cp',file,container+':/tmp/goodies-bootstrap.sql']);docker(['exec',container,'psql','-U','postgres','-d',database,'-X','-v','ON_ERROR_STOP=1','-f','/tmp/goodies-bootstrap.sql']);}}finally{fs.rmSync(temp,{recursive:true,force:true});}
const uid='80000000-0000-4000-8000-000000000001',other='80000000-0000-4000-8000-000000000002',business='80000000-0000-4000-8000-000000000003';let count=100;
sql(`insert into auth.users(id,email_confirmed_at) values('${uid}',now()),('${other}',now());insert into public.profiles(id,full_name) values('${uid}','Synthetic vendor'),('${other}','Synthetic customer');insert into public.businesses(id,name,verification) values('${business}','Synthetic race merchant','verified');insert into public.business_members(business_id,user_id,role) values('${business}','${uid}','owner');insert into public.wallets(user_id,balance) values('${uid}',100);insert into public.exchange_rates(from_currency,to_currency,wantiss_rate,market_rate,is_active,expires_at) values('USD','HTG',100,100,true,now()+interval '1 day');insert into public.goodies_store_schedules(business_id,store_id,is_live,accept_cash_on_delivery,delivery_modes,hours) values('${business}','race-store',true,true,array['pickup','delivery'],(select jsonb_object_agg(day,jsonb_build_object('open','00:00','close','00:00','closed',false)) from unnest(array['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']) day));insert into public.wantiss_cms_content(content_key,locale,version,status,payload,created_by,updated_by) values('goodies.content','en',1,'published','{"v":5,"fees":{"svc":1,"pay":{"Cash":true,"Wallet":true}}}','${uid}','${uid}');update private.goodies_settlement_config set enabled=true,starts_at=now()-interval '1 hour';`);
function order(method,total){const id='80000000-0000-4000-8000-'+String(count++).padStart(12,'0');sql(`insert into public.goodies_orders(id,order_code,business_id,customer_id,store_id,status,order_type,items,subtotal,delivery_fee,service_fee,discount,tip,total,payment_method,payment_status,self_delivery,acceptance_deadline_at) values('${id}','RACE-${count}','${business}','${other}','race-store','placed','pickup','[]',${total-1},0,1,0,0,${total},'${method}','${method==='cash'?'pending':'paid'}',true,now()+interval '15 minutes');`);return id;}
function complete(id){sql(`update public.goodies_orders set status='completed',delivered_at=now(),customer_confirmed_at=now() where id='${id}';update private.goodies_order_settlements set hold_until=now()-interval '8 days' where order_id='${id}';`);}
function request(query,name,actor=uid,beforeCommit='select pg_sleep(0.8)'){const role=typeof actor==='object'&&actor?actor.role:'authenticated',user=typeof actor==='object'?(actor?.user||''):actor;assert.ok(['authenticated','service_role'].includes(role));return new Promise(resolve=>{const body=`begin;set application_name='goodies_concurrency_${name}';set local role ${role};select set_config('request.jwt.claim.sub','${user}',true);${query};${beforeCommit};commit;`;const child=spawn(execute,[...queryArgs,'-c',body],{env});let stdout='',stderr='';child.stdout.on('data',d=>stdout+=d);child.stderr.on('data',d=>stderr+=d);child.on('error',e=>resolve({code:-1,stdout,stderr:String(e)}));child.on('close',code=>resolve({code,stdout,stderr}));});}
async function race(first,second,name,actors=[uid,uid]){const results=Promise.all([request(first,name+'1',actors[0]),request(second,name+'2',actors[1])]);let blocked=false;for(let n=0;n<40;n++){await new Promise(r=>setTimeout(r,75));if(Number(sql("select count(*) from pg_stat_activity where application_name like 'goodies_concurrency_%' and wait_event_type='Lock'"))>0){blocked=true;break;}}const values=await results;assert.ok(blocked,'Test did not observe overlapping lock contention: '+JSON.stringify(values));return values;}
async function raceAfterLock(first,second,name,actors){
 assert.match(name,/^[a-z0-9_]+$/);
 // Keep the first transaction open until PostgreSQL identifies it as the blocker.
 // A fixed pause allows a slow Docker exec to start after the first commit.
 const barrier=`reset role;do $race_barrier$
 declare deadline timestamptz:=clock_timestamp()+interval '10 seconds';
 begin
  loop
   perform pg_stat_clear_snapshot();
   exit when exists(select 1 from pg_stat_activity
    where application_name='goodies_concurrency_${name}2' and pg_backend_pid()=any(pg_blocking_pids(pid)));
   if clock_timestamp()>=deadline then raise exception 'Second transaction never waited for the first';end if;
   perform pg_sleep(0.05);
  end loop;
 end $race_barrier$;select 'observed_ordered_lock'`;
 const started=request(first,name+'1',actors[0],barrier);let firstSleeping=false;
 for(let n=0;n<40;n++){await new Promise(r=>setTimeout(r,50));if(Number(sql(`select count(*) from pg_stat_activity where application_name='goodies_concurrency_${name}1' and wait_event='PgSleep'`))>0){firstSleeping=true;break;}}
 if(!firstSleeping){const result=await started;assert.fail('First synthetic transaction did not reach its lock barrier: '+name+' '+JSON.stringify(result));}
 const pending=request(second,name+'2',actors[1]);
 const values=await Promise.all([started,pending]);
 assert.match(values[0].stdout,/^observed_ordered_lock$/m,'Second transaction did not contend for the locked order: '+JSON.stringify(values));
 return values;
}
(async()=>{
 console.log('PASS: PostgreSQL '+sql('show server_version')+'; full '+(files.length+(sharedBill?2:0)+upstreamFiles.length+forwardFiles.length)+'-migration package applied in '+(native?'a self-created socket-only temporary cluster.':'a network-isolated synthetic container.'));
 if(reaudit)require('./goodies-activation-checks.cjs')({sql,root,order});
 if(reaudit){
  const fingerprint=()=>sql("select jsonb_build_object('functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'definition',md5(pg_get_functiondef(p.oid)),'owner',p.proowner,'acl',p.proacl) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('place_goodies_card_order_once','enqueue_goodies_card_refund')),'bindingAcl',(select relacl::text from pg_class where oid='public.stripe_customers'::regclass),'bindingPolicies',(select jsonb_agg(to_jsonb(p) order by policyname) from pg_policies p where schemaname='public' and tablename='stripe_customers'))");
  const before=fingerprint();
  for(const name of ['20261121162019_goodies_card_checkout_attempt_identifier.sql','20261121162035_goodies_preserve_card_refund_queue_leases.sql','20261121162650_goodies_server_owned_stripe_customer_bindings.sql'])sql(fs.readFileSync(path.join(root,'supabase/migrations',name),'utf8'));
  assert.equal(fingerprint(),before,'Repeated payment migrations changed their authorization or function definitions');
  const original=['place-goodies-card-order-once-before-20261121.sql','enqueue-card-refund-before-20261121.sql'].map(name=>fs.readFileSync(path.join(root,'docs/goodies/acceptance-20261121/backend-baselines',name),'utf8').trimEnd()+';').join('\n');
  sql('begin;\n'+original+"\ngrant insert on public.stripe_customers to authenticated;create policy \"Users can insert their own Stripe customer\" on public.stripe_customers for insert to authenticated with check((select auth.uid())=user_id);rollback;");
  assert.equal(fingerprint(),before,'Transaction rollback did not restore protected payment definitions and privileges');
  console.log('PASS: payment migration replay and transactional recovery preserve exact function ownership, grants and binding policies.');
 }
 const a=order('cash',30),b=order('cash',30),accept=await race(`select public.accept_goodies_order('${a}')`,`select public.accept_goodies_order('${b}')`,'accept');assert.equal(accept.filter(x=>x.code===0).length,1,JSON.stringify(accept));assert.equal(Number(sql(`select sum(cash_sales_htg) from private.goodies_order_settlements where business_id='${business}'`)),3000);console.log('PASS: concurrent cash acceptance cannot exceed the 5000 HTG sales allowance.');
 const accepted=sql(`select id from public.goodies_orders where status='accepted'`);complete(accepted);
 const earn=order('wallet',11);complete(earn);
 const payout=await race(`select public.goodies_request_vendor_payout('${business}',9,'wal',null,'race-unique-one')`,`select public.goodies_request_vendor_payout('${business}',9,'wal',null,'race-unique-two')`,'withdraw');assert.equal(payout.filter(x=>x.code===0).length,1,JSON.stringify(payout));assert.equal(Number(sql(`select balance from public.wallets where user_id='${uid}'`)),109);console.log('PASS: concurrent distinct withdrawal requests cannot spend the same earnings.');
 const secondEarn=order('wallet',11);complete(secondEarn);const duplicates=await race(`select public.goodies_request_vendor_payout('${business}',9,'wal',null,'race-same-retry')`,`select public.goodies_request_vendor_payout('${business}',9,'wal',null,'race-same-retry')`,'retry');assert.equal(duplicates.filter(x=>x.code===0).length,2,JSON.stringify(duplicates));assert.equal(Number(sql(`select balance from public.wallets where user_id='${uid}'`)),118);assert.equal(Number(sql("select count(*) from public.wallet_transactions where activity_type='goodies_vendor_payout'")),2);console.log('PASS: overlapping retries return one payout and create one wallet credit.');
 const commission=await race(`select public.goodies_pay_cash_commission('${business}','same-commission-key')`,`select public.goodies_pay_cash_commission('${business}','same-commission-key')`,'commission');assert.equal(commission.filter(x=>x.code===0).length,2,JSON.stringify(commission));assert.equal(Number(sql("select count(*) from public.wallet_transactions where activity_type='goodies_cash_commission'")),1);assert.equal(Number(sql(`select balance from public.wallets where user_id='${uid}'`)),114.1);console.log('PASS: concurrent commission retries create one debit and release the settled sales allowance.');

 sql(`update public.goodies_store_schedules set category='groceries',min_order=0 where store_id='race-store';`);
 const product=sql(`insert into public.goodies_products(business_id,name,price,stock,is_available,review_status) values('${business}','Synthetic group race product',10,20,true,'approved') returning id`).split('\n')[0];
 const group=sql(`insert into public.goodies_group_orders(invite_code,store_id,host_user_id) values('NATIVE01','race-store','${uid}') returning id`).split('\n')[0];
 assert.match(product,/^[0-9a-f-]{36}$/);assert.match(group,/^[0-9a-f-]{36}$/);
 sql(`update public.goodies_products set review_status='approved',is_available=true where id='${product}';insert into public.goodies_group_order_members(group_id,user_id,role) values('${group}','${uid}','host');insert into public.goodies_group_order_items(group_id,user_id,line_key,product_id,quantity) values('${group}','${uid}','group-line','${product}',1);`);
 const preview=JSON.parse(sql(`with actor as materialized(select set_config('request.jwt.claim.sub','${uid}',true)) select public.goodies_group_order_checkout_preview('${group}') from actor`));
 const quote=total=>JSON.stringify({_goodies_expected_total:total,_goodies_expected_items:preview.items}).replaceAll("'","''");
 const checkout=total=>`select * from public.goodies_group_order_checkout('native-group-${group}','${group}','pickup',null,'${quote(total)}'::jsonb,'50937000000',0,null)`;
 const before=Number(sql(`select balance from public.wallets where user_id='${uid}'`));
 const stale=await request(checkout(1),'group_stale');assert.notEqual(stale.code,0);assert.match(stale.stderr,/Review the updated group total/);assert.equal(Number(sql(`select balance from public.wallets where user_id='${uid}'`)),before);console.log('PASS: a stale group quote is rejected before the real synthetic Wallet is debited.');
 const groupRetries=await race(checkout(11),checkout(11),'group_checkout');assert.equal(groupRetries.filter(x=>x.code===0).length,2,JSON.stringify(groupRetries));
 assert.ok(Math.abs(Number(sql(`select balance from public.wallets where user_id='${uid}'`))-(before-11))<0.001);
 assert.equal(Number(sql(`select count(*) from public.goodies_orders o join public.goodies_group_orders g on g.order_id=o.id where g.id='${group}' and o.customer_id='${uid}' and o.payment_status='paid'`)),1);
 assert.equal(Number(sql(`select stock from public.goodies_products where id='${product}'`)),19);
 console.log('PASS: overlapping group checkout retries create one real synthetic paid order, reserve stock once and debit Wallet once.');
 if(sharedBill)await require('./goodies-shared-bill-races.cjs')({sql,race});
 if(reaudit)await require('./goodies-restriction-races.cjs')({sql,raceAfterLock,uid,business,product});
 if(reaudit)await require('./goodies-courier-races.cjs')({sql,race,raceAfterLock,root,order});
 if(reaudit)await require('./goodies-push-races.cjs')({sql,race,request});
 if(reaudit)await require('./goodies-fx-checks.cjs')({sql,race,root});
 if(process.argv.includes('--catalog-output')){
  const output=process.argv[process.argv.indexOf('--catalog-output')+1];
  const catalog=JSON.parse(sql(`select jsonb_build_object('functions',(select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,'names',p.proargnames,'modes',p.proargmodes,'inputCount',p.pronargs,'defaultCount',p.pronargdefaults)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')),'relations',(select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,'columns',(select jsonb_agg(a.attname order by a.attnum) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped))) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and c.relkind in ('r','v','m','p')),'buckets',(select jsonb_agg(id) from storage.buckets))`));
  fs.writeFileSync(output,JSON.stringify(catalog,null,2)+'\n');
 }
 console.log('All native PostgreSQL race tests passed; no production connection or real money was used.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(cleanupNative);
