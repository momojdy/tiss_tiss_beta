import test from 'node:test';
import assert from 'node:assert/strict';
import {loadShopFootprints} from '../src/lib/shopFootprintLoader.ts';
const entries=Array.from({length:7},(_,i)=>({kind:'shops',id:'shop-'+i,viewedAt:100-i}));
const card=(id,n=0)=>({id:id+'-'+n,business_id:id,merchant_name:id});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const flush=()=>new Promise(setImmediate);
test('shop footprints progress before slow neighbours and preserve real chronological ordering and identity',async()=>{
 const gates=entries.map(deferred),started=[],snapshots=[];
 const result=loadShopFootprints(entries,entry=>{const index=entries.indexOf(entry);started.push(index);return gates[index].promise;},new AbortController().signal,(rows,failed)=>snapshots.push({ids:rows.map(row=>row.entry.id),failed}));
 assert.deepEqual(started,[0,1,2,3]);
 gates[2].resolve([card('shop-2'),card('wrong-shop')]);await flush();
 assert.deepEqual(snapshots.at(-1),{ids:['shop-2'],failed:0});
 assert.deepEqual(started,[0,1,2,3,4]);
 gates[1].reject(Error('temporary failure'));await flush();
 assert.equal(snapshots.at(-1).failed,1);assert.equal(started.at(-1),5);
 gates[0].resolve([card('shop-0',0),card('shop-0',1),card('shop-0',2),card('shop-0',3)]);await flush();
 assert.deepEqual(snapshots.at(-1).ids,['shop-0','shop-2']);assert.equal(started.at(-1),6);
 [3,4,5,6].forEach(i=>gates[i].resolve(i===4?[]:[card('shop-'+i)]));
 const final=await result;
 assert.deepEqual(final.rows.map(row=>row.entry.id),['shop-0','shop-2','shop-3','shop-5','shop-6']);
 assert.equal(final.rows[0].products.length,3);assert.equal(final.rows[1].products.length,1);assert.equal(final.failed,1);
});
test('account/market or navigation cancellation stops queued requests and late publication',async()=>{
 const controller=new AbortController(),gates=entries.map(deferred),started=[];let published=0;
 const result=loadShopFootprints(entries,entry=>{const index=entries.indexOf(entry);started.push(index);return gates[index].promise;},controller.signal,()=>published++);
 controller.abort();[0,1,2,3].forEach(i=>gates[i].resolve([card(entries[i].id)]));
 assert.deepEqual(await result,{rows:[],failed:0});assert.equal(published,0);assert.deepEqual(started,[0,1,2,3]);
});
test('empty and all-unavailable history do not invent products',async()=>{
 const signal=new AbortController().signal;
 assert.deepEqual(await loadShopFootprints([],()=>{throw Error('unexpected');},signal,()=>{}),{rows:[],failed:0});
 assert.deepEqual(await loadShopFootprints(entries,()=>Promise.resolve([card('different')]),signal,()=>{}),{rows:[],failed:0});
});
