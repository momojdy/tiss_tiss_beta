import {useEffect,useRef,useState} from 'react';
import {readHiddenProducts,setHiddenProduct} from './generalShopper';
const listeners=new Map<string,Set<(ids:string[])=>void>>();
export function useGeneralHiddenProducts(owner:string,market:string){
 const key=JSON.stringify([owner,market]);const current=useRef(key);current.current=key;
 const [state,setState]=useState<{key:string;ids:string[];ready:boolean}>({key:'',ids:[],ready:false});
 const pending=useRef(false);
 useEffect(()=>{let active=true;const apply=(ids:string[])=>{if(active)setState({key,ids,ready:true});};const set=listeners.get(key)??new Set();listeners.set(key,set);set.add(apply);void readHiddenProducts(market).then(apply).catch(()=>{});return()=>{active=false;set.delete(apply);if(!set.size)listeners.delete(key);};},[key,market]);
 const change=async(id:string,hidden:boolean)=>{if(pending.current||current.current!==key)throw Error('Recommendation update busy');pending.current=true;try{const ids=await setHiddenProduct(market,id,hidden);if(current.current===key)for(const fn of listeners.get(key)??[])fn(ids);}finally{pending.current=false;}};
 return {hidden:state.key===key?state.ids:[],ready:state.key===key&&state.ready,change};
}
