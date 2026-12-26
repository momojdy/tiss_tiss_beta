import React,{useState} from 'react';
import {Modal} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import KonsolissHomeScreen from '../../screens/Konsoliss/konsolissHomeScreen';
import KonsolissWarehouse from '../../screens/Konsoliss/KonsolissWarehouse';

export default function KonsolissStandaloneEntry(props: React.ComponentProps<typeof KonsolissHomeScreen> & {initialPieceId?:string;onNotificationBack?:()=>void}) {
  const {initialPieceId,onNotificationBack,...homeProps}=props;
  const [warehouse,setWarehouse]=useState(!!initialPieceId),[bookRequest,setBookRequest]=useState(0);
  return <>
    <KonsolissHomeScreen {...homeProps} onWarehouse={()=>setWarehouse(true)} bookRequest={bookRequest}/>
    <Modal visible={warehouse} animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>{setWarehouse(false);onNotificationBack?.()}}>
      {warehouse?<SafeAreaProvider><KonsolissWarehouse initialPieceId={initialPieceId} onBack={()=>{setWarehouse(false);onNotificationBack?.()}} onBook={()=>{setWarehouse(false);setBookRequest(n=>n+1)}}/></SafeAreaProvider>:null}
    </Modal>
  </>;
}
