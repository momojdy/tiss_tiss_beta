import {useCallback,useEffect,useSyncExternalStore} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createAppearanceStore,featureMode,type AppearanceMode} from './preferences';
export const appearanceStore=createAppearanceStore(AsyncStorage);
export function useAppearance(){
 const snapshot=useSyncExternalStore(appearanceStore.subscribe,appearanceStore.getSnapshot,appearanceStore.getSnapshot);
 useEffect(()=>{void appearanceStore.hydrate();},[]);
 return snapshot;
}
export function useMainAppearance(){
 const state=useAppearance();
 return {...state,mode:state.preferences.main,dark:state.preferences.main==='dark'};
}
export function useFeatureAppearance(feature:string,legacy:AppearanceMode='light'){
 const state=useAppearance(),mode=featureMode(state.preferences,feature,legacy);
 const setMode=useCallback((next:AppearanceMode)=>{void appearanceStore.setFeature(feature,next);},[feature]);
 const toggle=useCallback(()=>{void appearanceStore.setFeature(feature,mode==='dark'?'light':'dark');},[feature,mode]);
 return {...state,mode,dark:mode==='dark',setMode,toggle};
}
