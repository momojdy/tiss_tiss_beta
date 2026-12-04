import React from 'react';
import { useNetInfo } from '@react-native-community/netinfo';
import { homeChannelLabelKey, type HomeChannelId } from '../../../lib/homeChannelSelection';
import { useChannelContent } from '../../../lib/useChannelContent';
import type { ChannelReadContext } from '../../../lib/homeChannelContent';
import { selectHomeVisualState, type HomeStateContext } from '../../../lib/homeStatePresentation';
import { HomeStateSurface } from '../../../lib/HomeStateSurface';
import { useHome } from './HomeContentContext';

export function HomeFeed({channel,context,marketStatus,onChooseMarket,onRetryMarket,onExplore}:{channel:HomeChannelId;context?:ChannelReadContext;marketStatus?:HomeStateContext['marketStatus'];onChooseMarket?:()=>void;onRetryMarket?:()=>void;onExplore?:()=>void}){
  const {copy}=useHome();
  const network=useNetInfo();
  const resource=useChannelContent(channel,context);
  const state=selectHomeVisualState(resource,{marketStatus,marketId:context?.marketId,offline:network.isConnected===false||network.isInternetReachable===false});
  const action=state==='errorEmpty'&&marketStatus==='error'&&onRetryMarket?{label:copy.home_state_retry,onPress:onRetryMarket}:state==='unavailable'&&onChooseMarket?{label:copy.home_state_choose_market,onPress:onChooseMarket}:state==='empty'&&channel!=='forYou'&&onExplore?{label:copy.home_state_explore,onPress:onExplore}:undefined;
  return <HomeStateSurface state={state} copy={copy} channelLabel={copy[homeChannelLabelKey(resource.channel)]} action={action}/>;
}
