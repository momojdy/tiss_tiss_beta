import React,{useEffect,useRef,useState} from 'react';
import {Image,PanResponder,StyleSheet,View} from 'react-native';
import {changeVisualCrop,cropsClose,type CropHandle,type VisualCrop} from '../../../lib/visualCrop';
import Svg,{Path} from 'react-native-svg';

export function VisualCropEditor({uri,crop,onChange,onCommit,label='Photo selection'}:{uri:string;crop:VisualCrop;onChange:(value:VisualCrop)=>void;onCommit:(value:VisualCrop)=>void;label?:string}){
 const [box,setBox]=useState({width:0,height:0}),[image,setImage]=useState({width:0,height:0});
 useEffect(()=>{
  let active=true;setImage({width:0,height:0});
  Image.getSize(uri,(width,height)=>{if(active&&width>0&&height>0)setImage({width,height});},()=>{});
  return()=>{active=false;};
 },[uri]);
 const ratio=image.width>0&&image.height>0?image.width/image.height:1;
 const w=Math.min(box.width,box.height*ratio),h=w/ratio;
 const latest=useRef(crop);latest.current=crop;
 const gestureStart=useRef({crop,w,h}),draft=useRef(crop);
 const controls=useRef({w,h,onChange,onCommit});controls.current={w,h,onChange,onCommit};
 const responders=useRef<Record<CropHandle,ReturnType<typeof PanResponder.create>>|null>(null);
 if(!responders.current){
  const create=(handle:CropHandle)=>PanResponder.create({
   onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,onPanResponderTerminationRequest:()=>false,
   onPanResponderGrant:()=>{gestureStart.current={crop:latest.current,w:controls.current.w,h:controls.current.h};draft.current=latest.current;},
   onPanResponderMove:(_,gesture)=>{const c=gestureStart.current;if(!c.w||!c.h)return;draft.current=changeVisualCrop(c.crop,handle,gesture.dx/c.w,gesture.dy/c.h);controls.current.onChange(draft.current);},
   onPanResponderRelease:(_,gesture)=>{const c=gestureStart.current;if(!c.w||!c.h||Math.abs(gesture.dx)+Math.abs(gesture.dy)<=1)return;const rect=changeVisualCrop(c.crop,handle,gesture.dx/c.w,gesture.dy/c.h);controls.current.onChange(rect);if(!cropsClose(c.crop,rect))controls.current.onCommit(rect);},
   onPanResponderTerminate:()=>{controls.current.onChange(gestureStart.current.crop);},
  });
  responders.current={move:create('move'),nw:create('nw'),ne:create('ne'),sw:create('sw'),se:create('se')};
 }
 const x=crop.x*w,y=crop.y*h,cw=crop.width*w,ch=crop.height*h;
 const bracket=Math.max(10,Math.min(23,cw/3,ch/3));
 return <View testID="visual-crop-editor" onLayout={e=>setBox(e.nativeEvent.layout)} style={s.container}>
  <Image source={{uri}} resizeMode="contain" style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} onLoad={event=>{const source=event.nativeEvent?.source;if(source&&source.width>0&&source.height>0)setImage({width:source.width,height:source.height});}}/>
  {image.width>0&&w>0&&h>0?<View style={{position:'absolute',left:(box.width-w)/2,top:(box.height-h)/2,width:w,height:h}} pointerEvents="box-none">
   <View pointerEvents="none" style={[s.shade,{top:0,left:0,right:0,height:y}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y,left:0,width:x,height:ch}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y,left:x+cw,right:0,height:ch}]}/>
   <View pointerEvents="none" style={[s.shade,{top:y+ch,left:0,right:0,bottom:0}]}/>
   <View testID="visual-crop-frame" accessible accessibilityRole="adjustable" accessibilityLabel={label}
    accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={event=>{
     const d=event.nativeEvent.actionName==='increment'?-.05:.05;
     const first=changeVisualCrop(crop,'nw',d,d),next=changeVisualCrop(first,'se',-d,-d);onChange(next);onCommit(next);
    }} style={{position:'absolute',left:x,top:y,width:cw,height:ch}} {...responders.current.move.panHandlers}/>
   <View pointerEvents="none" style={{position:'absolute',left:x,top:y,width:cw,height:ch}}>
    <Svg width={cw} height={ch} viewBox={'0 0 '+cw+' '+ch} fill="none" stroke="#FFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
     <Path d={'M2 '+bracket+' V6 Q2 2 6 2 H'+bracket+' M'+(cw-bracket)+' 2 H'+(cw-6)+' Q'+(cw-2)+' 2 '+(cw-2)+' 6 V'+bracket+' M2 '+(ch-bracket)+' V'+(ch-6)+' Q2 '+(ch-2)+' 6 '+(ch-2)+' H'+bracket+' M'+(cw-bracket)+' '+(ch-2)+' H'+(cw-6)+' Q'+(cw-2)+' '+(ch-2)+' '+(cw-2)+' '+(ch-6)+' V'+(ch-bracket)}/>
    </Svg>
   </View>
   {(['nw','ne','sw','se'] as const).map(handle=>{
    const left=handle.includes('w')?x:x+cw,top=handle.includes('n')?y:y+ch;
    const hit=Math.max(12,Math.min(36,w,h));
    return <View key={handle} testID={'visual-crop-'+handle} style={[s.handle,{width:hit,height:hit,left:Math.max(0,Math.min(w-hit,left-hit/2)),top:Math.max(0,Math.min(h-hit,top-hit/2))}]} {...responders.current![handle].panHandlers}/>;
   })}
  </View>:null}
 </View>;
}
const s=StyleSheet.create({container:{flex:1,marginHorizontal:18,marginVertical:10,backgroundColor:'#151016'},shade:{position:'absolute',backgroundColor:'rgba(0,0,0,.48)'},handle:{position:'absolute',width:36,height:36,zIndex:4}});
