export type AppearanceMode='light'|'dark';
export type AppearancePreferences=Readonly<{version:1;main:AppearanceMode;allFeatures:AppearanceMode|null;features:Readonly<Record<string,AppearanceMode>>}>;
export const APPEARANCE_KEY='wantiss.manual-appearance.v1';
export const initialAppearance:AppearancePreferences={version:1,main:'light',allFeatures:null,features:{}};
export const isMode=(v:unknown):v is AppearanceMode=>v==='light'||v==='dark';
const validKey=(key:string)=>/^[a-z][a-z0-9-]{0,39}$/.test(key)&&!['constructor','prototype','main','general','marketplace'].includes(key);
export function decodeAppearance(raw:string|null):AppearancePreferences{
 if(!raw)return initialAppearance;
 try{
  const data=JSON.parse(raw);
  if(!data||data.version!==1||!isMode(data.main)||!(data.allFeatures===null||isMode(data.allFeatures))||!data.features||typeof data.features!=='object'||Array.isArray(data.features))return initialAppearance;
  const features=Object.fromEntries(Object.entries(data.features).filter(([key,value])=>validKey(key)&&isMode(value))) as Record<string,AppearanceMode>;
  return {version:1,main:data.main,allFeatures:data.allFeatures,features};
 }catch{return initialAppearance;}
}
export function featureMode(p:AppearancePreferences,feature:string,legacy:AppearanceMode='light'):AppearanceMode{
 if(['main','general','marketplace'].includes(feature))return p.main;
 return (Object.prototype.hasOwnProperty.call(p.features,feature)?p.features[feature]:undefined)??p.allFeatures??legacy;
}
/** A broadcast is a one-time reset; future overrides are independent. */
export function setMainMode(p:AppearancePreferences,mode:AppearanceMode,all:boolean):AppearancePreferences{
 return all?{version:1,main:mode,allFeatures:mode,features:{}}:{...p,main:mode};
}
export function setFeatureMode(p:AppearancePreferences,feature:string,mode:AppearanceMode):AppearancePreferences{
 return validKey(feature)?{...p,features:{...p.features,[feature]:mode}}:p;
}
export type AppearanceStorage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
type Snapshot=Readonly<{preferences:AppearancePreferences;ready:boolean;error:string|null}>;
type Operation=(p:AppearancePreferences)=>AppearancePreferences;
/** Single local document; ordered writes and hydration prevent stale reads from overwriting taps. */
export function createAppearanceStore(storage:AppearanceStorage){
 let snapshot:Snapshot={preferences:initialAppearance,ready:false,error:null};
 const listeners=new Set<()=>void>();let hydration:Promise<void>|undefined,writes=Promise.resolve();
 const publish=(next:Snapshot)=>{snapshot=next;listeners.forEach(fn=>fn());};
 const hydrate=()=>{
  if(hydration)return hydration;
  hydration=(async()=>{
   let preferences=initialAppearance,error:string|null=null;
   try{preferences=decodeAppearance(await storage.getItem(APPEARANCE_KEY));}catch{error='Appearance preference could not be loaded. Try again.';}
   publish({preferences,ready:!error,error});
   if(error)hydration=undefined;
  })();
  return hydration;
 };
 const change=(op:Operation):Promise<boolean>=>{
  // Queue early operations behind hydration instead of writing defaults over disk.
  const task=async()=>{
   if(!snapshot.ready){await hydrate();if(!snapshot.ready)return false;}
   const next=op(snapshot.preferences);
   try{await storage.setItem(APPEARANCE_KEY,JSON.stringify(next));publish({preferences:next,ready:true,error:null});return true;}
   catch{publish({...snapshot,error:'Appearance preference could not be saved. Try again.'});return false;}
  };
  const result=writes.then(task,task);writes=result.then(()=>{},()=>{});return result;
 };
 return {getSnapshot:()=>snapshot,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},hydrate,
  setMain:(mode:AppearanceMode,all=false)=>change(p=>setMainMode(p,mode,all)),
  toggleMain:()=>change(p=>setMainMode(p,p.main==='dark'?'light':'dark',false)),
  toggleFeature:(key:string,legacy:AppearanceMode)=>change(p=>setFeatureMode(p,key,featureMode(p,key,legacy)==='dark'?'light':'dark')),
  setFeature:(key:string,mode:AppearanceMode)=>change(p=>setFeatureMode(p,key,mode))};
}
