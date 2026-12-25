import React from 'react';
import {ScrollView,Text,View} from 'react-native';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors} from './discovery/PreviewPrimitives';
import {generalQuantityCopy,generalQuantityRange,type GeneralQuantityTier,type GeneralQuantityScope} from '../../../lib/generalQuantityPricing';

/** Compact retail tiers, shared across preview and purchase. No supplier currency or prices. */
export function GeneralQuantityPricingStrip({tiers,minimum,scope='product',locale,quantity,money}:{tiers:readonly GeneralQuantityTier[];minimum:number;scope?:GeneralQuantityScope;locale?:string;quantity?:number;money:(minor:number)=>string}){
 const {colors:theme}=useCommerceTheme({},colors);
 const copy=generalQuantityCopy(locale,scope);
 if(!tiers.length&&minimum<=1)return null;
 const active=quantity===undefined?-1:tiers.reduce((last,t,index)=>quantity>=t.minimum_quantity?index:last,-1);
 return <View testID="general-quantity-pricing-strip" style={{gap:6,paddingVertical:4}}>
  {tiers.length>0?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:2}}>
   {tiers.map((tier,index)=><View key={tier.minimum_quantity} accessibilityLabel={money(tier.unit_price_minor)+' / '+copy.unit+', '+generalQuantityRange(tiers,index)+' '+copy.pieces} style={{minWidth:100,paddingHorizontal:10,paddingVertical:7,borderRadius:7,backgroundColor:index===active?theme.blush:theme.soft,gap:2}}>
    <Text style={{fontSize:17,fontWeight:'500',color:index===active?theme.accent:theme.ink}}>{money(tier.unit_price_minor)}</Text>
    <Text style={{fontSize:11,color:theme.muted}}>{generalQuantityRange(tiers,index)} {copy.pieces}</Text>
   </View>)}
  </ScrollView>:null}
  <Text style={{fontSize:11,lineHeight:16,color:theme.muted}}>{copy.minimum}: {minimum} · {copy.mix}</Text>
 </View>;
}
