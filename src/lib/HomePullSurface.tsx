import React,{useCallback,useLayoutEffect,useMemo,useRef,useState,type ReactElement,type MutableRefObject} from 'react';
import {Text,View,StyleSheet} from 'react-native';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import Animated,{runOnJS,useAnimatedStyle,useSharedValue,withTiming} from 'react-native-reanimated';
import {homePullAction,homePullIntent,homePullReveal,homePullStage,type HomePullAction,type HomePullStage} from './homePullPolicy';
import {useReducedMotion} from '../shared/featurePalette/UnreadDot';
import {MAIN_DARK} from '../shared/appearance/mainStyles';
import {useMainAppearance} from '../shared/appearance/useAppearance';
import {useWantissLanguage} from './wantissLanguage';
import {directoryCopy} from './homeDirectoryModel';

export type HomePullBinding={enabled:boolean;refreshing:boolean;onAction:(action:Exclude<HomePullAction,'none'>)=>void};
export function HomePullSurface({children,pull,offsetRef,reportOffsetRef}:{children:ReactElement;pull:HomePullBinding;offsetRef:MutableRefObject<number>;reportOffsetRef:MutableRefObject<((y:number)=>void)|null>}){
 const {dark}=useMainAppearance(),reduced=useReducedMotion(),{locale}=useWantissLanguage(),copy=directoryCopy(locale);
 const [stage,setStage]=useState<HomePullStage>('idle');
 const latest=useRef(pull);useLayoutEffect(()=>{latest.current=pull;},[pull]);
 const mounted=useRef(true);
 const scrollY=useSharedValue(Number.POSITIVE_INFINITY),distance=useSharedValue(0),startX=useSharedValue(0),startY=useSharedValue(0);
 const claimed=useSharedValue(false),valid=useSharedValue(false),phase=useSharedValue<HomePullStage>('idle');
 const commit=useCallback((action:HomePullAction)=>{if(mounted.current&&latest.current.enabled&&action!=='none'&&(action==='hub'||!latest.current.refreshing))latest.current.onAction(action);},[]);
 const changeStage=useCallback((value:HomePullStage)=>{if(mounted.current)setStage(value);},[]);
 useLayoutEffect(()=>{
  mounted.current=true;scrollY.set(offsetRef.current);
  const report=(y:number)=>{scrollY.set(y);};reportOffsetRef.current=report;
  return()=>{mounted.current=false;if(reportOffsetRef.current===report)reportOffsetRef.current=null;};
 },[offsetRef,reportOffsetRef,scrollY]);
 const native=useMemo(()=>Gesture.Native(),[]),enabled=pull.enabled;
 const pan=useMemo(()=>Gesture.Pan().enabled(enabled).manualActivation(true).maxPointers(1).blocksExternalGesture(native)
  .onTouchesDown((e,manager)=>{
   'worklet';
   if(e.numberOfTouches!==1||scrollY.get()>2||!Number.isFinite(scrollY.get())){valid.set(false);manager.fail();return;}
   const point=e.allTouches[0];if(!point){manager.fail();return;}
   valid.set(true);claimed.set(false);startX.set(point.absoluteX);startY.set(point.absoluteY);distance.set(0);phase.set('idle');
  })
  .onTouchesMove((e,manager)=>{
   'worklet';
   const point=e.allTouches[0];
   if(!valid.get()||e.numberOfTouches!==1||!point){valid.set(false);manager.fail();return;}
   const dx=point.absoluteX-startX.get(),dy=point.absoluteY-startY.get();
   if(!claimed.get()){
    const intent=homePullIntent(dx,dy,e.numberOfTouches,scrollY.get(),enabled);
    if(intent==='reject'){valid.set(false);manager.fail();return;}
    if(intent==='wait')return;
    claimed.set(true);manager.activate();
   }
   if(Math.abs(dx)>Math.max(24,Math.abs(dy)*1.3)){valid.set(false);manager.fail();return;}
   distance.set(Math.max(0,dy));
   const next=homePullStage(distance.get());if(next!==phase.get()){phase.set(next);runOnJS(changeStage)(next);}
  })
  .onTouchesCancelled((_e,manager)=>{'worklet';valid.set(false);manager.fail();})
  .onEnd((_e,success)=>{
   'worklet';
   const action=homePullAction(distance.get(),success&&valid.get()&&claimed.get());
   if(action!=='none')runOnJS(commit)(action);
  })
  .onFinalize(()=>{
   'worklet';valid.set(false);claimed.set(false);phase.set('idle');
   distance.set(reduced?0:withTiming(0,{duration:180}));runOnJS(changeStage)('idle');
  }),[enabled,native,scrollY,distance,startX,startY,claimed,valid,phase,commit,changeStage,reduced]);
 const bodyMotion=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:homePullReveal(distance.get())}]}));
 const previewMotion=useAnimatedStyle(()=>({opacity:distance.get()>0?1:0,height:reduced&&distance.get()>0?56:homePullReveal(distance.get())}));
 const background=dark?MAIN_DARK.background:'#fff',ink=dark?MAIN_DARK.ink:'#242424',accent=dark?MAIN_DARK.accent:'#BF008E';
 return <View style={{flex:1,overflow:'hidden',backgroundColor:background}}>
  <Animated.View pointerEvents="none" style={[{position:'absolute',left:0,right:0,top:0,alignItems:'center',justifyContent:'center',overflow:'hidden',backgroundColor:dark?MAIN_DARK.surface:'#FBEAF0',zIndex:reduced?2:0},previewMotion]}>
   <Text style={{fontSize:13,color:accent,fontWeight:'400'}}>{stage==='hubArmed'?copy.releaseHub:stage==='refreshArmed'?copy.releaseRefresh:copy.pullRefresh}</Text>
   {stage==='refreshArmed'?<Text style={{fontSize:11,color:ink,marginTop:4}}>{copy.pullFurther}</Text>:null}
  </Animated.View>
  <GestureDetector gesture={pan}><Animated.View collapsable={false} style={[{flex:1,backgroundColor:background},bodyMotion]}><GestureDetector gesture={native}>{children}</GestureDetector></Animated.View></GestureDetector>
  {pull.refreshing?<View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.refresh,{backgroundColor:background}]}><Text style={{fontSize:12,color:accent,fontWeight:'400'}}>{copy.refreshing}</Text></View>:null}
 </View>;
}
const styles=StyleSheet.create({refresh:{position:'absolute',top:0,left:0,right:0,paddingVertical:8,alignItems:'center'}});
