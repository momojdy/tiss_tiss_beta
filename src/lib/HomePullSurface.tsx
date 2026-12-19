import React,{useCallback,useLayoutEffect,useMemo,useRef,type ReactElement,type ReactNode,type MutableRefObject} from 'react';
import {Image,Text,View,StyleSheet} from 'react-native';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import Animated,{cancelAnimation,useAnimatedStyle,useSharedValue,withSpring,type SharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {homePullAction,homePullIntent,homePullReveal,homePullStage,type HomePullAction,type HomePullStage} from './homePullPolicy';
import {useReducedMotion} from '../shared/featurePalette/UnreadDot';
import {MAIN_DARK} from '../shared/appearance/mainStyles';
import {useMainAppearance} from '../shared/appearance/useAppearance';
import {useWantissLanguage} from './wantissLanguage';
import {directoryCopy} from './homeDirectoryModel';
import {F_INTER} from '../screens/Main/home/homeConstants';

export type HomePullMotion={reveal:SharedValue<number>;phase:SharedValue<HomePullStage>;limit:SharedValue<number>};
export function useHomePullMotion():HomePullMotion{
 const reveal=useSharedValue(0),phase=useSharedValue<HomePullStage>('idle'),limit=useSharedValue(600);
 return useMemo(()=>({reveal,phase,limit}),[reveal,phase,limit]);
}
export type HomePullBinding={enabled:boolean;refreshing:boolean;onAction:(action:Exclude<HomePullAction,'none'>)=>boolean;motion?:HomePullMotion;allowHub?:boolean;externalCurtain?:boolean};
const settle={duration:300,dampingRatio:1,overshootClamping:true} as const;

export function HomePullSurface({children,overlay,pull,offsetRef,reportOffsetRef}:{children:ReactElement;overlay?:ReactNode;pull:HomePullBinding;offsetRef:MutableRefObject<number>;reportOffsetRef:MutableRefObject<((y:number)=>void)|null>}){
 const local=useHomePullMotion(),{reveal,phase,limit}=pull.motion??local;
 const reduced=useReducedMotion(),allowHub=pull.allowHub!==false;
 const latest=useRef(pull);useLayoutEffect(()=>{latest.current=pull;},[pull]);
 const mounted=useRef(true),wasRefreshing=useRef(false);
 const scrollY=useSharedValue(Number.POSITIVE_INFINITY),distance=useSharedValue(0),startX=useSharedValue(0),startY=useSharedValue(0);
 const claimed=useSharedValue(false),valid=useSharedValue(false),committed=useSharedValue(false);
 const reset=useCallback(()=>{phase.set('idle');reveal.set(reduced?0:withSpring(0,settle));},[phase,reveal,reduced]);
 const commit=useCallback((action:HomePullAction)=>{
  if(!mounted.current||!latest.current.enabled||action==='none'||!latest.current.onAction(action)){reset();return;}
  if(action==='refresh')wasRefreshing.current=true;
 },[reset]);
 useLayoutEffect(()=>{
  mounted.current=true;scrollY.set(offsetRef.current);
  const report=(y:number)=>{scrollY.set(y);};reportOffsetRef.current=report;
  return()=>{mounted.current=false;if(reportOffsetRef.current===report)reportOffsetRef.current=null;};
 },[offsetRef,reportOffsetRef,scrollY]);
 useLayoutEffect(()=>{
  if(pull.refreshing){wasRefreshing.current=true;return;}
  if(wasRefreshing.current){wasRefreshing.current=false;if(phase.get()==='refreshing')reset();}
 });
 const native=useMemo(()=>Gesture.Native(),[]),enabled=pull.enabled;
 useLayoutEffect(()=>{if(!enabled&&!pull.externalCurtain&&phase.get()!=='idle')reset();},[enabled,pull.externalCurtain,phase,reset]);
 const pan=useMemo(()=>Gesture.Pan().enabled(enabled).manualActivation(true).maxPointers(1).blocksExternalGesture(native)
  .onTouchesDown((e,manager)=>{
   'worklet';
   if(phase.get()==='refreshing'||phase.get()==='opened'||e.numberOfTouches!==1||scrollY.get()>2||!Number.isFinite(scrollY.get())){valid.set(false);manager.fail();return;}
   const point=e.allTouches[0];if(!point){manager.fail();return;}
   valid.set(true);claimed.set(false);committed.set(false);startX.set(point.absoluteX);startY.set(point.absoluteY);distance.set(0);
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
    cancelAnimation(reveal);claimed.set(true);manager.activate();
   }
   if(Math.abs(dx)>Math.max(24,Math.abs(dy)*1.3)){valid.set(false);manager.fail();return;}
   distance.set(Math.max(0,dy));
   reveal.set(homePullReveal(distance.get(),allowHub,limit.get()));
   phase.set(homePullStage(distance.get(),allowHub));
  })
  .onTouchesCancelled((_e,manager)=>{'worklet';valid.set(false);manager.fail();})
  .onEnd((_e,success)=>{
   'worklet';
   const action=homePullAction(distance.get(),success&&valid.get()&&claimed.get(),allowHub);
   if(action==='none')return;
   committed.set(true);
   if(action==='hub'){
    phase.set('opened');reveal.set(reduced?limit.get():withSpring(limit.get(),settle));
   }else{
    phase.set('refreshing');reveal.set(reduced?56:withSpring(56,settle));
   }
   scheduleOnRN(commit,action);
  })
  .onFinalize(()=>{
   'worklet';
   if(claimed.get()&&!committed.get()){phase.set('idle');reveal.set(reduced?0:withSpring(0,settle));}
   valid.set(false);claimed.set(false);committed.set(false);
  }),[enabled,native,scrollY,distance,startX,startY,claimed,valid,committed,phase,reveal,limit,commit,reduced,allowHub]);
 const bodyMotion=useAnimatedStyle(()=>({transform:[{translateY:reveal.get()}]}));
 return <View style={{flex:1,overflow:'hidden'}}>
  {!pull.externalCurtain?<InlinePullFeedback motion={{reveal,phase,limit}}/>:null}
  <GestureDetector gesture={pan}><Animated.View collapsable={false} style={[{flex:1},bodyMotion]}><GestureDetector gesture={native}>{children}</GestureDetector>{overlay}</Animated.View></GestureDetector>
 </View>;
}

