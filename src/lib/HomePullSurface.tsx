import React,{useCallback,useLayoutEffect,useMemo,useRef,type ReactElement,type ReactNode,type MutableRefObject} from 'react';
import {AppState,Image,Platform,RefreshControl,Text,View,StyleSheet} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Path} from 'react-native-svg';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import Animated,{cancelAnimation,useAnimatedStyle,useAnimatedReaction,useSharedValue,withSpring,withRepeat,withTiming,Easing,type SharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {homePullAction,homePullIntent,homePullReveal,homePullStage,type HomePullAction,type HomePullStage} from './homePullPolicy';
import {useReducedMotion} from '../shared/featurePalette/UnreadDot';
import {MAIN_DARK} from '../shared/appearance/mainStyles';
import {useMainAppearance} from '../shared/appearance/useAppearance';
import {useWantissLanguage} from './wantissLanguage';
import {directoryCopy,directoryPullHint} from './homeDirectoryModel';
import {HOME_PULL_COLORS,HOME_PULL_CURVE_DEPTH,homePullPanelGeometry} from './homePullPresentation';
import {F_INTER} from '../screens/Main/home/homeConstants';

export type HomePullMotion={reveal:SharedValue<number>;phase:SharedValue<HomePullStage>;limit:SharedValue<number>};
export function useHomePullMotion():HomePullMotion{
 const reveal=useSharedValue(0),phase=useSharedValue<HomePullStage>('idle'),limit=useSharedValue(600);
 return useMemo(()=>({reveal,phase,limit}),[reveal,phase,limit]);
}
export type HomePullBinding={enabled:boolean;refreshing:boolean;onAction:(action:Exclude<HomePullAction,'none'>)=>boolean;motion?:HomePullMotion;allowHub?:boolean;externalCurtain?:boolean};
const settle={duration:300,dampingRatio:1,overshootClamping:true} as const;

type PullSurfaceProps={children:ReactElement;overlay?:ReactNode;pull:HomePullBinding;offsetRef:MutableRefObject<number>;reportOffsetRef:MutableRefObject<((y:number)=>void)|null>};
export function HomePullSurface(props:PullSurfaceProps){
 // WANTISS-CONSUMER-5: Android RNGH 3.3 can move a manually controlled
 // gesture after its host detector is detached. The native SwipeRefreshLayout
 // has no competing JS/manual detector. More still opens the channel directory.
 return Platform.OS==='android'?<AndroidPullSurface {...props}/>:<GesturePullSurface {...props}/>;
}
function AndroidPullSurface({children,overlay,pull}:PullSurfaceProps){
 const {dark}=useMainAppearance();
 const accent=dark?MAIN_DARK.accent:'#A43879';
 const control=<RefreshControl refreshing={pull.refreshing} enabled={pull.enabled||pull.refreshing}
   onRefresh={()=>{if(pull.enabled&&!pull.refreshing)pull.onAction('refresh');}}
   colors={[accent]} progressBackgroundColor={dark?MAIN_DARK.raised:'#fff'}
   progressViewOffset={pull.externalCurtain?56:0}/>;
 return <View style={{flex:1}}>{React.cloneElement(children as ReactElement<{refreshControl?:ReactElement}>,{refreshControl:control})}{overlay}</View>;
}

function GesturePullSurface({children,overlay,pull,offsetRef,reportOffsetRef}:PullSurfaceProps){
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
 useLayoutEffect(()=>{
  if(!enabled&&phase.get()!=='idle'&&phase.get()!=='opened'&&phase.get()!=='refreshing')reset();
 },[enabled,phase,reset]);
 useLayoutEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state!=='active'&&phase.get()!=='opened'&&phase.get()!=='refreshing'){valid.set(false);claimed.set(false);reset();}
  });
  return()=>sub.remove();
 },[phase,valid,claimed,reset]);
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
  .onTouchesUp((_e,manager)=>{'worklet';if(!claimed.get()){valid.set(false);manager.fail();}})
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

