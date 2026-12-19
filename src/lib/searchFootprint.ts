import AsyncStorage from '@react-native-async-storage/async-storage';
import {decodeFootprints,migrateLegacyFootprints,recordFootprint,removeFootprintRecords,type FootprintKind} from './footprintModel';
import {mergeDirectoryRecents} from './footprintChannelModel';
const key=(owner:string,market:string)=>'@wantiss/search-footprint/v1/'+owner+'/'+market;
const historyKey=(owner:string,market:string)=>'@wantiss/footprints/v2/'+encodeURIComponent(owner)+'/'+encodeURIComponent(market);
let queue:Promise<unknown>=Promise.resolve();
function serialize<T>(operation:()=>Promise<T>):Promise<T>{
 const task=queue.then(operation);queue=task.catch(()=>undefined);return task;
}
async function read(owner:string,market:string){
 const scoped=historyKey(owner,market),raw=await AsyncStorage.getItem(scoped);
 if(raw!==null)return decodeFootprints(raw);
 const migrated=migrateLegacyFootprints(await AsyncStorage.getItem(key(owner,market)));
 await AsyncStorage.setItem(scoped,JSON.stringify(migrated));
 // Once v2 is durable, remove the old copy so deleted history is not recoverable through old storage.
 await AsyncStorage.removeItem(key(owner,market)).catch(()=>undefined);return migrated;
}
export function readFootprints(owner:string,market:string){return serialize(()=>read(owner,market));}
export function readChannelFootprints(owner:string,market:string){
 return serialize(async()=>{
  const rows=await read(owner,market),scoped=historyKey(owner,market),marker=scoped+'/channel-recents-imported';
  if(await AsyncStorage.getItem(marker)==='1')return rows;
  const merged=decodeFootprints(JSON.stringify(mergeDirectoryRecents(rows,await AsyncStorage.getItem('wantiss.home.channels.v1:'+JSON.stringify([owner,market])))));
  await AsyncStorage.setItem(scoped,JSON.stringify(merged));
  await AsyncStorage.setItem(marker,'1');
  return merged;
 });
}
function remember(owner:string,market:string,kind:FootprintKind,id:string){
 if(!owner||!market||!id)return Promise.resolve();
 return serialize(async()=>{await AsyncStorage.setItem(historyKey(owner,market),JSON.stringify(recordFootprint(await read(owner,market),kind,id)));}).catch(()=>undefined);
}
export async function readSearchFootprint(owner:string,market:string){
 return (await readFootprints(owner,market)).filter(row=>row.kind==='products').slice(0,30).map(row=>row.id);
}
export const rememberSearchProduct=(owner:string,market:string,id:string)=>remember(owner,market,'products',id);
export const rememberShopFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'shops',id);
export const rememberChannelFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'channels',id);
export const rememberLiveFootprint=(owner:string,market:string,id:string)=>remember(owner,market,'live',id);
export function removeFootprints(owner:string,market:string,kind:FootprintKind,ids?:readonly string[]){
 return serialize(async()=>{await AsyncStorage.setItem(historyKey(owner,market),JSON.stringify(removeFootprintRecords(await read(owner,market),kind,ids)));});
}
export const clearSearchFootprint=(owner:string,market:string)=>removeFootprints(owner,market,'products');
