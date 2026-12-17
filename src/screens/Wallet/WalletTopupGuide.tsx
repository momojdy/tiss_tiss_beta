import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Pressable,StyleSheet,Text,View,type LayoutRectangle} from 'react-native';
import Svg,{Path,Circle} from 'react-native-svg';
import {WalletNavIcon} from '../../components/wallet/WalletNavIcon';
import {useWalletTheme} from '../../shared/appearance/walletStyles';
export type TopupGuideStep={key:string;title:string;body:string};
export type GuideRect=LayoutRectangle;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,Math.max(lo,hi)));
export function WalletTopupGuide({step,index,count,anchor,viewport,ready,onNext,onClose}:{step:TopupGuideStep;index:number;count:number;anchor?:GuideRect;viewport:{width:number;height:number};ready:boolean;onNext:()=>void;onClose:()=>void}){
 const {styles}=useWalletTheme(light),[reduced,setReduced]=useState(false),[height,setHeight]=useState(110);
 const reveal=useRef(new Animated.Value(0)).current,pulse=useRef(new Animated.Value(0)).current;
 useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{live=false;sub.remove()}},[]);
 useEffect(()=>{reveal.stopAnimation();reveal.setValue(reduced?1:0);if(!reduced)Animated.timing(reveal,{toValue:1,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();return()=>{reveal.stopAnimation()}},[step.key,reduced,reveal]);
 useEffect(()=>{pulse.stopAnimation();pulse.setValue(0);if(reduced)return;const loop=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:650,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:650,easing:Easing.inOut(Easing.sin),useNativeDriver:true})]));loop.start();return()=>{loop.stop();pulse.stopAnimation()}},[pulse,reduced]);
 const w=viewport.width,h=viewport.height;if(w<=0||h<=0)return null;
 const l=clamp((anchor?.x??0)-2,0,w),r=clamp((anchor?.x??0)+(anchor?.width??w)+2,l,w);
 const t=clamp((anchor?.y??0)-2,0,h),b=clamp((anchor?.y??0)+(anchor?.height??0)+2,t,h);
 const visible=ready&&!!anchor&&b-t>8,above=visible&&t>height+12;
 const below=visible&&h-b>height+12;
 const bx=12,bw=w-24,by=above?t-height-9:below?b+9:visible?clamp(b+9,8,h-height-8):clamp(h*.25,8,h-height-8);
 const tip=clamp(l+28-bx,16,bw-26);
 const hintY=clamp(Math.max(by+height+22,b+24),16,h-66);
 const showHint=hintY>=by+height+8&&(!visible||hintY>=b+8);
 const shade=(key:string,x:number,y:number,width:number,hh:number)=><View key={key} pointerEvents="none" style={[styles.shade,{left:x,top:y,width:Math.max(0,width),height:Math.max(0,hh)}]}/>;
 return <View style={[StyleSheet.absoluteFill,{zIndex:80}]} accessibilityViewIsModal testID="wallet-topup-guide">
 {visible?<>{shade('top',0,0,w,t)}{shade('left',0,t,l,b-t)}{shade('right',r,t,w-r,b-t)}{shade('bottom',0,b,w,h-b)}</>:shade('all',0,0,w,h)}
 <Pressable accessibilityRole="button" accessibilityLabel={index===count-1?'Finish guide':'Tap to Continue'} onPress={onNext} style={StyleSheet.absoluteFill}/>
 <Animated.View pointerEvents="box-none" onLayout={e=>setHeight(e.nativeEvent.layout.height)} style={[styles.bubble,{left:bx,width:bw,top:by,opacity:reveal,transform:[{translateY:reveal.interpolate({inputRange:[0,1],outputRange:[above?14:-14,0]})},{scale:reveal.interpolate({inputRange:[0,1],outputRange:[.97,1]})}]}]}>
 {(above||below)&&<View pointerEvents="none" style={[styles.tip,{left:tip},above?{bottom:-6}:{top:-6}]}/>}
 <View style={styles.titleRow}><Text style={styles.title}>{step.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close information guide" onPress={onClose} hitSlop={8} style={styles.close}><WalletNavIcon name="x" color={styles.body.color} size={16}/></Pressable></View>
 <Text style={styles.body}>{step.body}</Text>
 <Pressable accessibilityRole="button" accessibilityLabel="Continue" onPress={onNext} style={styles.bubbleTap}><Text style={styles.bubbleNext}>{index===count-1?'Done':'Tap to Continue'}</Text></Pressable>
 </Animated.View>
 {showHint?<Pressable accessibilityRole="button" accessibilityLabel="Tap to Continue" onPress={onNext} style={[styles.hint,{top:hintY}]}>
 <Animated.View style={{transform:[{translateY:pulse.interpolate({inputRange:[0,1],outputRange:[3,-4]})}]}}>
 <Svg width={35} height={36} viewBox="0 0 34 36"><Circle cx="14" cy="11" r="8" stroke="#FFFFFF" strokeWidth="1.1" fill="none" opacity=".65"/><Path d="M11 17V8a2.4 2.4 0 0 1 5 0v12l3-3 3 1 3 2v6l-4 7h-9l-4-8-3-4a2.2 2.2 0 0 1 3-3l3 3" fill="#FFFFFF" stroke="#313A31" strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round"/></Svg></Animated.View>
 <Text style={{fontSize:13,fontWeight:'400',color:'#FFFFFF'}}>{index===count-1?'Tap to Finish':'Tap to Continue'}</Text>
 </Pressable>:null}
 </View>
}
const light=StyleSheet.create({
 shade:{position:'absolute',backgroundColor:'rgba(11,14,12,0.76)'},bubble:{position:'absolute',backgroundColor:'#FFFFFF',borderRadius:7,paddingHorizontal:12,paddingVertical:9,gap:4,shadowColor:'#000',shadowOpacity:.12,shadowRadius:7,shadowOffset:{width:0,height:2},elevation:5},tip:{position:'absolute',width:12,height:12,backgroundColor:'#FFFFFF',transform:[{rotate:'45deg'}]},titleRow:{flexDirection:'row',alignItems:'flex-start',gap:5},title:{flex:1,color:'#1A2517',fontSize:13,lineHeight:18,fontWeight:'500'},body:{color:'#1A2517',fontSize:12,lineHeight:17,fontWeight:'400'},close:{width:20,height:20,alignItems:'center',justifyContent:'center'},bubbleTap:{alignItems:'flex-end',paddingTop:3,paddingBottom:1},bubbleNext:{color:'#3F6B37',fontSize:11,fontWeight:'400'},hint:{position:'absolute',left:0,right:0,alignItems:'center',gap:5}
});
