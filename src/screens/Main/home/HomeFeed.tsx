import React from 'react';
import { homeChannelLabelKey, type HomeChannelId } from '../../../lib/homeChannelSelection';
import { useChannelContent } from '../../../lib/useChannelContent';
import type { ChannelReadContext } from '../../../lib/homeChannelContent';
import { selectHomeVisualState, type HomeStateContext } from '../../../lib/homeStatePresentation';
import { HomeStateSurface } from '../../../lib/HomeStateSurface';
import { useHome } from './HomeContentContext';

export function HomeFeed({channel,context,marketStatus,offline,presentationStatus,onRetryPresentation,onChooseMarket,onRetryMarket,onExplore}:{channel:HomeChannelId;context?:ChannelReadContext;marketStatus?:HomeStateContext['marketStatus'];offline?:boolean;presentationStatus?:HomeStateContext['presentationStatus'];onRetryPresentation?:()=>void;onChooseMarket?:()=>void;onRetryMarket?:()=>void;onExplore?:()=>void}){
  const {copy}=useHome();
  const resource=useChannelContent(channel,context);
  const state=selectHomeVisualState(resource,{marketStatus,marketId:context?.marketId,offline,presentationStatus});
  const action=state==='errorEmpty'&&marketStatus==='error'&&onRetryMarket?{label:copy.home_state_retry,onPress:onRetryMarket}:state==='errorEmpty'&&resource.status==='pending'&&presentationStatus==='error'&&onRetryPresentation?{label:copy.home_state_retry,onPress:onRetryPresentation}:state==='unavailable'&&onChooseMarket?{label:copy.home_state_choose_market,onPress:onChooseMarket}:state==='empty'&&channel!=='forYou'&&onExplore?{label:copy.home_state_explore,onPress:onExplore}:undefined;
  return <HomeStateSurface state={state} copy={copy} channelLabel={copy[homeChannelLabelKey(resource.channel)]} action={action}/>;
}