function PullIndicator({motion,curtain=false,full=1,header=0}:{motion:HomePullMotion;curtain?:boolean;full?:number;header?:number}){
 const {dark}=useMainAppearance(),{locale}=useWantissLanguage(),copy=directoryCopy(locale),hintCopy=directoryPullHint(locale);
 const {phase,reveal}=motion;
 const reduced=useReducedMotion(),turn=useSharedValue(0);
 useAnimatedReaction(()=>phase.get()==='refreshing',(refreshing,previous)=>{
  if(refreshing===previous)return;
  cancelAnimation(turn);turn.set(0);
  if(refreshing&&!reduced)turn.set(withRepeat(withTiming(360,{duration:950,easing:Easing.linear}),-1,false));
 },[reduced]);
 useLayoutEffect(()=>()=>cancelAnimation(turn),[turn]);
 const logoMotion=useAnimatedStyle(()=>{
  const refreshing=phase.get()==='refreshing',progress=Math.min(1,reveal.get()/56);
  return {opacity:Math.min(1,progress+.25),transform:[{scale:reduced?1:.72+.28*progress},{rotate:refreshing&&!reduced?`${turn.get()}deg`:'0deg'}]};
 });
 const pulling=useAnimatedStyle(()=>({opacity:phase.get()==='pulling'?1:0}));
 const armed=useAnimatedStyle(()=>({opacity:phase.get()==='refreshArmed'?1:0}));
 const refreshing=useAnimatedStyle(()=>({opacity:phase.get()==='refreshing'?1:0}));
 const brand=useAnimatedStyle(()=>({opacity:phase.get()==='pulling'||phase.get()==='refreshArmed'||phase.get()==='refreshing'?1:0}));
 const hint=useAnimatedStyle(()=>({opacity:phase.get()==='hubHint'?1:0}));
 const hub=useAnimatedStyle(()=>({opacity:phase.get()==='hubArmed'?1:0}));
 const visible=useAnimatedStyle(()=>({opacity:phase.get()==='opened'||phase.get()==='idle'?0:1,transform:[{translateY:curtain?homePullPanelGeometry(reveal.get(),full,header).indicatorShift:0}]}));
 const ink=curtain?'#fff':dark?MAIN_DARK.ink:'#4B3C49';
 return <Animated.View pointerEvents="none" style={[styles.indicator,curtain&&styles.curtainIndicator,visible]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  <Animated.View style={[styles.brand,brand]}>
   <Animated.View style={logoMotion}><Image source={require('../assets/wantiss-pull-logo.png')} style={curtain?styles.curtainLogo:styles.inlineLogo} resizeMode="contain"/></Animated.View>
   <View style={styles.labels}>
    <Animated.Text style={[styles.label,{color:ink},pulling]}>{copy.pullRefresh}</Animated.Text>
    <Animated.Text style={[styles.label,{color:ink},armed]}>{copy.releaseRefresh}</Animated.Text>
    <Animated.Text style={[styles.label,{color:ink},refreshing]}>{copy.refreshing}</Animated.Text>
   </View>
  </Animated.View>
  {curtain?<><Animated.View style={[styles.secondStage,hint]}>
   <Text style={[styles.hintTitle,{color:ink}]}>{hintCopy}</Text>
   <View style={styles.hintRow}><Text style={[styles.hintText,{color:ink}]}>{copy.pullFurther}</Text><Feather name="chevrons-down" size={15} color={ink}/></View>
  </Animated.View><Animated.View style={[styles.secondStage,hub]}>
   <Feather name="chevrons-down" size={20} color={ink}/><Text style={[styles.hintTitle,{color:ink}]}>{copy.releaseHub}</Text>
  </Animated.View></>:null}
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
  const {shown}=homePullPanelGeometry(reveal.get(),full,header,reduced);
  return {transform:[{translateY:shown-full}],opacity:shown>0?1:0};
 });
 const counter=useAnimatedStyle(()=>{
  const {shown}=homePullPanelGeometry(reveal.get(),full,header,reduced);
  return {transform:[{translateY:full-shown}]};
 });
 const preview=useAnimatedStyle(()=>{
  const {previewScale,previewOpacity,previewShift}=homePullPanelGeometry(reveal.get(),full,header,reduced);
  return {opacity:previewOpacity,transform:[{translateY:previewShift},{scale:previewScale}]};
 });
 const curve=useAnimatedStyle(()=>{
  const {depth}=homePullPanelGeometry(reveal.get(),full,header,reduced);
  return {opacity:depth>0?1:0,transform:[{translateY:(HOME_PULL_CURVE_DEPTH-depth)/2},{scaleY:depth/HOME_PULL_CURVE_DEPTH}]};
 });
 return <Animated.View pointerEvents={open?'auto':'none'} accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'} style={[{position:'absolute',top:0,left:0,right:0,height:full,zIndex:100,overflow:'hidden'},clip]}>
  <Animated.View style={[{height:full},counter]}>
   <LinearGradient colors={HOME_PULL_COLORS} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
   <Animated.View style={[StyleSheet.absoluteFill,preview]}>{children}</Animated.View>
  </Animated.View>
  <Animated.View pointerEvents="none" style={[styles.curve,curve]}>
   <Svg width="100%" height={HOME_PULL_CURVE_DEPTH} viewBox="0 0 375 18" preserveAspectRatio="none">
    <Path d="M0 0 Q187.5 36 375 0 V18 H0 Z" fill={dark?MAIN_DARK.background:'#fff'}/>
   </Svg>
  </Animated.View>
  <PullIndicator motion={motion} curtain full={full} header={header}/>
 </Animated.View>;
}
const styles=StyleSheet.create({
 indicator:{position:'absolute',bottom:3,left:0,right:0,height:53,alignItems:'center',justifyContent:'center'},
 curtainIndicator:{height:66,bottom:0},
 brand:{width:'100%',height:'100%',alignItems:'center',justifyContent:'flex-end',gap:4},
 curtainLogo:{width:42,height:30},inlineLogo:{width:30,height:22},
 labels:{height:22,width:'100%',justifyContent:'center'},
 label:{position:'absolute',left:12,right:12,textAlign:'center',fontSize:12,fontFamily:F_INTER,fontWeight:'400'},
 secondStage:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center',paddingHorizontal:16,gap:5},
 hintTitle:{fontSize:13,fontFamily:F_INTER,fontWeight:'400',textAlign:'center'},
 hintText:{fontSize:12,fontFamily:F_INTER,fontWeight:'400',textAlign:'center',flexShrink:1},
 hintRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
 curve:{position:'absolute',bottom:0,left:0,right:0,height:HOME_PULL_CURVE_DEPTH},
});
