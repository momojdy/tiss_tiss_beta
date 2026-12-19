import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useRef,useState} from 'react';
import {manageGeneralCollection} from './generalShopper';
import {changeGeneralPreference,readGeneralPreferences,type GeneralPreferences as Preferences} from './generalCommerce';

const preferenceListeners=new Map<string,Set<()=>void>>();
const preferenceScope=(ownerId:string,marketId:string)=>'wantiss.general.preferences.v1.'+ownerId+'.'+marketId;
export function notifyGeneralPreferencesChanged(ownerId:string,marketId:string){
 for(const listener of preferenceListeners.get(preferenceScope(ownerId,marketId))??[])listener();
}
const empty:Preferences={saved:[],followed:[],collections:{}};
const defaultCollections=['Saved finds','Gift ideas'];
const valid=(id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
type Scope={key:string;active:boolean;value:Preferences;writes:Promise<unknown>};

/** Server is authoritative. The previous device data is retained until a successful one-time import. */
export function useGeneralShoppingPreferences(ownerId:string,marketId:string){
 const key=preferenceScope(ownerId,marketId);
 const [state,setState]=useState<{key:string;value:Preferences;ready:boolean}>({key:'',value:empty,ready:false});
 const ref=useRef<Scope|null>(null);
 useEffect(()=>{
  const scope:Scope={key,active:true,value:empty,writes:Promise.resolve()};
  ref.current=scope;
  const load=async()=>{
   let value=await readGeneralPreferences(marketId);
   if(!scope.active)return;
   // An import marker prevents removed server items being restored on subsequent sessions.
   const marker=key+'.server-imported';
   const raw=await AsyncStorage.getItem(key).catch(()=>null);
   const imported=await AsyncStorage.getItem(marker).catch(()=>null);
   if(raw&&!imported){
    let old:Partial<Preferences>|null=null;try{old=JSON.parse(raw) as Partial<Preferences>|null;}catch{/* damaged local legacy state must not block server reads */}
    for(const id of (Array.isArray(old?.saved)?old.saved:[]).filter(valid).slice(0,100)){
     if(!scope.active)return;
     if(!value.saved.includes(id)){
      try{value=await changeGeneralPreference(marketId,'save',id,true);}
      catch{continue;} // Stale withdrawn/local-only products cannot be imported.
     }
     for(const name of (Array.isArray(old?.collections?.[id])?old.collections[id]:[]).filter(n=>typeof n==='string'&&n.trim().length>0&&n.length<=40).slice(0,20)){
      if(!scope.active)return;
      if(!value.collections[id]?.includes(name))value=await changeGeneralPreference(marketId,'collection',id,true,name);
     }
    }
    for(const id of (Array.isArray(old?.followed)?old.followed:[]).filter(valid).slice(0,100)){
     if(!scope.active)return;
     if(!value.followed.includes(id))try{value=await changeGeneralPreference(marketId,'follow',id,true);}catch{/* unavailable shop */}
    }
    if(scope.active)await AsyncStorage.setItem(marker,'1');
   }
   if(scope.active){scope.value=value;setState({key,value,ready:true});}
  };
  const listeners=preferenceListeners.get(key)??new Set<()=>void>();preferenceListeners.set(key,listeners);
  const refresh=()=>{scope.writes=scope.writes.then(load).catch(()=>{if(scope.active)setState(previous=>previous.key===key&&previous.ready?previous:{key,value:empty,ready:false});});};
  listeners.add(refresh);refresh();
  return()=>{scope.active=false;listeners.delete(refresh);if(!listeners.size)preferenceListeners.delete(key);};
 },[key,marketId]);
 const ready=state.key===key&&state.ready;
 const value=ready?state.value:empty;
 const write=(fn:(scope:Scope)=>Promise<Preferences>)=>{
  const scope=ref.current;
  if(!ready||!scope?.active||scope.key!==key)return Promise.reject(Error('Preferences are loading'));
  const result=scope.writes.then(async()=>{
   if(!scope.active)throw Error('Account changed');
   const next=await fn(scope);
   if(scope.active){scope.value=next;setState({key,value:next,ready:true});notifyGeneralPreferencesChanged(ownerId,marketId);}
  });
  scope.writes=result.catch(()=>{});
  return result;
 };
 const toggleFollow=(id:string)=>write(scope=>changeGeneralPreference(marketId,'follow',id,!scope.value.followed.includes(id)));
 const save=(ids:readonly string[])=>write(async scope=>{
  let next=scope.value;
  for(const id of ids){if(!scope.active)throw Error('Account changed');if(!next.saved.includes(id))next=await changeGeneralPreference(marketId,'save',id,true);}
  return next;
 });
 const toggleSave=(id:string)=>write(scope=>changeGeneralPreference(marketId,'save',id,!scope.value.saved.includes(id)));
 const collectionNames=[...new Set([...defaultCollections,...Object.values(value.collections).flat()])];
 const assignCollection=(id:string,input:string)=>{
  const name=input.trim().slice(0,40);
  if(!name)return Promise.resolve();
  return write(()=>changeGeneralPreference(marketId,'collection',id,true,name));
 };
 const manageCollection=(name:string,newName:string|null)=>write(()=>manageGeneralCollection(marketId,name,newName));
 const removeCollection=(id:string,name:string)=>write(()=>changeGeneralPreference(marketId,'collection',id,false,name));
 const shareWithFriends=(id:string,enabled:boolean)=>write(()=>changeGeneralPreference(marketId,'share',id,enabled));
 return {ready,saved:value.saved,followed:value.followed,collections:value.collections,collectionNames,assignCollection,toggleSave,toggleFollow,save,shareWithFriends,manageCollection,removeCollection};
}
export type GeneralShoppingPreferences=ReturnType<typeof useGeneralShoppingPreferences>;
