const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),user=id(1),notification=id(2),business=id(3),project=id(4);
function load(file,imports={},extra={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,setTimeout,clearTimeout,require:name=>{if(imports[name])return imports[name];throw Error('Unexpected import '+name);},process:{env:{EXPO_PUBLIC_GOODIES_PUSH_RELEASED:'true'}},...extra});return module.exports;}
const notifications=load('src/features/Goodies/notifications.ts');
const routing=load('src/services/goodiesPushRouting.ts',{'../features/Goodies/notifications':notifications});
test('push payloads only contain validated notification/account references and cannot inject routes',()=>{
 assert.equal(routing.parseGoodiesPushReference({feature:'Goodies',notification_id:'invalid',user_id:user}),null);
 const ref=routing.parseGoodiesPushReference({feature:'Goodies',notification_id:notification,user_id:user,page:'finance',url:'javascript:bad'});
 assert.deepEqual(JSON.parse(JSON.stringify(ref)),{feature:'Goodies',notification_id:notification,user_id:user});
 assert.equal(routing.goodiesPushDestination({user_id:id(7),feature_name:'Goodies'},user),null);
 assert.equal(routing.goodiesPushDestination({user_id:user,feature_name:'Goodies',notification_type:'goodies_admin_alert'},user),null);
});
test('canonical notification records route to existing buyer, vendor and courier pages',()=>{
 const row={user_id:user,feature_name:'Goodies',notification_type:'goodies_order',metadata:{order_id:notification}};
 assert.deepEqual(JSON.parse(JSON.stringify(routing.goodiesPushDestination(row,user))),{mode:'buyer',route:'orders'});
 assert.equal(routing.goodiesPushDestination({...row,destination:'goodies_courier'},user).mode,'courier');
 const vendor={...row,notification_type:'goodies_vendor_product_review',destination:'business_goodies_products',metadata:{business_id:business}};
 assert.equal(routing.goodiesPushDestination(vendor,user).mode,'vendor');
 assert.equal(routing.goodiesPushDestination({...vendor,metadata:{business_id:'invalid'}},user),null);
 assert.equal(routing.goodiesPushDestination({...row,notification_type:'store_message',metadata:{conversation_id:notification}},user).route,'messages');
 assert.equal(routing.goodiesPushDestination({...row,notification_type:'store_message',destination:'messages',metadata:{conversation_id:notification,business_id:business}},user).mode,'vendor');
});
test('vendor review notifications focus a valid owned-workspace product and preserve the legacy list fallback',()=>{
 const target=productId=>notifications.goodiesBusinessNotificationTarget({
  notification_type:'goodies_vendor_product_review',metadata:{business_id:business,product_id:productId},
 },business);
 assert.deepEqual(JSON.parse(JSON.stringify(target(id(5)))),{page:'goodiesProducts',arg:{focus:id(5)}});
 assert.deepEqual(JSON.parse(JSON.stringify(target(undefined))),{page:'goodiesProducts'});
 assert.deepEqual(JSON.parse(JSON.stringify(target('bad-product-id'))),{page:'goodiesProducts'});
 assert.equal(notifications.goodiesBusinessNotificationTarget({
  notification_type:'goodies_vendor_product_review',metadata:{business_id:id(6),product_id:id(5)},
 },business),null);
});
function device({enabled=true,permission='granted',platform='android',environment='standalone',changeAccount=false,flag='true',warehouseFlag='false',warehouseEnabled=false}={}){
 const calls=[],storage=new Map();let sessions=0;
 const sdk={AndroidImportance:{HIGH:4},setNotificationChannelAsync:async()=>calls.push('channel'),getPermissionsAsync:async()=>{calls.push('permission');return{status:permission};},requestPermissionsAsync:async()=>{calls.push('request');return{status:permission};},getExpoPushTokenAsync:async args=>{calls.push(['token',args.projectId]);return{data:'ExponentPushToken[synthetic_device_123456]'};}};
 const client={auth:{getSession:async()=>({data:{session:{user:{id:changeAccount&&sessions++>0?id(9):user},access_token:'synthetic-session'}},error:null})},rpc:async(name,args)=>{calls.push({name,args});return{data:name==='goodies_push_registration_status'?{enabled,konsoliss_enabled:warehouseEnabled,project_id:project}:name==='goodies_register_push_device'?{status:'registered'}:null,error:null};}};
 const api=load('src/services/goodiesPush.ts',{'@react-native-async-storage/async-storage':{__esModule:true,default:{getItem:async key=>storage.get(key),setItem:async(key,v)=>storage.set(key,v),removeItem:async key=>storage.delete(key)}},'expo-constants':{__esModule:true,default:{executionEnvironment:environment,expoConfig:{extra:{eas:{projectId:project}}}}},'expo-notifications':sdk,'react-native':{Platform:{OS:platform}},'../lib/supabase':{supabase:client}},{process:{env:{EXPO_PUBLIC_GOODIES_PUSH_RELEASED:flag,EXPO_PUBLIC_KONSOLISS_PUSH_RELEASED:warehouseFlag}}});
 return{...api,calls,storage};
}
test('push registration respects rollout, native support and permission denial before storing tokens',async()=>{
 for(const [options,state] of [[{flag:'false'},'disabled'],[{enabled:false},'disabled'],[{platform:'web'},'unsupported'],[{environment:'storeClient'},'unsupported'],[{permission:'denied'},'permission-denied']]){
  const h=device(options);assert.equal(await h.registerGoodiesPushDevice(()=>true),state);assert.ok(!h.calls.some(call=>call.name==='goodies_register_push_device'));assert.equal(h.storage.size,0);
 }
});
test('SDK 58 registration creates the Android channel before permission and uses the configured project',async()=>{
 const h=device();assert.equal(await h.registerGoodiesPushDevice(()=>true),'registered');assert.ok(h.calls.indexOf('channel')<h.calls.indexOf('permission'));
 assert.ok(h.calls.some(call=>Array.isArray(call)&&call[0]==='token'&&call[1]===project));assert.equal(h.calls.find(call=>call.name==='goodies_register_push_device').args.p_project_id,project);
 assert.equal(h.storage.size,1);await h.unregisterGoodiesPushDevice();assert.equal(h.storage.size,0);assert.equal(h.calls.at(-1).name,'goodies_unregister_push_device');
});
test('a registration interrupted by an account change cannot register or cache the previous device operation',async()=>{
 const h=device({changeAccount:true});assert.equal(await h.registerGoodiesPushDevice(()=>true),'unavailable');assert.equal(h.storage.size,0);assert.ok(!h.calls.some(call=>call.name==='goodies_register_push_device'));
});

