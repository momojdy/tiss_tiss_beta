import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import {clearSearchFootprint,readSearchFootprint} from '../../../lib/searchFootprint';
import {readGeneralProductCards,type GeneralProduct} from '../../../lib/generalCommerce';
import {F_INTER,MAGENTA} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

export function GeneralFootprints({ownerId,marketId,dark,active,onBack,renderProducts}:{ownerId:string;marketId:string;dark:boolean;active:boolean;onBack:()=>void;renderProducts:(rows:GeneralProduct[])=>React.ReactNode}){
 const [rows,setRows]=useState<GeneralProduct[]>(),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [clearing,setClearing]=useState(false);
 const ink=dark?MAIN_DARK.ink:'#242424',bg=dark?MAIN_DARK.background:'#fff',muted=dark?'#b6aab9':'#77727b';
 useEffect(()=>{
  if(!active)return;
  const controller=new AbortController();
  setError(false);
  const timer=setTimeout(()=>{controller.abort();setError(true);},8500);
  void readSearchFootprint(ownerId,marketId).then(async ids=>{
   const found=await readGeneralProductCards(marketId,ids,controller.signal);
   if(!controller.signal.aborted){const byId=new Map(found.map(row=>[row.id,row]));setRows(ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]));}
  }).catch(()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>clearTimeout(timer));
  return()=>{controller.abort();clearTimeout(timer);};
 },[ownerId,marketId,active,attempt]);
 const clear=()=>Alert.alert('Clear footprints?','Remove your browsing history on this device?',[{text:'Cancel',style:'cancel'},{text:'Clear',style:'destructive',onPress:()=>{
  setClearing(true);
  void clearSearchFootprint(ownerId,marketId).then(()=>{setRows([]);setAttempt(value=>value+1);}).catch(()=>Alert.alert('Footprints','Could not clear your history. Try again.')).finally(()=>setClearing(false));
 }}]);
 return <SafeAreaView style={{flex:1,backgroundColor:bg}}>
  <View style={{flexDirection:'row',height:48,alignItems:'center',paddingHorizontal:14,borderBottomWidth:.3,borderColor:dark?'#49414d':'#ddd'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={onBack} style={{width:34,height:42,justifyContent:'center'}}><Svg width={24} height={24} viewBox="0 0 24 24" stroke={ink} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round"><Path d="M15 5 8 12l7 7"/></Svg></Pressable>
   <Text style={{flex:1,fontFamily:F_INTER,fontSize:16,fontWeight:'400',color:ink}}>Footprints</Text>
   {rows?.length?<Pressable accessibilityRole="button" onPress={clear} disabled={clearing} hitSlop={8}><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:muted}}>Clear</Text></Pressable>:null}
  </View>
  {error?<View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12}}><Text style={{fontFamily:F_INTER,fontSize:13,color:muted}}>Could not load footprints.</Text><Pressable onPress={()=>setAttempt(value=>value+1)}><Text style={{color:MAGENTA,fontFamily:F_INTER,fontSize:13}}>Retry</Text></Pressable></View>:rows===undefined?<ActivityIndicator style={{flex:1}} color={MAGENTA}/>:rows.length?<ScrollView contentContainerStyle={{padding:8}}>{renderProducts(rows)}</ScrollView>:<View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:F_INTER,fontSize:13,color:muted}}>No footprints yet.</Text></View>}
 </SafeAreaView>;
}
