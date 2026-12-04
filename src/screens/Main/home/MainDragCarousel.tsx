import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { homeCategorySlug } from '../../../lib/wantissHomeContent';
import { useHome } from './HomeContentContext';
import { BASE, BLACK87, MAGENTA, COLUMNS, DRAG_SENSITIVITY, ROW_H, INDICATOR_H, COLLAPSED_H, EXPANDED_CONTENT_H, EXPANDED_H, EASE_OUT_CUBIC, type MI } from './homeConstants';
import { s } from './homeStyles';

const ASSETS:Record<string,string>={Goodies:BASE+'Goodies.PNG',Woulib:BASE+'Woulib.PNG',Services:BASE+'Services.PNG',Globiz:BASE+'Globiz.PNG',Konsoliss:BASE+'Konsoliss.PNG',Stays:BASE+'stays.PNG',Flyz:BASE+'Flyz.PNG',Habita:BASE+'Habita.PNG',Rideza:BASE+'Rideza%20.PNG',Frenzies:BASE+'Frenzies.PNG','Arts & Lits':BASE+'Arts_lits.PNG',Streamz:BASE+'Streamz.PNG',Gatherz:BASE+'Gatherz.PNG',Glowz:BASE+'Glowz.PNG',Prezo:BASE+'Prezo%20.PNG','Top Up':BASE+'Topup.PNG',Deals:BASE+'Deals.PNG',Bidz:BASE+'Bidz.PNG',Lutz:BASE+'Lutz.PNG',More:BASE+'More.PNG'};

const COLLAPSED:{label:string;icon:MI}[]=[{label:'Goodies',icon:'card-giftcard'},{label:'Woulib',icon:'directions-car'},{label:'Services',icon:'miscellaneous-services'},{label:'Globiz',icon:'language'},{label:'Konsoliss',icon:'people-outline'}];

const EXPANDED:{label:string;icon:MI}[]=[{label:'Stays',icon:'home'},{label:'Flyz',icon:'flight'},{label:'Habita',icon:'hotel'},{label:'Rideza',icon:'directions-car'},{label:'Frenzies',icon:'people'},{label:'Arts & Lits',icon:'palette'},{label:'Streamz',icon:'play-circle-filled'},{label:'Gatherz',icon:'event'},{label:'Glowz',icon:'lightbulb'},{label:'Prezo',icon:'card-giftcard'},{label:'Top Up',icon:'account-balance-wallet'},{label:'Deals',icon:'local-offer'},{label:'Bidz',icon:'gavel'},{label:'Lutz',icon:'shopping-basket'},{label:'More',icon:'more-horiz'}];

function CategoryItem({label,icon,width,onPress}:{label:string;icon:MI;width:number;onPress?:()=>void}){const{copy:h,images:im}=useHome();
  const slug=homeCategorySlug(label);
  const uri=im['cat_'+slug+'_asset_key']||ASSETS[label];
  const[loaded,setLoaded]=useState(false);
  const[failed,setFailed]=useState(false);
  return <Pressable onPress={onPress} style={{width,height:ROW_H,alignItems:'center',paddingTop:5}}>
    <View style={s.catCircle}>{(!loaded||failed||!uri)&&<MaterialIcons name={icon} size={28} color={BLACK87}/>}{!!uri&&!failed&&<Image source={{uri}} style={[StyleSheet.absoluteFill,{borderRadius:26,opacity:loaded?1:0}]} resizeMode="cover" onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>}
    </View>
    <Text numberOfLines={1} style={s.catLabel}>{h['cat_'+slug]||label}
    </Text>
    </Pressable>}

type Entry={key:string;label:string;icon:MI;kind:'collapsed'|'stays'|'row1'|'grid';x0:number;x1:number;y0:number;y1:number};

