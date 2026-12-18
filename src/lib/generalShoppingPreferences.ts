import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useRef,useState} from 'react';

type Preferences={saved:string[];followed:string[]};
const empty:Preferences={saved:[],followed:[]};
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
    next={saved:validate(parsed?.saved),followed:validate(parsed?.followed)};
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
 const toggle=(field:keyof Preferences,id:string)=>{
  const previous=current.current[field];
  return write({...current.current,[field]:previous.includes(id)?previous.filter(value=>value!==id):[id,...previous].slice(0,limit)});
 };
 return {ready,saved:value.saved,followed:value.followed,
  toggleSave:(id:string)=>toggle('saved',id),
  toggleFollow:(id:string)=>toggle('followed',id),
  save:(ids:string[])=>write({...current.current,saved:[...new Set([...ids,...current.current.saved])].slice(0,limit)})};
}

export type GeneralShoppingPreferences=ReturnType<typeof useGeneralShoppingPreferences>;
