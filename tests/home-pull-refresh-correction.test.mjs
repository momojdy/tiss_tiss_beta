import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import restore from './restore-main-appearance.cjs';
import {homePullAction,homePullStage,homePullReveal,homePullIntent} from '../src/lib/homePullPolicy.ts';
import {refreshedDiscoveryRows,retainDiscoveryOrder} from '../src/lib/discoveryRefreshOrder.ts';
const read=file=>fs.readFileSync(file,'utf8');
test('real drag thresholds are separated, reversible, and Favs can never enter hub',()=>{
 for(const d of [0,10,40,63])assert.equal(homePullAction(d,true),'none');
 for(const d of [64,90,143,144,200,239])assert.equal(homePullAction(d,true),'refresh');
 for(const d of [240,300,500])assert.equal(homePullAction(d,true),'hub');
 assert.equal(homePullStage(144),'hubHint');
 assert.equal(homePullAction(500,false),'none');
 assert.equal(homePullStage(500,false),'refreshArmed');
 assert.equal(homePullAction(500,true,false),'refresh');
 assert.equal(homePullReveal(500,false),84);
 assert.ok(homePullReveal(400)>homePullReveal(240));
 assert.ok(homePullReveal(240)>homePullReveal(144));
 assert.equal(homePullReveal(400,true,170),170);
 assert.equal(homePullIntent(30,1,1,0,true),'reject');
 assert.equal(homePullIntent(0,80,1,100,true),'reject');
});
test('explicit fresh discovery rotates real rows, preserves identities and honors new products',()=>{
 const rows=Array.from({length:20},(_,i)=>({id:String(i),value:i}));
 const first=refreshedDiscoveryRows(rows,rows);
 assert.notEqual(first[0].id,rows[0].id);
 assert.equal(first.length,rows.length);assert.deepEqual(new Set(first),new Set(rows));
 const second=refreshedDiscoveryRows(rows,first);
 assert.notEqual(second[0].id,first[0].id);
 const newer=[{id:'new',value:21},...rows.slice(0,19)];
 assert.equal(refreshedDiscoveryRows(newer,rows)[0].id,'new');
 assert.deepEqual(refreshedDiscoveryRows(rows.slice(0,1),rows),rows.slice(0,1));
 const photos=(row)=>Number(row.id)%2===0;
 const eligible=refreshedDiscoveryRows(rows,rows,photos);
 assert.notEqual(eligible.find(photos).id,rows.find(photos).id);
 assert.deepEqual(retainDiscoveryOrder(rows,first),first);
 assert.ok(!retainDiscoveryOrder(rows.slice(1),first).some(row=>row.id==='0'));
});
test('Home owns progressive curtain, Favs owns inline one-stage refresh; server access and offsets stay unchanged',()=>{
 const home=read('src/screens/Main/mainHomeScreen.tsx'),surface=read('src/lib/HomePullSurface.tsx'),favs=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),directory=read('src/screens/Main/home/HomeDirectoryLayer.tsx');
 assert.match(home,/HomePullCurtain motion=\{homePullMotion\} open=\{directoryOpen\}/);
 assert.match(home,/externalCurtain:true/);
 assert.match(home,/useHomeDirectoryRegistry\(goodiesEntryOwner,directoryIdentity,directoryEligible,offline\)/);
 assert.match(surface,/homePullPanelGeometry\(reveal\.get\(\),full,header,reduced\)/);
 assert.match(surface,/phase\.set\('opened'\);reveal\.set/);
 assert.match(directory,/shortcuts=directoryShortcuts\(recent,suggested\)/);
 assert.match(directory,/allowed\.has\(feature\)/);
 assert.match(favs,/allowHub:false/);
 assert.match(favs,/explicitRefresh\.current=true;void load\(true,true,false,false,true\)/);
 assert.match(favs,/readFavs\(marketId,filter,category,sellerFilter,start,controller\.signal,seed\)/);
 assert.match(favs,/filter==='all'&&category==='All'&&!sellerFilter/);
 assert.match(favs,/nextOffset\.current=start\+page\.posts\.length/);
 assert.match(favs,/manual\?emptyAssets:await readFavsAssets/);
});
test('all correction boundaries reconstruct exact previous main files',()=>{
 const manifest=JSON.parse(read('docs/homepage/WTX_DEC19_PULL_REFRESH_CORRECTION.json'));
 const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 for(const [file,record] of Object.entries(manifest.files)){
  let b=Buffer.from(restore.restoreBeforePullRefresh(file,fs.readFileSync(file,'utf8')));assert.equal(blob(b),record.after,file);
  for(const [offset,length,prior] of [...record.reverseEdits].reverse())b=Buffer.concat([b.subarray(0,offset),Buffer.from(prior),b.subarray(offset+length)]);
  assert.equal(blob(b),record.before,file);
 }
});
