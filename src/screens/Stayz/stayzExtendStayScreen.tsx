import React,{useState}from 'react';
import {View}from 'react-native';
import {useNavigation}from '@react-navigation/native';
import {StayzButton}from './stayzButton';
import {StayzCard}from './stayzCard';
import {StayzScreen}from './stayzScreen';
import {StayzErrorView,StayzSkeleton}from './stayzStates';
import {StayzStepper}from './stayzStepper';
import {StayzTxt}from './stayzTxt';
import {StayzPriceBreakdown}from './stayzPriceBreakdown';
import {useStayzAsync}from './stayzUseAsync';
import {canExtend}from './stayzBooking';
import {fmtDateTime}from './stayzDates';
import {RootProps}from './stayzNavigationTypes';
import {useStayzApi}from './stayzApiContext';
import {useStayzHost}from './stayzHostContext';
import {useStayzSettings}from './stayzSettingsContext';
import {useStayzTheme}from './stayzThemeContext';
export const StayzExtendStayScreen=({route}:RootProps<'ExtendStay'>)=>{
 const nav=useNavigation(),api=useStayzApi(),host=useStayzHost(),{money}=useStayzSettings(),{colors}=useStayzTheme();
 const booking=useStayzAsync(()=>api.getBooking(route.params.id),[api,route.params.id]),b=booking.data;
 const wallet=useStayzAsync(()=>api.walletBalance(),[api]);const[units,setUnits]=useState(1),[busy,setBusy]=useState(false),[failure,setFailure]=useState('');
 const available=!!b&&canExtend(b);
 const quote=useStayzAsync(()=>b&&available?api.prepareExtensionQuote(b.id,units):Promise.resolve(null),[api,b?.id,available,units]);
 if(booking.loading)return <StayzScreen title="Extend your stay" titleKey="stayz.ExtendStay.title.2e7dc6054fcf"><StayzSkeleton height={220}/></StayzScreen>;
 if(booking.error||!b)return <StayzScreen title="Extend your stay" titleKey="stayz.ExtendStay.title.2e7dc6054fcf"><StayzErrorView onRetry={booking.reload}/></StayzScreen>;
 const low=!!quote.data&&wallet.data!==null&&wallet.data<quote.data.total;
 const send=async()=>{if(!quote.data||busy)return;setBusy(true);setFailure('');try{await api.requestExtension(b.id,units,quote.data.total,'wallet',quote.data.id);nav.goBack()}catch{setFailure('The request could not be confirmed. Check your booking before trying again.');booking.reload();quote.reload()}finally{setBusy(false)}};
 return <StayzScreen title="Extend your stay" footer={<View style={{gap:8}}>{failure?<StayzTxt color={colors.danger}>{failure}</StayzTxt>:null}{low?<StayzButton title="Top up Wallet" onPress={host.onOpenWallet} cmsKey="stayz.ExtendStay.title.0baea7ea2a2d"/>:<StayzButton title={quote.data?`Request extension · ${money(quote.data.total)}`:'Request extension'} onPress={send} loading={busy} disabled={!available||!quote.data||quote.loading||!!quote.error||wallet.loading||!!wallet.error}/>}</View>} titleKey="stayz.ExtendStay.title.2e7dc6054fcf">
  <StayzTxt v="h2">{b.title}</StayzTxt>
  <StayzTxt sub cmsKey="stayz.ExtendStay.text.2fe80f0a9ba9">Charged to Wallet only if the property approves.</StayzTxt>
  {!available?<StayzTxt>{b.extension?.status==='pending'?'Your extension request is awaiting the property.':'An extension is not available for this booking.'}</StayzTxt>:null}
  <StayzCard><StayzTxt v="h3">Extra {b.mode==='hourly'?'hours':'nights'}</StayzTxt><StayzStepper value={units} min={1} max={b.mode==='hourly'?8:30} onChange={setUnits}/></StayzCard>
  {wallet.error?<StayzErrorView onRetry={wallet.reload}/>:wallet.loading?<StayzSkeleton height={30}/>:<StayzTxt sub>Wallet · {money(wallet.data??0)}</StayzTxt>}
  {quote.loading?<StayzSkeleton height={140}/>:quote.error?<StayzErrorView onRetry={quote.reload}/>:quote.data?<StayzCard><StayzPriceBreakdown quote={quote.data}/><StayzTxt sub>Charged in USD · ${quote.data.total.toFixed(2)}</StayzTxt>{quote.data.newEnd?<StayzTxt>New check-out: {fmtDateTime(quote.data.newEnd,b.timeZone)}</StayzTxt>:null}</StayzCard>:null}
 </StayzScreen>;
};
