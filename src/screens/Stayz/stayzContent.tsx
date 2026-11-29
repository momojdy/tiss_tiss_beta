import React,{createContext,useContext,useEffect,useState}from 'react';
import type {StayzApi}from './stayzApi';
import type {StayzLabels}from './stayzContentSchema';
const Content=createContext<StayzLabels>({});
export function StayzContentProvider({api,children}:{api:StayzApi;children:React.ReactNode}){
 const [labels,setLabels]=useState<StayzLabels>({});
 useEffect(()=>{let active=true;const load=async()=>{try{const next=await api.loadContent();if(active)setLabels(next)}catch{/* Bundled copy remains usable when CMS is unavailable. */}};void load();const interval=setInterval(()=>void load(),60000);return()=>{active=false;clearInterval(interval)}},[api]);
 return <Content.Provider value={labels}>{children}</Content.Provider>;
}
export function useStayzCopy(key:string|undefined,fallback:string){const labels=useContext(Content);return key&&Object.prototype.hasOwnProperty.call(labels,key)?labels[key]:fallback}
