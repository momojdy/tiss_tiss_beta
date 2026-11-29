import React,{useEffect,useState}from 'react';
import {View}from 'react-native';
import {useNavigation}from '@react-navigation/native';
import {StayzButton}from './stayzButton';
import {StayzCalendar}from './stayzCalendar';
import {StayzCard}from './stayzCard';
import {StayzScreen}from './stayzScreen';
import {StayzErrorView,StayzSkeleton}from './stayzStates';
import {StayzTxt}from './stayzTxt';
import {useStayzAsync}from './stayzUseAsync';
import {combinePropertyTime,fmtDateTime,propertyClock}from './stayzDates';
import {canChange}from './stayzBooking';
import {RootProps}from './stayzNavigationTypes';
import {useStayzApi}from './stayzApiContext';
import {useStayzSettings}from './stayzSettingsContext';
import {useStayzTheme}from './stayzThemeContext';
export const StayzChangeRequestScreen=({route}:RootProps<'ChangeRequest'>)=>{
 const nav=useNavigation(),api=useStayzApi(),{money}=useStayzSettings(),{colors}=useStayzTheme();
 const booking=useStayzAsync(()=>api.getBooking(route.params.id),[api,route.params.id]),b=booking.data;
 const listing=useStayzAsync(()=>b?api.getListing(b.listingId):Promise.resolve(null),[api,b?.listingId]);
 const blocked=useStayzAsync(()=>b?api.getUnavailableDates(b.listingId,b.mode):Promise.resolve([]as string[]),[api,b?.listingId,b?.mode]);
 const[start,setStart]=useState(''),[end,setEnd]=useState(''),[busy,setBusy]=useState(false),[failure,setFailure]=useState('');
 const range=b?.mode==='overnight'||b?.mode==='extended';
 useEffect(()=>{if(b&&!start){setStart(propertyClock(b.start,b.timeZone).date);setEnd(propertyClock(b.end,b.timeZone).date)}},[b,start]);
 let newStart:string|null=null,newEnd:string|null=null;
 try{if(b&&start&&(!range||end>start)){newStart=combinePropertyTime(start,propertyClock(b.start,b.timeZone).time,b.timeZone).toISOString();newEnd=combinePropertyTime(range?end:start,propertyClock(b.end,b.timeZone).time,b.timeZone).toISOString()}}catch{/* Invalid local times cannot obtain a quote. */}
 const unchanged=!!b&&newStart===new Date(b.start).toISOString()&&newEnd===new Date(b.end).toISOString();
 const available=!!b&&canChange(b);
 const quote=useStayzAsync(()=>b&&available&&newStart&&newEnd&&!unchanged?api.prepareChangeQuote(b.id,newStart,newEnd):Promise.resolve(null),[api,b?.id,available,newStart,newEnd,unchanged]);
 if(booking.loading||listing.loading)return <StayzScreen title="Request a change" titleKey="stayz.ChangeRequest.title.dab1cccf0c80"><StayzSkeleton height={220}/></StayzScreen>;
 if(booking.error||listing.error||!b||!listing.data)return <StayzScreen title="Request a change" titleKey="stayz.ChangeRequest.title.dab1cccf0c80"><StayzErrorView onRetry={()=>{booking.reload();listing.reload()}}/></StayzScreen>;
 const difference=Number(quote.data?.difference??0);
 const send=async()=>{if(!quote.data||!newStart||!newEnd||busy)return;setBusy(true);setFailure('');try{await api.requestChange(b.id,newStart,newEnd,difference,quote.data.id);nav.goBack()}catch{setFailure('The request could not be confirmed. Check your booking before trying again.');booking.reload();quote.reload()}finally{setBusy(false)}};
 return <StayzScreen title="Request a change" footer={<View style={{gap:8}}>{failure?<StayzTxt color={colors.danger}>{failure}</StayzTxt>:null}<StayzButton title="Send request" onPress={send} loading={busy} disabled={!available||!quote.data||quote.loading||!!quote.error||unchanged} cmsKey="stayz.ChangeRequest.title.3a69f897298e"/></View>} titleKey="stayz.ChangeRequest.title.dab1cccf0c80">
  <StayzTxt sub cmsKey="stayz.ChangeRequest.text.83424b9a72c6">Subject to availability. Your original booking remains until approval.</StayzTxt>
  {!available?<StayzTxt>{b.change?.status==='pending'?'Your change request is awaiting the property.':'This booking cannot be changed.'}</StayzTxt>:null}
  {blocked.error?<StayzErrorView onRetry={blocked.reload}/>:null}
  <StayzCard><StayzCalendar range={range} start={start} end={range?end:undefined} blocked={(blocked.data??[]).filter(date=>date<propertyClock(b.start,b.timeZone).date||date>=propertyClock(b.end,b.timeZone).date)} minNights={listing.data.minNights} maxNights={listing.data.maxNights} onChange={(first,last)=>{setStart(first);setEnd(last??first)}}/></StayzCard>
  {newStart&&newEnd?<StayzTxt>{fmtDateTime(newStart,b.timeZone)} → {fmtDateTime(newEnd,b.timeZone)}</StayzTxt>:null}
  {quote.loading&&!unchanged?<StayzSkeleton height={70}/>:quote.error?<StayzErrorView onRetry={quote.reload}/>:quote.data?<StayzCard><StayzTxt v="h3">{difference===0?'No price difference':`${difference>0?'Pay':'Receive'} ${money(Math.abs(difference))} on approval`}</StayzTxt><StayzTxt sub>USD {Math.abs(difference).toFixed(2)} · Wallet</StayzTxt></StayzCard>:null}
 </StayzScreen>;
};
