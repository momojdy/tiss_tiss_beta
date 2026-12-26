import React,{useState} from 'react';
import {Modal} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import KonsolissHomeScreen from '../../screens/Konsoliss/konsolissHomeScreen';
import KonsolissWarehouse from '../../screens/Konsoliss/KonsolissWarehouse';

export default function KonsolissStandaloneEntry(props: React.ComponentProps<typeof KonsolissHomeScreen>) {
  const [warehouse,setWarehouse]=useState(false),[bookRequest,setBookRequest]=useState(0);
  return <>
    <KonsolissHomeScreen {...props} onWarehouse={()=>setWarehouse(true)} bookRequest={bookRequest}/>
    <Modal visible={warehouse} animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>setWarehouse(false)}>
      {warehouse?<SafeAreaProvider><KonsolissWarehouse onBack={()=>setWarehouse(false)} onBook={()=>{setWarehouse(false);setBookRequest(n=>n+1)}}/></SafeAreaProvider>:null}
    </Modal>
  </>;
}
