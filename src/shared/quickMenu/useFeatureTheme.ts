import {useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useFeatureAppearance} from '../appearance/useAppearance';
import {isMode,type AppearanceMode} from '../appearance/preferences';
const featureKeys:Record<string,string>={'bidz.gavel.theme':'bidz','habita.v17.theme':'habita','services-theme-v1':'services','rideza.theme':'rideza','konsoliss.theme':'konsoliss','woulib.theme':'woulib'};
/** Legacy explicit choices migrate as fallbacks; never follow phone appearance. */
export function useFeatureTheme(storageKey:string){
 const [legacy,setLegacy]=useState<AppearanceMode>('light');
 const [legacyError,setLegacyError]=useState<string|null>(null);
 useEffect(()=>{
  let active=true;void AsyncStorage.getItem(storageKey).then(value=>{if(active&&isMode(value))setLegacy(value);}).catch(()=>{if(active)setLegacyError('Theme preference could not be loaded.');});
  return()=>{active=false;};
 },[storageKey]);
 const feature=featureKeys[storageKey]??storageKey.split(/[.-]/)[0].toLowerCase();
 const state=useFeatureAppearance(feature,legacy);
 return {...state,error:state.error??legacyError};
}
