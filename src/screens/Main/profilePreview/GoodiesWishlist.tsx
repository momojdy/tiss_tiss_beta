import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {supabase} from '../../../lib/supabase';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {palette} from './profilePrimitives';
import {formatWishPrice,WishDiscoveryCard,WishDiscoveryMasonry,WishPriceBreakdown,WishProductPhoto,WishSummaryActions,WishVisibilityButton} from './WishCards';
import {WishCheckout} from './WishCheckout';

type Product={product_id:string;store_id:string;name:string;photo_url:string|null;price:number};
type Wish=Product & {id:string;shared:boolean;address_id:string|null;expires_at?:string;has_active_gift?:boolean};
type DiscoverWish=Pick<Wish,'id'|'name'|'photo_url'|'price'|'expires_at'> & {owner_name:string};
export type DeliveredGoodiesGift={id:string;order_code:string;recipient:boolean};
type Gift={id:string;order_code:string;name:string;total:number;status:string;recognition_status:string;can_confirm:boolean;recipient:boolean};
type Quote={quote_id:string;subtotal:number;delivery_fee:number;service_fee:number;total:number;expires_at:string};
type GiftDirection='All'|'Received'|'Granted';
export type GiftStatusFilter='All statuses'|'In progress'|'Delivered'|'Closed';

