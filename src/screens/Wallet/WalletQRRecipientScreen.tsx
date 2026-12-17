import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {walletTransactionError} from '../../lib/walletTransactionError';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import React,{useRef,useState} from 'react';
import {ActivityIndicator,Image,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {supabase} from '../../lib/supabase';

type Props={token:string;recipient:any;onBack:()=>void};
function requestId(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.floor(Math.random()*16);return(c==='x'?r:(r&3)|8).toString(16);});}
export default function WalletQRRecipientScreen({token,recipient,onBack}:Props){
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletqrrecipientscreen");

  const {styles:s, dark}=useWalletTheme(lightStyles);
 const [amount,setAmount]=useState('');const [busy,setBusy]=useState(false);const [review,setReview]=useState<{ amount: number; id: string } | null>(null);const [inputError,setInputError]=useState('');const sending=useRef(false);const submitted=useRef(false);const [result,setResult]=useState<{amount:number;reference:string;status:'success'|'duplicate'|'failure';error?:string}|null>(null);
 const name=recipient?.display_name?.trim()||'Wantiss member';
 const walletLastFour = recipient?.wallet_number_last4;
 const recipientIdentity = walletLastFour ? 'Wallet ending in '+walletLastFour : recipient?.wantiss_number ? 'Wantiss ID · '+recipient.wantiss_number : '';
 const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map((v:string)=>v[0]).join('').toUpperCase()||'W';
 const reviewTransfer = () => {
  const value = Number(amount.trim());
  if (!Number.isFinite(value) || value <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
    setInputError('Enter an amount greater than zero with up to two decimal places.');
    return;
  }
  setInputError('');
  submitted.current = false;
  setReview({ amount: value, id: requestId() });
 };
 const send = async () => {
  if (!review || sending.current) return;
  sending.current = true;
  submitted.current = true;
  setBusy(true);
  try {
    const { data, error } = await supabase.rpc('transfer_wallet_by_qr', {
      p_recipient_token: token, p_amount: review.amount, p_request_id: review.id,
    });
    if (error) throw error;
    if (data?.ok !== true) throw new Error('Check your Wallet activity before trying again.');
    setResult({ amount: review.amount, reference: String(data.sender_transaction_id ?? data.request_id ?? ''), status: data.duplicate === true ? 'duplicate' : 'success' });
    setReview(null);
  } catch (error) {
    setResult({ amount: review.amount, reference: '', status: 'failure', error: walletTransactionError(error, 'Check your Wallet activity before trying again.') });
  } finally {
    sending.current = false;
    setBusy(false);
  }
 };
 if(result) return <View style={s.page}><WalletPageHeader title={accountCopy("copy_f6e07d0e678b", "Transfer result")} onBack={onBack} /><View style={s.resultWrap}><View style={[s.resultIcon,(result.status==='duplicate'||result.status==='failure')&&{backgroundColor:result.status==='failure'?'#FFF0F0':'#FFF3DE'}]}><Feather name={result.status==='failure'?'x-circle':result.status==='duplicate'?'info':'check-circle'} size={48} color={result.status==='failure'?'#C04C65':result.status==='duplicate'?'#B77922':'#438C53'}/></View><Text style={s.resultTitle}>{result.status==='failure'?accountCopy("copy_d4ccd75ebf1f", "Transfer could not be confirmed"):result.status==='duplicate'?accountCopy("copy_9898ce964f18", "Transfer already processed"):accountCopy("copy_bccdc18e7b6a", "Transfer successful")}</Text>{result.status!=='failure'?<Text style={s.resultAmount}>${result.amount.toFixed(2)}</Text>:null}<Text style={s.resultSubtitle}>{result.status==='failure'?(result.error||'Please try again.'):result.status==='duplicate'?accountCopy("copy_a90252d3ee32", "This request was already processed. No additional transfer was made."):'Your transfer to '+name+' has been recorded.'}</Text>{result.status!=='failure'?<View style={s.referenceCard}><Text style={s.referenceLabel}>{accountCopy("copy_955e2f3f2b83", "TRANSACTION REFERENCE")}</Text><Text selectable style={s.referenceValue}>{result.reference||'Recorded by Wantiss'}</Text></View>:null}{result.status==='failure'?<Pressable onPress={()=>setResult(null)} style={s.doneButton}><Text style={s.doneText}>{accountCopy("copy_d8b8392e2c54", "Try again")}</Text></Pressable>:null}<Pressable onPress={onBack} style={[s.doneButton,result.status==='failure'&&{backgroundColor:'#EAF4E6',marginTop:9}]}><Text style={[s.doneText,result.status==='failure'&&{color:'#438C53'}]}>{accountCopy("copy_11a6767d5674", "Done")}</Text></Pressable></View></View>;
 if (review) return (
  <View style={s.page}>
    <WalletPageHeader title={accountCopy("copy_4576250d6456", "Review transfer")} onBack={() => {
      if (sending.current) return;
      if (submitted.current) onBack();
      else setReview(null);
    }} />
    <View style={s.content}>
      <Text style={s.title}>{accountCopy("copy_e8bc7982f506", "Send USD $")}{review.amount.toFixed(2)}{" " + accountCopy("copy_663ea1bfffe5", "to") + " "}{name}</Text>
      {recipientIdentity ? <Text style={s.subtitle}>{recipientIdentity}</Text> : null}
      <Pressable accessibilityRole="button" onPress={() => void send()} disabled={busy} style={s.send}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.sendText}>Confirm &amp; send</Text>}
      </Pressable>
    </View>
  </View>
 );
 return <KeyboardAvoidingView style={s.page} behavior={Platform.OS==='ios'?'padding':'height'}>
  <WalletPageHeader title={accountCopy("copy_9f79db2fd96f", "Wallet recipient")} onBack={onBack} />
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <View style={s.hero}><View style={s.icon}><Feather name="credit-card" size={24} color={walletForeground("#438C53",dark)}/></View><Text style={s.eyebrow}>{accountCopy("copy_b17c9d382335", "VERIFIED WANTISS QR")}</Text><Text style={s.title}>{accountCopy("copy_8e6e626f9ce8", "Send money with confidence")}</Text><Text style={s.subtitle}>{accountCopy("copy_f21d81b3c96f", "Check the recipient before confirming a transfer.")}</Text></View>
   <View style={s.recipient}><View style={s.avatar}>{recipient?.avatar_url?<Image source={{uri:recipient.avatar_url}} style={s.avatarImage}/>:<Text style={s.initials}>{initials}</Text>}</View><View style={{flex:1}}><Text style={s.name}>{name}</Text><Text style={s.id}>{recipientIdentity || 'Wantiss wallet'}</Text><View style={s.verified}><Feather name="shield" size={13} color={walletForeground("#438C53",dark)}/><Text style={s.verifiedText}>{accountCopy("copy_dca08d67140c", "QR destination verified")}</Text></View></View><Feather name="check-circle" size={23} color={walletForeground("#438C53",dark)}/></View>
   <View style={s.amountCard}><Text style={s.amountLabel}>{accountCopy("copy_428c2071dcce", "TRANSFER AMOUNT (USD)")}</Text><View style={s.amountRow}><Text style={s.currency}>$</Text><TextInput accessibilityLabel={accountCopy("copy_eecdcb80f6dd", "Transfer amount in USD")} value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" style={s.amount} autoFocus/></View><Text style={s.helper}>{accountCopy("copy_c4e599362b8c", "The transfer will use your existing Wantiss wallet balance.")}</Text></View>
   {inputError ? <Text accessibilityRole="alert" style={s.helper}>{inputError}</Text> : null}
   <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_006398134f29", "Review and send")} onPress={reviewTransfer} disabled={busy} style={[s.send,busy&&{opacity:.6}]}>{busy?<ActivityIndicator color="#FFF"/>:<Feather name="send" size={18} color="#FFF"/>}<Text style={s.sendText}>{busy?accountCopy("copy_42074396a441", "Processing…"):accountCopy("copy_006398134f29", "Review and send")}</Text></Pressable>
  </ScrollView>
 </KeyboardAvoidingView>;
}
const lightStyles = StyleSheet.create({page:{flex:1,backgroundColor:'#F6FAF5'},resultWrap:{flex:1,padding:24,alignItems:'center',justifyContent:'center'},resultIcon:{width:86,height:86,borderRadius:30,backgroundColor:'#EAF4E6',alignItems:'center',justifyContent:'center'},resultTitle:{marginTop:20,fontSize:23,fontWeight: '500',color:'#1A2517',textAlign:'center'},resultAmount:{marginTop:14,fontSize:36,fontWeight: '500',color:'#438C53'},resultSubtitle:{marginTop:8,fontSize:13,lineHeight:19,color:'#62705F',textAlign:'center'},referenceCard:{alignSelf:'stretch',marginTop:24,padding:15,borderRadius:14,backgroundColor:'#FFF',borderWidth:1,borderColor:'#DCE8D7'},referenceLabel:{fontSize:9,fontWeight: '500',letterSpacing:1,color:'#64815F'},referenceValue:{marginTop:7,fontSize:12,fontWeight: '500',color:'#1A2517'},doneButton:{alignSelf:'stretch',marginTop:20,minHeight:48,borderRadius:13,backgroundColor:'#438C53',alignItems:'center',justifyContent:'center'},doneText:{fontSize:14,fontWeight: '500',color:'#FFF'},content:{padding:16,paddingBottom:36,gap:14},hero:{padding:20,borderRadius:22,backgroundColor:'#EFF8EF',borderWidth:1,borderColor:'#C9DFC6',alignItems:'center'},icon:{width:52,height:52,borderRadius:18,backgroundColor:'#FFF',alignItems:'center',justifyContent:'center'},eyebrow:{marginTop:13,fontSize:9,fontWeight: '500',letterSpacing:1.4,color:'#438C53'},title:{marginTop:7,fontSize:21,fontWeight: '500',color:'#1A2517',textAlign:'center'},subtitle:{marginTop:5,fontSize:12,lineHeight:18,color:'#63745E',textAlign:'center'},recipient:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:20,backgroundColor:'#FFF',borderWidth:1,borderColor:'#DCE8D7'},avatar:{width:58,height:58,borderRadius:29,backgroundColor:'#EAF4E6',alignItems:'center',justifyContent:'center',overflow:'hidden'},avatarImage:{width:58,height:58},initials:{fontSize:20,fontWeight: '500',color:'#438C53'},name:{fontSize:16,fontWeight: '500',color:'#1A2517'},id:{fontSize:11,color:'#778371',marginTop:4},verified:{flexDirection:'row',alignItems:'center',gap:4,marginTop:7},verifiedText:{fontSize:10,fontWeight: '500',color:'#438C53'},amountCard:{padding:18,borderRadius:20,backgroundColor:'#FFF',borderWidth:1,borderColor:'#DCE8D7'},amountLabel:{fontSize:10,fontWeight: '500',letterSpacing:1,color:'#7C8977'},amountRow:{flexDirection:'row',alignItems:'center',marginTop:12,borderBottomWidth:1,borderBottomColor:'#DCE8D7',paddingBottom:9},currency:{fontSize:28,fontWeight: '500',color:'#438C53'},amount:{flex:1,fontSize:32,fontWeight: '500',color:'#1A2517',paddingLeft:8},helper:{fontSize:11,lineHeight:16,color:'#7C8977',marginTop:10},notice:{flexDirection:'row',alignItems:'flex-start',gap:9,padding:14,borderRadius:15,backgroundColor:'#EFF8EF'},noticeText:{flex:1,fontSize:11,lineHeight:17,color:'#5D6D58'},send:{minHeight:50,borderRadius:14,backgroundColor:'#438C53',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},sendText:{fontSize:14,fontWeight: '500',color:'#FFF'}});
