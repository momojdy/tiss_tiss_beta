import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type GestureResponderEvent} from 'react-native';
import {Feather} from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Svg, {Rect, Path, Circle, G, Text as SvgText} from 'react-native-svg';
import {colors} from './PreviewPrimitives';
import type {DemoAddress, AddressPurpose} from './previewProductDisclosureModel';
import {
  MAP_WIDTH, MAP_HEIGHT, isPreviewMapPoint, mapViewportHeight, mapHeightForProgress, mapProgressForHeight,
  constrainMapCamera, mapPointAtScreen, mapScreenForPoint, panMapCamera, zoomMapAt,
  type PreviewMapPoint, type PreviewMapCamera, type PreviewMapViewport,
} from './previewAddressMapModel';

const AREAS = [
  {name:'Metro Manila', detail:'Central district', x:160, y:235},
  {name:'Quezon City', detail:'North district', x:232, y:158},
  {name:'Makati', detail:'South district', x:107, y:311},
];
type TouchSample = {pageX:number;pageY:number;locationX:number;locationY:number};
type Gesture = {
  mode:'pending'|'pan'|'resize'|'pinch'|'pinch-ended';
  start:TouchSample;last:TouchSample;initialCamera:PreviewMapCamera;startHeight:number;
  pinch?:{camera:PreviewMapCamera;distance:number;anchor:PreviewMapPoint};
};
const touch = (event:GestureResponderEvent):TouchSample => event.nativeEvent.touches[0] ?? event.nativeEvent;
const midpoint = (a:TouchSample,b:TouchSample) => ({x:(a.locationX+b.locationX)/2,y:(a.locationY+b.locationY)/2});
const distance = (a:TouchSample,b:TouchSample) => Math.max(1,Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY));
const sameCamera=(a:PreviewMapCamera,b:PreviewMapCamera)=>a.zoom===b.zoom&&a.center.x===b.center.x&&a.center.y===b.center.y;