function PullIndicator({motion,curtain=false}:{motion:HomePullMotion;curtain?:boolean}){
 const {dark}=useMainAppearance(),{locale}=useWantissLanguage(),copy=directoryCopy(locale);
 const {phase}=motion;
 const pull=useAnimatedStyle(()=>({opacity:phase.get()==='pulling'?1:0}));
 const armed=useAnimatedStyle(()=>({opacity:phase.get()==='refreshArmed'?1:0}));
 const hint=useAnimatedStyle(()=>({opacity:phase.get()==='hubHint'?1:0}));
 const hub=useAnimatedStyle(()=>({opacity:phase.get()==='hubArmed'?1:0}));
 const refreshing=useAnimatedStyle(()=>({opacity:phase.get()==='refreshing'?1:0}));
 const brand=useAnimatedStyle(()=>({opacity:phase.get()==='hubHint'||phase.get()==='hubArmed'||phase.get()==='opened'?0:1}));
 const visible=useAnimatedStyle(()=>({opacity:phase.get()==='opened'?0:1}));
 const ink=curtain?'#fff':dark?MAIN_DARK.ink:'#4B3C49';
 return <Animated.View pointerEvents="none" style={[styles.indicator,visible]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  <Animated.View style={brand}><Image source={require('../assets/icon.png')} style={{width:28,height:28,borderRadius:7}} resizeMode="contain"/></Animated.View>
  <View style={{height:20,width:'100%',alignItems:'center',justifyContent:'center'}}>
   <Animated.Text numberOfLines={1} style={[styles.label,{color:ink},pull]}>{copy.pullRefresh}</Animated.Text>
<Animated.Text numberOfLines={1} style={[styles.label,{color:ink},armed]}>{copy.releaseRefresh}</Animated.Text>
<Animated.Text numberOfLines={1} style={[styles.label,{color:ink},hint]}>{copy.pullFurther}</Animated.Text>
<Animated.Text numberOfLines={1} style={[styles.label,{color:ink},hub]}>{copy.releaseHub}</Animated.Text>
<Animated.Text numberOfLines={1} style={[styles.label,{color:ink},refreshing]}>{copy.refreshing}</Animated.Text>
  </View>
 </Animated.View>;
}
function InlinePullFeedback({motion}:{motion:HomePullMotion}){
 const {reveal}=motion,{dark}=useMainAppearance();
 const shift=useAnimatedStyle(()=>({transform:[{translateY:reveal.get()-84}],opacity:reveal.get()>0?1:0}));
 return <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,height:84,backgroundColor:dark?MAIN_DARK.background:'#fff',justifyContent:'flex-end'},shift]}><PullIndicator motion={motion}/></Animated.View>;
}

