import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Pressable,ScrollView,StyleSheet,Text,View,type LayoutRectangle} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {WalletNavIcon} from '../../components/wallet/WalletNavIcon';
import {useWalletTheme} from '../../shared/appearance/walletStyles';

export type TopupGuideStep={key:string;title:string;body:string};
export type GuideRect=LayoutRectangle;
const clamp=(n:number,lo:number,hi:number)=>Math.min(Math.max(n,lo),Math.max(lo,hi));

/** The actual directory remains visible through the cutout. No duplicated or pressable payment controls. */
export function WalletTopupGuide({step,index,count,anchor,viewport,ready,onNext,onClose}:{step:TopupGuideStep;index:number;count:number;anchor:GuideRect|undefined;viewport:{width:number;height:number};ready:boolean;onNext:()=>void;onClose:()=>void}){
 const {styles}=useWalletTheme(light);
 const [bubbleHeight,setBubbleHeight]=useState(104),[reduce,setReduce]=useState(false);
 const motion=useRef(new Animated.Value(1)).current;
 useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduce(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);return()=>{live=false;sub.remove()}},[]);
 useEffect(()=>{motion.stopAnimation();motion.setValue(reduce?1:0);if(ready&&!reduce)Animated.timing(motion,{toValue:1,duration:190,useNativeDriver:true}).start();return()=>{motion.stopAnimation()}},[step.key,motion,reduce,ready]);
 const w=viewport.width,h=viewport.height;
 if(w<=0||h<=0)return null;
 const left=clamp((anchor?.x??12)-3,0,w),right=clamp((anchor?.x??12)+(anchor?.width??w-24)+3,left,w);
 const top=clamp((anchor?.y??0)-3,0,h),bottom=clamp((anchor?.y??0)+(anchor?.height??0)+3,top,h);
 const visible=ready&&!!anchor&&bottom-top>12;
 const bubbleWidth=Math.max(0,w-24),above=visible&&top>=bubbleHeight+18;
 const below=visible&&h-bottom>=bubbleHeight+18;
 const bubbleTop=above?top-bubbleHeight-10:below?bottom+10:visible?clamp(top-bubbleHeight-10,8,h-bubbleHeight-8):clamp((h-bubbleHeight)/2,8,h-bubbleHeight-8);
 const arrowX=clamp(left+20-12,12,bubbleWidth-22);
 const hintY=h-76;
 const hintFits=visible&&(hintY>=bottom+8||hintY+58<=top-8)&&(hintY>=bubbleTop+bubbleHeight+6||hintY+58<=bubbleTop-6);
 const dim=(x:number,y:number,width:number,height:number,key:string)=><View key={key} pointerEvents="none" style={[styles.dim,{left:x,top:y,width:Math.max(0,width),height:Math.max(0,height)}]}/>;
 return <View style={[StyleSheet.absoluteFill,{zIndex:50}]} accessibilityViewIsModal testID="wallet-topup-guide">
  {visible?<>{dim(0,0,w,top,'top')}{dim(0,top,left,bottom-top,'left')}{dim(right,top,w-right,bottom-top,'right')}{dim(0,bottom,w,h-bottom,'bottom')}<View pointerEvents="none" style={[styles.outline,{left,top,width:right-left,height:bottom-top}]}/></>:dim(0,0,w,h,'full')}
  <Pressable accessibilityRole="button" accessibilityLabel={index+1===count?'Finish top-up guide':'Tap to continue'} disabled={!ready} onPress={onNext} style={StyleSheet.absoluteFill}/>
  {ready?<Animated.View style={[styles.bubble,{left:12,width:bubbleWidth,top:bubbleTop,maxHeight:Math.max(72,h-20),opacity:motion,transform:[{translateY:motion.interpolate({inputRange:[0,1],outputRange:[above?5:-5,0]})}]}]} onLayout={e=>setBubbleHeight(e.nativeEvent.layout.height)}>
   {(above||below)&&<View pointerEvents="none" style={[styles.arrow,{left:arrowX},above?{bottom:-6}:{top:-6}]}/>}
   <View style={styles.heading}><Text accessibilityRole="header" style={styles.title}>{step.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close information guide" onPress={onClose} hitSlop={8} style={styles.close}><WalletNavIcon name="x" size={15} color={styles.body.color}/></Pressable></View>
   <ScrollView bounces={false} style={{maxHeight:Math.max(36,h-110)}}><Text style={styles.body}>{step.body}</Text></ScrollView>
   <Pressable accessibilityRole="button" accessibilityLabel={index+1===count?'Finish guide':'Next information'} onPress={onNext} style={styles.next}><Text style={styles.step}>{index+1} / {count}</Text><Text style={styles.nextText}>{index+1===count?'Done':'Tap to continue'} ›</Text></Pressable>
  </Animated.View>:null}
  {hintFits&&<Pressable accessibilityRole="button" accessibilityLabel="Continue guide" onPress={onNext} style={[styles.hint,{top:hintY}]}><Svg width={25} height={27} viewBox="0 0 28 30"><Path d="M10 14V6a2 2 0 0 1 4 0v9l2-2 3 1 3 1v7l-3 6h-8l-4-7-3-4a2 2 0 0 1 3-2l3 3M6 10a7 7 0 1 1 12 0" fill="none" stroke="#FFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></Svg><Text style={{color:'#FFF',fontSize:12,fontWeight:'400'}}>Tap to continue</Text></Pressable>}
 </View>
}
const light=StyleSheet.create({
 dim:{position:'absolute',backgroundColor:'rgba(12,16,13,0.72)'},
 outline:{position:'absolute',borderRadius:9,borderWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.72)'},
 bubble:{position:'absolute',backgroundColor:'#FFFFFF',borderRadius:9,paddingHorizontal:12,paddingVertical:10,shadowColor:'#000',shadowOpacity:.16,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:6,gap:4},
 arrow:{position:'absolute',width:12,height:12,backgroundColor:'#FFFFFF',transform:[{rotate:'45deg'}]},
 heading:{flexDirection:'row',alignItems:'flex-start',gap:8},
 title:{flex:1,color:'#1A2517',fontSize:14,lineHeight:19,fontWeight:'500'},
 body:{color:'#5F6B5A',fontSize:12,lineHeight:17,fontWeight:'400'},
 close:{width:22,height:22,alignItems:'center',justifyContent:'center'},
 next:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:28,marginTop:2},
 step:{color:'#5F6B5A',fontSize:10,fontWeight:'400'},
 nextText:{color:'#3F6B37',fontSize:11,fontWeight:'500'},
 hint:{position:'absolute',left:0,right:0,alignItems:'center',gap:5}
});
