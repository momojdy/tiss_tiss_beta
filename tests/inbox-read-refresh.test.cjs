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
