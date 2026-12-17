const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const root='src/features/Goodies/';
function source(file){return ts.createSourceFile(file,fs.readFileSync(root+file,'utf8'),99,true);}
function expression(file,owner,name){const sf=source(file);let result;function visit(node,scope){if(ts.isFunctionDeclaration(node))scope=node.name?.text||scope;if(scope===owner&&ts.isVariableDeclaration(node)&&node.name.getText(sf)===name)result=node.initializer.getText(sf);ts.forEachChild(node,child=>visit(child,scope));}visit(sf);if(!result)throw Error('Missing actual handler '+owner+'.'+name);return result;}
function declaration(file,name){const sf=source(file);const node=sf.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text===name);if(!node)throw Error(name);return node.getText(sf).replace(/^export\s+/,'');}
function compile(code,context){const module={exports:{}};vm.runInNewContext(ts.transpileModule('module.exports=('+code+');',{fileName:'handler.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,{module,exports:module.exports,...context});return module.exports;}
const label=(_key,text)=>text,friendlyError=(_error,fallback)=>fallback,tick=()=>new Promise(resolve=>setImmediate(resolve));
function savedAddressService(client) {
 const code = fs.readFileSync('src/lib/savedAddresses.ts', 'utf8');
 const module = {exports:{}};
 vm.runInNewContext(ts.transpileModule(code, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, {
  module, exports:module.exports,
  require(specifier) {
   assert.equal(specifier, './supabase');
   return {supabase:client};
  },
 });
 return module.exports;
}

function addressHarness({edit={},preferenceError=null,writeError=null,getUser,writePause}={}){
 const state={S:{accountId:'a',pf:{ph:'12345678'},as:'old-address'},edit:{id:'existing',t:'New street',city:'Town',country:'Haiti',postal_code:'HT1234',...edit},busy:false,toasts:[],writes:[],preferenceWrites:[],loads:0};
 const context={S:state.S,edit:state.edit,accountId:'a',actionLock:{current:false},current:()=>state.S.accountId==='a',label,friendlyError,toast:text=>state.toasts.push(text),setBusy:value=>state.busy=value,setEdit:value=>state.edit=value,save:()=>{},emit:()=>{},loadAddresses:async()=>state.loads++,supabase:{auth:{getUser:getUser||(async()=>({data:{user:{id:'a'}},error:null})),updateUser:async body=>{state.preferenceWrites.push(body);return{error:preferenceError};}},from:()=>{const query={insert(body){state.writes.push({kind:'insert',body});return query;},update(body){state.writes.push({kind:'update',body});return query;},eq(){return query;},select(){return query;},async single(){if(writePause)await writePause;return{data:{id:'saved-address'},error:writeError};}};return query;}}};
 context.writeSavedAddress = savedAddressService(context.supabase).writeSavedAddress;
 return{state,context,save:compile(expression('screens/Account.tsx','Addresses','saveAddr'),context)};
}
test('editing a geocoded address clears persisted coordinates and preserves its postal code',async()=>{const h=addressHarness({edit:{latitude:null,longitude:null}});await h.save();assert.equal(h.state.writes.length,1);assert.equal(h.state.writes[0].body.latitude,null);assert.equal(h.state.writes[0].body.longitude,null);assert.equal(h.state.writes[0].body.street_address,'New street');assert.equal(h.state.writes[0].body.postal_code,'HT1234');assert.equal(h.state.edit,null);});
test('address save accepts real zero coordinates and drops invalid coordinate pairs',async()=>{const valid=addressHarness({edit:{latitude:0,longitude:0}});await valid.save();assert.equal(valid.state.writes[0].body.latitude,0);assert.equal(valid.state.writes[0].body.longitude,0);const invalid=addressHarness({edit:{latitude:190,longitude:72}});await invalid.save();assert.equal(invalid.state.writes[0].body.latitude,null);assert.equal(invalid.state.writes[0].body.longitude,null);});
test('an inserted address is truthfully confirmed when only its default preference fails',async()=>{const h=addressHarness({edit:{id:0},preferenceError:{message:'private auth provider token'}});await h.save();assert.equal(h.state.writes.length,1);assert.equal(h.state.preferenceWrites.length,1);assert.equal(h.state.edit,null);assert.match(h.state.toasts[0],/Address saved/);assert.match(h.state.toasts[0],/Could not update/);assert.doesNotMatch(h.state.toasts[0],/private|token|provider/);assert.equal(h.state.S.as,'old-address');});
test('coordinate constraint errors never retry the write as an unlocated address',async()=>{const h=addressHarness({writeError:{code:'23514',message:'latitude private constraint failure'}});await h.save();assert.equal(h.state.writes.length,1);assert.match(h.state.toasts[0],/Could not save/);assert.doesNotMatch(h.state.toasts[0],/constraint|private/);});
test('switching accounts during address authentication or persistence cannot update the next account',async()=>{let release;const auth=new Promise(resolve=>release=resolve),h=addressHarness({getUser:()=>auth}),pending=h.save();h.state.S.accountId='b';release({data:{user:{id:'a'}}});await pending;assert.equal(h.state.writes.length,0);assert.deepEqual(h.state.toasts,[]);let written;const pause=new Promise(resolve=>written=resolve),later=addressHarness({edit:{id:0},writePause:pause}),saving=later.save();await tick();later.state.S.accountId='b';later.state.S.as='b-address';written();await saving;assert.equal(later.state.preferenceWrites.length,0);assert.equal(later.state.S.as,'b-address');assert.deepEqual(later.state.toasts,[]);});
test('saved-address loading keeps a retryable safe error until the next successful read',async()=>{const state={loading:false,problem:''},loadId={current:0};let fail=true;const load=compile(expression('screens/Account.tsx','Addresses','loadAddresses'),{loadId,current:()=>true,setLoading:value=>state.loading=value,setLoadProblem:value=>state.problem=value,refreshUserAddresses:async()=>{if(fail)throw Error('private SQL table');},friendlyError,label});await load();assert.equal(state.loading,false);assert.match(state.problem,/Could not load/);assert.doesNotMatch(state.problem,/private|SQL/);fail=false;await load();assert.equal(state.problem,'');});
test('street, city, region and country edits invalidate coordinates in their actual input handlers',()=>{const sf=source('screens/Account.tsx'),handlers=[];function visit(node){if(ts.isJsxAttribute(node)&&node.name.text==='onChange'&&node.initializer&&ts.isJsxExpression(node.initializer)&&node.initializer.expression){const code=node.initializer.expression.getText(sf);if(code.includes('setEdit')&&/latitude:\s*null/.test(code))handlers.push(code);}ts.forEachChild(node,visit);}visit(sf);assert.equal(handlers.length,4);for(const code of handlers){let next;compile(code,{edit:{latitude:18,longitude:-72},setEdit:value=>next=value})('changed');assert.equal(next.latitude,null);assert.equal(next.longitude,null);}});
test('address hydration retains the street and postal code separately from its display address', async () => {
 const S = {accountId:'a',addr:[],as:null};
 const row = {id:'address-a',street_address:'10 Main',city:'Town',department:'West',country:'Haiti',postal_code:'HT1111',latitude:18,longitude:-72};
 const queries = [];
 const client = {
  auth: {
   getUser: async () => ({data:{user:{id:'a',user_metadata:{goodies_default_address_id:'address-a'}}}}),
   updateUser: async () => ({}),
  },
  from(table) {
   const query = {
    select(columns) {queries.push({table,columns}); return query;},
    eq(column,value) {queries.push({table,column,value}); return query;},
    order: () => query,
    then: resolve => resolve({data:[row],error:null}),
    maybeSingle: async () => ({data:null,error:null}),
   };
   return query;
  },
 };
 const read = compile(declaration('store.ts','refreshUserAddresses'),{
  S,supabase:client,...savedAddressService(client),applyZone:()=>{},emit:()=>{},
 });
 await read();
 assert.equal(S.addr[0].street,'10 Main');
 assert.equal(S.addr[0].postal_code,'HT1111');
 assert.equal(S.addr[0].t,'10 Main, Town, West, Haiti');
 assert.ok(queries.some(q=>q.table==='user_addresses'&&(q.columns==='*'||q.columns?.includes('postal_code'))));
 assert.ok(queries.some(q=>q.table==='user_addresses'&&q.column==='user_id'&&q.value==='a'));
});
function notificationHarness(){
 const state={S:{accountId:'a',notifs:[],orders:[]},rows:[],items:[],error:'',loading:false,paging:false,more:false,ranges:[],queue:[],routes:[],products:[]};
 const refs={serverLoadId:{current:0},serverMounted:{current:true},serverUserId:{current:'a'},serverRows:{current:[]},serverBusy:{current:false},serverRefreshQueued:{current:false}};
 const query={select(){return query;},eq(){return query;},ilike(){return query;},or(){return query;},order(){return query;},range(from,to){state.ranges.push([from,to]);return state.queue.shift()||Promise.resolve({data:[],error:null});}};
 const ctx={...refs,S:state.S,serverItems:state.items,CUSTOMER_NOTIFICATION_FILTER:'recipient-role',friendlyError,label,setServerItems:value=>state.items=typeof value==='function'?value(state.items):value,setServerError:value=>state.error=value,setServerLoading:value=>state.loading=value,setServerPaging:value=>state.paging=value,setServerHasMore:value=>state.more=value,supabase:{auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},from:()=>query},IT:{p:{id:'p'}},openProduct:id=>state.products.push(id),go:(route,p)=>state.routes.push({route,p}),toast:text=>state.error=text,refreshLiveSchedules:async()=>{},fetchGoodiesOrderForNotification:async()=>null,openNotif:()=>{}};
 ctx.loadServer=compile(expression('screens/Browse.tsx','Notifs','loadServer'),ctx);
 return{state,refs,ctx,load:ctx.loadServer,open:compile(expression('screens/Browse.tsx','Notifs','open'),ctx)};
}
const notifications=(n,start=0)=>Array.from({length:n},(_,i)=>({id:'n-'+(start+i),title:'Update '+(start+i),body:'Body',created_at:'2026-11-18T00:00:00Z',read:true}));
test('notification history pages beyond 50 rows and retries the same failed offset',async()=>{const h=notificationHarness();h.state.queue.push(Promise.resolve({data:notifications(50),error:null}));await h.load();assert.equal(h.state.items.length,50);assert.equal(h.state.more,true);h.state.queue.push(Promise.resolve({data:null,error:{message:'private SQL table'}}));await h.load(true);assert.equal(h.state.items.length,50);assert.match(h.state.error,/try again/);h.state.queue.push(Promise.resolve({data:notifications(1,50),error:null}));await h.load(true);assert.equal(h.state.items.length,51);assert.equal(h.state.more,false);assert.equal(h.state.error,'');assert.deepEqual(h.state.ranges,[[0,49],[50,99],[50,99]]);});
test('notification authentication and malformed data failures become safe retry states',async()=>{const h=notificationHarness();h.ctx.supabase.auth.getUser=async()=>{throw Error('private auth token');};await h.load();assert.equal(h.state.loading,false);assert.match(h.state.error,/try again/);assert.doesNotMatch(h.state.error,/private|token/);const malformed=notificationHarness();malformed.state.queue.push(Promise.resolve({data:{bad:true},error:null}));await malformed.load();assert.match(malformed.state.error,/try again/);assert.equal(malformed.state.loading,false);});
test('notification loads cannot reveal a previous account after an auth switch',async()=>{const h=notificationHarness();let release;h.state.queue.push(new Promise(resolve=>release=resolve));const loading=h.load();await tick();h.state.S.accountId='b';release({data:notifications(1),error:null});await loading;assert.equal(h.state.items.length,0);});
test('product notifications initialize the requested product rather than reopening a stale product',async()=>{const h=notificationHarness();await h.open({server:true,read:true,destination:'goodiesproduct',metadata:{product_id:'p'}});assert.deepEqual(h.state.products,['p']);assert.equal(h.state.routes.length,0);});
test('removed-product notifications show an unavailable state and keep the previous product closed',async()=>{const h=notificationHarness();await h.open({server:true,read:true,destination:'product',metadata:{product_id:'removed'}});assert.deepEqual(h.state.products,[]);assert.match(h.state.error,/unavailable/);});
test('informational notifications open their real details rather than looping back to the list',async()=>{const h=notificationHarness();await h.open({server:true,read:true,t:'Info',d:'Actual notice',destination:'unrecognized',metadata:{}});assert.equal(h.state.routes[0].route,'ndetail');assert.equal(h.state.routes[0].p.t,'Info');assert.equal(h.state.routes[0].p.d,'Actual notice');});
test('product footer handles a store removed while a product snapshot remains cached',()=>{const foot=compile(declaration('screens/Shop.tsx','ProductFoot'),{useTheme:()=>({}),S:{sh:{id:'p'}},IT:{p:{s:'removed'}},STB:{}});assert.equal(foot(),null);});
function contactHarness({store={id:'store'},storeId='store',sendData='message-id',sendPause,getUser}={}){
 const state={S:{accountId:'a',pf:{n:'Buyer'},stack:[{r:'contact'}]},messages:[],routes:[],calls:[],inserts:0};
 const ctx={S:state.S,accountId:'a',current:()=>state.S.accountId==='a',submitLock:{current:false},sending:false,store,storeId,msg:'This is a real support request',topic:'Order problem',oid:'ORDER-A',setSending:()=>{},label,friendlyError,toast:message=>state.messages.push(message),push:(r,p)=>state.routes.push({r,p}),supabase:{auth:{getUser:getUser||(async()=>({data:{user:{id:'a',email:'synthetic@example.test'}},error:null}))},rpc:async(name,args)=>{state.calls.push({name,args});if(name==='goodies_start_store_conversation')return{data:'conversation-id',error:null};if(sendPause)await sendPause;return{data:sendData,error:null};},from:()=>({insert:()=>{state.inserts++;return{select:()=>({single:async()=>({data:{id:'ticket-id',ticket_code:'TICKET-A'},error:null})})};}})}};
 return{state,ctx,submit:compile(expression('screens/Account.tsx','Contact','submit'),ctx)};
}
test('store support requires a persisted message receipt before showing confirmation',async()=>{const h=contactHarness({sendData:null});await h.submit();assert.equal(h.state.routes.length,0);assert.equal(h.state.S.stack.length,1);assert.match(h.state.messages[0],/Could not send/);assert.doesNotMatch(h.state.messages[0],/server|SQL|provider/);});
test('support submission blocks same-tick duplicate sends before React rerenders',async()=>{let release;const pause=new Promise(resolve=>release=resolve),h=contactHarness({sendPause:pause});const first=h.submit();await h.submit();await tick();assert.equal(h.state.calls.length,2);release();await first;assert.equal(h.state.routes.length,1);assert.equal(h.state.routes[0].r,'supdone');});
test('support responses cannot navigate or write into a newly selected account',async()=>{let release;const pause=new Promise(resolve=>release=resolve),h=contactHarness({getUser:()=>pause});const pending=h.submit();h.state.S.accountId='b';release({data:{user:{id:'a'}}});await pending;assert.deepEqual(h.state.calls,[]);assert.deepEqual(h.state.routes,[]);assert.deepEqual(h.state.messages,[]);});
test('a removed-store support route never silently becomes a platform support ticket',async()=>{const h=contactHarness({store:null});await h.submit();assert.equal(h.state.inserts,0);assert.equal(h.state.calls.length,0);assert.match(h.state.messages[0],/no longer available/);});
function paymentHarness({wallet={id:'wallet',balance:0},methods=[],walletRead}={}){
 const state={S:{accountId:'a',wallet:99,cards:[],selectedCardId:'',hasWallet:true},state:'',problem:'',saves:0,toasts:[]};
 const ctx={S:state.S,mounted:{current:true},loaded:{current:false},loadSequence:{current:0},setState:value=>state.state=value,setProblem:value=>state.problem=value,toast:value=>state.toasts.push(value),normalizeCard:row=>row,save:()=>state.saves++,emit:()=>{},label,friendlyError,useCallback:fn=>fn,supabase:{auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},from:()=>({select(){return this;},eq(){return this;},maybeSingle:walletRead||async function(){return{data:wallet,error:null};}}),rpc:async()=>({data:methods,error:null})}};
 return{state,ctx,load:compile(expression('screens/Payments.tsx','LivePayments','load'),ctx)};
}
test('payments reject malformed balances rather than presenting them as zero',async()=>{for(const balance of [false,true,[],[0],{},'','  ','NaN','0x10',Infinity]){const h=paymentHarness({wallet:{id:'wallet',balance}});await h.load();assert.equal(h.state.state,'error');assert.equal(h.state.S.wallet,99);assert.equal(h.state.saves,0);assert.match(h.state.problem,/Could not load/);}const zero=paymentHarness({wallet:{id:'wallet',balance:'0'}});await zero.load();assert.equal(zero.state.state,'ready');assert.equal(zero.state.S.wallet,0);});
test('late payment refreshes cannot replace newer data or another account',async()=>{let release;const pending=new Promise(resolve=>release=resolve),h=paymentHarness({walletRead:()=>pending});const loading=h.load();await tick();h.state.S.accountId='b';h.state.S.wallet=17;release({data:{id:'old-wallet',balance:10},error:null});await loading;assert.equal(h.state.S.wallet,17);assert.equal(h.state.saves,0);const responses=[];const latest=paymentHarness({walletRead:()=>new Promise(resolve=>responses.push(resolve))});const older=latest.load();await tick();const newer=latest.load();await tick();responses[1]({data:{id:'wallet',balance:20},error:null});await newer;responses[0]({data:{id:'wallet',balance:10},error:null});await older;assert.equal(latest.state.S.wallet,20);assert.equal(latest.state.saves,1);});
