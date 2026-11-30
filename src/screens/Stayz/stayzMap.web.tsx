import React,{createContext,forwardRef,useContext,useImperativeHandle,useState} from 'react';
import {Pressable,View} from 'react-native';
import type {LatLng,MapViewProps,Region} from 'react-native-maps';
import type {StayzMapHandle} from './stayzMap';
import {stayzOsmUrl} from './stayzOsmUrl';
import {hasCoordinates} from './stayzCoordinates';
import {StayzTxt} from './stayzTxt';
import {useStayzTheme} from './stayzThemeContext';
export type {Region} from 'react-native-maps';
const Selection=createContext<(coordinate:LatLng)=>void>(()=>{});
export function Marker({coordinate,children,onPress}:{coordinate:LatLng;children?:React.ReactNode;onPress?:()=>void}){
 const select=useContext(Selection);
 return <Pressable accessibilityRole="button" accessibilityLabel="Show property location" onPress={()=>{select(coordinate);onPress?.();}}>{children??<StayzTxt cmsKey="stayz.Map.web.text.8db6f754f741">Show property location</StayzTxt>}</Pressable>;
}
const StayzMap=forwardRef<StayzMapHandle,MapViewProps>(({initialRegion,style,children},ref)=>{
 const{colors}=useStayzTheme();const[region,setRegion]=useState<Region|undefined>(initialRegion),[pin,setPin]=useState<LatLng|null>(null);
 useImperativeHandle(ref,()=>({animateToRegion:next=>setRegion(next)}),[]);
 if(!region||!hasCoordinates({lat:region.latitude,lng:region.longitude}))return <View style={style}><StayzTxt cmsKey="stayz.Map.web.text.e601be73fcff">Location unavailable</StayzTxt></View>;
 const source=stayzOsmUrl(region,pin??undefined)??undefined;
 return <Selection.Provider value={coordinate=>{setPin(coordinate);setRegion({...region,...coordinate,latitudeDelta:0.04,longitudeDelta:0.04});}}><View style={[style,{overflow:'hidden'}]}>
 {React.createElement('iframe',{src:source,title:'Property locations on OpenStreetMap',style:{width:'100%',height:'100%',border:0},loading:'lazy',referrerPolicy:'no-referrer'})}
 <View style={{position:'absolute',bottom:8,left:8,right:8,backgroundColor:colors.card,padding:8,borderRadius:10,gap:8}}><StayzTxt v="small" cmsKey="stayz.Map.web.text.1db03cfff540">Select a property to show its location.</StayzTxt><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{children}</View></View>
 </View></Selection.Provider>;
});
StayzMap.displayName='StayzWebMap';
export default StayzMap;