/** Local illustrated map: expandable, pinchable and pannable; never a real GPS fix. */
export function PreviewAddressEditor({address,onChange,isDefault,onDefaultChange}:{
  address:DemoAddress; onChange:(address:DemoAddress)=>void;
  isDefault:boolean; onDefaultChange:(value:boolean)=>void;
}) {
 const {styles:s,colors}=useTheme();
  const [query,setQuery]=useState('');
  const [searching,setSearching]=useState(false);
  const [pasteNote,setPasteNote]=useState('');
  const [progress,setProgress]=useState(0);
  const [available,setAvailable]=useState(500);
  const [viewport,setViewport]=useState<PreviewMapViewport>({width:320,height:178});
  const [camera,setCamera]=useState<PreviewMapCamera>(()=>({zoom:1.5,center:isPreviewMapPoint(address.mapPin)?address.mapPin:AREAS.find(a=>a.name===address.region)??{x:160,y:235}}));
  const [panning,setPanning]=useState(false);
  const mapHeight=mapHeightForProgress(progress,available,viewport.width);
  const latest=useRef({camera,viewport,progress,available,mapHeight,address,onChange});
  latest.current={camera,viewport,progress,available,mapHeight,address,onChange};
  const gesture=useRef<Gesture|null>(null);
  const handleStart=useRef(0);
  const applyCamera=(next:PreviewMapCamera)=>{
    const constrained=constrainMapCamera(next,latest.current.viewport);
    if(!sameCamera(latest.current.camera,constrained)){latest.current.camera=constrained;setCamera(constrained);}
  };
  const resize=(height:number)=>{
    const current=latest.current;
    const next=mapProgressForHeight(height,current.available,current.viewport.width);
    current.progress=next;current.mapHeight=mapHeightForProgress(next,current.available,current.viewport.width);setProgress(next);
  };
  const commitPin=(point:PreviewMapPoint)=>{
    if(!isPreviewMapPoint(point))return;
    const current=latest.current;
    const next={...current.address,mapPin:{x:point.x,y:point.y}};
    current.address=next;current.onChange(next);
  };
  useEffect(()=>{
    const current=latest.current;
    applyCamera(current.camera);
  },[viewport.width,viewport.height]);

  const mapResponder=useRef(PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:event=>{
      const current=latest.current, start=touch(event);
      gesture.current={mode:event.nativeEvent.touches.length>=2?'pinch':'pending',start,last:start,initialCamera:current.camera,startHeight:current.mapHeight};
    },
    onPanResponderMove:event=>{
      const state=gesture.current;
      if(!state)return;
      const current=latest.current;
      const touches=event.nativeEvent.touches;
      if(touches.length>=2){
        const a=touches[0],b=touches[1];
        const focal=midpoint(a,b),span=distance(a,b);
        if(state.mode!=='pinch'||!state.pinch){
          state.mode='pinch';state.pinch={camera:current.camera,distance:span,anchor:focal};setPanning(false);
          return;
        }
        const base=state.pinch;
        applyCamera(zoomMapAt(base.camera,current.viewport,base.camera.zoom*span/base.distance,base.anchor,focal));
        return;
      }
      if(state.mode==='pinch'||state.mode==='pinch-ended'){state.mode='pinch-ended';return;}
      if(!touches.length)return;
      const next=touches[0],dx=next.pageX-state.start.pageX,dy=next.pageY-state.start.pageY;
      if(state.mode==='pending'){
        if(Math.hypot(dx,dy)<7)return;
        state.mode=current.progress<0.98&&dy>7&&dy>Math.abs(dx)*1.35?'resize':'pan';
        if(state.mode==='pan')setPanning(true);
      }
      if(state.mode==='resize'){resize(state.startHeight+dy);}
      else if(state.mode==='pan'){
        applyCamera(panMapCamera(current.camera,current.viewport,next.pageX-state.last.pageX,next.pageY-state.last.pageY));
      }
      state.last=next;
    },
    onPanResponderStart:event=>{
      const state=gesture.current;
      if(state&&event.nativeEvent.touches.length>=2){state.mode='pinch';state.pinch=undefined;setPanning(false);}
    },
    onPanResponderRelease:()=>{
      const state=gesture.current;gesture.current=null;setPanning(false);
      if(!state)return;
      const current=latest.current;
      if(state.mode==='pending'){
        const point=mapPointAtScreen(current.camera,current.viewport,{x:state.start.locationX,y:state.start.locationY});
        commitPin(point);applyCamera({...current.camera,center:point});
      }else if(state.mode==='pan'){commitPin(current.camera.center);}
    },
    onPanResponderTerminationRequest:()=>true,
    onPanResponderTerminate:()=>{gesture.current=null;setPanning(false);},
  })).current;
  const handleResponder=useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dy)>6&&Math.abs(g.dy)>Math.abs(g.dx),
    onPanResponderGrant:()=>{handleStart.current=latest.current.mapHeight;},
    onPanResponderMove:(_,g)=>resize(handleStart.current+g.dy),
  })).current;
  const changeZoom=(delta:number)=>{
    const current=latest.current;
    const at={x:current.viewport.width/2,y:current.viewport.height/2};
    applyCamera(zoomMapAt(current.camera,current.viewport,current.camera.zoom+delta,at));
  };
  const update=(field:'name'|'region'|'line'|'contact',value:string)=>onChange({...address,[field]:value,...(field==='region'&&value!==address.region?{mapPin:undefined}:{})});
  const smartPaste=async()=>{
    try {
      const pasted=(await Clipboard.getStringAsync()).trim().slice(0,280);
      if(!pasted){setPasteNote('Clipboard is empty.');return;}
      const sections=pasted.split(/[,\\n]+/).map(part=>part.trim()).filter(Boolean);
      const known=['Metro Manila','Quezon City','Makati','Cebu','Davao','Iloilo'];
      const region=known.find(city=>pasted.toLowerCase().includes(city.toLowerCase()));
      const withoutRegion=region?sections.filter(part=>part.toLowerCase()!==region.toLowerCase()):sections;
      onChange({...address,line:(withoutRegion.join(', ')||pasted).slice(0,100),...(region?{region,mapPin:undefined}:{})});
      setPasteNote('Text pasted. Please verify the address and select a map pin.');
      Keyboard.dismiss();
    } catch {setPasteNote('Clipboard access unavailable. Enter the address manually.');}
  };
  const choose=(index:number)=>{
    const {name,x,y}=AREAS[index];
    onChange({...address,region:name,mapPin:{x,y}});
    applyCamera({...latest.current.camera,center:{x,y}});
    setQuery('');setSearching(false);Keyboard.dismiss();
  };
  const matches=AREAS.map((a,index)=>({...a,index})).filter(a=>(a.name+' '+a.detail).toLowerCase().includes(query.trim().toLowerCase()));
  const viewHeight=mapViewportHeight(viewport);
  const pinPoint=panning?camera.center:isPreviewMapPoint(address.mapPin)?address.mapPin:camera.center;
  const screenPin=mapScreenForPoint(camera,viewport,pinPoint);
  return <View style={s.editor} onLayout={event=>setAvailable(event.nativeEvent.layout.height)}>
    <View style={s.mapSection}>
      <View style={[s.map,{height:mapHeight}]} onLayout={event=>{const {width,height}=event.nativeEvent.layout;setViewport(prev=>prev.width===width&&prev.height===height?prev:{width,height});}}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox={'0 0 '+MAP_WIDTH+' '+viewHeight}>
            <G transform={'translate('+MAP_WIDTH/2+' '+viewHeight/2+') scale('+camera.zoom+') translate('+(-camera.center.x)+' '+(-camera.center.y)+')'}>
              <Rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#F0F3F4"/>
              {Array.from({length:8},(_,row)=>Array.from({length:6},(_,col)=><Rect key={row+':'+col} x={col*54+5} y={row*60+5} width={40+(row%2)*3} height={43} rx={3} fill={row%3===0&&col%3===0?'#DDE9DA':'#E1E7EB'}/>))}
              <Path d="M-10 114H330 M-10 234H330 M-10 354H330 M105 -10V490 M214 -10V490" stroke="#FFFFFF" strokeWidth={12} fill="none"/>
              <Path d="M-10 114H330 M-10 234H330 M-10 354H330 M105 -10V490 M214 -10V490" stroke="#D9DCDD" strokeWidth={1} fill="none"/>
              <Path d="M-20 405L340 72 M-20 65L340 425" stroke="#FAEBC7" strokeWidth={8} fill="none"/>
              {AREAS.map(item=><G key={item.name}><Circle cx={item.x} cy={item.y} r={4} fill="#B1BAC0" stroke="#fff" strokeWidth={1}/><SvgText x={item.x} y={item.y-9} fontSize={8} fill="#69737A" textAnchor="middle">{item.name}</SvgText></G>)}
            </G>
          </Svg>
          <View style={[s.pin,{left:screenPin.x-12,top:screenPin.y-29}]}>
            <Svg width={24} height={30} viewBox="0 0 24 30"><Path d="M12 29C10 25 2 17 2 11a10 10 0 0 1 20 0c0 6-8 14-10 18Z" fill={colors.accent} stroke="#FFFFFF" strokeWidth={1.2}/><Circle cx={12} cy={11} r={3.6} fill="#fff"/></Svg>
          </View>
        </View>
        <View testID="preview-address-map-gesture" style={StyleSheet.absoluteFill} {...mapResponder.panHandlers}/>
        <View pointerEvents="none" style={s.mapLabel}><Text style={s.muted}>Illustrated map</Text></View>
        <View style={s.zoom}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={()=>changeZoom(0.2)} style={s.zoomButton}><Feather name="plus" size={19} color={colors.ink}/></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={()=>changeZoom(-0.2)} style={s.zoomButton}><Feather name="minus" size={19} color={colors.ink}/></Pressable>
          <Pressable testID="preview-address-pin-center" accessibilityRole="button" accessibilityLabel="Place pin at map center" onPress={()=>commitPin(latest.current.camera.center)} style={s.zoomButton}><Feather name="crosshair" size={18} color={colors.accent}/></Pressable>
        </View>
      </View>
      <View {...handleResponder.panHandlers}>
        <Pressable testID="preview-address-map-resize" accessibilityRole="button" accessibilityLabel={progress>0.5?'Collapse map':'Expand map'} onPress={()=>setProgress(value=>value>0.5?0:1)} style={s.mapHandle}>
          <View style={s.grip}/><Feather name={progress>0.5?'chevron-up':'chevron-down'} size={13} color={colors.muted}/>
        </Pressable>
      </View>
    </View>
    <ScrollView testID="preview-address-form-scroll" style={s.formScroll} contentContainerStyle={s.formContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false}>
    <View style={s.pasteRow}><Pressable testID="preview-address-smart-paste" accessibilityRole="button" accessibilityLabel="Smart paste address" onPress={()=>{void smartPaste();}} style={s.pasteButton}><Feather name="clipboard" size={14} color={colors.accent}/><Text style={s.pink}>Smart paste</Text></Pressable>{pasteNote?<Text accessibilityLiveRegion="polite" style={s.pasteHint}>{pasteNote}</Text>:null}</View>
    <View style={s.search}><Feather name="search" size={16} color={colors.muted}/><TextInput accessibilityLabel="Search area" placeholder="Search address or area" placeholderTextColor={colors.muted} value={query} onFocus={()=>setSearching(true)} onChangeText={v=>{setQuery(v);setSearching(true);}} style={s.searchInput}/>{searching?<Pressable accessibilityRole="button" accessibilityLabel="Close search suggestions" onPress={()=>setSearching(false)}><Feather name="x" size={18} color={colors.muted}/></Pressable>:null}</View>
    {searching?<View>{matches.length?matches.map(item=><Pressable key={item.name} accessibilityRole="button" onPress={()=>choose(item.index)} style={s.suggestion}><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.muted}>{item.detail}</Text></View><Text style={s.pink}>Use</Text></Pressable>):<Text style={s.muted}>No matching area. Enter your address below.</Text>}</View>:null}
    {([['region','Region / city'],['line','Street, building and unit'],['name','Recipient name'],['contact','Contact number (optional)']] as const).map(([key,label])=><View key={key} style={s.field}><Text style={s.muted}>{label}</Text><TextInput testID={'preview-delivery-field-'+key} accessibilityLabel={label} value={address[key]} maxLength={key==='line'?100:60} keyboardType={key==='contact'?'phone-pad':'default'} onChangeText={value=>update(key,value)} style={s.input}/></View>)}
    <View style={s.labels}><Text style={s.label}>Address label</Text><View style={s.chips}>{([['home','Home'],['work','Workplace'],['other','Other']] as [AddressPurpose,string][]).map(([purpose,label])=><Pressable key={purpose} accessibilityRole="button" accessibilityState={{selected:address.purpose===purpose}} onPress={()=>onChange({...address,purpose:address.purpose===purpose?undefined:purpose})} style={[s.chip,address.purpose===purpose&&s.selected]}><Text style={address.purpose===purpose?s.pink:s.muted}>{label}</Text></Pressable>)}</View></View>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:isDefault}} onPress={()=>onDefaultChange(!isDefault)} style={s.defaultRow}><Feather name={isDefault?'check-square':'square'} size={18} color={isDefault?colors.accent:colors.muted}/><Text style={s.label}>Set as default address</Text></Pressable>
    <Text style={s.note}>Nothing is saved to your account.</Text>
    </ScrollView>
  </View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
  editor:{flex:1,minHeight:0},mapSection:{paddingHorizontal:14,paddingTop:3},map:{backgroundColor:'#F0F3F4',borderRadius:5,overflow:'hidden'},
  pin:{position:'absolute',width:24,height:30},mapHandle:{height:26,alignItems:'center',justifyContent:'center',gap:1},grip:{width:30,height:3,backgroundColor:'#CFCBD1',borderRadius:2},
  formScroll:{flex:1,minHeight:0},formContent:{paddingHorizontal:14,paddingBottom:14},
  mapLabel:{position:'absolute',left:7,top:7,backgroundColor:'#FFFFFF',paddingHorizontal:6,paddingVertical:3,borderRadius:3},
  zoom:{position:'absolute',right:7,bottom:7,backgroundColor:'#FFFFFF',borderRadius:4},
  zoomButton:{width:35,height:33,alignItems:'center',justifyContent:'center'},
  pasteRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:6},pasteButton:{minHeight:34,flexDirection:'row',alignItems:'center',gap:6},pasteHint:{flex:1,fontSize:10,lineHeight:14,color:colors.muted},
  search:{minHeight:38,flexDirection:'row',alignItems:'center',paddingHorizontal:9,gap:7,backgroundColor:'#F1F3F5',borderRadius:5},
  searchInput:{fontSize:13,color:colors.ink,flex:1,minWidth:0,paddingVertical:7},
  suggestion:{flexDirection:'row',alignItems:'center',gap:8,minHeight:42,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line,paddingHorizontal:4},
  grow:{flex:1,minWidth:0},label:{fontSize:13,lineHeight:19,color:colors.ink},muted:{fontSize:11,lineHeight:16,color:colors.muted},
  pink:{fontSize:12,lineHeight:18,color:colors.accent},field:{paddingTop:10,paddingBottom:3,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  input:{minHeight:34,fontSize:13,color:colors.ink,paddingVertical:5},
  labels:{paddingTop:12},chips:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:6},
  chip:{backgroundColor:'#F1F3F5',paddingHorizontal:12,paddingVertical:7,borderRadius:4},selected:{backgroundColor:'#FFF0F8'},
  defaultRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginTop:6},note:{fontSize:10,lineHeight:14,color:colors.muted}
});
