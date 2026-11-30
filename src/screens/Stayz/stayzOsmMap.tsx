import React,{useRef,useState} from 'react';
import {Linking,Pressable,View} from 'react-native';
import {WebView} from 'react-native-webview';
import type {LatLng,MapViewProps,Region} from 'react-native-maps';
import {StayzButton} from './stayzButton';
import {StayzSkeleton} from './stayzStates';
import {StayzTxt} from './stayzTxt';
import {useStayzTheme} from './stayzThemeContext';
import {hasCoordinates} from './stayzCoordinates';
import {stayzOsmUrl} from './stayzOsmUrl';
export function StayzOsmMap({region,children,style}:{region?:Region;children:React.ReactNode;style:MapViewProps['style']}){
 const{colors}=useStayzTheme();const web=useRef<WebView<{}>>(null),[selected,setSelected]=useState<string|null>(null),[failed,setFailed]=useState(false),[linkError,setLinkError]=useState(false);
 const markers=React.Children.toArray(children).flatMap((child,index)=>{
  if(!React.isValidElement<{coordinate?:LatLng;title?:string;children?:React.ReactNode;onPress?:()=>void}>(child)||!child.props.coordinate||!hasCoordinates({lat:child.props.coordinate.latitude,lng:child.props.coordinate.longitude}))return [];
  return [{id:String(child.key??index),...child.props,coordinate:child.props.coordinate}];
 });
 const current=markers.find(marker=>marker.id===selected)??(markers.length===1?markers[0]:undefined);
 const view=current?{...current.coordinate,latitudeDelta:0.04,longitudeDelta:0.04}:region;
 const uri=view?stayzOsmUrl(view,current?.coordinate):null;
 if(!uri)return <View style={[style,{justifyContent:'center',alignItems:'center'}]}><StayzTxt cmsKey="stayz.OsmMap.text.e601be73fcff">Location unavailable</StayzTxt></View>;
 return <View style={[style,{overflow:'hidden',backgroundColor:colors.card}]}>
  <WebView<{}> ref={web} source={{uri}} style={{flex:1,backgroundColor:colors.card}} originWhitelist={['https://www.openstreetmap.org']} startInLoadingState
   onLoadStart={()=>setFailed(false)}onError={()=>setFailed(true)}onHttpError={()=>setFailed(true)}
   renderLoading={()=><View style={{position:'absolute',top:0,left:0,right:0,bottom:0}}><StayzSkeleton height={180}/></View>}
   onShouldStartLoadWithRequest={request=>{try{const url=new URL(request.url);if(url.protocol==='https:'&&url.hostname==='www.openstreetmap.org')return true;if(url.protocol==='https:')void Linking.openURL(request.url).catch(()=>setLinkError(true));}catch{/* Reject unexpected navigation. */}return false;}}/>
  {failed?<View style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:colors.card,padding:12,justifyContent:'center',gap:8}}><StayzTxt cmsKey="stayz.OsmMap.text.727cd9c4837b">The map could not load.</StayzTxt><StayzButton title="Retry map" kind="secondary" onPress={()=>{setFailed(false);web.current?.reload();}} cmsKey="stayz.OsmMap.title.e2c015106db1"/></View>:null}
  {markers.length>1?<View style={{position:'absolute',bottom:8,left:8,right:8,padding:8,borderRadius:10,backgroundColor:colors.card,gap:6}}><StayzTxt v="small" cmsKey="stayz.OsmMap.text.73379b334c12">Choose a property location.</StayzTxt><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{markers.map(marker=><Pressable key={marker.id}accessibilityRole="button" accessibilityLabel={marker.title??'Show property location'}onPress={()=>{setSelected(marker.id);marker.onPress?.();}}>{marker.children??<StayzTxt cmsKey="stayz.OsmMap.text.bdcbf77e9fde">Show location</StayzTxt>}</Pressable>)}</View></View>:null}
  {linkError?<StayzTxt cmsKey="stayz.OsmMap.text.07eeda4dd41d">Maps could not open. Try again.</StayzTxt>:null}
 </View>;
}
