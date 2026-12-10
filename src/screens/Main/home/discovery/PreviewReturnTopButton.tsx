import React from 'react';
import {Pressable,StyleSheet,Text} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {colors} from './PreviewPrimitives';

/** Reuse the approved PDP Top button visual contract without changing that locked screen. */
export function PreviewReturnTopButton({onPress,bottom,right=14,testID}:{onPress:()=>void;bottom:number;right?:number;testID:string}){
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Return to top" onPress={onPress} style={[s.button,{bottom,right}]}>
    <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.ink} fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 4h14M12 20V8m-5 5 5-5 5 5"/></Svg>
    <Text maxFontSizeMultiplier={1.5} style={s.text}>Top</Text>
  </Pressable>;
}
const s=StyleSheet.create({
  button:{position:'absolute',right:14,width:42,height:44,borderRadius:9,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:colors.line,backgroundColor:'rgba(255,255,255,0.97)',zIndex:5},
  text:{fontSize:9,lineHeight:13,color:colors.muted},
});
