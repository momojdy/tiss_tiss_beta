import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useRef,useState} from 'react';

type Preferences={saved:string[];followed:string[];collections:Record<string,string[]>};
const empty:Preferences={saved:[],followed:[],collections:{}};
const defaultCollections=['Saved finds','Gift ideas'];
const limit=100;
const validate=(input:unknown):string[]=>Array.isArray(input)?
 [...new Set(input.filter((id):id is string=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)))].slice(0,limit):[];

/** Only identifiers are retained on this device, scoped to the signed-in buyer and market. */
export function useGeneralShoppingPreferences(ownerId:string,marketId:string){
 const key='wantiss.general.preferences.v1.'+ownerId+'.'+marketId;
 const [value,setValue]=useState(empty);
 const [ready,setReady]=useState(false);
 const current=useRef(empty);
 const persisted=useRef(empty);
 const writes=useRef(Promise.resolve());
 const revision=useRef(0);
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   let next=empty;
   try{
    const stored=await AsyncStorage.getItem(key);
    const parsed=stored?JSON.parse(stored) as Partial<Preferences>|null:null;
    const saved=validate(parsed?.saved);
    const collections=Object.fromEntries(saved.map(id=>[id,Array.isArray(parsed?.collections?.[id])?
      parsed.collections[id].filter(name=>typeof name==='string'&&name.length>0&&name.length<=40).slice(0,20):[]]));
    next={saved,followed:validate(parsed?.followed),collections};
   }catch{return;}
   if(active){current.current=next;persisted.current=next;setValue(next);setReady(true);}
  };
  void load();
  return()=>{active=false;};
 },[key]);
 const write=(next:Preferences)=>{
  if(!ready)return Promise.reject(Error('Preferences are loading'));
  const id=++revision.current;
  current.current=next;
  setValue(next);
  const operation=writes.current.then(async()=>{await AsyncStorage.setItem(key,JSON.stringify(next));persisted.current=next;});
  writes.current=operation.catch(()=>{
   if(revision.current===id){current.current=persisted.current;setValue(persisted.current);}
  });
  return operation;
 };
 const toggleFollow=(id:string)=>{
  const previous=current.current.followed;
  return write({...current.current,followed:previous.includes(id)?previous.filter(value=>value!==id):[id,...previous].slice(0,limit)});
 };
 const save=(ids:readonly string[])=>{
  const saved=[...new Set([...ids,...current.current.saved])].slice(0,limit);
  return write({...current.current,saved,collections:Object.fromEntries(Object.entries(current.current.collections).filter(([id])=>saved.includes(id)))});
 };
 const toggleSave=(id:string)=>{
  if(!current.current.saved.includes(id))return save([id]);
  const {saved,collections}=current.current;
  const remaining={...collections};
  delete remaining[id];
  return write({...current.current,saved:saved.filter(value=>value!==id),collections:remaining});
 };
 const collectionNames=[...new Set([...defaultCollections,...Object.values(value.collections).flat()])];
 const assignCollection=(id:string,input:string)=>{
  const chosen=input.trim().slice(0,40);
  if(!chosen||!current.current.saved.includes(id))return Promise.resolve();
  const name=collectionNames.find(item=>item.toLowerCase()===chosen.toLowerCase())??chosen;
  const collections=current.current.collections;
  const names=[...new Set([name,...collections[id]??[]])].slice(0,20);
  return write({...current.current,collections:{...collections,[id]:names}});
 };
 return {ready,saved:value.saved,followed:value.followed,collections:value.collections,collectionNames,assignCollection,toggleSave,toggleFollow,save};
}

export type GeneralShoppingPreferences=ReturnType<typeof useGeneralShoppingPreferences>;
