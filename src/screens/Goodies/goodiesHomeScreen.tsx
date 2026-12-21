import React, {useEffect, useRef} from 'react';
import type {GoodiesDiscoveryIntent} from '../../lib/homeGoodiesDiscovery';
import { GoodiesApp } from '../../features/Goodies/GoodiesApp';
import type {GoodiesMenuAction} from '../../features/Goodies/GoodiesQuickMenu';

type GoodiesHomeScreenProps = {
  onBack: () => void;
  onUniversalAction?: (action:GoodiesMenuAction)=>void;
  unreadNotifications?:number;
  unreadMessages?:number;
  initialRoute?:string;
  discoveryIntent?:GoodiesDiscoveryIntent;
  onInitialRouteConsumed?:() => void;
  onOpenHelpPay?:(id:string,conversationId?:string)=>void;
};

/** Mounts Goodies inside Wantiss and returns to the existing home when exited. */
export default function GoodiesHomeScreen({ onBack, onUniversalAction, unreadNotifications, unreadMessages, initialRoute, discoveryIntent, onInitialRouteConsumed,onOpenHelpPay }: GoodiesHomeScreenProps) {
  const entryRoute = useRef(initialRoute), consumeEntry = useRef(onInitialRouteConsumed),discoveryEntry=useRef(discoveryIntent);
  useEffect(() => { consumeEntry.current?.(); }, []);
  return <GoodiesApp embedded onExit={onBack} onOpenHelpPay={onOpenHelpPay} onUniversalAction={onUniversalAction} unreadNotifications={unreadNotifications} unreadMessages={unreadMessages} initialRoute={entryRoute.current} discoveryIntent={discoveryEntry.current} />;
}
