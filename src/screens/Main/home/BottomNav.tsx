import React, { useEffect, useState } from 'react';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {WantissBottomDock,type WantissDockTab,type WantissDockActions,type WantissDockIndicators} from '../../../shared/ui/WantissBottomDock';
import {useUnreadSummary} from '../../../shared/inbox/useUnreadSummary';
import { MAGENTA } from './homeConstants';
import {aggregateIndicator, originIndicator, originColors, additionalOriginColors} from '../../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../../shared/featurePalette/useFeaturePalette';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';

// Share the Home unread indicators with Cart and Me.
export function useHomeDockIndicators():WantissDockIndicators{
  const inbox=useUnreadSummary();
  const notices=inbox.notificationOrigins;
  const [noticeIndex,setNoticeIndex]=useState(0);
  const palette=usePaletteDocument(), mode=useMainAppearance().mode;
  const reducedMotion=useReducedMotion();
  useEffect(()=>{
    setNoticeIndex(0);
    if(reducedMotion||notices.length<=1)return;
    const timer=setInterval(()=>setNoticeIndex(i=>(i+1)%notices.length),850);
    return()=>clearInterval(timer);
  },[notices,reducedMotion]);
  const notice=notices[reducedMotion?0:noticeIndex%notices.length];
  const notificationColor=originIndicator(palette,notice,mode,'unreadNotificationDot',notice?(originColors[notice]??additionalOriginColors[notice]??MAGENTA):MAGENTA);
  const messageColor=aggregateIndicator(palette,inbox.messageOrigins,mode,'messageIndicator',MAGENTA);
  return {messageCount:inbox.messages,messageColor,hasNotifications:inbox.notifications>0,notificationColor};
}
export function BottomNav({previewCartCount=0,activeTab='home',indicators,...actions}:WantissDockActions&{previewCartCount?:number;activeTab?:WantissDockTab;indicators?:WantissDockIndicators}){
  return <WantissBottomDock activeTab={activeTab} cartCount={previewCartCount} {...indicators} {...actions}/>;
}