/** The clip is rooted above the existing tabs/Search and ends exactly where the
 * translated catalogue begins. The same hub remains mounted throughout pull,
 * release and return, so no empty gap or independent slide-in is possible. */
export function HomePullCurtain({motion,open,height,headerHeight,children}:{motion:HomePullMotion;open:boolean;height:number;headerHeight:number;children:ReactNode}){
 const {reveal,phase,limit}=motion,reduced=useReducedMotion(),{dark}=useMainAppearance();
 const full=Math.max(1,height),header=Math.min(full,headerHeight);
 useLayoutEffect(()=>{limit.set(Math.max(0,full-header));},[full,header,limit]);
 const prior=useRef(false);
 useLayoutEffect(()=>{
  if(open){phase.set('opened');reveal.set(reduced?Math.max(0,full-header):withSpring(Math.max(0,full-header),settle));}
  else if(prior.current){
   if(reduced){reveal.set(0);phase.set('idle');}
   else reveal.set(withSpring(0,settle,finished=>{if(finished)phase.set('idle');}));
  }
  prior.current=open;
 },[open,full,header,phase,reveal,reduced]);
 const clip=useAnimatedStyle(()=>{
  const shown=reveal.get()>0?Math.min(full,header+reveal.get()):0;
  return {transform:[{translateY:shown-full}],opacity:shown>0?1:0};
 });
 const counter=useAnimatedStyle(()=>{
  const shown=reveal.get()>0?Math.min(full,header+reveal.get()):0;
  return {transform:[{translateY:full-shown}]};
 });
 const shade=useAnimatedStyle(()=>{
  const p=phase.get();
  return {opacity:p==='opened'?0:p==='idle'?.9:p==='hubArmed'?.28:p==='hubHint'?.64:.91};
 });
 return <Animated.View pointerEvents={open?'auto':'none'} accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'} style={[{position:'absolute',top:0,left:0,right:0,height:full,zIndex:100,elevation:24,overflow:'hidden',backgroundColor:dark?MAIN_DARK.background:'#fff'},clip]}>
  <Animated.View style={[{height:full},counter]}>{children}<Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:'#392539'},shade]}/></Animated.View>
  <PullIndicator motion={motion} curtain/>
 </Animated.View>;
}
const styles=StyleSheet.create({indicator:{position:'absolute',bottom:6,left:0,right:0,height:54,justifyContent:'flex-end',alignItems:'center',gap:2},label:{position:'absolute',left:8,right:8,textAlign:'center',fontSize:12,fontFamily:F_INTER,fontWeight:'400'}});
