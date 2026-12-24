import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {groupBuyCopy,type GroupBuyCopyKey} from '../../../lib/generalGroupBuyCopy';
import {groupCountdown,groupDeadline,readGroupBuyOffers,type GeneralGroupOffer} from '../../../lib/generalGroupBuy';
import {generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {colors} from './discovery/PreviewPrimitives';

export function GeneralGroupBuyOffers({marketId,product,active,skuId}:{marketId:string;product:GeneralProduct;active:boolean;skuId?:string}){
 const {locale,owner}=useWantissLanguage(), t=(key:GroupBuyCopyKey)=>groupBuyCopy(locale,key);
 const {styles:s}=useCommerceTheme(styles,colors);
 const key=(owner??'')+':'+marketId+':'+product.id;
 const [result,setResult]=useState<{key:string;rows:GeneralGroupOffer[];error:boolean}>(),[attempt,setAttempt]=useState(0),[now,setNow]=useState(Date.now);
 useEffect(()=>{
  if(!owner||!active||product.currency!=='USD')return;
  let alive=true,running=false;
  const controller=new AbortController();
  const read=async()=>{if(!alive||running)return;running=true;try{
   const rows=await readGroupBuyOffers(marketId,product.id,controller.signal);
   if(alive)setResult({key,rows,error:false});
  }catch{if(alive)setResult({key,rows:[],error:true});}
  finally{running=false;}};
  void read();const refresh=setInterval(()=>void read(),30000);
  return()=>{alive=false;controller.abort();clearInterval(refresh);};
 },[key,owner,marketId,product.id,product.currency,active,attempt]);
 const rows=result?.key===key?result.rows:[];
 useEffect(()=>{if(!active||!rows.length)return;setNow(Date.now());const time=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(time);},[active,rows.length]);
 if(!owner||!active||product.currency!=='USD')return null;
 if(result?.key===key&&result.error)return <Pressable accessibilityRole="button" onPress={()=>setAttempt(a=>a+1)} style={s.section}><Text style={s.detail}>{t('Could not load group offers.')} {t('Retry')}</Text></Pressable>;
 const validRows=rows.filter(row=>product.skus.some(sku=>sku.id===row.sku_id&&sku.available)&&groupDeadline(row)>now);
 const sorted=[...validRows].sort((a,b)=>Number(b.sku_id===skuId)-Number(a.sku_id===skuId));
 if(!sorted.length)return null;
 return <View testID="general-live-group-buy" style={s.section}>
  <View style={s.heading}><Text style={s.title}>{t('Shop together')}</Text><Text style={s.detail}>{t('Checkout disabled')}</Text></View>
  {sorted.map(row=>{
   const sku=product.skus.find(item=>item.id===row.sku_id)!;
   return <View key={row.campaign_id+':'+(row.session_id??'new')} style={s.row}>
    <View style={s.info}>
     <Text style={s.variant} numberOfLines={1}>{sku.display_name??sku.name}</Text>
     <View style={s.heading}><Text style={s.price}>{generalMoney(row.group_price_minor,'USD')}</Text><Text style={s.original}>{generalMoney(row.retail_price_minor,'USD')}</Text></View>
     <Text style={s.detail}>{row.members}/{row.minimum_buyers} · {t('Buyers required')}</Text>
     <Text style={s.detail}>{t(row.session_id?'Group ends':'Campaign ends')} · {groupCountdown(groupDeadline(row),now)}</Text>
    </View>
    <Text accessibilityRole="button" accessibilityState={{disabled:true}} accessibilityLabel={t(row.session_id?'Join':'Start group')+' · '+t('Checkout disabled')} style={s.disabled}>{t(row.session_id?'Join':'Start group')}</Text>
   </View>;
  })}
 </View>;
}
const styles=StyleSheet.create({
 section:{paddingHorizontal:14,paddingVertical:10,gap:7,backgroundColor:colors.surface},
 heading:{flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},
 title:{fontSize:14,fontWeight:'400',color:colors.ink},
 row:{borderWidth:.5,borderColor:colors.line,borderRadius:6,paddingHorizontal:10,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:8},
 info:{flex:1,gap:3},variant:{fontSize:11,color:colors.ink},price:{fontSize:15,color:colors.accent,fontWeight:'400'},
 original:{fontSize:11,color:colors.muted,textDecorationLine:'line-through'},detail:{fontSize:11,color:colors.muted},disabled:{fontSize:12,color:colors.muted,opacity:.7},
});