function hookHarness({cold=null,clearFailure=false,warehouse=false,pieceAllowed=true}={}){
 const slots=[],effects=[],events=[],alerts=[],opens=[],queries=[],reads=[],pieces=[];let cursor=0,scheduled=false,authenticated=false,account=user,fail=false,tap,cleared=0,last=cold;
 const render=()=>{cursor=0;api.useGoodiesPush(authenticated,true,destination=>opens.push(destination),warehouse);for(const run of effects.splice(0))run();};
 const schedule=()=>{if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;render();});};
 const react={useRef(value){const i=cursor++;return slots[i]??(slots[i]={current:value});},useState(value){const i=cursor++;if(!(i in slots))slots[i]=value;return[slots[i],next=>{const result=typeof next==='function'?next(slots[i]):next;if(result!==slots[i]){slots[i]=result;schedule();}}];},useEffect(fn,deps){const i=cursor++,previous=slots[i];if(!previous||deps.some((value,n)=>value!==previous.deps[n])){effects.push(()=>{previous?.cleanup?.();slots[i]={deps,cleanup:fn()};});}}};
 const notifications={setNotificationHandler(){},addNotificationResponseReceivedListener:fn=>{tap=fn;return{remove(){tap=null;}};},getLastNotificationResponseAsync:async()=>last,clearLastNotificationResponseAsync:async()=>{if(clearFailure)throw Error('OS response cache unavailable');last=null;cleared++;},addPushTokenListener:()=>({remove(){}})};
 const client={auth:{getUser:async()=>({data:{user:{id:account}},error:null}),getSession:async()=>({data:{session:{user:{id:account}}},error:null})},rpc:async(name,args)=>{pieces.push({name,args});return pieceAllowed?{data:{id:args.p_piece},error:null}:{data:null,error:Error('Not found')};},from(){const filters={};let updating=false;return{select(){return this;},update(value){reads.push(value);updating=true;return this;},eq(key,value){filters[key]=value;return this;},then(resolve){if(updating)return Promise.resolve({error:null}).then(resolve);},async maybeSingle(){queries.push(filters);if(fail)return{data:null,error:Error('private database credentials')};return{data:warehouse?{id:filters.id,user_id:filters.user_id,feature_name:'Konsoliss',notification_type:'konsoliss_warehouse_status',destination:'konsoliss',metadata:{piece_id:business}}:{id:filters.id,user_id:filters.user_id,feature_name:'Goodies',notification_type:'goodies_order',metadata:{order_id:notification}},error:null};}};}};
 const api=load('src/services/useGoodiesPush.ts',{'react':react,'react-native':{Alert:{alert:(_title,body)=>alerts.push(body)},AppState:{addEventListener:(_event,fn)=>{events.push(fn);return{remove(){const i=events.indexOf(fn);if(i>=0)events.splice(i,1);}};}}},'expo-notifications':notifications,'../lib/supabase':{supabase:client},'../features/Goodies/content':{label:(_key,fallback)=>fallback},'./goodiesPush':{GOODIES_PUSH_RELEASED:!warehouse,KONSOLISS_PUSH_RELEASED:warehouse,isGoodiesPushSupported:()=>true,registerGoodiesPushDevice:async()=> 'registered'},'./goodiesPushRouting':routing});
 render();return{opens,alerts,queries,reads,pieces,signIn(id=user){account=id;authenticated=true;render();},emit(reference){tap?.({notification:{request:{content:{data:reference}}}});},foreground(){for(const event of [...events])event('active');},offline(value){fail=value;},get cleared(){return cleared;}};
}
const drain=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));};
test('cold-start push waits for sign-in and routes one canonical notification after authentication',async()=>{
 const ref={feature:'Goodies',notification_id:notification,user_id:user},h=hookHarness({cold:{notification:{request:{content:{data:ref}}}}});
 await drain();assert.equal(h.queries.length,0);assert.equal(h.opens.length,0);h.signIn();await drain();assert.equal(h.opens.length,1);assert.equal(h.opens[0].route,'orders');assert.equal(h.cleared,1);
 h.emit(ref);await drain();assert.equal(h.opens.length,1);assert.equal(h.queries.length,1);
});
test('push addressed to another account cannot fetch or open that account notification',async()=>{
 const h=hookHarness();h.signIn(id(8));await drain();h.emit({feature:'Goodies',notification_id:notification,user_id:user});await drain();assert.equal(h.queries.length,0);assert.equal(h.opens.length,0);
});
test('notification cache cleanup failure cannot falsely report that successful navigation failed',async()=>{
 const h=hookHarness({clearFailure:true});h.signIn();await drain();h.emit({feature:'Goodies',notification_id:notification,user_id:user});await drain();assert.equal(h.opens.length,1);assert.equal(h.alerts.length,0);
 h.emit({feature:'Goodies',notification_id:notification,user_id:user});await drain();assert.equal(h.opens.length,1,'An already opened reference remains consumed even when OS cleanup fails');
});
test('Goodies permission registration remains inactive in unrelated buyer and vendor features',()=>{
 const ast=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),99,true);let activation;
 function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(ast)==='useGoodiesPush')activation=node.arguments[1];ts.forEachChild(node,visit);}visit(ast);assert.ok(activation);
 const active=(appMode,buyerScreen,goodiesVendorActive)=>vm.runInNewContext(activation.getText(ast),{appMode,buyerScreen,goodiesVendorActive});
 assert.equal(active('vendor','home',false),false);assert.equal(active('buyer','wallet',false),false);assert.equal(active('vendor','goodies',false),false);
 assert.equal(active('vendor','home',true),true);assert.equal(active('buyer','goodies',false),true);assert.equal(active('courier','home',false),true);
});
test('offline push opening shows a safe failure and retries the stored reference on recovery',async()=>{
 const h=hookHarness();h.signIn();h.offline(true);await drain();h.emit({feature:'Goodies',notification_id:notification,user_id:user});await drain();assert.equal(h.opens.length,0);assert.equal(h.alerts.length,1);assert.doesNotMatch(h.alerts[0],/private|database|credentials/);assert.equal(h.cleared,0);
 h.offline(false);h.foreground();await drain();assert.equal(h.opens.length,1);assert.equal(h.cleared,1);
});

