import React, {useRef, useState} from 'react';
import {Keyboard, PanResponder, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import Svg, {Rect, Path, Circle, G} from 'react-native-svg';
import {colors} from './PreviewPrimitives';
import type {DemoAddress, AddressPurpose} from './previewProductDisclosureModel';

const AREAS = [
  {name:'Metro Manila', detail:'Central district', x:65, y:53},
  {name:'Quezon City', detail:'North district', x:226, y:38},
  {name:'Makati', detail:'South district', x:157, y:133},
];
/** Local illustrated area selector: no geocoder, GPS, account data or network calls. */
export function PreviewAddressEditor({address,onChange,isDefault,onDefaultChange}:{
  address:DemoAddress; onChange:(address:DemoAddress)=>void;
  isDefault:boolean; onDefaultChange:(value:boolean)=>void;
}) {
  const [query,setQuery]=useState('');
  const [searching,setSearching]=useState(false);
  const [zoom,setZoom]=useState(1.2);
  const [offset,setOffset]=useState({x:0,y:0});
  const latest=useRef({zoom,offset,width:320}); latest.current={...latest.current,zoom,offset};
  const start=useRef({x:0,y:0});
  const clamp=(value:number,limit:number)=>Math.max(-limit,Math.min(limit,value));
  const pan=useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,gesture)=>Math.max(Math.abs(gesture.dx),Math.abs(gesture.dy))>9,
    onPanResponderGrant:()=>{start.current=latest.current.offset;},
    onPanResponderMove:(_,gesture)=>{const {zoom:scale,width}=latest.current;setOffset({x:clamp(start.current.x+gesture.dx*320/Math.max(1,width),160*(scale-1)),y:clamp(start.current.y+gesture.dy*180/178,90*(scale-1))});},
  })).current;
  const changeZoom=(delta:number)=>{const next=Math.max(1,Math.min(1.8,latest.current.zoom+delta));setZoom(next);setOffset(value=>({x:clamp(value.x,160*(next-1)),y:clamp(value.y,90*(next-1))}));};
  const [area,setArea]=useState<number|null>(()=>{const i=AREAS.findIndex(a=>a.name===address.region);return i<0?null:i;});
  const update=(field:'name'|'region'|'line'|'contact',value:string)=>onChange({...address,[field]:value});
  const choose=(index:number)=>{setArea(index);update('region',AREAS[index].name);setQuery('');setSearching(false);Keyboard.dismiss();};
  const matches=AREAS.map((a,index)=>({...a,index})).filter(a=>(a.name+' '+a.detail).toLowerCase().includes(query.trim().toLowerCase()));
  return <View>
    <View style={s.map} onLayout={event=>{latest.current.width=event.nativeEvent.layout.width;}} {...pan.panHandlers}>
      <Svg width="100%" height="100%" viewBox="0 0 320 180">
        <G transform={'translate('+(160+offset.x)+' '+(90+offset.y)+') scale('+zoom+') translate(-160 -90)'}>
          <Rect width={320} height={180} fill="#F0F3F4"/>
          {[0,1,2,3,4,5,6].map(i=><Rect key={'a'+i} x={i*49+5} y={7} width={34} height={60} rx={3} fill="#E0E6E9"/>)}
          {[0,1,2,3,4,5].map(i=><Rect key={'b'+i} x={i*54+9} y={105} width={42} height={65} rx={3} fill="#E2E7EB"/>)}
          <Rect x={106} y={13} width={54} height={41} rx={4} fill="#DDE9DA"/>
          <Rect x={248} y={112} width={64} height={49} rx={4} fill="#DDE9DA"/>
          <Path d="M-10 88H330 M88 -10V190 M198 -10V190 M-10 166L330 12" stroke="#FFFFFF" strokeWidth={12} fill="none"/>
          <Path d="M-10 88H330 M88 -10V190 M198 -10V190" stroke="#D9DCDD" strokeWidth={1} fill="none"/>
          <Path d="M-10 166L330 12" stroke="#FAEBC7" strokeWidth={7} fill="none"/>
          {AREAS.map((item,index)=><G key={item.name} onPress={()=>choose(index)}><Circle cx={item.x} cy={item.y} r={16} fill={area===index?colors.accent:'#FFFFFF'} stroke={colors.accent} strokeWidth={1.5}/><Circle cx={item.x} cy={item.y} r={5} fill={area===index?'#FFFFFF':colors.accent}/></G>)}
        </G>
      </Svg>
      <View style={s.mapLabel}><Text style={s.muted}>Illustrated map</Text></View>
      <View style={s.zoom}>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={()=>changeZoom(0.2)} style={s.zoomButton}><Feather name="plus" size={19} color={colors.ink}/></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={()=>changeZoom(-0.2)} style={s.zoomButton}><Feather name="minus" size={19} color={colors.ink}/></Pressable>
      </View>
    </View>
    <View style={s.search}><Feather name="search" size={16} color={colors.muted}/><TextInput accessibilityLabel="Search area" placeholder="Search address or area" placeholderTextColor={colors.muted} value={query} onFocus={()=>setSearching(true)} onChangeText={v=>{setQuery(v);setSearching(true);}} style={s.searchInput}/>{searching?<Pressable accessibilityRole="button" accessibilityLabel="Close search suggestions" onPress={()=>setSearching(false)}><Feather name="x" size={18} color={colors.muted}/></Pressable>:null}</View>
    {searching?<View>{matches.length?matches.map(item=><Pressable key={item.name} accessibilityRole="button" onPress={()=>choose(item.index)} style={s.suggestion}><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.muted}>{item.detail}</Text></View><Text style={s.pink}>Use</Text></Pressable>):<Text style={s.muted}>No matching area. Enter your address below.</Text>}</View>:null}
    {([['region','Region / city'],['line','Street, building and unit'],['name','Recipient name'],['contact','Contact number (optional)']] as const).map(([key,label])=><View key={key} style={s.field}><Text style={s.muted}>{label}</Text><TextInput testID={'preview-delivery-field-'+key} accessibilityLabel={label} value={address[key]} maxLength={key==='line'?100:60} keyboardType={key==='contact'?'phone-pad':'default'} onChangeText={value=>{if(key==='region')setArea(null);update(key,value);}} style={s.input}/></View>)}
    <View style={s.labels}><Text style={s.label}>Address label</Text><View style={s.chips}>{([['home','Home'],['work','Workplace'],['other','Other']] as [AddressPurpose,string][]).map(([purpose,label])=><Pressable key={purpose} accessibilityRole="button" accessibilityState={{selected:address.purpose===purpose}} onPress={()=>onChange({...address,purpose:address.purpose===purpose?undefined:purpose})} style={[s.chip,address.purpose===purpose&&s.selected]}><Text style={address.purpose===purpose?s.pink:s.muted}>{label}</Text></Pressable>)}</View></View>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:isDefault}} onPress={()=>onDefaultChange(!isDefault)} style={s.defaultRow}><Feather name={isDefault?'check-square':'square'} size={18} color={isDefault?colors.accent:colors.muted}/><Text style={s.label}>Set as default address</Text></Pressable>
    <Text style={s.note}>Nothing is saved to your account.</Text>
  </View>;
}
const s=StyleSheet.create({
  map:{height:178,backgroundColor:'#F0F3F4',borderRadius:5,overflow:'hidden',marginBottom:8},
  mapLabel:{position:'absolute',left:7,top:7,backgroundColor:'#FFFFFF',paddingHorizontal:6,paddingVertical:3,borderRadius:3},
  zoom:{position:'absolute',right:7,bottom:7,backgroundColor:'#FFFFFF',borderRadius:4},
  zoomButton:{width:35,height:33,alignItems:'center',justifyContent:'center'},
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
