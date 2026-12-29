import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import {supabase} from '../../lib/supabase';
import WalletBalance from '../../components/wallet/WalletBalance';
import WalletFundingScreen from '../../screens/Wallet/WalletFundingScreen';
import WalletAddNewCardScreen from '../../screens/Wallet/WalletAddNewCardScreen';
import WalletLifecycleScreen from '../../screens/Wallet/WalletLifecycleScreen';
import {parseCheckoutCards,type SavedCheckoutCard} from './CheckoutFlow';

type Palette={bg:string;tx:string;mu:string;ac:string;inp:string;bd:string};
type Props={renderAccountHeader?:(title:string,refresh:()=>void)=>React.ReactNode;initialPage:'wallet'|'addcard';owner:string;t:Palette;tx:(key:string,fallback:string)=>string;onBack:()=>void};
export default function CheckoutPaymentAccount({renderAccountHeader,initialPage,owner,t,tx,onBack}:Props){
 const [page,setPage]=useState<'wallet'|'addcard'|'funding'|'create'>(initialPage);
 const [ready,setReady]=useState(false),[error,setError]=useState(false),[cards,setCards]=useState<SavedCheckoutCard[]|null>(null),[hasWallet,setHasWallet]=useState(false),[loading,setLoading]=useState(true);
 const epoch=useRef(0),alive=useRef(true);
 const label=(key:string,fallback:string)=>tx('checkout.'+key,fallback);
 const load=useCallback(async()=>{
  const generation=++epoch.current;const current=()=>alive.current&&epoch.current===generation;
  setLoading(true);setError(false);setReady(false);setCards(null);
  try{
   const auth=await supabase.auth.getUser();
   if(!current())return;
   if(auth.error||auth.data.user?.id!==owner)throw Error('Account changed');
   const [wallet,methods]=await Promise.all([supabase.from('wallets').select('id').eq('user_id',owner).maybeSingle(),supabase.rpc('get_my_payment_methods')]);
   const latest=await supabase.auth.getUser();if(!current())return;
   if(latest.error||latest.data.user?.id!==owner)throw Error('Account changed');
   if(wallet.error)throw wallet.error;
   setHasWallet(!!wallet.data?.id);setCards(methods.error?null:parseCheckoutCards(methods.data));setReady(true);
  }catch{if(current())setError(true);}
  finally{if(current())setLoading(false);}
 },[owner]);
 useEffect(()=>{alive.current=true;void load();const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user.id!==owner){epoch.current++;setReady(false);setCards(null);setHasWallet(false);setLoading(false);setError(true);}});return()=>{alive.current=false;epoch.current++;subscription.unsubscribe()}},[load,owner]);
 const backToWallet=()=>{setPage('wallet');void load()};
 const backFromCard=()=>initialPage==='addcard'?onBack():backToWallet();
 const txt=(v:string,size=14,color=t.tx,medium=false)=><Text style={{fontSize:size,color,fontWeight:medium?'500':'400',lineHeight:size*1.45}}>{v}</Text>;
 const button=(v:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} style={{backgroundColor:t.inp,borderRadius:12,padding:14,alignItems:'center',marginTop:12}}>{txt(v,14,t.ac,true)}</Pressable>;
 const glyph=(d:string,color=t.tx,size=19)=><Svg width={size} height={size} viewBox="0 0 24 24" fill="none"><Path d={d} stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
 return <SafeAreaProvider>{ready&&page==='addcard'?<WalletAddNewCardScreen onBack={backFromCard}/>:ready&&page==='funding'?<WalletFundingScreen kind="topup" onBack={backToWallet}/>:ready&&page==='create'?<WalletLifecycleScreen opening onBack={backToWallet} onComplete={backToWallet}/>:<SafeAreaView style={{flex:1,backgroundColor:t.bg}} edges={renderAccountHeader?['bottom']:['top','bottom']}>
  {renderAccountHeader?renderAccountHeader(label('walletPayments','Wallet and payments'),()=>void load()):<>
  <View style={{height:70,flexDirection:'row',alignItems:'center',paddingHorizontal:17,gap:14}}><Pressable accessibilityRole="button" accessibilityLabel={label('back','Back')} onPress={onBack} style={{width:42,height:42,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:t.inp}}>{glyph('M15 5 8 12l7 7')}</Pressable>{txt(label('walletPayments','Wallet and payments'),20,t.tx,true)}</View>
  <View style={{height:20,backgroundColor:t.ac}}/></>}
  <ScrollView contentContainerStyle={{padding:16,paddingBottom:28}}>{loading?<ActivityIndicator color={t.ac}/>:error||!ready?<>{txt(label('paymentLoadError','Could not verify your payment account.'),13,t.mu)}{button(label('retry','Try again'),()=>void load())}</>:<>
   {hasWallet?<><View style={{marginHorizontal:-16}}><WalletBalance/></View><Pressable accessibilityRole="button" onPress={()=>setPage('funding')} style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:12}}>{glyph('M12 5v14 M5 12h14',t.ac,18)}{txt(label('cashIn','Cash in'),14,t.ac,true)}</Pressable></>:<>{txt(label('walletUnavailable','Wallet unavailable'),13,t.mu)}{button(label('createWallet','Create wallet'),()=>setPage('create'))}</>}
   <View style={{marginTop:20,marginBottom:10}}>{txt(label('savedCards','Saved cards'),16,t.tx,true)}</View>
   {cards===null?<>{txt(label('cardsLoadError','Saved cards could not load'),13,t.mu)}{button(label('retryCards','Retry saved cards'),()=>void load())}</>:cards.length===0?<View style={{alignItems:'center',paddingVertical:28,gap:10}}>{glyph('M3 5h18v14H3z M3 10h18 M6 15h4',t.mu,26)}{txt(label('noSavedCards','No saved cards yet'),15,t.tx,true)}<Text style={{color:t.mu,fontSize:13,textAlign:'center'}}>{label('savedCardHint','Saved cards will appear here and can be used at checkout.')}</Text></View>:cards.map(c=><View key={c.id} style={{flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:.5,borderColor:t.bd,paddingVertical:14}}>{glyph('M3 5h18v14H3z M3 10h18 M6 15h4')}<View style={{flex:1}}>{txt(c.brand+' •••• '+c.last4)}{c.expiry_month&&c.expiry_year?txt(label('expires','Expires')+' '+String(c.expiry_month).padStart(2,'0')+'/'+String(c.expiry_year).slice(-2),12,t.mu):null}</View>{c.is_default?txt(label('defaultCard','Default'),11,t.mu):null}</View>)}
   {button('+ '+label('addCard','Add a card'),()=>setPage('addcard'))}
  </>}</ScrollView>
 </SafeAreaView>}</SafeAreaProvider>;
}
