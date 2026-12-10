import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Animated,AppState,PanResponder,Platform,ScrollView,StyleSheet,View,type LayoutChangeEvent,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import {CartIcon} from './PreviewCartControls';
import {colors} from './PreviewPrimitives';
import type {CartGroup} from './previewCartModel';
import {cartDragPeerOffset,cartDragScrollStep,cartDragSlot,type CartDragEntry,type CartDragSlot} from './previewCartReorder';

type Kind='merchant'|'item';
type Location={kind:Kind;id:string;merchant:string};
type Geometry={y:number;height:number};
type Drag={location:Location;entries:CartDragEntry[];startOffset:number;dy:number;finger:number;slot:CartDragSlot};
const keyFor=(kind:Kind,id:string)=>kind+':'+id;
type Input={enabled:boolean;groups:readonly CartGroup[];pinned:readonly string[];onDrop:(kind:Kind,source:string,target:string)=>void};

/** One scroll owner and a handle-only responder. Lift the original row and
 * shift its measured peers in place; no duplicate images, sheets or routes.
 * All moves commit once on release. A cancelled drag changes no cart data. */
export function usePreviewCartDrag(input:Input){
 const latest=useRef(input);latest.current=input;
 const scrollRef=useRef<ScrollView>(null),viewportRef=useRef<View>(null);
 const geometry=useRef(new Map<string,Geometry>()),values=useRef(new Map<string,Animated.Value>());
 const offset=useRef(0),viewport=useRef({top:0,height:0,measured:false}),contentHeight=useRef(0);
 const current=useRef<Drag|null>(null),timer=useRef<ReturnType<typeof setInterval>|null>(null);
 const [held,setHeld]=useState<string|null>(null);
 const valueFor=(key:string)=>{
  let value=values.current.get(key);
  if(!value){value=new Animated.Value(0);values.current.set(key,value);}
  return value;
 };
 const candidates=(location:Location):string[]=>{
  const {groups,pinned}=latest.current;
  return location.kind==='merchant'?groups.filter(group=>pinned.includes(group.id)===pinned.includes(location.id)).map(group=>group.id):
   groups.find(group=>group.id===location.merchant)?.rows.map(row=>row.line.key)??[];
 };
 const stopTimer=()=>{if(timer.current!==null){clearInterval(timer.current);timer.current=null;}};
 const settle=(commit:boolean,notify=true)=>{
  const drag=current.current;current.current=null;stopTimer();
  if(drag)for(const entry of drag.entries)valueFor(keyFor(drag.location.kind,entry.id)).setValue(0);
  if(notify)setHeld(null);
  if(commit&&drag&&drag.slot.sourceIndex!==drag.slot.targetIndex&&latest.current.enabled){
   const target=drag.entries[drag.slot.targetIndex].id;
   const ids=candidates(drag.location);
   if(ids.includes(drag.location.id)&&ids.includes(target))latest.current.onDrop(drag.location.kind,drag.location.id,target);
  }
 };
 const update=()=>{
  const drag=current.current;if(!drag)return;
  const slot=cartDragSlot(drag.entries,drag.location.id,drag.dy+offset.current-drag.startOffset);
  if(!slot)return;
  valueFor(keyFor(drag.location.kind,drag.location.id)).setValue(slot.translation);
  if(drag.slot.targetIndex!==slot.targetIndex){
   for(let index=0;index<drag.entries.length;index++){
    if(index!==slot.sourceIndex)valueFor(keyFor(drag.location.kind,drag.entries[index].id)).setValue(cartDragPeerOffset(slot,index));
   }
  }
  drag.slot=slot;
 };
 const start=(location:Location,finger:number)=>{
  if(!latest.current.enabled||current.current)return;
  const ids=candidates(location),parent=geometry.current.get(keyFor('merchant',location.merchant));
  const entries=ids.flatMap(id=>{
   const rect=geometry.current.get(keyFor(location.kind,id));
   if(!rect||(location.kind==='item'&&!parent))return [];
   return [{id,y:rect.y+(location.kind==='item'?parent!.y:0),height:rect.height}];
  });
  if(entries.length!==ids.length)return;
  const slot=cartDragSlot(entries,location.id,0);if(!slot)return;
  current.current={location,entries,startOffset:offset.current,dy:0,finger,slot};
  setHeld(keyFor(location.kind,location.id));
  viewport.current.measured=false;
  viewportRef.current?.measureInWindow((_x,y,_w,height)=>{
   if(current.current?.location===location&&height>0)viewport.current={top:y,height,measured:true};
  });
  timer.current=setInterval(()=>{
   const drag=current.current,box=viewport.current;if(!drag||!box.measured)return;
   const step=cartDragScrollStep(drag.finger,box.top,box.height);
   const min=Math.max(0,drag.entries[0].y-box.height+40);
   const last=drag.entries[drag.entries.length-1];
   const max=Math.min(Math.max(0,contentHeight.current-box.height),Math.max(min,last.y+last.height-40));
   const target=step>0?Math.max(offset.current,Math.min(max,offset.current+step)):Math.min(offset.current,Math.max(min,offset.current+step));
   if(!step||Math.abs(target-offset.current)<.5)return;
   offset.current=target;scrollRef.current?.scrollTo({y:target,animated:false});update();
  },32);
 };
 const move=(dy:number,finger:number)=>{
  const drag=current.current;if(!drag||!Number.isFinite(dy))return;
  drag.dy=dy;if(Number.isFinite(finger))drag.finger=finger;update();
 };
 const moveAccessible=(location:Location,delta:number)=>{
  if(!latest.current.enabled||current.current)return;
  const ids=candidates(location),index=ids.indexOf(location.id),target=ids[index+delta];
  if(index>=0&&target)latest.current.onDrop(location.kind,location.id,target);
 };
 const measure=(kind:Kind,id:string,event:LayoutChangeEvent)=>{
  const {y,height}=event.nativeEvent.layout;
  if(Number.isFinite(y)&&height>0)geometry.current.set(keyFor(kind,id),{y,height});
 };
 const onScroll=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  const y=event.nativeEvent.contentOffset.y;if(!Number.isFinite(y))return;
  offset.current=Math.max(0,y);update();
 };
 const onContentSizeChange=(_width:number,height:number)=>{contentHeight.current=height;};
 const orderSignature=JSON.stringify(input.groups.map(group=>[group.id,group.rows.map(row=>row.line.key),input.pinned.includes(group.id)]));
 useEffect(()=>{if(current.current)settle(false);},[input.enabled,orderSignature]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{if(state!=='active')settle(false);});
  return()=>{sub.remove();settle(false,false);values.current.clear();geometry.current.clear();};
 },[]);
 const styleFor=(kind:Kind,id:string)=>{
  if(!input.enabled)return undefined;
  const key=keyFor(kind,id);
  return {transform:[{translateY:valueFor(key)}],...(held===key?{zIndex:10,elevation:4,backgroundColor:'#F8F5F7',borderRadius:9,shadowColor:'#000',shadowOpacity:.13,shadowRadius:5,shadowOffset:{width:0,height:2}}:{})};
 };
 const cancel=()=>{if(!current.current)return false;settle(false);return true;};
 return {scrollRef,viewportRef,onScroll,onContentSizeChange,measure,styleFor,held,start,move,finish:()=>settle(true),cancel,moveAccessible,candidates};
}
type Controller=ReturnType<typeof usePreviewCartDrag>;

