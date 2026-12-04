import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, type TextStyle } from 'react-native';
import { EASE_OUT_CUBIC } from './homeConstants';

export function CyclingText({text,lineHeight,offset,duration,style}:{text:string;lineHeight:number;offset:number;duration:number;style:TextStyle}){const[state,setState]=useState<{cur:string;prev:string|null}>({cur:text,prev:null});
  const t=useRef(new Animated.Value(1)).current;
  const first=useRef(true);
  useEffect(()=>{if(first.current){first.current=false;
  return;}setState(s=>({cur:text,prev:s.cur}));
  t.setValue(0);
  Animated.timing(t,{toValue:1,duration,easing:EASE_OUT_CUBIC,useNativeDriver:true}).start(()=>setState(s=>({cur:s.cur,prev:null})))},[text]);
  const dist=lineHeight*offset;
  return <View style={{height:lineHeight,overflow:'hidden'}}>{state.prev!==null&&<Animated.Text numberOfLines={1} style={[style,{position:'absolute',left:0,right:0,lineHeight,opacity:t.interpolate({inputRange:[0,1],outputRange:[1,0]}),transform:[{translateY:t.interpolate({inputRange:[0,1],outputRange:[0,dist]})}]}]}>{state.prev}
    </Animated.Text>}
    <Animated.Text numberOfLines={1} style={[style,{lineHeight,opacity:state.prev!==null?t:1,transform:[{translateY:state.prev!==null?t.interpolate({inputRange:[0,1],outputRange:[dist,0]}):0}]}]}>{state.cur}
    </Animated.Text>
    </View>}
