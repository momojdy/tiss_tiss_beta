import React from 'react';
import { homeChannelLabelKey, type HomeChannelId } from '../../../lib/homeChannelSelection';
import type { ChannelEntryIdentity, ChannelResource } from '../../../lib/homeChannelContract';
import type { ChannelReadContext } from '../../../lib/homeChannelContent';
import { selectHomeVisualState, type HomeStateContext } from '../../../lib/homeStatePresentation';
import { HomeStateSurface } from '../../../lib/HomeStateSurface';
import { useHome } from './HomeContentContext';

export function HomeFeed({channel,context,resource,marketStatus,offline,presentationStatus,onRetryPresentation,onRetryChannel,onRefreshChannel,retryBlocked,onChooseMarket,onRetryMarket,onExplore,children,additionalResults,catalogue,dark=false}:{dark?:boolean;channel:HomeChannelId;context?:ChannelReadContext;resource:ChannelResource<ChannelEntryIdentity>;marketStatus?:HomeStateContext['marketStatus'];offline?:boolean;presentationStatus?:HomeStateContext['presentationStatus'];onRetryPresentation?:()=>void;onRetryChannel?:()=>void;onRefreshChannel?:()=>void;retryBlocked?:boolean;onChooseMarket?:()=>void;onRetryMarket?:()=>void;onExplore?:()=>void;children?:React.ReactNode;additionalResults?:React.ReactNode;catalogue?:React.ReactNode}){
  const {copy}=useHome();
  const state=selectHomeVisualState(resource,{marketStatus,marketId:context?.marketId,offline,presentationStatus});
  const action=state==='errorEmpty'&&marketStatus==='error'&&onRetryMarket?{label:copy.home_state_retry,onPress:onRetryMarket}:state==='errorEmpty'&&resource.status==='pending'&&presentationStatus==='error'&&onRetryPresentation?{label:copy.home_state_retry,onPress:onRetryPresentation}:['errorEmpty','errorWithData','unavailable','stale'].includes(state)&&onRetryChannel?{label:copy.home_state_retry,onPress:onRetryChannel,disabled:retryBlocked}:state==='unavailable'&&onChooseMarket&&(marketStatus==='ready'&&!context?.marketId||resource.status==='unavailable'&&resource.error.code==='MARKET_UNAVAILABLE')?{label:copy.home_state_choose_market,onPress:onChooseMarket}:state==='empty'&&channel!=='forYou'&&onExplore?{label:copy.home_state_explore,onPress:onExplore}:(state==='partial'||state==='empty'||state==='stale')&&onRefreshChannel?{label:copy.home_state_retry,onPress:onRefreshChannel}:undefined;
  if (catalogue) {
    return <HomeStateSurface dark={dark} state="ready" copy={copy} channelLabel={copy[homeChannelLabelKey(channel)]}>{catalogue}{children}{additionalResults}</HomeStateSurface>;
  }
  if (additionalResults && !children) {
    return <HomeStateSurface dark={dark} state="ready" copy={copy} channelLabel={copy[homeChannelLabelKey(channel)]}>{additionalResults}</HomeStateSurface>;
  }
  return <HomeStateSurface dark={dark} state={state} copy={copy} channelLabel={copy[homeChannelLabelKey(resource.channel)]} action={action}>{additionalResults ? <>{children}{additionalResults}</> : children}</HomeStateSurface>;
}
