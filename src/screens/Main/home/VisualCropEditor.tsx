import React,{useEffect,useRef,useState} from 'react';
import {Image,PanResponder,StyleSheet,View} from 'react-native';
import {changeVisualCrop,type CropHandle,type VisualCrop} from '../../../lib/visualCrop';

export function VisualCropEditor({uri,crop,onChange,onCommit,label='Crop photo'}:{uri:string;crop:VisualCrop;onChange:(value:VisualCrop)=>void;onCommit:(value:VisualCrop)=>void;label?:string}){
 const [box,setBox]=useState({width:0,height:0}),[image,setImage]=useState({width:0,height:0});
 useEffect(()=>{
  let active=true;
  setImage({width:0,height:0});
  // Native supplies dimensions in onLoad, but React Native Web may supply
  // only a load notification. Resolve dimensions through the public image API.
  Image.getSize(uri,(width,height)=>{if(active&&width>0&&height>0)setImage({width,height});},()=>{});
  return()=>{active=false;};
 },[uri]);
 const ratio=image.width>0&&image.height>0?image.width/image.height:1;
 const w=Math.min(box.width,box.height*ratio),h=w/ratio;
 const latest=useRef(crop);latest.current=crop;
 const start=useRef(crop),draft=useRef(crop);
 const controls=useRef({w,h,onChange,onCommit});controls.current={w,h,onChange,onCommit};
 const responders=useRef<Record<CropHandle,ReturnType<typeof PanResponder.create>>|null>(null);
 if(!responders.current){
  const create=(handle:CropHandle)=>PanResponder.create({
   onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,onPanResponderTerminationRequest:()=>false,
   onPanResponderGrant:()=>{start.current=latest.current;draft.current=latest.current;},
   onPanResponderMove:(_,gesture)=>{const c=controls.current;if(!c.w||!c.h)return;draft.current=changeVisualCrop(start.current,handle,gesture.dx/c.w,gesture.dy/c.h);c.onChange(draft.current);},
   onPanResponderRelease:(_,gesture)=>{if(Math.abs(gesture.dx)+Math.abs(gesture.dy)>1)controls.current.onCommit(draft.current);},
   onPanResponderTerminate:()=>{controls.current.onCommit(draft.current);},
  });
  responders.current={move:create('move'),nw:create('nw'),ne:create('ne'),sw:create('sw'),se:create('se')};
 }
 const x=crop.x*w,y=crop.y*h,cw=crop.width*w,ch=crop.height*h;
 return <View testID="visual-crop-editor" onLayout={e=>setBox(e.nativeEvent.layout)} style={s.container}>
  <Image source={{uri}} resizeMode="contain" style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} onLoad={event=>{const source=event.nativeEvent?.source;if(source&&source.width>0&&source.height>0)setImage({width:source.width,height:source.height});}}/>
  {image.width>0&&w>0&&h>0?<View style={{position:'absolute',left:(box.width-w)/2,top:(box.height-h)/2,width:w,height:h}}>
   <View pointerEvents="none" style={[s.shade,{top:0,left:0,right:0,height:y}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y,left:0,width:x,height:ch}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y,left:x+cw,right:0,height:ch}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y+ch,left:0,right:0,bottom:0}]}/>
   <View testID="visual-crop-frame" accessible accessibilityRole="adjustable" accessibilityLabel={label}
    accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={event=>{
     const d=event.nativeEvent.actionName==='increment'?-.05:.05;
     const first=changeVisualCrop(crop,'nw',d,d),next=changeVisualCrop(first,'se',-d,-d);onChange(next);onCommit(next);
    }} style={{position:'absolute',left:x,top:y,width:cw,height:ch,borderWidth:1.5,borderColor:'#FFF'}} {...responders.current.move.panHandlers}>
    {(['nw','ne','sw','se'] as const).map(handle=><View key={handle} testID={'visual-crop-'+handle} style={[s.handle,handle.includes('n')?{top:-8}:{bottom:-8},handle.includes('w')?{left:-8}:{right:-8}]} {...responders.current![handle].panHandlers}><View pointerEvents="none" style={[s.dot,{borderColor:'#FFF'}]}/></View>)}
   </View>
  </View>:null}
 </View>;
}
const s=StyleSheet.create({container:{flex:1,marginHorizontal:18,marginVertical:10,backgroundColor:'#151016'},shade:{position:'absolute',backgroundColor:'rgba(0,0,0,.48)'},handle:{position:'absolute',width:28,height:28,alignItems:'center',justifyContent:'center',zIndex:4},dot:{width:13,height:13,borderRadius:4,borderWidth:2,backgroundColor:'#BF008E'}});
