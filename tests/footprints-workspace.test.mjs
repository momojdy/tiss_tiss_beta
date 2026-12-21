import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import restore from './restore-main-appearance.cjs';
import {createHash} from 'node:crypto';
import * as model from '../src/lib/footprintModel.ts';
const {decodeFootprints,migrateLegacyFootprints,recordFootprint,removeFootprintRecords,footprintDay,groupFootprints,FOOTPRINT_LIMIT}=model;
test('legacy product history is retained without invented dates; malformed data is ignored',()=>{
 assert.deepEqual(migrateLegacyFootprints('["p","p",null,"q",""]'),[{kind:'products',id:'p',viewedAt:null},{kind:'products',id:'q',viewedAt:null}]);
 assert.deepEqual(decodeFootprints('[null,{"kind":"wrong","id":"a","viewedAt":1},{"kind":"products","id":"a","viewedAt":-10}]'),[]);
});
test('repeat visit updates recency; kind identities remain distinct and bounded',()=>{
 let rows=recordFootprint([], 'products','same',100);
 rows=recordFootprint(rows,'shops','same',200);
 rows=recordFootprint(rows,'products','same',300);
 assert.deepEqual(rows,[{kind:'products',id:'same',viewedAt:300},{kind:'shops',id:'same',viewedAt:200}]);
 for(let i=0;i<FOOTPRINT_LIMIT+3;i++) rows=recordFootprint(rows,'products',String(i),400+i);
 assert.equal(rows.filter(x=>x.kind==='products').length,FOOTPRINT_LIMIT);
 assert.equal(rows.filter(x=>x.kind==='shops').length,1);
});
test('date groups are newest first, local-day accurate and legacy last',()=>{
 const old=new Date(2026,11,16,12).getTime(),recent=new Date(2026,11,19,12).getTime();
 const rows=[{entry:{kind:'products',id:'x',viewedAt:null}},{entry:{kind:'products',id:'1',viewedAt:old}},{entry:{kind:'products',id:'2',viewedAt:recent}}];
 assert.equal(footprintDay(recent),'2026-12-19');
 assert.deepEqual(groupFootprints(rows).map(x=>x.day),['2026-12-19','2026-12-16','earlier']);
});
test('delete by selected ids and clear do not touch other history kinds',()=>{
 const rows=[{kind:'products',id:'a',viewedAt:1},{kind:'products',id:'b',viewedAt:2},{kind:'shops',id:'a',viewedAt:3}];
 assert.deepEqual(removeFootprintRecords(rows,'products',['a']),rows.slice(1));
 assert.deepEqual(removeFootprintRecords(rows,'products'),rows.slice(2));
 assert.deepEqual(removeFootprintRecords(rows,'products',[]),rows);
});
test('actual offline storage migrates once, serializes visits and isolates account and market; clear cannot resurrect legacy',async()=>{
 const data=new Map([['@wantiss/search-footprint/v1/user/market','["old"]']]);
 globalThis.__footprintTestStorage={getItem:async key=>data.get(key)??null,setItem:async(key,value)=>{data.set(key,value);},removeItem:async key=>{data.delete(key);}};
 const channelModule='data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(readFileSync(new URL('../src/lib/footprintChannelModel.ts',import.meta.url),'utf8').replace("from './featureEntryRegistry'","from "+JSON.stringify(new URL('../src/lib/featureEntryRegistry.ts',import.meta.url).href)),{mode:'strip'})).toString('base64');
 const source=readFileSync(new URL('../src/lib/searchFootprint.ts',import.meta.url),'utf8').replace("from './aroundFootprint'","from "+JSON.stringify(new URL('../src/lib/aroundFootprint.ts',import.meta.url).href)).replace("from './footprintChannelModel'","from "+JSON.stringify(channelModule)).replace("import AsyncStorage from '@react-native-async-storage/async-storage';","const AsyncStorage=globalThis.__footprintTestStorage;").replace("from './footprintModel'","from "+JSON.stringify(new URL('../src/lib/footprintModel.ts',import.meta.url).href)).replace("import {syncGeneralHistory,type HistoryOperation} from './generalShopper';","const syncGeneralHistory=async()=>{throw Error('offline fixture');};");
 const store=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source,{mode:'strip'})).toString('base64'));
 assert.deepEqual(await store.readSearchFootprint('user','market'),['old']);
 assert.equal(data.has('@wantiss/search-footprint/v1/user/market'),false);
 await Promise.all([store.rememberSearchProduct('user','market','new'),store.rememberShopFootprint('user','market','shop'),store.rememberSearchProduct('another','market','private'),store.rememberSearchProduct('user','different','regional')]);
 assert.deepEqual(await store.readSearchFootprint('user','market'),['new','old']);
 assert.deepEqual(await store.readSearchFootprint('another','market'),['private']);
 assert.deepEqual(await store.readSearchFootprint('user','different'),['regional']);
 await store.clearSearchFootprint('user','market');
 assert.deepEqual(await store.readSearchFootprint('user','market'),[]);
 assert.deepEqual((await store.readFootprints('user','market')).map(x=>x.id),['shop']);
 assert.deepEqual(await store.readSearchFootprint('another','market'),['private']);
 // Storage failures reject deletion; subsequent reads/writes are not poisoned.
 const write=globalThis.__footprintTestStorage.setItem;globalThis.__footprintTestStorage.setItem=async()=>{throw Error('disk unavailable');};
 await assert.rejects(store.removeFootprints('user','market','shops'),/disk unavailable/);
 globalThis.__footprintTestStorage.setItem=write;
 assert.deepEqual((await store.readFootprints('user','market')).map(x=>x.id),['shop']);
 await store.removeFootprints('user','market','shops');
 assert.deepEqual(await store.readFootprints('user','market'),[]);
 // Prior Home hub visits migrate once, scoped to the same owner and market.
 data.set('wantiss.home.channels.v1:'+JSON.stringify(['user','market']),JSON.stringify({recent:['goodies','stayz','goodies','globiz'],pinned:['woulib']}));
 await store.rememberChannelFootprint('user','market','feature:bidz');
 assert.deepEqual((await store.readChannelFootprints('user','market')).map(r=>r.id),['feature:bidz','feature:goodies','feature:stayz']);
 assert.equal((await store.readChannelFootprints('user','market'))[1].viewedAt,null);
 assert.equal((await store.readChannelFootprints('another','market')).some(r=>r.id.startsWith('feature:')),false);
 assert.equal((await store.readChannelFootprints('user','different')).some(r=>r.id.startsWith('feature:')),false);
 await store.removeFootprints('user','market','channels',['feature:goodies']);
 assert.deepEqual((await store.readChannelFootprints('user','market')).map(r=>r.id),['feature:bidz','feature:stayz']);
 await store.removeFootprints('user','market','channels');
 assert.deepEqual(await store.readChannelFootprints('user','market'),[]);
 // Actual item views, unlike old channel launches or General shopping guides.
 store.setMediaHistoryScope({owner:'user',market:'market'});
 await store.rememberCurrentAroundItem('gatherz','event-3','Music festival');
 await store.rememberCurrentAroundItem('gatherz','event-3','Updated music festival');
 await store.rememberCurrentAroundItem('artsLits','Sunflowers','Sunflowers');
 assert.deepEqual((await store.readFootprints('user','market')).filter(r=>r.kind==='articles').map(r=>r.id),['around|artsLits|Sunflowers|Sunflowers','around|gatherz|event-3|Updated music festival']);
 assert.equal((await store.readFootprints('another','market')).some(r=>r.id.startsWith('around|')),false);
 store.setMediaHistoryScope(undefined);
 delete globalThis.__footprintTestStorage;
});
test('navigation and visual contract reuses existing eligible operations; no media or payment fabrication',()=>{
 const screen=readFileSync('src/screens/Main/home/GeneralFootprints.tsx','utf8'),host=readFileSync('src/screens/Main/home/GeneralShopping.tsx','utf8');
 for(const text of ['height:100','readGeneralProductCards(marketId,ids,controller.signal)','browseGeneralStorefront(marketId,entry.id,0,3,controller.signal)','GeneralSignatureMenu','usePreviewOverlayBack','removeFootprints(ownerId,marketId,kind,targets)','No media history is available yet'])assert.ok(screen.includes(text),text);
 for(const text of ['rememberShopFootprint(ownerId,marketId,route.product.business_id)','rememberChannelFootprint(ownerId,marketId,route.kind)','onProduct={openDetails}','onSave={preferences.ready?preferences.save:undefined}','onShop={product=>toShop(product,\'catalog\')}'])assert.ok(host.includes(text),text);
});
test('protected existing files are byte-reversible to the current main baseline',()=>{
 const manifest=JSON.parse(readFileSync('docs/homepage/WTX_DEC19_FOOTPRINTS_WORKSPACE.json','utf8')),certification=JSON.parse(readFileSync('docs/homepage/WTX_DEC19_GENERAL_CERTIFICATION.json','utf8')),density=JSON.parse(readFileSync('docs/homepage/WTX_DEC19_FOOTPRINTS_DENSITY_FIX.json','utf8'));
 const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 for(const [file,record] of Object.entries(manifest.files)){
  let bytes=Buffer.from(restore.restoreLiveSpeed(file,readFileSync(file,'utf8')));
  const compact=density.files[file];
  if(compact){assert.equal(blob(bytes),compact.after,file);for(const [offset,len,previous] of [...compact.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(previous),bytes.subarray(offset+len)]);assert.equal(blob(bytes),compact.before,file);}
  const current=certification.files[file];
  if(current){assert.equal(blob(bytes),current.after,file);for(const [offset,len,previous] of [...current.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(previous),bytes.subarray(offset+len)]);assert.equal(blob(bytes),current.before,file);}
  assert.equal(blob(bytes),record.after,file);
  for(const [offset,len,previous] of [...record.reverseEdits].reverse())bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(previous),bytes.subarray(offset+len)]);
  assert.equal(blob(bytes),record.before,file);
 }
});

