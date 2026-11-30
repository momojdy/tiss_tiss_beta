import React,{forwardRef,useImperativeHandle,useRef,useState} from 'react';
import {Platform} from 'react-native';
import Constants from 'expo-constants';
import NativeMap,{MapViewProps,Region} from 'react-native-maps';
import {StayzOsmMap} from './stayzOsmMap';
export {Marker} from 'react-native-maps';
export type {Region} from 'react-native-maps';
export interface StayzMapHandle {animateToRegion:NativeMap['animateToRegion']}
const StayzMap=forwardRef<StayzMapHandle,MapViewProps>((props,ref)=>{
 const map=useRef<NativeMap>(null),[region,setRegion]=useState<Region|undefined>(props.initialRegion);
 useImperativeHandle(ref,()=>({animateToRegion:(next,duration)=>{map.current?.animateToRegion(next,duration);setRegion(next);}}),[]);
 if(Platform.OS==='android'&&Constants.expoConfig?.extra?.stayzAndroidMapsConfigured!==true)return <StayzOsmMap region={region??props.initialRegion} style={props.style}>{props.children}</StayzOsmMap>;
 return <NativeMap {...props} ref={map}/>;
});
StayzMap.displayName='StayzMap';
export default StayzMap;
