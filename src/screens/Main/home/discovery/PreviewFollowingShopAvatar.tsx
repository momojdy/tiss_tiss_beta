import React from 'react';
import {View} from 'react-native';
import Svg,{Circle,Defs,LinearGradient,Stop} from 'react-native-svg';
import {GOLD,LAVENDER} from '../homeConstants';
import {FollowingAvatar} from './PreviewFollowingPost';
import type {FollowingShopMedia} from './previewFollowingModel';
import type {PreviewProduct} from './previewTypes';

export function PreviewFollowingShopAvatar({shop,media,identity}:{shop:PreviewProduct;media:FollowingShopMedia;identity?:{name:string;uri?:string|null}}){
 const gradientId='following-media-'+shop.sellerId.replace(/[^a-zA-Z0-9_-]/g,'-');
 const stroke=media==='both'?'url(#'+gradientId+')':media==='live'?GOLD:LAVENDER;
 return <View testID={'following-shop-media-'+shop.sellerId} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}>
  {media!=='none'?<Svg pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" width={48} height={48} viewBox="0 0 48 48" style={{position:'absolute',left:0,top:0}}>
   {media==='both'?<Defs><LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor={LAVENDER}/><Stop offset="100%" stopColor={GOLD}/></LinearGradient></Defs>:null}
   <Circle cx={24} cy={24} r={23} stroke={stroke} strokeWidth={1.5} fill="none"/>
  </Svg>:null}
  <FollowingAvatar product={shop} size={43} identity={identity}/>
 </View>;
}
