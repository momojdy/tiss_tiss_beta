import React from 'react';
import {Image,StyleSheet,Text,View} from 'react-native';

/** Stationary status for native RefreshControl hosts, without a new gesture or animation clock. */
export function StaticHomeRefreshFeedback({top=8,label,surface,ink,fontFamily}:{top?:number;label:string;surface:string;ink:string;fontFamily:string}){
 return <View testID="home-static-refresh-feedback" pointerEvents="none" style={[styles.status,{top}]}>
  <View style={[styles.inner,{backgroundColor:surface}]}>
   <Image accessibilityElementsHidden importantForAccessibility="no-hide-descendants" source={require('../assets/wantiss-pull-logo.png')} style={styles.logo} resizeMode="contain"/>
   <Text accessibilityLiveRegion="polite" style={[styles.label,{color:ink,fontFamily}]}>{label}</Text>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 status:{position:'absolute',left:0,right:0,zIndex:6,alignItems:'center'},
 inner:{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:10,paddingVertical:6,borderRadius:8},
 logo:{width:30,height:22},
 label:{fontSize:12,fontWeight:'400'},
});
