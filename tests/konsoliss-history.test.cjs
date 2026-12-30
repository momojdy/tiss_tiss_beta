const test=require('node:test'),assert=require('node:assert/strict');
const {chatHistory,watchChat}=require('../src/screens/Konsoliss/chatHistory.ts');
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
