import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {supabase} from '../../../lib/supabase';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';

type Product={product_id:string;store_id:string;name:string;photo_url:string|null;price:number};
type Wish=Product & {id:string;shared:boolean;address_id:string|null};
type Address={id:string;city:string|null;street_address:string;is_default:boolean};
type Gift={id:string;order_code:string;name:string;total:number;status:string;recognition_status:string;can_confirm:boolean;recipient:boolean};
type Quote={quote_id:string;subtotal:number;delivery_fee:number;service_fee:number;total:number;expires_at:string};
type GiftDirection='Received'|'Granted';

export function GoodiesWishlist({personId,viewerId,direction}:{personId:string;viewerId:string;direction?:GiftDirection}){
 const {styles:s,colors,dark}=useCommerceTheme(lightStyles,{ink:'#1E1B3A',muted:'#827783',accent:'#BF008E',background:'#FFFFFF'});
 const {locale,t}=useWantissLanguage();
 const own=personId===viewerId;
 const [wishes,setWishes]=useState<Wish[]>([]);
 const [products,setProducts]=useState<Product[]>([]);
 const [catalogError,setCatalogError]=useState(false);
 const [addresses,setAddresses]=useState<Address[]>([]);
 const [gifts,setGifts]=useState<Gift[]>([]);
 const [addressId,setAddressId]=useState<string>();
 const [search,setSearch]=useState('');
 const [quote,setQuote]=useState<{wish:Wish;amounts:Quote}>();
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [revision,setRevision]=useState(0);
 const action=useRef(false);
 const money=(value:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:'USD'}).format(value);
 const refresh=()=>{
  setLoading(true);
  setRevision(value=>value+1);
 };
 const visibleGifts=direction?gifts.filter(gift=>gift.recipient===(direction==='Received')):gifts;
 useEffect(()=>{
  let active=true;
  void (async()=>{
   try{
    const [items,locations,activity]=await Promise.all([
     direction?null:supabase.rpc('wantiss_read_goodies_wishes',{p_owner:personId}),
     own&&!direction?supabase.from('user_addresses').select('id,city,street_address,is_default').eq('user_id',viewerId).order('is_default',{ascending:false}):null,
     own?supabase.rpc('wantiss_goodies_wish_activity'):null,
    ]);
    if(items?.error||locations?.error||activity?.error)throw items?.error??locations?.error??activity?.error;
    if(!active)return;
    setWishes((items?.data??[]) as Wish[]);
    setGifts((activity?.data??[]) as Gift[]);
    const saved=(locations?.data??[]) as Address[];
    setAddresses(saved);
    setAddressId(previous=>saved.some(address=>address.id===previous)?previous:saved[0]?.id);
   }catch{
    if(active)setError('Could not load this Wishlist.');
   }finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;};
 },[direction,own,personId,revision,viewerId]);
 useEffect(()=>{
  if(!own||direction)return;
  let active=true;
  const timer=setTimeout(()=>{void supabase.rpc('wantiss_goodies_wish_catalog',{p_search:search.trim()}).then(({data,error})=>{
   if(!active)return;
   setCatalogError(!!error);
   setProducts((data??[]) as Product[]);
  });},220);
  return()=>{active=false;clearTimeout(timer);};
 },[direction,own,search,revision]);

 const act=async(work:()=>Promise<void>)=>{
  if(action.current)return;
  action.current=true;setBusy(true);setError('');setNotice('');
  try{await work();}
  catch{setError('Could not update this gift. Try again.');}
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
 const getPrice=(wish:Wish)=>act(async()=>{
  const {data,error}=await supabase.functions.invoke<Quote>('goodies-delivery-quote',{body:{wish_item_id:wish.id}});
  if(error||!data?.quote_id)throw error??new Error('Quote unavailable');
  setQuote({wish,amounts:data});
 });
 const buy=()=>act(async()=>{
  if(!quote||Date.parse(quote.amounts.expires_at)<=Date.now()){
   setQuote(undefined);throw new Error('Quote expired');
  }
  const {data,error}=await supabase.rpc('wantiss_buy_goodies_wish',{p_quote:quote.amounts.quote_id}).maybeSingle();
  if(error||!data)throw error??new Error('Order unavailable');
  setQuote(undefined);setNotice('Gift purchased.');refresh();
 });
 const confirm=(gift:Gift)=>act(async()=>{
  const {error}=await supabase.rpc('wantiss_confirm_goodies_wish_receipt',{p_gift:gift.id});
  if(error)throw error;
  setNotice('Receipt confirmed.');refresh();
 });

 return <View testID="goodies-wishlist" style={s.content}>
  {error?<View style={s.section}><Text accessibilityRole="alert" style={s.copy}>{t(error)}</Text>
   <Pressable accessibilityRole="button" onPress={()=>{setError('');refresh();}} style={s.action}><Text style={s.actionLabel}>{t('Try again')}</Text></Pressable>
  </View>:null}
  {notice?<Text accessibilityLiveRegion="polite" style={s.copy}>{t(notice)}</Text>:null}
  {loading?<ActivityIndicator color={colors.accent}/>:<>
   {quote?<View style={s.section} testID="goodies-wish-quote">
    <Text style={s.heading}>{quote.wish.name}</Text>
    {([['Subtotal',quote.amounts.subtotal],['Delivery fee',quote.amounts.delivery_fee],['Service fee',quote.amounts.service_fee],['Total',quote.amounts.total]] as const).map(([label,amount])=>
     <View key={label} style={s.line}><Text style={s.copy}>{t(label)}</Text><Text style={s.copy}>{money(amount)}</Text></View>)}
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void buy()} style={[s.action,busy&&s.disabled]}><Text style={s.actionLabel}>{t('Buy with Wantiss Wallet')}</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setQuote(undefined);setError('');}} style={s.action}><Text style={s.actionLabel}>{t('Cancel')}</Text></Pressable>
   </View>:null}
   {!direction&&(!wishes.length?<Text style={s.copy}>{t('No visible wishlist items yet.')}</Text>:wishes.map(wish=><View key={wish.id} style={s.line}>
    {wish.photo_url?<Image source={{uri:wish.photo_url}} style={s.photo}/>:null}
    <View style={s.flex}><Text style={s.copy}>{wish.name}</Text><Text style={s.muted}>{money(wish.price)}</Text></View>
    <Pressable accessibilityRole="button" disabled={busy||!!quote} onPress={()=>void (own?shareWish(wish):getPrice(wish))}
     style={[s.action,(busy||quote)&&s.disabled]}><Text style={s.actionLabel}>{t(own?(wish.shared?'Keep private':'Share wish'):'Get gift price')}</Text></Pressable>
   </View>))}
   {own&&!direction?<View style={s.section}>
    <Text style={s.heading}>{t('Add a wish')}</Text>
    <Text style={s.muted}>{t('Choose a saved delivery address. Gift buyers only see the price and order status.')}</Text>
    {addresses.length?addresses.map(address=><Pressable key={address.id} accessibilityRole="radio"
     accessibilityState={{checked:address.id===addressId}} onPress={()=>setAddressId(address.id)} style={s.line}>
     <Text style={s.copy}>{address.street_address}{address.city?', '+address.city:''}</Text>
     <Text style={s.actionLabel}>{address.id===addressId?'✓':''}</Text>
    </Pressable>):<Text style={s.copy}>{t('Add a delivery address in Settings before sharing a wish.')}</Text>}
    <TextInput value={search} onChangeText={setSearch} accessibilityLabel={t('Search Goodies products')} placeholder={t('Search Goodies products')}
     keyboardAppearance={dark?'dark':'light'} placeholderTextColor={colors.muted} style={s.input}/>
    {products.length?products.map(product=><View key={product.product_id+':'+product.store_id} style={s.line}>
     <View style={s.flex}><Text style={s.copy}>{product.name}</Text><Text style={s.muted}>{money(product.price)}</Text></View>
     <Pressable accessibilityRole="button" disabled={!addressId||busy} onPress={()=>{if(addressId)void saveWish(product,addressId,false);}}
      style={[s.action,(!addressId||busy)&&s.disabled]}><Text style={s.actionLabel}>{t('Add to wishlist')}</Text></Pressable>
    </View>):<Text style={s.copy}>{t(catalogError?'Could not load Goodies products.':'No gift-eligible products are available.')}</Text>}
   </View>:null}
   {own&&(visibleGifts.length>0||direction)?<View style={s.section}>
    {!direction?<Text style={s.heading}>{t('Gift activity')}</Text>:null}
    {!visibleGifts.length?<Text style={s.copy}>{t('No gifts yet.')}</Text>:null}
    {visibleGifts.map(gift=><View key={gift.id} style={s.line}>
     <View style={s.flex}><Text style={s.copy}>{gift.name}</Text><Text style={s.muted}>{gift.order_code} · {t(gift.recognition_status==='refunded'?'Refunded':gift.recognition_status==='disputed'?'Disputed':gift.status==='completed'?'Completed':gift.status==='declined'?'Declined':gift.recognition_status==='cancelled'?'Cancelled':'In progress')}</Text></View>
     {gift.can_confirm?<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void confirm(gift)} style={s.action}>
      <Text style={s.actionLabel}>{t('Confirm receipt')}</Text>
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