/** The dock finish sits over a solid backing so overlapping rows never show through. */
export function CartDragBackdrop({drag,kind,id}:{drag:Controller;kind:Kind;id:string}){
 const {styles:s}=useTheme();
 if(drag.held!==keyFor(kind,id))return null;
 return <View testID={'preview-cart-drag-surface-'+kind+'-'+id} pointerEvents="none" accessible={false} style={s.liftedSurface}/>;
}

export function CartDragHandle({drag,kind,id,merchant,label}:{drag:Controller;kind:Kind;id:string;merchant:string;label:string}){
 const {styles:s,colors}=useTheme();
 const latest=useRef({drag,kind,id,merchant});latest.current={drag,kind,id,merchant};
 const responder=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>latest.current.drag.candidates(latest.current).length>1,
  onMoveShouldSetPanResponder:()=>latest.current.drag.candidates(latest.current).length>1,
  onPanResponderGrant:(event)=>{const {drag:controller,kind,id,merchant}=latest.current;controller.start({kind,id,merchant},event.nativeEvent.pageY);},
  onPanResponderMove:(event,gesture)=>latest.current.drag.move(gesture.dy,event.nativeEvent.pageY),
  onPanResponderRelease:(event,gesture)=>{latest.current.drag.move(gesture.dy,event.nativeEvent.pageY);latest.current.drag.finish();},
  onPanResponderTerminationRequest:()=>false,
  onPanResponderTerminate:()=>{latest.current.drag.cancel();},
  onShouldBlockNativeResponder:()=>true,
 }),[]);
 const location={kind,id,merchant},ids=drag.candidates(location),index=ids.indexOf(id);
 return <View {...responder.panHandlers} testID={'preview-cart-drag-'+kind+'-'+id} accessible accessibilityRole="adjustable"
  accessibilityLabel={'Reorder '+label} accessibilityHint="Drag up or down, or use the accessibility actions to move"
  accessibilityState={{disabled:ids.length<2}}
  accessibilityActions={[...(index>0?[{name:'decrement',label:'Move up'}]:[]),...(index>=0&&index<ids.length-1?[{name:'increment',label:'Move down'}]:[])]}
  onAccessibilityAction={event=>{const action=event.nativeEvent.actionName;if(action==='decrement'||action==='increment')drag.moveAccessible(location,action==='decrement'?-1:1);}}
  style={[s.handle,ids.length<2&&{opacity:.35}]}>
  <CartIcon name="grip" size={kind==='merchant'?16:15} color={drag.held===keyFor(kind,id)?colors.accent:colors.ink}/>
 </View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({liftedSurface:{...StyleSheet.absoluteFill,backgroundColor:'rgba(255,255,255,0.88)',borderWidth:1,borderColor:'rgba(255,255,255,0.55)',borderRadius:9},handle:{width:36,minHeight:38,alignItems:'center',justifyContent:'center',...(Platform.OS==='web'?{touchAction:'none' as const}:{})}});
