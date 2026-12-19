import React,{createContext,useContext} from 'react';
import {Alert} from 'react-native';
import {PaletteQuickMenu} from '../../../shared/featurePalette/PaletteQuickMenu';
import {useFeaturePalette} from '../../../shared/featurePalette/useFeaturePalette';
import {useUnreadSummary} from '../../../shared/inbox/useUnreadSummary';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import {toggleMainAppearance} from '../../../shared/appearance/useAppearance';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import type {QuickMenuAction} from '../../../shared/quickMenu/menuContract';
import {colors as baseColors} from './discovery/PreviewPrimitives';
import {F_INTER} from './homeConstants';

export type GeneralQuickAction=Exclude<QuickMenuAction,'dark'>;
export const GeneralQuickActionContext=createContext<((action:GeneralQuickAction)=>void)|null>(null);

export function GeneralSignatureMenu({close,onAction,testPrefix='general',contextActions}:{close:()=>void;onAction?:(action:GeneralQuickAction)=>void;testPrefix?:string;contextActions?:readonly {label:string;onPress:()=>void}[]}){
 const host=useContext(GeneralQuickActionContext);
 const {colors:c,dark}=useCommerceTheme({},baseColors);
 const palette=useFeaturePalette('marketplace',dark),inbox=useUnreadSummary(dark),reducedMotion=useReducedMotion();
 const dispatch=onAction??host;
 if(!dispatch)return null;
 return <PaletteQuickMenu inline visible close={close} onAction={action=>{
  if(action==='dark'){void toggleMainAppearance().then(ok=>{if(!ok)Alert.alert('Appearance','Could not change appearance. Please try again.');});}
  else dispatch(action);
 }} p={{paper:c.surface,ink:c.ink,teal:c.accent,line:c.line,muted:c.muted,plaque:c.soft,fontFamily:F_INTER}} palette={palette} dark={dark} reducedMotion={reducedMotion} inbox={inbox} testPrefix={testPrefix} regularTypography compact contextActions={contextActions}/>;
}
