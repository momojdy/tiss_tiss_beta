import React,{useId} from 'react';
import {View} from 'react-native';
import Svg,{Circle,Defs,LinearGradient,Stop} from 'react-native-svg';
import {GOLD,LAVENDER} from './homeConstants';
import {FollowingAvatar} from './discovery/PreviewFollowingPost';
import type {PreviewProduct} from './discovery/previewTypes';
import {generalShopGradientDirection} from '../../../lib/generalFavsShopMedia';

/** Live-only combined ring: the approved preview avatar geometry stays untouched. */
export function GeneralFollowingGradientShopAvatar({shop,identity}:{shop:PreviewProduct;identity:{name:string;uri?:string|null}}){
 const instance=useId();
 const gradientId='general-following-media-'+instance.replace(/[^a-zA-Z0-9_-]/g,'-');
 const direction=generalShopGradientDirection(shop.sellerId);
 return <View testID={'following-shop-media-'+shop.sellerId} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}>
  <Svg pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" width={48} height={48} viewBox="0 0 48 48" style={{position:'absolute',left:0,top:0}}>
   <Defs><LinearGradient id={gradientId} {...direction}><Stop offset="0%" stopColor={LAVENDER}/><Stop offset="100%" stopColor={GOLD}/></LinearGradient></Defs>
   <Circle cx={24} cy={24} r={23} stroke={'url(#'+gradientId+')'} strokeWidth={1.5} fill="none"/>
  </Svg>
  <FollowingAvatar product={shop} size={43} identity={identity}/>
 </View>;
}
