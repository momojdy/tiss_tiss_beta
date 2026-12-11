import React from 'react';
import {useMainAppearance} from '../appearance/useAppearance';
import {MAIN_DARK} from '../appearance/mainStyles';
import {Pressable,StyleSheet,Text} from 'react-native';
import Svg,{Path} from 'react-native-svg';

/** Shared Wantiss floating return-to-top control. Caller owns visibility, scroll target and safe-area clearance. */
export function ReturnToTopButton({onPress,bottom,right=14,testID='return-to-top'}:{onPress:()=>void;bottom:number;right?:number;testID?:string}){
  const {dark}=useMainAppearance();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Return to top" onPress={onPress} style={[s.button,{bottom,right},dark&&{backgroundColor:MAIN_DARK.surface,borderColor:MAIN_DARK.line}]}>
    <Svg width={20} height={20} viewBox="0 0 24 24" stroke={dark?MAIN_DARK.ink:'rgba(0,0,0,0.87)'} fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 4h14M12 20V8m-5 5 5-5 5 5"/></Svg>
    <Text maxFontSizeMultiplier={1.5} style={[s.text,dark&&{color:MAIN_DARK.muted}]}>Top</Text>
  </Pressable>;
}
const s=StyleSheet.create({
  button:{position:'absolute',right:14,width:42,height:44,borderRadius:9,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:'#EDE5E9',backgroundColor:'rgba(255,255,255,0.97)',zIndex:5},
  text:{fontSize:9,lineHeight:13,color:'#605567'},
});
