import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Platform,Pressable,ScrollView,StyleSheet,Text,Vibration,View,type LayoutRectangle} from 'react-native';
import {BlurView} from 'expo-blur';
import Svg,{Path} from 'react-native-svg';

export type SpotlightStep={key:string;title:string;body:string};
export type SpotlightRect=LayoutRectangle;
export type SpotlightPalette={dark:boolean;ink:string;muted:string;accent:string;glass:string;edge:string;highlight:string};
export type SpotlightProps={step:SpotlightStep;index:number;count:number;anchor?:SpotlightRect;viewport:{width:number;height:number};ready:boolean;onNext:()=>void;onClose:()=>void;palette:SpotlightPalette};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,Math.max(lo,hi)));

/** Feature-independent, read-only spotlight. The host measures its actual targets and controls navigation. */
export function SpotlightGuide({step,index,count,anchor,viewport,ready,onNext,onClose,palette:p}:SpotlightProps){
 const [reduced,setReduced]=useState(false),[measurement,setMeasurement]=useState<{key:string;height:number;width:number}|null>(null);
 const reveal=useRef(new Animated.Value(0)).current,pulse=useRef(new Animated.Value(0)).current,position=useRef(new Animated.Value(0)).current;
 const positioned=useRef<string|null>(null),lastTap=useRef(0);
 useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{live=false;sub.remove()}},[]);

 useEffect(()=>{pulse.stopAnimation();pulse.setValue(0);if(reduced)return;const loop=Animated.loop(Animated.timing(pulse,{toValue:1,duration:1500,easing:Easing.linear,useNativeDriver:true}));loop.start();return()=>{loop.stop();pulse.stopAnimation()}},[pulse,reduced]);
 const w=viewport.width,h=viewport.height;
 const l=clamp((anchor?.x??0)-4,0,w),r=clamp((anchor?.x??0)+(anchor?.width??w)+4,l,w);
 const t=clamp((anchor?.y??0)-4,0,h),b=clamp((anchor?.y??0)+(anchor?.height??0)+4,t,h);
 const visible=ready&&!!anchor&&b-t>8;
 const bw=Math.min(380,Math.max(0,w-28)),bx=(w-bw)/2;
 const measured=measurement?.key===step.key&&measurement.width===bw?measurement.height:0;
 const bodyH=Math.min(measured||128,Math.max(90,h-20));
 const canReveal=ready&&measured>0&&w>0&&h>0;
 const above=visible&&t>=bodyH+14,below=visible&&!above&&h-b>=bodyH+14;
 const by=above?t-bodyH-10:below?b+10:visible?(t>h-b?8:Math.max(8,h-bodyH-8)):clamp(h*.27,8,h-bodyH-8);
 const tip=clamp(l+Math.min(32,(r-l)/2)-bx,16,bw-26);
 useLayoutEffect(()=>{if(!canReveal)return;position.stopAnimation();if(positioned.current!==step.key||reduced){position.setValue(by);positioned.current=step.key}else Animated.timing(position,{toValue:by,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();return()=>{position.stopAnimation()}},[by,canReveal,step.key,reduced,position]);
 useLayoutEffect(()=>{reveal.stopAnimation();reveal.setValue(0);if(canReveal){if(reduced)reveal.setValue(1);else Animated.timing(reveal,{toValue:1,duration:280,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start()}return()=>{reveal.stopAnimation()}},[step.key,canReveal,reduced,reveal]);
 if(w<=0||h<=0)return null;
 const hintHeight=64;
 const gaps=visible?[[8,Math.min(t,by)-10],[Math.max(b,by+bodyH)+10,h-8],[b+8,by-8],[by+bodyH+8,t-8]]:[[by+bodyH+8,h-8]];
 const gap=gaps.filter(([a,z])=>z-a>=hintHeight).sort((a,z)=>(z[1]-z[0])-(a[1]-a[0]))[0];
 const hintY=gap?gap[0]+(gap[1]-gap[0]-hintHeight)/2:0;
 const shade=(key:string,x:number,y:number,width:number,height:number)=><View key={key} pointerEvents="none" style={[styles.shade,{left:x,top:y,width:Math.max(0,width),height:Math.max(0,height)}]}/>;
 const advance=()=>{const now=Date.now();if(!canReveal||now-lastTap.current<250)return;lastTap.current=now;if(Platform.OS==='android'&&!reduced)Vibration.vibrate(8);onNext()};
 const ringOpacity=pulse.interpolate({inputRange:[0,.22,1],outputRange:[.5,.38,0]});
 return <View style={[StyleSheet.absoluteFill,{zIndex:80}]} accessibilityViewIsModal testID="wallet-topup-guide">
 {visible?<>{shade('top',0,0,w,t)}{shade('left',0,t,l,b-t)}{shade('right',r,t,w-r,b-t)}{shade('bottom',0,b,w,h-b)}
 <Animated.View pointerEvents="none" style={[styles.halo,{left:l,top:t,width:r-l,height:b-t,borderColor:p.highlight,opacity:reduced?.7:pulse.interpolate({inputRange:[0,.5,1],outputRange:[.55,1,.55]})}]}/></>:shade('all',0,0,w,h)}
 <Pressable accessibilityRole="button" accessibilityLabel={index===count-1?'Finish guide':'Tap to continue'} onPress={advance} style={StyleSheet.absoluteFill}/>
 <Animated.View key={step.key} pointerEvents={canReveal?"box-none":"none"} accessibilityElementsHidden={!canReveal} importantForAccessibility={canReveal?"auto":"no-hide-descendants"} onLayout={e=>{const height=e.nativeEvent.layout.height;setMeasurement(old=>old?.key===step.key&&old.width===bw&&old.height===height?old:{key:step.key,width:bw,height})}} style={[styles.bubble,{left:bx,width:bw,maxHeight:Math.max(90,h-20),opacity:canReveal?reveal:0,transform:[{translateY:position},{translateY:reveal.interpolate({inputRange:[0,1],outputRange:[above?9:-9,0]})},{scale:reveal.interpolate({inputRange:[0,1],outputRange:[.985,1]})}]}]}>
 {(above||below)&&<View pointerEvents="none" style={[styles.tip,{left:tip,backgroundColor:p.glass,borderColor:p.edge},above?{bottom:-5,borderRightWidth:1,borderBottomWidth:1}:{top:-5,borderTopWidth:1,borderLeftWidth:1}]}/>}
 <View style={[styles.glass,{borderColor:p.edge,backgroundColor:p.glass}]}>
 {Platform.OS==='ios'?<BlurView tint={p.dark?'dark':'light'} intensity={38} style={StyleSheet.absoluteFill} pointerEvents="none"/>:null}
 <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:p.glass}]}/>
 <View style={styles.titleRow}><Text accessibilityRole="header" style={[styles.title,{color:p.ink}]}>{step.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close information guide" onPress={onClose} hitSlop={8} style={styles.close}><Svg width={16} height={16} viewBox="0 0 24 24"><Path d="m6 6 12 12M18 6 6 18" stroke={p.muted} strokeWidth="1.3" strokeLinecap="round"/></Svg></Pressable></View>
 <ScrollView bounces={false} style={{maxHeight:Math.max(32,h-126)}}><Text style={[styles.body,{color:p.muted}]}>{step.body}</Text></ScrollView>
 <View style={styles.footer}><View accessibilityLabel={'Step '+(index+1)+' of '+count} style={styles.dots}>{Array.from({length:count},(_,i)=><View key={i} style={{height:5,width:i===index?13:5,borderRadius:3,backgroundColor:p.accent,opacity:i===index?1:.24}}/>)}</View><Pressable accessibilityRole="button" accessibilityLabel={index===count-1?'Done':'Continue'} onPress={advance} hitSlop={6} style={styles.next}><Text style={[styles.nextText,{color:p.accent}]}>{index===count-1?'Done':'Tap to continue'} ›</Text></Pressable></View>
 </View></Animated.View>
 {gap&&canReveal?<Pressable accessibilityRole="button" accessibilityLabel="Tap to continue" onPress={advance} style={[styles.hint,{top:hintY}]}><View style={{width:52,height:38,alignItems:'center',justifyContent:'center'}}>
 {!reduced?<Animated.View pointerEvents="none" style={[styles.ring,{opacity:ringOpacity,transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[.65,2]})}]}]}/>:null}
 <Animated.View style={{transform:[{translateY:reduced?0:pulse.interpolate({inputRange:[0,.36,.65,1],outputRange:[0,-5,2,0]})}]}}><Svg width={30} height={34} viewBox="0 0 34 36"><Path d="M11 17V8a2.4 2.4 0 0 1 5 0v12l3-3 3 1 3 2v6l-4 7h-9l-4-8-3-4a2.2 2.2 0 0 1 3-3l3 3" fill="#FFFFFF" stroke="#374338" strokeWidth=".85" strokeLinecap="round" strokeLinejoin="round"/></Svg></Animated.View></View><Text style={styles.hintText}>{index===count-1?'Tap to finish':'Tap to continue'}</Text></Pressable>:null}
 </View>;
}
const styles=StyleSheet.create({
 shade:{position:'absolute',backgroundColor:'rgba(11,20,13,0.68)'},halo:{position:'absolute',borderRadius:10,borderWidth:1},
 bubble:{position:'absolute',top:0,shadowColor:'#101D12',shadowOpacity:.2,shadowRadius:16,shadowOffset:{width:0,height:5},elevation:7},
 glass:{borderRadius:13,borderWidth:StyleSheet.hairlineWidth,overflow:'hidden',paddingHorizontal:14,paddingVertical:11,gap:5},tip:{position:'absolute',width:11,height:11,transform:[{rotate:'45deg'}]},
 titleRow:{flexDirection:'row',alignItems:'flex-start',gap:8},title:{flex:1,fontSize:14,lineHeight:19,fontWeight:'500'},body:{fontSize:12,lineHeight:18,fontWeight:'400'},close:{width:24,height:24,alignItems:'center',justifyContent:'center'},
 footer:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},dots:{flexDirection:'row',alignItems:'center',gap:4},next:{minHeight:30,justifyContent:'center'},nextText:{fontSize:12,fontWeight:'400'},hint:{position:'absolute',left:0,right:0,alignItems:'center',gap:3},hintText:{color:'#FFFFFF',fontSize:12,fontWeight:'400'},ring:{position:'absolute',width:18,height:18,top:1,left:16,borderRadius:9,borderWidth:1,borderColor:'#FFFFFF'}
});
