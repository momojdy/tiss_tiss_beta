import React,{useEffect,useRef,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import {readGeneralOrderDetails,requestGeneralInvoice,respondGeneralInvoice,setGeneralMerchantNote,type GeneralOrder,type GeneralOrderDetails} from '../lib/generalCommerce';
type Palette={ink:string;muted:string;accent:string;surface:string;line:string};
export function GeneralOrderDetailsPanel({order,merchant,colors}:{order:GeneralOrder;merchant:boolean;colors:Palette}){
 const [open,setOpen]=useState(false),[details,setDetails]=useState<GeneralOrderDetails>(),[body,setBody]=useState(''),[response,setResponse]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;readGeneralOrderDetails(order.id).then(d=>{if(active){setDetails(d);setBody(d.merchant_note??'');setError('');}}).catch(()=>{if(active)setError('Could not load order details.');});return()=>{active=false;};},[open,order.id,order.state,order.payment_state]);
 const run=async(fn:()=>Promise<GeneralOrderDetails>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const d=await fn();setDetails(d);setBody(d.merchant_note??'');}catch{setError('Could not confirm the request. Refresh the order and try again.');}finally{lock.current=false;setBusy(false);}};
 const action=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={{minHeight:44,justifyContent:'center',opacity:disabled?0.5:1}}><Text style={{color:colors.accent,fontSize:14}}>{label}</Text></Pressable>;
 const input={backgroundColor:colors.surface,color:colors.ink,padding:10,borderRadius:8,minHeight:58,borderBottomWidth:.5,borderColor:colors.line};
 if(order.payment_state==='unpaid')return null;
 return <View style={{gap:5}}>{action(open?'Hide note and invoice':'Note and invoice',()=>setOpen(v=>!v))}
  {open?<>{error?<Text accessibilityRole="alert" style={{color:colors.muted}}>{error}</Text>:null}
   {details?<><Text style={{color:colors.ink}}>Merchant note</Text>
    {!merchant&&order.state==='awaiting_acceptance'&&order.payment_state==='paid'?<><TextInput accessibilityLabel="Note for the merchant" placeholder="Add an order note" placeholderTextColor={colors.muted} multiline maxLength={500} value={body} onChangeText={setBody} style={input}/>{action('Save note',()=>void run(()=>setGeneralMerchantNote(order.id,body)),busy||body.trim()===(details.merchant_note??''))}</>:<Text style={{color:colors.muted}}>{details.merchant_note||'No note'}</Text>}
    <Text style={{color:colors.ink}}>Invoice · {details.invoice_state.replaceAll('_',' ')}</Text>
    {details.invoice_response?<Text style={{color:colors.muted}}>{details.invoice_response}</Text>:null}
    {!merchant&&details.invoice_state==='not_requested'&&order.payment_state==='paid'&&['awaiting_acceptance','accepted','shipped','delivered'].includes(order.state)?action('Request invoice',()=>void run(()=>requestGeneralInvoice(order.id)),busy):null}
    {merchant&&details.invoice_state==='requested'&&order.payment_state==='paid'?<><TextInput accessibilityLabel="Invoice response" placeholder="Response to buyer" placeholderTextColor={colors.muted} maxLength={500} multiline value={response} onChangeText={setResponse} style={input}/><View style={{flexDirection:'row',gap:20}}>{action('Acknowledge request',()=>void run(()=>respondGeneralInvoice(order.id,true,response)),busy||response.trim().length<2)}{action('Decline',()=>void run(()=>respondGeneralInvoice(order.id,false,response)),busy||response.trim().length<2)}</View></>:null}
   </>:!error?<Text style={{color:colors.muted}}>Loading…</Text>:null}
  </>:null}</View>;
}
