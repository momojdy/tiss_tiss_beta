/** Isolated review entry, selected only by review builds; App.tsx stays unchanged. */
import React,{useState} from 'react';
import {registerRootComponent} from 'expo';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import FrenziesWorkspace from './FrenziesWorkspace';
function Preview(){const [visit,setVisit]=useState(0);return <GestureHandlerRootView style={{flex:1}}><SafeAreaProvider><FrenziesWorkspace key={visit} onExit={()=>setVisit(v=>v+1)}/></SafeAreaProvider></GestureHandlerRootView>;}
registerRootComponent(Preview);
