import AsyncStorage from '@react-native-async-storage/async-storage';
const key=(owner:string,market:string)=>'@wantiss/search-footprint/v1/'+owner+'/'+market;
const limit=30;
let queue=Promise.resolve();
function decode(raw:string|null):string[]{
 try{const rows:unknown=JSON.parse(raw??'[]');return Array.isArray(rows)?[...new Set(rows.filter((id):id is string=>typeof id==='string'&&id.length>0&&id.length<=100))].slice(0,limit):[];}catch{return [];}
}
export async function readSearchFootprint(owner:string,market:string){
 await queue;return decode(await AsyncStorage.getItem(key(owner,market)));
}
export function rememberSearchProduct(owner:string,market:string,id:string){
 queue=queue.then(async()=>{const old=decode(await AsyncStorage.getItem(key(owner,market)));await AsyncStorage.setItem(key(owner,market),JSON.stringify([id,...old.filter(x=>x!==id)].slice(0,limit)));}).catch(()=>{});
 return queue;
}
export function clearSearchFootprint(owner:string,market:string){
 const task=queue.then(()=>AsyncStorage.removeItem(key(owner,market)));queue=task.catch(()=>{});return task;
}
