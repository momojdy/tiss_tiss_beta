const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
test('confirmed read refresh targets every mounted subscriber of that account only',async()=>{
 const code=ts.transpileModule(read('src/services/inboxReadState.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const channels=[];
 const supabase={channel(name){const c={name,on(){return c},subscribe(){return c}};channels.push(c);return c},removeChannel:async()=>{}};
 const m={exports:{}};
 new Function('module','exports','require',code)(m,m.exports,id=>id==='../lib/supabase'?{supabase}:{collectPages:()=>{throw Error('unexpected query')}});
 const {subscribeInboxCursorRefresh,notifyInboxReadChanged}=m.exports;
 let dock=0,menu=0,foreign=0;
 const cancelDock=subscribeInboxCursorRefresh('owner',()=>dock++);
 const cancelMenu=subscribeInboxCursorRefresh('owner',()=>menu++);
 const cancelForeign=subscribeInboxCursorRefresh('other',()=>foreign++);
 assert.equal(channels.length,2);
 notifyInboxReadChanged('owner');assert.deepEqual([dock,menu,foreign],[1,1,0]);
 cancelDock();notifyInboxReadChanged('owner');assert.deepEqual([dock,menu,foreign],[1,2,0]);
 cancelMenu();cancelForeign();
});
test('open customer threads use the appropriate read RPC and vendor reads are scoped to the loaded conversation',()=>{
 const client=read('src/screens/Main/mainMessagesScreen.tsx'),vendor=read('src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx');
 assert.match(client,/conversation\.business_id\s*\?supabase\.rpc\('mark_conversation_read'/);
 assert.match(client,/:supabase\.rpc\('wantiss_mark_messages_read'/);
 assert.match(client,/if\(!readError\)\{notifyInboxReadChanged\(viewer\)/);
 assert.match(client,/last_read_at:latest/);
 assert.doesNotMatch(client,/message_participant_state'\)\.upsert\(\{[^\n]*last_read_at:new Date/);
 assert.match(vendor,/conv\.d\?\.id!==id\|\|conv\.d\?\.business_id!==app\.biz\.id/);
 assert.match(vendor,/rpc\('mark_conversation_read',\{p_conv:id\}\)\.then/);
});

test('bottom dock uses the exact same scoped unread snapshot as the signature menu and preserves genuine unrelated notification dots',()=>{
 const file='src/screens/Main/home/BottomNav.tsx',code=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 let inbox={messages:0,notifications:0,messageOrigins:[],notificationOrigins:[]};
 const modules={
  react:{useEffect:()=>{},useState:initial=>[initial,()=>{}]},
  '../../../shared/appearance/useAppearance':{useMainAppearance:()=>({mode:'dark'})},
  '../../../shared/ui/WantissBottomDock':{WantissBottomDock:()=>null},
  '../../../shared/inbox/useUnreadSummary':{useUnreadSummary:()=>inbox},
  './homeConstants':{MAGENTA:'#BF008E'},
  '../../../shared/featurePalette/contract':{aggregateIndicator:()=> '#BF008E',originIndicator:()=> '#BF008E',originColors:{},additionalOriginColors:{}},
  '../../../shared/featurePalette/useFeaturePalette':{usePaletteDocument:()=>({})},
  '../../../shared/featurePalette/UnreadDot':{useReducedMotion:()=>false},
 };
 const m={exports:{}};new Function('module','exports','require',code)(m,m.exports,name=>{assert.ok(name in modules,name);return modules[name]});
 const dock=()=>m.exports.useHomeDockIndicators();
 assert.equal(dock().hasNotifications,false);assert.equal(dock().messageCount,0);
 inbox={messages:1,notifications:1,messageOrigins:[undefined],notificationOrigins:[undefined]};
 assert.equal(dock().messageCount,1);assert.equal(dock().hasNotifications,true);
 inbox={messages:0,notifications:0,messageOrigins:[],notificationOrigins:[]};
 assert.equal(dock().messageCount,0);assert.equal(dock().hasNotifications,false);
 inbox={messages:0,notifications:1,messageOrigins:[],notificationOrigins:[undefined]};
 assert.equal(dock().hasNotifications,true,'an unrelated unread notification remains visible');
 assert.doesNotMatch(read(file),/supabase\.from|home-nav-notifications/);
});

test('customer notification list, signature summary and dock use one recipient filter; confirmed notification reads notify the mounted summary',()=>{
 const filter=read('src/shared/inbox/notificationFilter.ts'),summary=read('src/shared/inbox/useUnreadSummary.ts'),screen=read('src/screens/Main/mainNotificationsScreen.tsx');
 assert.match(filter,/CUSTOMER_NOTIFICATION_FILTER/);
 assert.doesNotMatch(filter,/vendor_id\.is\.null/);assert.match(filter,/vendor_id has a generated default/);assert.match(filter,/metadata->>business_id.is.null/);
 assert.match(summary,/\.or\(MAIN_NOTIFICATION_FILTER\)/);
 assert.equal((screen.match(/\.or\(MAIN_NOTIFICATION_FILTER\)/g)||[]).length,3);
 assert.equal((screen.match(/notifyInboxReadChanged\(auth.user.id\)/g)||[]).length,2);
});
test('server acknowledges only receipt-proven, conversation-linked or resolved friendship notifications',()=>{
 const sql=read('supabase/migrations/20261221141814_wantiss_read_chat_notice_reconciliation.sql');
 assert.match(sql,/p_actor is distinct from auth.uid\(\)/);
 assert.match(sql,/m.read_at>=n.created_at/);assert.match(sql,/f.status='accepted'/);
 assert.match(sql,/n.user_id=p_actor/);assert.match(sql,/n.metadata->>'conversation_id'=c.id::text/);
 assert.match(sql,/b.business_id=c.business_id and b.user_id=n.user_id/);
 assert.match(sql,/perform private.wantiss_sync_read_chat_notices\(p_conversation_id,auth.uid\(\)\)/);
 assert.match(sql,/revoke all on function private.wantiss_sync_read_chat_notices\(uuid,uuid\) from public,anon,authenticated,service_role/);
});
