import React,{useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {formatSearchCountdown,remainingSearchSeconds,type VisualSearchFailure} from '../../../lib/visualSearchLimit';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';

/** Recompute from the deadline rather than decrementing a counter; background time counts too. */
export function useVisualSearchRemaining(retryAt?:number){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
  setNow(Date.now());
  if(!retryAt||retryAt<=Date.now())return;
  const timer=setInterval(()=>{const current=Date.now();setNow(current);if(current>=retryAt)clearInterval(timer);},250);
  return()=>clearInterval(timer);
 },[retryAt]);
 return remainingSearchSeconds(retryAt,now);
}
export function VisualSearchLimitNotice({failure,remaining,ink,muted,accent,onRetry}:{failure:VisualSearchFailure;remaining:number;ink:string;muted:string;accent:string;onRetry?:()=>void}){
 const {locale}=useWantissLanguage();
 const t=(source:string,values:Record<string,string|number>={})=>generalShoppingText(source,locale,values);
 return <View testID="visual-search-quota-notice" style={{width:'100%',alignItems:'center',paddingVertical:25,paddingHorizontal:20,gap:9}}>
  <Feather name="clock" size={26} color={accent}/>
  <Text accessibilityLiveRegion="polite" style={{fontSize:14,fontWeight:'400',textAlign:'center',color:ink}}>{t(failure.message)}</Text>
  {remaining>0?<Text testID="visual-search-countdown" style={{fontSize:13,fontWeight:'400',textAlign:'center',color:muted}}>{t('Search again in {time}',{time:formatSearchCountdown(remaining)})}</Text>:
   <><Text accessibilityLiveRegion="polite" style={{fontSize:13,fontWeight:'400',color:muted,textAlign:'center'}}>{t('You can search again now.')}</Text>
   {onRetry?<Pressable accessibilityRole="button" testID="visual-search-quota-retry" onPress={onRetry} style={{padding:10}}><Text style={{color:accent,fontSize:14,fontWeight:'400'}}>{t('Retry')}</Text></Pressable>:null}</>}
 </View>;
}
