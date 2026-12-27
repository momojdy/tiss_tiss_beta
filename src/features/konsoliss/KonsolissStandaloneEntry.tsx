import React,{useState} from 'react';
import {Modal} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import KonsolissHomeScreen from '../../screens/Konsoliss/konsolissHomeScreen';
import {type LoadDestination} from '../../screens/Konsoliss/KonsolissLoadItems';
import KonsolissWarehouse from '../../screens/Konsoliss/KonsolissWarehouse';

export default function KonsolissStandaloneEntry(props: React.ComponentProps<typeof KonsolissHomeScreen> & {initialPieceId?:string;onNotificationBack?:()=>void}) {
  const {initialPieceId,onNotificationBack,...homeProps}=props;
  const [warehouse,setWarehouse]=useState(!!initialPieceId),[bookRequest,setBookRequest]=useState(0);
  const [target,setTarget]=useState<LoadDestination>({pieceId:initialPieceId});
  const [warehouseMenuRequest,setWarehouseMenuRequest]=useState<{action:'orders'|'help'|'feedback';nonce:number}>();
  return <>
    <KonsolissHomeScreen {...homeProps} onWarehouse={destination=>{setTarget(destination||{});setWarehouse(true)}} bookRequest={bookRequest} warehouseMenuRequest={warehouseMenuRequest}/>
    <Modal visible={warehouse} animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>{setWarehouse(false);onNotificationBack?.()}}>
      {warehouse?<SafeAreaProvider><KonsolissWarehouse initialPieceId={target.pieceId} initialOrderId={target.orderId} initialLoadBucket={target.loadBucket} initialPage={target.page} unreadNotifications={homeProps.unreadNotifications} unreadMessages={homeProps.unreadMessages} onUniversalAction={action=>{setWarehouse(false);if(action==='orders'||action==='help'||action==='feedback'){setWarehouseMenuRequest(previous=>({action,nonce:(previous?.nonce??0)+1}));return;}if(homeProps.onUniversalAction)homeProps.onUniversalAction(action);else if(action==='home')homeProps.onBack?.();}} onBack={()=>{setWarehouse(false);onNotificationBack?.()}} onBook={()=>{setWarehouse(false);setBookRequest(n=>n+1)}}/></SafeAreaProvider>:null}
    </Modal>
  </>;
}
