import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {useMainStyles} from '../../../shared/appearance/mainStyles';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { carouselEntries, carouselFlags, CAROUSEL_SETTLE_MS, type CategoryBrand } from '../../../lib/homeCarouselContract';
import { HomeCategoryIcon } from '../../../lib/HomeCategoryIcon';
import { useHomeCarouselGesture } from '../../../lib/useHomeCarouselGesture';
import { homeCategorySlug } from '../../../lib/wantissHomeContent';
import { useHome } from './HomeContentContext';
import { MAGENTA, COLUMNS, ROW_H, INDICATOR_H, COLLAPSED_H, EXPANDED_CONTENT_H, EXPANDED_H, EASE_OUT_CUBIC } from './homeConstants';
import { s as lightStyles } from './homeStyles';

function CategoryItem({item,width,onPress}:{item:CategoryBrand;width:number;onPress?:()=>void}){const{copy:h,images:im}=useHome();const s=useMainStyles(lightStyles);
  const slug=homeCategorySlug(item.label);const {dark}=useMainAppearance();
  return <Pressable accessibilityRole="button" accessibilityLabel={h['cat_'+slug]||item.label} onPress={onPress} style={{width,height:ROW_H,alignItems:'center',paddingTop:5}}>
    <HomeCategoryIcon item={item} override={im['cat_'+slug+'_asset_key']} darkOverride={im['cat_'+slug+'_dark_asset_key']} dark={dark}/>
    <Text numberOfLines={1} style={s.catLabel}>{h['cat_'+slug]||item.label}</Text>
  </Pressable>}

export function MainDragCarousel({p,onDragActive,onCategoryPress}:{p:Animated.Value;onDragActive:(v:boolean)=>void;onCategoryPress?:(label:string)=>void}){const{width}=useWindowDimensions();const s=useMainStyles(lightStyles);
  const ew=width/COLUMNS,pv=useRef(0),dragCb=useRef(onDragActive);
  dragCb.current=onDragActive;
  const[flags,setFlags]=useState({zoneFull:false,collapsedOn:true,expandedOn:false});
  useEffect(()=>{const sync=(value:number)=>{pv.current=value;
  const f=carouselFlags(value);
  setFlags(prev=>prev.zoneFull===f.zoneFull&&prev.collapsedOn===f.collapsedOn&&prev.expandedOn===f.expandedOn?prev:f)};
  const id=p.addListener(({value})=>sync(value));
  // A new vertical body reuses the shared carousel progress; initialize hit targets too.
  p.stopAnimation(value=>{sync(value);if(value>0&&value<1)Animated.timing(p,{toValue:value>=.5?1:0,duration:CAROUSEL_SETTLE_MS,easing:EASE_OUT_CUBIC,useNativeDriver:false}).start();});
  return()=>{p.removeListener(id);dragCb.current(false)}},[p]);
  const settle=(target:number)=>{p.stopAnimation();
  Animated.timing(p,{toValue:target,duration:CAROUSEL_SETTLE_MS,easing:EASE_OUT_CUBIC,useNativeDriver:false}).start()};
  const gesture=useHomeCarouselGesture(p,width,()=>pv.current,onDragActive,settle);
  const entries=useMemo(()=>carouselEntries(width),[width]);
  const height=p.interpolate({inputRange:[0,1],outputRange:[COLLAPSED_H,EXPANDED_H]}),indY=p.interpolate({inputRange:[0,1],outputRange:[ROW_H,EXPANDED_CONTENT_H]}),indOpacity=p.interpolate({inputRange:[0,.75,1],outputRange:[1,.25,1]}),lineColor=p.interpolate({inputRange:[0,1],outputRange:[MAGENTA,'#E0E0E0']}),dotColor=p.interpolate({inputRange:[0,1],outputRange:['#E0E0E0',MAGENTA]});
  return <Animated.View testID="home-category-carousel" style={{width,height,overflow:'hidden'}}>
    <View ref={gesture.surfaceRef} {...gesture.panHandlers} onTouchStart={gesture.touchStart} style={{position:'absolute',left:0,top:0,width,height:flags.zoneFull?EXPANDED_CONTENT_H:ROW_H}}>{entries.map(e=>{const translateX=p.interpolate({inputRange:[0,1],outputRange:[e.x0,e.x1]}),translateY=p.interpolate({inputRange:[0,1],outputRange:[e.y0,e.y1]});
  let opacity:Animated.AnimatedInterpolation<number>|number,active=true;
  if(e.kind==='collapsed'){opacity=p.interpolate({inputRange:[0,.5],outputRange:[1,0],extrapolate:'clamp'});active=flags.collapsedOn}
  else if(e.kind==='stays')opacity=1;else{opacity=p.interpolate({inputRange:[0,1],outputRange:[0,1],extrapolate:'clamp'});active=flags.expandedOn}
  return <Animated.View key={e.key} pointerEvents={active?'box-none':'none'} accessibilityElementsHidden={!active} importantForAccessibility={active?'auto':'no-hide-descendants'} style={{position:'absolute',left:0,top:0,width:ew,height:ROW_H,opacity,transform:[{translateX},{translateY}]}}>
    <CategoryItem item={e.item} width={ew} onPress={()=>{if(gesture.allowPress())onCategoryPress?.(e.item.label)}}/>
    </Animated.View>})}
    </View>
    <Animated.View testID="home-category-indicator" pointerEvents="none" style={{position:'absolute',left:0,right:0,top:0,height:INDICATOR_H,alignItems:'center',justifyContent:'center',flexDirection:'row',opacity:indOpacity,transform:[{translateY:indY}]}}>
    <Animated.View style={{width:14,height:4,marginHorizontal:2,borderRadius:2,backgroundColor:lineColor}}/>
    <Animated.View style={{width:6,height:6,marginHorizontal:2,borderRadius:3,backgroundColor:dotColor}}/>
    </Animated.View>
    </Animated.View>}
