import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {StripeProvider,useStripe} from '@stripe/stripe-react-native';
import {supabase} from '../../../lib/supabase';
export type CardPaymentProps={parentId:string;publishableKey:string;onClose:()=>void};
export function GeneralCardPayment(p:CardPaymentProps){return <StripeProvider publishableKey={p.publishableKey}><Payment {...p}/></StripeProvider>;}
function Payment({parentId,onClose}:CardPaymentProps){
 const stripe=useStripe(),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pay=async()=>{if(busy)return;setBusy(true);try{
  const {data,error}=await supabase.functions.invoke('wantiss-general-payments',{body:{action:'start',parent_id:parentId}});
  if(error||!data)throw Error('UNAVAILABLE');
  if(data.state==='paid'||data.state==='succeeded'||data.state==='canceled'){onClose();return;}
  if(typeof data.client_secret!=='string')throw Error('UNAVAILABLE');
  const init=await stripe.initPaymentSheet({merchantDisplayName:'Wantiss',paymentIntentClientSecret:data.client_secret});
  if(init.error)throw Error('UNAVAILABLE');
  const result=await stripe.presentPaymentSheet();
  if(result.error){setMessage('Payment was not confirmed. Resume the existing order or close and check its status.');return;}
  // Only the signed provider webhook / service reconciliation may mark an order paid.
  setMessage('Payment submitted. Check your orders for verified confirmation.');onClose();
 }catch{setMessage('Card payment could not be confirmed. Retry this existing order.');}finally{setBusy(false);}};
 return <View style={{padding:10,gap:9,backgroundColor:'#eee',borderRadius:10}}><Text style={{color:'#222'}}>Complete secure card payment for this existing checkout.</Text><Pressable accessibilityRole="button" disabled={busy} onPress={()=>void pay()}><Text style={{color:'#28469E'}}>{busy?'Opening…':'Open payment sheet'}</Text></Pressable><Pressable accessibilityRole="button" disabled={busy} onPress={onClose}><Text style={{color:'#333'}}>Close and check order status</Text></Pressable>{message?<Text style={{color:'#333'}}>{message}</Text>:null}</View>;
}