test('Konsoliss registers independently of the dormant Goodies switch',async()=>{
 const h=device({flag:'false',enabled:false,warehouseFlag:'true',warehouseEnabled:true});
 assert.equal(await h.registerGoodiesPushDevice(()=>true,'Konsoliss'),'registered');
 assert.equal(await h.registerGoodiesPushDevice(()=>true),'disabled');
 await h.unregisterGoodiesPushDevice();assert.equal(h.storage.size,0);
});
test('cold-start Konsoliss push opens only the exact canonical package and marks its notification read',async()=>{
 const ref={feature:'Konsoliss',notification_id:notification,user_id:user,piece_id:id(9)};
 const h=hookHarness({warehouse:true,cold:{notification:{request:{content:{data:ref}}}}});
 await drain();assert.equal(h.opens.length,0);h.signIn();await drain();
 assert.equal(h.opens.length,1);assert.equal(h.opens[0].mode,'konsoliss');assert.equal(h.opens[0].pieceId,business);
 assert.equal(h.pieces[0].args.p_piece,business);assert.equal(h.reads[0].read,true);assert.equal(h.cleared,1);
 h.emit(ref);await drain();assert.equal(h.opens.length,1);
});
test('Konsoliss push cannot open another account or an inaccessible package',async()=>{
 const ref={feature:'Konsoliss',notification_id:notification,user_id:user};
 const other=hookHarness({warehouse:true});other.signIn(id(8));await drain();other.emit(ref);await drain();assert.equal(other.queries.length,0);assert.equal(other.opens.length,0);
 const gone=hookHarness({warehouse:true,pieceAllowed:false});gone.signIn();await drain();gone.emit(ref);await drain();assert.equal(gone.opens.length,0);assert.equal(gone.reads.length,0);
 assert.equal(routing.konsolissPushDestination({user_id:user,feature_name:'Konsoliss',notification_type:'konsoliss_admin_warehouse',destination:'admin_konsoliss_warehouse',metadata:{piece_id:business}},user),null);
});
test('Konsoliss provider payload is a visible OS push with only the canonical reference',async()=>{
 const worker=load('supabase/functions/process-goodies-push-notifications/pushProcessor.ts',{}, {Response,AbortSignal,fetch});
 let payload,finished;
 const service={rpc:async(_name,args)=>{finished=args;return{data:true,error:null};}};
 const item={id:id(8),lease_token:id(9),operation:'send',ticket_id:null,token:'ExponentPushToken[synthetic]',project_id:project,notification_id:notification,user_id:user,title:'Package received at warehouse',body:'Tap to view your package in Wantiss.',feature:'Konsoliss'};
 const outcome=await worker.processPushDelivery(item,service,async(_url,options)=>{payload=JSON.parse(options.body);return Response.json({data:{status:'ok',id:id(10)}});});
 assert.equal(outcome,'ticket');assert.equal(payload.channelId,'konsoliss');assert.equal(payload.priority,'high');assert.equal(payload.sound,'default');assert.deepEqual(payload.data,{feature:'Konsoliss',notification_id:notification,user_id:user});assert.equal(finished.p_ticket_id,id(10));
});
test('Konsoliss notifications reopen canonical owner records only',()=>{
 for(const [type,key] of Object.entries({hub_support_reply:'konsoliss_ticket_id',hub_document:'konsoliss_document_id',sourcing_updated:'request_id',sourcing_message:'request_id',booking_status:'order_id',quote_status:'quote_id'})){
  const n={feature_name:'Konsoliss',id:notification,user_id:user,destination:'konsoliss',notification_type:'konsoliss_'+type,metadata:{[key]:business}};
  assert.equal(routing.konsolissPushDestination(n,user).noticeId,notification);
  assert.equal(routing.konsolissPushDestination(n,id(8)),null);
  assert.equal(routing.konsolissPushDestination({...n,metadata:{}},user),null);
 }
});
