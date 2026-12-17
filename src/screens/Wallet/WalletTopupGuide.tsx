import React from 'react';
import {SpotlightGuide,type SpotlightProps,type SpotlightStep,type SpotlightRect} from '../../components/guide/SpotlightGuide';
import {useWalletTheme} from '../../shared/appearance/walletStyles';
export type TopupGuideStep=SpotlightStep;
export type GuideRect=SpotlightRect;
const themeProbe={ink:{color:'#1A2517'},muted:{color:'#5F6B5A'},accent:{color:'#3F6B37'}};
/** Wallet adapter. Other Wantiss features can supply their own colors to SpotlightGuide. */
export function WalletTopupGuide(props:Omit<SpotlightProps,'palette'>){
 const {styles,dark}=useWalletTheme(themeProbe);
 return <SpotlightGuide {...props} palette={{dark,ink:styles.ink.color,muted:styles.muted.color,accent:styles.accent.color,glass:dark?'rgba(41,57,42,0.93)':'rgba(243,249,239,0.94)',edge:dark?'rgba(179,216,162,0.35)':'rgba(128,163,112,0.42)',highlight:dark?'#B4E3A0':'#D1EAC5'}}/>;
}