test('compact footprint layout protects the 100dp neutral header, light icons and dense image rows',()=>{
 const screen=readFileSync('src/screens/Main/home/GeneralFootprints.tsx','utf8');
 assert.match(screen,/testID="footprints-header" style=\{\{height:100,[^}]*backgroundColor:bg/);
 assert.doesNotMatch(screen,/MaterialCommunityIcons|fontWeight:\s*['"](?:600|700|800|900|bold)['"]/);
 assert.match(screen,/strokeWidth=\{1\.3\}/);
 assert.match(screen,/hasDateFilter=kind==='products'\|\|kind==='shops'/);
 assert.match(screen,/testID="footprints-date-filter"/);
 assert.match(screen,/minHeight:38,minWidth:fontScale/);
 assert.match(screen,/paddingHorizontal:9,gap:7,paddingBottom:12/);
 assert.match(screen,/position:'absolute',right:5,bottom:5,width:26,height:26/);
 assert.doesNotMatch(screen,/>\{product\.title\}</);
 assert.match(screen,/priceReduction\(product\)/);
 assert.match(screen,/testID="footprints-calendar-overlay"/);
 assert.match(screen,/length:42/);
 assert.match(screen,/loadShopFootprints\(filtered,entry=>browseGeneralStorefront\(marketId,entry.id,0,3,controller.signal\)/);
 assert.match(screen,/tab:'frequent',query:''/);
 assert.match(screen,/shopMeta\?\.owner===ownerId&&shopMeta.market===marketId/);
 assert.match(screen,/onPress=\{\(\)=>deleteSelected\(\)\}/);
});
