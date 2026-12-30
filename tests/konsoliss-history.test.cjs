const test=require('node:test'),assert=require('node:assert/strict');
const {recordWindow,chatHistory,watchChat}=require('../src/screens/Konsoliss/chatHistory.ts');
const {applyChatCounts,emptyHub}=require('../src/screens/Konsoliss/hub/model.ts');
test('older pages stay stable at equal timestamps and redact recalls',async()=>{
 const rows=Array.from({length:411},(_,i)=>({id:'13240974-e4dc-432b-a60b-'+String(411-i).padStart(12,'0'),created_at:'2026-12-29T12:00:00.000001+00:00',body:'test'}));
 const client={from(table){assert.equal(table,'konsoliss_hub_support_messages');let start=0;return {select(){return this},eq(key,id){assert.equal(key,'ticket_id');assert.equal(id,'ticket');return this},order(){return this},or(s){assert.match(s,/\.000001/);start=rows.findIndex(r=>s.includes(r.id))+1;assert.ok(start);return this},limit(n){return {data:rows.slice(start,start+n),error:null}}}}};
 assert.equal((await chatHistory(client,'support','ticket','id')).more,true);
 const old=await chatHistory(client,'support','ticket','id',5);assert.equal(old.more,false);assert.deepEqual(old.data,rows);
 rows[380]={...rows[380],body:'Message recalled'};
 assert.equal((await chatHistory(client,'support','ticket','id',5)).data[380].body,'Message recalled');
});
test('read counts distinguish support and sourcing even for matching IDs',()=>{
 const d=emptyHub();d.messages=[{id:'x',target:{kind:'ticket'}},{id:'x',target:{kind:'sourcingMessage'}}];
 applyChatCounts(d,{'support:x':3,'sourcing:x':1});assert.equal(d.unreadMessages,4);
 applyChatCounts(d,{'support:x':2});assert.deepEqual(d.messages.map(r=>r.unread),[true,false]);
});
test('realtime invalidations coalesce and stop after unmount',async()=>{
 const callbacks=[];let refresh=0,removed=0;
 const client={channel(){return this},on(type,filter,fn){assert.equal(filter.filter,'request_id=eq.test');callbacks.push(fn);return this},subscribe(){return this},removeChannel(){removed++}};
 const stop=watchChat(client,'sourcing','test',()=>refresh++);
 callbacks.forEach(f=>f());await new Promise(r=>setTimeout(r,240));assert.equal(refresh,1);
 callbacks[0]();stop();callbacks[1]();await new Promise(r=>setTimeout(r,240));assert.equal(removed,1);assert.equal(refresh,1);
});
test('Hub history pages on the selected date, retains exact ties and fails closed on partial reads',async()=>{
 const items=Array.from({length:201},(_,i)=>({id:'ab124578-1234-4567-8123-'+String(201-i).padStart(12,'0'),updated_at:'2026-12-29T00:00:00.123456+00:00'}));
 let fail=false;
 function build(){
  let start=0;
  return {
   order(field,opts){assert.ok(['updated_at','id'].includes(field));assert.equal(opts.ascending,false);return this},
   or(filter){
    assert.match(filter,/^updated_at.lt.*123456.*updated_at.eq/);
    start=items.findIndex(r=>filter.includes(r.id))+1;assert.ok(start);return this;
   },
   limit(n){return fail&&start?{error:Error('offline'),data:null}:{data:items.slice(start,start+n),error:null}}
  };
 }
 const first=await recordWindow(build,2,'updated_at');
 assert.equal(first.more,true);assert.deepEqual(first.data,items.slice(0,200));
 fail=true;assert.equal((await recordWindow(build,3,'updated_at')).data,null);
 fail=false;items.shift();
 const refreshed=await recordWindow(build,2,'updated_at');
 assert.equal(refreshed.more,false);assert.deepEqual(refreshed.data,items);
});
test('older records append below the visible window when all timestamps match',()=>{
 const {ordered}=require('../src/screens/Konsoliss/hub/model.ts');
 const rows=Array.from({length:105},(_,i)=>({date:'2026-12-29T00:00:00.123456+00:00',id:'ab124578-1234-4567-8123-'+String(105-i).padStart(12,'0')}));
 assert.deepEqual(ordered(rows).slice(0,100),ordered(rows.slice(0,100)));
 assert.deepEqual(ordered(rows),rows);
});
