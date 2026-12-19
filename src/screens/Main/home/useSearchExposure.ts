import {useCallback,useEffect,useRef} from 'react';
import {AppState,type ScrollView,type View} from 'react-native';
import {recordSearchActivity} from '../../../lib/searchRecommendation';

type Bounds={x:number;y:number;w:number;h:number};
type Measurable={measureInWindow:(callback:(x:number,y:number,w:number,h:number)=>void)=>void};
const measure=(ref:Measurable|null)=>new Promise<Bounds|undefined>(resolve=>{
 if(!ref||typeof ref.measureInWindow!=='function'){resolve(undefined);return;}
 const timeout=setTimeout(()=>resolve(undefined),200);
 try{ref.measureInWindow((x,y,w,h)=>{clearTimeout(timeout);resolve(w>0&&h>0?{x,y,w,h}:undefined);});}catch{clearTimeout(timeout);resolve(undefined);}
});
export function visibleSearchCard(card:Bounds,viewport:Bounds,sticky?:Bounds){
 if(card.w<=0||card.h<=0||viewport.w<=0||viewport.h<=0)return false;
 const top=Math.max(viewport.y,sticky&&sticky.y<=viewport.y+2?sticky.y+sticky.h:viewport.y);
 const width=Math.max(0,Math.min(card.x+card.w,viewport.x+viewport.w)-Math.max(card.x,viewport.x));
 const height=Math.max(0,Math.min(card.y+card.h,viewport.y+viewport.h)-Math.max(card.y,top));
 return width*height>=card.w*card.h*.5;
}
export function useSearchExposure(marketId:string|undefined,sessionId:string|undefined,enabled:boolean,scroll:React.RefObject<ScrollView|null>,sticky:React.RefObject<View|null>){
 const cards=useRef(new Map<string,View>()),seen=useRef(new Set<string>()),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const scope=useRef({marketId,sessionId,enabled}),generation=useRef(0),position=useRef(0);
 scope.current={marketId,sessionId,enabled};
 useEffect(()=>{seen.current.clear();generation.current++;return()=>{generation.current++;clearTimeout(timer.current);};},[marketId,sessionId]);
 useEffect(()=>{if(!enabled){generation.current++;clearTimeout(timer.current);}},[enabled]);
 const schedule=useCallback((ratio?:number)=>{
  if(ratio!==undefined)position.current=Math.min(1,Math.max(0,ratio));
  clearTimeout(timer.current);
  if(!scope.current.enabled||!scope.current.sessionId)return;
  const ticket=++generation.current;
  timer.current=setTimeout(async()=>{
   const current=scope.current;
   if(!current.marketId||!current.sessionId||!current.enabled||AppState.currentState!=='active')return;
   const [viewport,header]=await Promise.all([measure(scroll.current?.getNativeScrollRef() as unknown as Measurable|null),measure(sticky.current)]);
   if(!viewport||ticket!==generation.current)return;
   // Keep native measurement bounded as the grid grows. Only confirmed visible
   // cards are recorded; missed or unavailable measurements never become views.
   const entries=[...cards.current],middle=Math.round(position.current*Math.max(0,entries.length-1)),start=Math.max(0,middle-60);
   const candidates=entries.slice(start,start+120).filter(([id])=>!seen.current.has(id));
   const visible=(await Promise.all(candidates.map(async([id,ref])=>{const box=await measure(ref);return box&&visibleSearchCard(box,viewport,header)?id:undefined;}))).filter((id):id is string=>!!id);
   if(ticket!==generation.current||scope.current.sessionId!==current.sessionId||!scope.current.enabled||AppState.currentState!=='active')return;
   for(let i=0;i<visible.length;i+=30){
    const batch=visible.slice(i,i+30);batch.forEach(id=>seen.current.add(id));
    void recordSearchActivity(current.marketId,current.sessionId,batch).catch(()=>{if(scope.current.sessionId===current.sessionId)batch.forEach(id=>seen.current.delete(id));});
   }
  },400);
 },[scroll,sticky]);
 const register=useCallback((id:string,view:View|null)=>{if(view)cards.current.set(id,view);else cards.current.delete(id);},[]);
 const click=useCallback((id:string)=>{
  generation.current++;clearTimeout(timer.current);
  const current=scope.current;if(current.enabled&&current.marketId&&current.sessionId)void recordSearchActivity(current.marketId,current.sessionId,[id],true).catch(()=>{});
 },[]);
 useEffect(()=>{if(enabled&&sessionId)schedule();},[enabled,sessionId,schedule]);
 return {register,schedule,click};
}
