import AsyncStorage from '@react-native-async-storage/async-storage';
import {decodeFootprints,migrateLegacyFootprints,recordFootprint,removeFootprintRecords,type Footprint,type FootprintKind} from './footprintModel';
import {aroundIdentity,makeAroundId,type AroundFeature} from './aroundFootprint';
import {mergeDirectoryRecents} from './footprintChannelModel';
import {syncGeneralHistory,type HistoryOperation} from './generalShopper';
const key=(owner:string,market:string)=>'@wantiss/search-footprint/v1/'+owner+'/'+market;
const historyKey=(owner:string,market:string)=>'@wantiss/footprints/v2/'+encodeURIComponent(owner)+'/'+encodeURIComponent(market);
const cloudKey=(owner:string,market:string)=>historyKey(owner,market)+'/sync-v1';
type Journal={rows:Footprint[];pending:HistoryOperation[];channelsImported:boolean};
let queue:Promise<unknown>=Promise.resolve();
function serialize<T>(operation:()=>Promise<T>):Promise<T>{
 const task=queue.then(operation);queue=task.catch(()=>undefined);return task;
}
const persist=(owner:string,market:string,journal:Journal)=>AsyncStorage.setItem(cloudKey(owner,market),JSON.stringify(journal));
const importRows=(rows:Footprint[]):HistoryOperation[]=>rows.map(r=>({op:'import',kind:r.kind,id:r.id,at:Date.now(),viewedAt:r.viewedAt}));
async function read(owner:string,market:string):Promise<Journal>{
 const raw=await AsyncStorage.getItem(cloudKey(owner,market));
 if(raw){try{const j=JSON.parse(raw) as Journal;if(Array.isArray(j.rows)&&Array.isArray(j.pending))return {...j,rows:decodeFootprints(JSON.stringify(j.rows))};}catch{/* recover legacy safely */}}
 const scoped=historyKey(owner,market),old=await AsyncStorage.getItem(scoped);
 const rows=old!==null?decodeFootprints(old):migrateLegacyFootprints(await AsyncStorage.getItem(key(owner,market)));
 const channelsImported=await AsyncStorage.getItem(scoped+'/channel-recents-imported')==='1';
 const journal={rows,pending:importRows(rows),channelsImported};
 await persist(owner,market,journal);
 await AsyncStorage.removeItem(key(owner,market)).catch(()=>undefined);
 return journal;
}
function enqueue(j:Journal,op:HistoryOperation){
 // Collapse obsolete local work without erasing a clear watermark.
 j.pending=j.pending.filter(old=>op.op==='clear'?old.kind!==op.kind:!(old.kind===op.kind&&old.id===op.id&&old.op!=='clear'));
 j.pending.push(op);
}
async function syncWithStatus(owner:string,market:string,j:Journal):Promise<{journal:Journal;synced:boolean}>{
 try{
  let remote:Footprint[]|undefined;
  do{
   const batch=j.pending.slice(0,100);
   remote=await syncGeneralHistory(owner,market,batch);
   if(!Array.isArray(remote))throw Error('History not confirmed');
   j.pending=j.pending.slice(batch.length);
   if(j.pending.length===0)j.rows=decodeFootprints(JSON.stringify(remote));
   await persist(owner,market,j);
  }while(j.pending.length);
  return {journal:j,synced:true};
 }catch{/* Offline operations are durably retained and retried on next history read. */}
 return {journal:j,synced:false};
}
const sync=async(owner:string,market:string,j:Journal)=>(await syncWithStatus(owner,market,j)).journal;
const running=new Set<string>();
function schedule(owner:string,market:string){
 const k=cloudKey(owner,market);if(running.has(k))return;running.add(k);
 // Do not hold the caller's interaction while waiting for the authenticated RPC.
 setTimeout(()=>{void serialize(async()=>{const j=await read(owner,market);await sync(owner,market,j);}).finally(()=>running.delete(k)).catch(()=>{});},300);
}
export function readFootprintsWithStatus(owner:string,market:string){return serialize(async()=>{const result=await syncWithStatus(owner,market,await read(owner,market));return {rows:result.journal.rows,synced:result.synced};});}
export async function readFootprints(owner:string,market:string){return (await readFootprintsWithStatus(owner,market)).rows;}
export function readChannelFootprints(owner:string,market:string){
 return serialize(async()=>{
  const j=await read(owner,market);
  if(!j.channelsImported){
   const merged=decodeFootprints(JSON.stringify(mergeDirectoryRecents(j.rows,await AsyncStorage.getItem('wantiss.home.channels.v1:'+JSON.stringify([owner,market])))));
   const existing=new Set(j.rows.map(r=>r.kind+':'+r.id));
   j.pending.push(...importRows(merged.filter(r=>!existing.has(r.kind+':'+r.id))));j.rows=merged;j.channelsImported=true;
   await persist(owner,market,j);
  }
  return (await sync(owner,market,j)).rows;
 });
}
function remember(owner:string,market:string,kind:FootprintKind,id:string){
 if(!owner||!market||!id||id.length>100)return Promise.resolve();
 return serialize(async()=>{const j=await read(owner,market),at=Date.now();j.rows=recordFootprint(j.rows,kind,id,at);enqueue(j,{op:'record',kind,id,at});await persist(owner,market,j);schedule(owner,market);}).catch(()=>undefined);
}
export async function readSearchFootprint(owner:string,market:string){return (await readFootprints(owner,market)).filter(row=>row.kind==='products').slice(0,30).map(row=>row.id);}
export const rememberSearchProduct=(owner:string,market:string,id:string)=>remember(owner,market,'products',id);
export const rememberShopFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'shops',id);
export const rememberChannelFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'channels',id);
export const rememberLiveFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'live',id);
export const rememberArticleFootprint=(owner:string,market:string,query:string)=>remember(owner,market,'articles','guide:'+query.trim().slice(0,94));
let mediaScope:{owner:string;market:string}|undefined;
export function setMediaHistoryScope(scope:typeof mediaScope){mediaScope=scope;}
// Only detail screens call this, after a real item successfully resolves.
export function rememberCurrentAroundItem(feature:AroundFeature,route:string,label:string){
 const scope=mediaScope,id=makeAroundId(feature,route,label);
 if(!scope||!id)return Promise.resolve();
 const {owner,market}=scope;
 return serialize(async()=>{
  const j=await read(owner,market),at=Date.now(),identity=aroundIdentity(id);
  for(const old of j.rows.filter(r=>r.kind==='articles'&&r.id!==id&&aroundIdentity(r.id)===identity)){
   j.rows=removeFootprintRecords(j.rows,'articles',[old.id]);enqueue(j,{op:'delete',kind:'articles',id:old.id,at});
  }
  j.rows=recordFootprint(j.rows,'articles',id,at);enqueue(j,{op:'record',kind:'articles',id,at});await persist(owner,market,j);schedule(owner,market);
 }).catch(()=>undefined);
}
export function rememberCurrentVideoFootprint(id:string){const scope=mediaScope;if(scope)return rememberVideoFootprint(scope.owner,scope.market,id);return Promise.resolve();}
export const rememberVideoFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'videos','moment:'+id);
export function removeFootprints(owner:string,market:string,kind:FootprintKind,ids?:readonly string[]){
 return serialize(async()=>{const j=await read(owner,market),at=Date.now();j.rows=removeFootprintRecords(j.rows,kind,ids);
  if(ids){for(const id of ids)enqueue(j,{op:'delete',kind,id,at});}else enqueue(j,{op:'clear',kind,at});
  await persist(owner,market,j);schedule(owner,market);
 });
}
export const clearSearchFootprint=(owner:string,market:string)=>removeFootprints(owner,market,'products');