export function MainDragCarousel({p,onDragActive,onCategoryPress}:{p:Animated.Value;onDragActive:(v:boolean)=>void;onCategoryPress?:(label:string)=>void}){const{width}=useWindowDimensions();
  const ew=width/COLUMNS,cw=width/5.59,pv=useRef(0),lastDx=useRef(0),dragCb=useRef(onDragActive);
  dragCb.current=onDragActive;
  const[flags,setFlags]=useState({zoneFull:false,collapsedOn:true,expandedOn:false});
  useEffect(()=>{const sync=(value:number)=>{pv.current=value;
  const f={zoneFull:value>.5,collapsedOn:value<=.3,expandedOn:value>=.15};
  setFlags(prev=>prev.zoneFull===f.zoneFull&&prev.collapsedOn===f.collapsedOn&&prev.expandedOn===f.expandedOn?prev:f)};
  const id=p.addListener(({value})=>sync(value));
  // A new vertical body reuses the shared carousel progress; initialize hit targets too.
  p.stopAnimation(value=>{sync(value);if(value>0&&value<1)Animated.timing(p,{toValue:value>=.5?1:0,duration:450,easing:EASE_OUT_CUBIC,useNativeDriver:false}).start();});
  return()=>{p.removeListener(id);dragCb.current(false)}},[p]);
  const settle=(target:number)=>{p.stopAnimation();
  Animated.timing(p,{toValue:target,duration:450,easing:EASE_OUT_CUBIC,useNativeDriver:false}).start()};
  const pan=useMemo(()=>PanResponder.create({onStartShouldSetPanResponder:()=>false,onMoveShouldSetPanResponder:(_e,g)=>Math.abs(g.dx)>6&&Math.abs(g.dx)>Math.abs(g.dy)*1.2,onPanResponderTerminationRequest:()=>false,onPanResponderGrant:()=>{p.stopAnimation();
  lastDx.current=0;
  dragCb.current(true)},onPanResponderMove:(_e,g)=>{const d=g.dx-lastDx.current;
  lastDx.current=g.dx;
  p.setValue(Math.min(1,Math.max(0,pv.current-d/DRAG_SENSITIVITY)))},onPanResponderRelease:(_e,g)=>{dragCb.current(false);
  const v=g.vx*1000;
  let target:number;
  if(v<-200)target=1;else if(v>200)target=0;else target=pv.current>=.5?1:0;settle(target)},onPanResponderTerminate:()=>{dragCb.current(false);settle(pv.current>=.5?1:0)}}),[]);
  const entries=useMemo<Entry[]>(()=>{const list:Entry[]=[];COLLAPSED.forEach((c,i)=>list.push({key:c.label,label:c.label,icon:c.icon,kind:'collapsed',x0:i*cw,x1:(i-5)*ew,y0:0,y1:0}));EXPANDED.forEach((e,index)=>{const row=Math.floor(index/COLUMNS),col=index%COLUMNS;
  if(index===0)list.push({key:e.label,label:e.label,icon:e.icon,kind:'stays',x0:5*cw,x1:0,y0:0,y1:0});else if(row===0)list.push({key:e.label,label:e.label,icon:e.icon,kind:'row1',x0:(5+col)*cw,x1:col*ew,y0:0,y1:0});else list.push({key:e.label,label:e.label,icon:e.icon,kind:'grid',x0:(6+col)*cw,x1:col*ew,y0:0,y1:row*ROW_H})});
  return list},[cw,ew]);
  const height=p.interpolate({inputRange:[0,1],outputRange:[COLLAPSED_H,EXPANDED_H]}),indY=p.interpolate({inputRange:[0,1],outputRange:[ROW_H,EXPANDED_CONTENT_H]}),indOpacity=p.interpolate({inputRange:[0,.75,1],outputRange:[1,.25,1]}),lineColor=p.interpolate({inputRange:[0,1],outputRange:[MAGENTA,'#E0E0E0']}),dotColor=p.interpolate({inputRange:[0,1],outputRange:['#E0E0E0',MAGENTA]});
  return <Animated.View style={{width,height,overflow:'hidden'}}>
    <View {...pan.panHandlers} style={{position:'absolute',left:0,top:0,width,height:flags.zoneFull?EXPANDED_CONTENT_H:ROW_H}}>{entries.map(e=>{const translateX=p.interpolate({inputRange:[0,1],outputRange:[e.x0,e.x1]}),translateY=p.interpolate({inputRange:[0,1],outputRange:[e.y0,e.y1]});
  let opacity:Animated.AnimatedInterpolation<number>|number,active=true;
  if(e.kind==='collapsed'){opacity=p.interpolate({inputRange:[0,.5],outputRange:[1,0],extrapolate:'clamp'});active=flags.collapsedOn}
  else if(e.kind==='stays')opacity=1;else{opacity=p.interpolate({inputRange:[0,1],outputRange:[0,1],extrapolate:'clamp'});active=flags.expandedOn}
  return <Animated.View key={e.key} pointerEvents={active?'box-none':'none'} style={{position:'absolute',left:0,top:0,width:ew,height:ROW_H,opacity,transform:[{translateX},{translateY}]}}>
    <CategoryItem label={e.label} icon={e.icon} width={ew} onPress={()=>onCategoryPress?.(e.label)}/>
    </Animated.View>})}
    </View>
    <Animated.View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:0,height:INDICATOR_H,alignItems:'center',justifyContent:'center',flexDirection:'row',opacity:indOpacity,transform:[{translateY:indY}]}}>
    <Animated.View style={{width:14,height:4,marginHorizontal:2,borderRadius:2,backgroundColor:lineColor}}/>
    <Animated.View style={{width:6,height:6,marginHorizontal:2,borderRadius:3,backgroundColor:dotColor}}/>
    </Animated.View>
    </Animated.View>}
