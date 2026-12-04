import React from 'react';
import { Text, View } from 'react-native';
import { homeChannelLabelKey, type HomeChannelId } from '../../../lib/homeChannelSelection';
import { useHome } from './HomeContentContext';

/** The real retrieval and channel business rules arrive in 2.2–2.6 and 13.
 * Do not present coloured placeholders or invented listings as channel results. */
export function HomeFeed({channel}:{channel:HomeChannelId}){
  const {copy}=useHome();
  return <View accessibilityLiveRegion="polite" style={{paddingHorizontal:12,paddingTop:16,paddingBottom:16}}>
    <Text accessibilityRole="header" style={{fontSize:14,fontWeight:'500',color:'rgba(0,0,0,0.87)'}}>{copy[homeChannelLabelKey(channel)]}</Text>
    <Text style={{fontSize:12,color:'#666',marginTop:6}}>{copy.channel_content_pending}</Text>
  </View>;
}