export function GoodiesWishlist({personId,viewerId,direction,statusFilter='All statuses',onDeliveredGifts,addressId,discover=false,onPurchased}:{
 personId:string;viewerId:string;direction?:GiftDirection;statusFilter?:GiftStatusFilter;
 onDeliveredGifts?:(gifts:DeliveredGoodiesGift[])=>void;addressId?:string;discover?:boolean;onPurchased?:()=>void;
}){
  const accountCopy = useManagedAccountCopy("dictionary.account.social.goodieswishlist");

 const {styles:s,colors,dark}=useCommerceTheme(lightStyles,{ink:'#1E1B3A',muted:'#827783',accent:'#BF008E',background:'#FFFFFF'});
 const {locale,t}=useWantissLanguage();
 const c=palette(dark);
 const own=!discover&&personId===viewerId;
 const [wishes,setWishes]=useState<Wish[]>([]);
 const [discovered,setDiscovered]=useState<DiscoverWish[]>([]);
 const [products,setProducts]=useState<Product[]>([]);
 const [catalogError,setCatalogError]=useState(false);
 const [gifts,setGifts]=useState<Gift[]>([]);
 const [search,setSearch]=useState('');
 const [quote,setQuote]=useState<{wish:Pick<Wish,'id'|'name'>;amounts:Quote}>();
 const [checkout,setCheckout]=useState(false);
 const [loading,setLoading]=useState(true);
 const [unavailable,setUnavailable]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [selectedWish,setSelectedWish]=useState<string>();
 const [revision,setRevision]=useState(0);
 const [clock,setClock]=useState(Date.now);
 const action=useRef(false);
 const money=(value:number)=>formatWishPrice(value,locale);
 const refresh=()=>{
  setLoading(true);
  setRevision(value=>value+1);
 };
 const visibleGifts=gifts.filter(gift=>{
  if(direction&&!gift.recipient&&gift.recognition_status==='delivered')return false;
  if(direction&&direction!=='All'&&gift.recipient!==(direction==='Received'))return false;
  if(statusFilter==='All statuses')return true;
  if(gift.recognition_status==='delivered')return statusFilter==='Delivered';
  if(gift.recognition_status==='pending')return statusFilter==='In progress';
  return statusFilter==='Closed';
 });
 useEffect(()=>{
  let active=true;
  void (async()=>{
   try{
    const [items,activity]=await Promise.all([
     discover?supabase.rpc('wantiss_discover_goodies_wishes'):
      direction?null:supabase.rpc('wantiss_read_goodies_wishes',{p_owner:personId}),
     own?supabase.rpc('wantiss_goodies_wish_activity'):null,
    ]);
    const failure=items?.error??activity?.error;
    if(failure){
     if(active&&['PGRST202','42883'].includes(failure.code)){
      setUnavailable(true);
      onDeliveredGifts?.([]);
      return;
     }
     throw failure;
    }
    if(!active)return;
    setClock(Date.now());
    setUnavailable(false);
    if(discover)setDiscovered((items?.data??[]) as DiscoverWish[]);
    else setWishes((items?.data??[]) as Wish[]);
    const history=(activity?.data??[]) as Gift[];
    setGifts(history);
    onDeliveredGifts?.(history.filter(gift=>gift.recognition_status==='delivered'));
   }catch{
    if(active){
     setError(discover?'Could not load public wishes.':direction?'Could not load Gift activity.':'Could not load this Wishlist.');
     onDeliveredGifts?.([]);
    }
   }finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;};
 },[direction,discover,onDeliveredGifts,own,personId,revision,viewerId]);
 useEffect(()=>{
  if(!own||direction)return;
  let active=true;
  const timer=setTimeout(()=>{void supabase.rpc('wantiss_goodies_wish_catalog',{p_search:search.trim()}).then(({data,error})=>{
   if(!active)return;
   setCatalogError(!!error);
   setProducts((data??[]) as Product[]);
  });},220);
  return()=>{active=false;clearTimeout(timer);};
 },[direction,own,search,revision,unavailable]);

 useEffect(()=>{
  if(direction)return;
  const deadlines=[...wishes,...discovered].map(item=>Date.parse(item.expires_at??''));
  if(quote)deadlines.push(Date.parse(quote.amounts.expires_at));
  const next=deadlines.reduce((earliest,deadline)=>deadline>clock?Math.min(earliest,deadline):earliest,Infinity);
  const updateClock=()=>{
   const time=Date.now();
   setClock(time);
   if(quote&&Date.parse(quote.amounts.expires_at)<=time&&!action.current){
    setQuote(undefined);setCheckout(false);setError('The gift quote expired. Grant again to get a new quote.');
   }
  };
  const timer=Number.isFinite(next)?setTimeout(updateClock,Math.max(0,Math.min(next-Date.now(),60_000))):undefined;
  const subscription=AppState.addEventListener('change',state=>{if(state==='active')updateClock();});
  return()=>{clearTimeout(timer);subscription.remove();};
 },[clock,direction,discovered,quote,wishes]);

 const expired=(item:{expires_at?:string})=>Date.parse(item.expires_at??'')<=clock;
 const activeDiscovery=discovered.filter(item=>!expired(item));
 const visibleWishes=own?wishes:wishes.filter(item=>!expired(item));

 const act=async(work:()=>Promise<void>)=>{
  if(action.current)return;
  action.current=true;setBusy(true);setError('');setNotice('');
  try{await work();}
  catch(reason){
   const message=(reason as {message?:string}|null)?.message;
   setError(message==='There is not enough delivery time before the store closes'
    ?'There is not enough delivery time before the store closes.':'Could not update this gift. Try again.');
  }
  finally{action.current=false;setBusy(false);}
 };
 const saveWish=(product:Product,address:string,shared:boolean)=>act(async()=>{
  const {error}=await supabase.rpc('wantiss_save_goodies_wish',{
   p_product:product.product_id,p_store:product.store_id,p_address:address,p_shared:shared,
  });
  if(error)throw error;
  refresh();
 });
 const shareWish=(wish:Wish)=>act(async()=>{
  if(wish.shared){
   const {error}=await supabase.rpc('wantiss_unshare_goodies_wish',{p_wish:wish.id});
   if(error)throw error;
  }else{
   if(!wish.address_id)throw new Error('Address unavailable');
   const {error}=await supabase.rpc('wantiss_save_goodies_wish',{
    p_product:wish.product_id,p_store:wish.store_id,p_address:wish.address_id,p_shared:true,
   });
   if(error)throw error;
  }
  refresh();
 });
 const renewWish=(wish:Wish)=>act(async()=>{
  const {error}=await supabase.rpc('wantiss_renew_goodies_wish',{p_wish:wish.id});
  if(error)throw error;
  refresh();
 });
 const getPrice=(wish:Pick<Wish,'id'|'name'>)=>act(async()=>{
  setSelectedWish(wish.id);
  const {data,error}=await supabase.functions.invoke<Quote>('goodies-delivery-quote',{body:{wish_item_id:wish.id}});
  if(error||!data?.quote_id)throw error??new Error('Quote unavailable');
  setQuote({wish,amounts:data});
 });
 const buy=()=>act(async()=>{
  if(!quote||Date.parse(quote.amounts.expires_at)<=Date.now()){
   setQuote(undefined);setCheckout(false);setError('The gift quote expired. Grant again to get a new quote.');return;
  }
  const {data,error}=await supabase.rpc('wantiss_buy_goodies_wish',{p_quote:quote.amounts.quote_id}).maybeSingle();
  if(error||!data)throw error??new Error('Order unavailable');
  setCheckout(false);setQuote(undefined);setNotice('Gift purchased.');refresh();onPurchased?.();
 });
 const confirm=(gift:Gift)=>act(async()=>{
  const {error}=await supabase.rpc('wantiss_confirm_goodies_wish_receipt',{p_gift:gift.id});
  if(error)throw error;
  setNotice('Receipt confirmed.');refresh();
 });

 if(unavailable)return null;

 const feedback=<>
  {error?<View style={s.section}><Text accessibilityRole="alert" style={s.copy}>{t(error)}</Text>
   <Pressable accessibilityRole="button" onPress={()=>{setError('');setSelectedWish(undefined);refresh();}} style={s.action}><Text style={s.actionLabel}>{accountCopy("copy_d8b8392e2c54", t('Try again'))}</Text></Pressable>
  </View>:null}
  {notice?<Text accessibilityLiveRegion="polite" style={s.copy}>{t(notice)}</Text>:null}
 </>;
 const quotePanel=quote?<View style={s.section} testID="goodies-wish-quote">
    <Text style={s.heading}>{quote.wish.name}</Text>
    <WishPriceBreakdown c={c} subtotal={quote.amounts.subtotal} deliveryFee={quote.amounts.delivery_fee}
     serviceFee={quote.amounts.service_fee} total={quote.amounts.total}/>
    <WishSummaryActions c={c} disabled={busy} onCheckout={()=>{setError('');setCheckout(true);}}
      onCancel={()=>{setQuote(undefined);setError('');}} />
   </View>:null;
 return <View testID={discover?"discover-goodies-wishes":"goodies-wishlist"} style={s.content}>
  {discover?<Text style={s.heading}>{accountCopy("copy_fe935ae399fd", t('Wishes you can grant'))}</Text>:null}
  {checkout&&quote?<WishCheckout c={c} name={quote.wish.name} viewerId={viewerId}
   amounts={{subtotal:quote.amounts.subtotal,deliveryFee:quote.amounts.delivery_fee,serviceFee:quote.amounts.service_fee,total:quote.amounts.total}}
   busy={busy} error={error} onBack={()=>{setError('');setCheckout(false);}} onPay={()=>void buy()}/>:null}
  {(!discover||!selectedWish||!activeDiscovery.some(wish=>wish.id===selectedWish))?feedback:null}
  {loading?<ActivityIndicator color={colors.accent}/>:<>
   {!discover ? quotePanel : activeDiscovery.length>0 ? <WishDiscoveryMasonry items={activeDiscovery} getKey={wish=>wish.id} renderCard={(wish,aspectRatio)=><>
    <WishDiscoveryCard c={c} source={wish.photo_url?{uri:wish.photo_url}:undefined} aspectRatio={aspectRatio}
     title={wish.name} detail={wish.owner_name} price={wish.price}
     action={accountCopy("copy_78b7d0379d5e", t('Grant'))} actionLabel={`${accountCopy("copy_78b7d0379d5e", t('Grant'))} ${wish.name}`} disabled={busy||!!quote} onPress={()=>void getPrice(wish)} />
    {selectedWish===wish.id ? <>{feedback}{quotePanel}</> : null}
   </>}/> : null}
   {discover&&!activeDiscovery.length&&!error?<Text style={s.copy}>{accountCopy("copy_8ac52b78ced7", t('No public wishes yet.'))}</Text>:null}
   {!discover&&!direction&&(!visibleWishes.length?own?null:<Text style={s.copy}>{accountCopy("copy_85b5b883d41d", t('No visible wishlist items yet.'))}</Text>:visibleWishes.map(wish=>{
    const isExpired=expired(wish);
    const minutesLeft=Math.ceil((Date.parse(wish.expires_at??'')-clock)/60_000);
    const status=isExpired?accountCopy("copy_424a2551d356", t('Expired')):t(wish.shared?'Shown':'Hidden');
    const timeLabel=minutesLeft>0&&!wish.has_active_gift?accountCopy("copy_2548469bbeb3", t('{minutes} min left')).replace('{minutes}',String(minutesLeft)):'';
    const canChangeVisibility=own&&!isExpired;
    const visibility=canChangeVisibility?<WishVisibilityButton c={c} title={wish.name} shared={wish.shared} overlay={!!wish.photo_url}
     disabled={busy||loading} onChange={()=>void shareWish(wish)}/>:null;
    return <View key={wish.id} style={s.line}>
     {wish.photo_url?own?<WishProductPhoto c={c} source={{uri:wish.photo_url}} thumbnail>{visibility}</WishProductPhoto>:
      <Image source={{uri:wish.photo_url}} style={s.photo}/>:null}
     <View style={s.flex}>
      <Text style={s.copy}>{wish.name}</Text>
      <Text style={s.muted}>{[money(wish.price),own?status:'',own?timeLabel:''].filter(Boolean).join(' · ')}</Text>
      {own&&isExpired&&!wish.has_active_gift?<Pressable accessibilityRole="button" accessibilityLabel={`${accountCopy("copy_7cfbee3aafa0", t('Add again'))} ${wish.name}`}
       disabled={busy} onPress={()=>void renewWish(wish)} style={[s.action,busy&&s.disabled]}>
        <Text style={s.actionLabel}>{accountCopy("copy_7cfbee3aafa0", t('Add again'))}</Text>
      </Pressable>:null}
      {own&&addressId&&addressId!==wish.address_id?<Pressable accessibilityRole="button" disabled={busy}
       onPress={()=>void saveWish(wish,addressId,wish.shared)} style={[s.action,busy&&s.disabled]}>
        <Text style={s.actionLabel}>{accountCopy("copy_3586f0c00ec5", t('Use wishlist address'))}</Text>
      </Pressable>:null}
     </View>
     {!own?<Pressable accessibilityRole="button" accessibilityLabel={`${accountCopy("copy_78b7d0379d5e", t('Grant'))} ${wish.name}`}
       disabled={busy||!!quote} onPress={()=>void getPrice(wish)}
       style={[s.action,(busy||quote)&&s.disabled]}><Text style={s.actionLabel}>{accountCopy("copy_78b7d0379d5e", t('Grant'))}</Text></Pressable>:
      !wish.photo_url?visibility:null}
    </View>;
   }))}
   {own&&!direction?<View style={s.section}>
    <Text style={s.heading}>{accountCopy("copy_6578b0eca6c0", t('Add a wish'))}</Text>
    <Text style={s.muted}>{t(addressId?'New wishes use the delivery address selected in Wishlist settings.':'Choose a delivery address in Wishlist settings before adding a wish.')}</Text>
    <TextInput value={search} onChangeText={setSearch} accessibilityLabel={accountCopy("copy_b1ad88f2a144", t('Search Goodies products'))} placeholder={accountCopy("copy_b1ad88f2a144", t('Search Goodies products'))}
     keyboardAppearance={dark?'dark':'light'} placeholderTextColor={colors.muted} style={s.input}/>
    {products.length?products.map(product=><View key={product.product_id+':'+product.store_id} style={s.line}>
     <View style={s.flex}><Text style={s.copy}>{product.name}</Text><Text style={s.muted}>{money(product.price)}</Text></View>
     <Pressable accessibilityRole="button" disabled={!addressId||busy} onPress={()=>{if(addressId)void saveWish(product,addressId,false);}}
      style={[s.action,(!addressId||busy)&&s.disabled]}><Text style={s.actionLabel}>{accountCopy("copy_a56ea8c0278d", t('Add to wishlist'))}</Text></Pressable>
    </View>):<Text style={s.copy}>{t(catalogError?'Could not load Goodies products.':'No gift-eligible products are available.')}</Text>}
   </View>:null}
   {own&&visibleGifts.length>0?<View style={s.section}>
    {!direction?<Text style={s.heading}>{accountCopy("copy_c4e35ef0f3a1", t('Gift activity'))}</Text>:null}
    {visibleGifts.map(gift=><View key={gift.id} style={s.line}>
     <View style={s.flex}><Text style={s.copy}>{gift.name}</Text><Text style={s.muted}>{gift.order_code} · {t(gift.recognition_status==='refunded'?'Refunded':gift.recognition_status==='disputed'?'Disputed':gift.status==='completed'?'Completed':gift.status==='declined'?'Declined':gift.recognition_status==='cancelled'?'Cancelled':'In progress')}</Text></View>
     {gift.can_confirm?<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void confirm(gift)} style={s.action}>
      <Text style={s.actionLabel}>{accountCopy("copy_09e707870d34", t('Confirm receipt'))}</Text>
     </Pressable>:null}
    </View>)}
   </View>:null}
  </>}
 </View>;
}

const lightStyles=StyleSheet.create({
 content:{gap:12},
 section:{gap:10,marginTop:12},
 heading:{fontSize:17,fontWeight:'500',color:'#1E1B3A'},
 copy:{fontSize:14,color:'#1E1B3A',flexShrink:1},
 muted:{fontSize:13,color:'#827783'},
 line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10,minHeight:48},
 flex:{flex:1,minWidth:0},
 photo:{width:44,height:44,borderRadius:8,backgroundColor:'#F4EEF2'},
 action:{minHeight:44,justifyContent:'center',paddingHorizontal:8},
 actionLabel:{fontSize:13,color:'#BF008E'},
 input:{minHeight:44,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#F0EDF0',fontSize:14,color:'#1E1B3A'},
 disabled:{opacity:.45},
});
