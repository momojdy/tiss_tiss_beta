import React,{useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,TextInput,View,type LayoutChangeEvent,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {SavedAddressRow} from '../../../shared/addresses/SavedAddressRow';
import {generalMoney,readGeneralFulfillmentPreview,readGeneralVouchers,type GeneralVoucher,type GeneralVoucherChoices,type GeneralCartItem,type GeneralCartQuote} from '../../../lib/generalCommerce';
import {CartAction,CartAddressSheet,CartButton,CartCheck,CartDisclosure,CartHeader,CartIcon,CartSheet,CartText,cartUI} from './discovery/PreviewCartControls';
import {useCheckoutTheme} from './discovery/PreviewCartCheckoutScreen';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {chosenDemoAddress,type DemoDelivery} from './discovery/previewProductDisclosureModel';
import {useCover,useGeneralCartVariantPhotos} from './GeneralProductPresentation';
import {PreviewImage} from './discovery/PreviewPrimitives';
import {useGeneralFulfillmentPreview,fulfillmentCopy} from './GeneralFulfillmentPreview';

const anchors=['Address','Delivery','Details','Payment'] as const;
type Anchor=typeof anchors[number];
type Method='delivery'|'store_pickup';
type Rail='wallet'|'card';
type Props={
 marketId:string;items:GeneralCartItem[];initialNotes?:Record<string,string>;addonIds?:readonly string[];delivery:DemoDelivery;methods:Record<string,Method>;addressIds:Record<string,string>;
 voucherChoices?:GeneralVoucherChoices;onVoucherChoices?:(value:GeneralVoucherChoices)=>void;quote:GeneralCartQuote|null;busy:boolean;locked:boolean;retryReady:boolean;cardAvailable:boolean;paymentEnabled:boolean;loadFulfillment?:typeof readGeneralFulfillmentPreview;fallbackAddressId?:string;error:string;
 onBack:()=>void;onDelivery:(value:DemoDelivery)=>void;onMerchantAddress:(id:string,value:DemoDelivery)=>void;
 onMethod:(id:string,value:Method)=>void;onQuote:()=>void;onPay:(rail:Rail)=>void;onResume?:()=>void;
};
/** Shares the preview's checkout geometry, but never its illustrative totals, payment rails or orders. */
export function GeneralCheckoutWorkspace(p:Props){
 const {styles:s,colors}=useCheckoutTheme(),{styles:u}=useCommerceTheme(cartUI,{});
 const insets=useSafeAreaInsets(),cover=useCover(p.marketId),variantPhotos=useGeneralCartVariantPhotos(p.marketId,p.items);
 const [anchor,setAnchor]=useState<Anchor>('Address'),[panel,setPanel]=useState<'address'|'amount'|'note'|'vouchers'|null>(null);
 const [notes,setNotes]=useState<Record<string,string>>(()=>p.initialNotes??{});
 const [noteMerchant,setNoteMerchant]=useState<string>(),[noteDraft,setNoteDraft]=useState('');
 const [merchantAddress,setMerchantAddress]=useState<string>(),[rail,setRail]=useState<Rail>('wallet');
 const scroll=useRef<ScrollView>(null),offsets=useRef<Partial<Record<Anchor,number>>>({}),childBack=useRef<(()=>void)|null>(null);
 const address=chosenDemoAddress(p.delivery);
 const merchants=[...new Set(p.items.map(row=>row.business_id))];
 const currencies=[...new Set(p.items.map(row=>row.currency))];
 const subtotal=p.items.reduce((sum,row)=>sum+row.price_minor*row.quantity,0);
 const money=(amount:number)=>currencies.length===1?generalMoney(amount,currencies[0]):'—';
 const quoteMoney=(amount:number)=>p.quote?generalMoney(amount,p.quote.currency):'—';
 const rails=p.paymentEnabled?p.quote?.payment_methods.filter(value=>value==='wallet'||p.cardAvailable)??[]:[];
 const payment=rails.includes(rail)?rail:rails[0];
 const disabled=p.busy||(p.paymentEnabled&&(p.locked||!p.retryReady));
 const close=()=>{childBack.current=null;setPanel(null);setMerchantAddress(undefined);};
 const back=()=>{if(panel){if(childBack.current)childBack.current();else close();return true;}return false;};
 usePreviewOverlayBack(back);
 const goBack=()=>{if(!back())p.onBack();};
 const remember=(name:Anchor,event:LayoutChangeEvent)=>{offsets.current[name]=event.nativeEvent.layout.y;};
 const sync=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  const {contentOffset,layoutMeasurement,contentSize}=event.nativeEvent;let next:Anchor='Address';
  for(const name of anchors)if((offsets.current[name]??Infinity)<=contentOffset.y+28)next=name;
  if(contentSize.height>layoutMeasurement.height&&contentOffset.y+layoutMeasurement.height>=contentSize.height-10)next='Payment';
  setAnchor(next);
 };
 const openAddress=(id?:string)=>{if(disabled)return;setMerchantAddress(id);setPanel('address');};
 const selectedAddress=(id:string)=>p.addressIds[id]??p.delivery.selectedId??p.fallbackAddressId??null;
 const amountRow=(label:string,value:string)=><View style={s.amountRow}><CartText style={u.hint}>{label}</CartText><CartText>{value}</CartText></View>;
 const amounts=<>{amountRow('Merchandise total',p.quote?quoteMoney(p.quote.subtotal_minor+(p.quote.merchant_coupon_minor??0)):money(subtotal))}
  {p.quote?.merchant_coupon_minor?amountRow('Shop vouchers','−'+quoteMoney(p.quote.merchant_coupon_minor)):null}
  {amountRow('Delivery',p.quote?quoteMoney(p.quote.shipping_minor):'Calculated at checkout')}
  {amountRow('Tax',p.quote?quoteMoney(p.quote.tax_minor):'Calculated at checkout')}
  <View style={u.line}/><View style={u.between}><CartText>{p.quote?'Amount payable':'Subtotal'}</CartText><CartText style={u.price}>{p.quote?quoteMoney(p.quote.total_minor):money(subtotal)}</CartText></View></>;
 return <View style={u.screen} testID="general-checkout-screen">
  <View style={u.screen} accessibilityElementsHidden={!!panel} importantForAccessibility={panel?'no-hide-descendants':'auto'}>
   <CartHeader title={p.paymentEnabled?'Confirm order':'Review order'} onBack={goBack}><CartAction label="Details" onPress={()=>setPanel('amount')}/></CartHeader>
   <View style={s.anchors}>{anchors.map(name=><Pressable key={name} accessibilityRole="tab" accessibilityState={{selected:anchor===name}} onPress={()=>{setAnchor(name);scroll.current?.scrollTo({y:offsets.current[name]??0,animated:true});}} style={[s.anchor,anchor===name&&s.anchorActive]}><CartText style={{color:anchor===name?colors.accent:colors.muted,fontSize:13}}>{name}</CartText></Pressable>)}</View>
   <ScrollView ref={scroll} style={s.scroll} contentContainerStyle={s.content} onScroll={sync} scrollEventThrottle={64} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View style={s.block} onLayout={event=>remember('Address',event)}>
     {address?<SavedAddressRow address={address} colors={colors} defaultAddress={address.id===p.delivery.defaultId} onOpen={()=>openAddress()}/>:<Pressable accessibilityRole="button" disabled={disabled} onPress={()=>openAddress()} style={[u.row,s.address]}><CartIcon name="pin" color={colors.accent} size={22}/><CartText style={u.flex}>Choose delivery address</CartText><CartIcon name="next" size={15} color={colors.muted}/></Pressable>}
    </View>
    <View style={s.merchants} onLayout={event=>remember('Delivery',event)}>
     {merchants.map(id=>{
      const rows=p.items.filter(row=>row.business_id===id),method=p.methods[id]??'delivery';
      const rowAddress=p.delivery.addresses.find(row=>row.id===selectedAddress(id));
      const quoted=p.quote?.merchants.find(row=>row.business_id===id);
      return <View key={id} style={s.block}>
       <View style={s.merchantHeading}><CartIcon name="store" color={colors.accent} size={17}/><CartText lines={1} style={u.flex}>{rows[0].merchant_name}</CartText></View>
       {rows.map(row=><View key={row.sku_id} style={s.productRow}>{variantPhotos[row.sku_id]?.url?<PreviewImage source={{uri:variantPhotos[row.sku_id].url!}} style={s.productImage}/>:cover(row.product_id,s.productImage)}<View style={u.flex}><CartText lines={2}>{row.title}</CartText><CartText lines={2} style={u.hint}>{row.sku_name}{p.addonIds?.includes(row.sku_id)?' · Add-on':''}</CartText><View style={u.between}><CartText style={u.price}>{generalMoney(row.price_minor,row.currency)}</CartText><CartText style={u.hint}>×{row.quantity}</CartText></View></View></View>)}
       <View style={u.line}/>
       <CartText>Delivery</CartText>
       <FulfillmentStatus marketId={p.marketId} productId={rows[0].product_id} addressId={selectedAddress(id)}
        method={method} disabled={disabled} load={p.loadFulfillment} onMethod={value=>p.onMethod(id,value)}/>
       {(method==='delivery'||!p.paymentEnabled)?(disabled?<CartText style={u.hint}>{rowAddress?.line??'Choose delivery address'}</CartText>:<CartDisclosure icon="pin" label="Delivery address" detail={rowAddress?.region??'Choose'} onPress={()=>openAddress(id)}/>):null}
       {!p.paymentEnabled?<><Pressable accessibilityRole="button" onPress={()=>{setNoteMerchant(id);setNoteDraft(notes[id]??'');setPanel('note');}} style={u.between}><CartText style={u.accent}>Note to merchant</CartText><CartIcon name="next" size={14} color={colors.accent}/></Pressable>{notes[id]?<CartText style={u.hint}>{notes[id]}</CartText>:null}</>:null}
       {quoted?<View style={[u.between,s.merchantTotal]}><CartText style={u.hint}>Merchant total</CartText><CartText style={u.price}>{quoteMoney(quoted.total_minor)}</CartText></View>:null}
      </View>;
     })}
    </View>
    <View style={s.block} onLayout={event=>remember('Details',event)}>
     <Pressable style={u.between} accessibilityRole="button" disabled={disabled} onPress={()=>setPanel('vouchers')}><CartText>Vouchers</CartText><CartText style={u.accent}>{Object.keys(p.voucherChoices?.merchant??{}).length?Object.keys(p.voucherChoices?.merchant??{}).length+' selected':'Select vouchers'}</CartText><CartIcon name="next" size={14} color={colors.muted}/></Pressable>
     <Pressable style={u.between} accessibilityRole="button" onPress={()=>setPanel('amount')}><CartText>Amount details</CartText><CartIcon name="next" size={14} color={colors.muted}/></Pressable>{amounts}
    </View>
    <View style={s.block} onLayout={event=>remember('Payment',event)}>
     <CartText>Payment method</CartText>
     {!p.paymentEnabled?<>{(['Wantiss Wallet','Other payment methods','Ask a friend to pay'] as const).map((label,index)=><View key={label} style={[s.paymentRow,{opacity:.55}]}><CartIcon name={index===0?'wallet':'card'} color={colors.accent} size={19}/><CartText style={u.flex}>{label}</CartText><CartCheck label={label} checked={false} disabled onPress={()=>{}}/></View>)}<CartText style={u.hint}>Payments are not available yet. You can review items, delivery and pickup without placing an order.</CartText></>:!p.quote?<CartText style={u.hint}>Get the checkout total to see available payment methods.</CartText>:rails.map(value=><View key={value} style={s.paymentRow}><CartIcon name={value==='wallet'?'wallet':'card'} color={colors.accent} size={19}/><CartText style={u.flex}>{value==='wallet'?'Wantiss Wallet':'Credit or debit card'}</CartText><CartCheck label={value==='wallet'?'Wantiss Wallet':'Credit or debit card'} checked={payment===value} disabled={disabled} onPress={()=>setRail(value)}/></View>)}
     {p.quote&&!rails.length?<CartText style={u.hint}>Payment methods are not enabled.</CartText>:null}
     {p.paymentEnabled&&p.onResume?<CartAction label="Resume previous checkout" accent onPress={p.onResume}/>:null}
     {p.error?<CartText style={u.accent}>{p.error}</CartText>:null}
    </View>
   </ScrollView>
   <View style={[s.payBar,{paddingBottom:Math.max(10,insets.bottom)}]}><View style={u.flex}><CartText style={u.hint}>{p.items.length} selected {p.items.length===1?'item':'items'}</CartText><CartText style={[u.price,{fontSize:19}]}>{p.quote?quoteMoney(p.quote.total_minor):money(subtotal)}</CartText></View><CartButton label={!p.paymentEnabled?'Payment unavailable':p.quote?'Pay now':'Get checkout total'} disabled={!p.paymentEnabled||disabled||!p.items.length||p.items.some(row=>!row.available)||!!p.quote&&!payment} onPress={()=>{if(!p.paymentEnabled)return;if(p.quote&&payment)p.onPay(payment);else p.onQuote();}}/></View>
  </View>
  {panel==='address'?<CartAddressSheet delivery={merchantAddress?{...p.delivery,selectedId:selectedAddress(merchantAddress)}:p.delivery} onChange={value=>merchantAddress?p.onMerchantAddress(merchantAddress,value):p.onDelivery(value)} onClose={close} backRef={childBack}/>:null}
  {panel==='note'?<CartSheet title="Note to merchant" onClose={close} footer={<CartButton label="Confirm" onPress={()=>{if(noteMerchant)setNotes(old=>({...old,[noteMerchant]:noteDraft.trim()}));close();}}/>}><CartText style={u.hint}>Saved in this review only. Not sent to the merchant.</CartText><TextInput accessibilityLabel="Note to merchant" multiline maxLength={200} value={noteDraft} onChangeText={setNoteDraft} placeholder="Add a note for the merchant" placeholderTextColor={colors.muted} style={{minHeight:80,borderWidth:1,borderColor:colors.line,color:colors.ink,padding:10,borderRadius:6}}/><CartText style={u.hint}>{noteDraft.length}/200</CartText></CartSheet>:null}
  {panel==='vouchers'?<CartSheet title="Vouchers" onClose={close} footer={<CartButton label="Done" secondary onPress={close}/>}>{p.paymentEnabled&&p.onVoucherChoices?<>{merchants.map(id=>{const rows=p.items.filter(row=>row.business_id===id);return <MerchantVoucherSelection key={id+':'+rows[0].currency} marketId={p.marketId} items={rows} choice={p.voucherChoices?.merchant[id]} disabled={disabled} onChange={code=>{const next={...(p.voucherChoices?.merchant??{})};if(code)next[id]=code;else delete next[id];p.onVoucherChoices?.({merchant:next});}}/>;})}<CartText style={u.hint}>Discounts and availability are confirmed by the server when you get a new checkout total.</CartText></>:<CartText style={u.hint}>Voucher redemption is not available for this order review. No voucher has been applied.</CartText>}</CartSheet>:null}
  {panel==='amount'?<CartSheet title="Amount details" onClose={close} footer={<CartButton label="Done" secondary onPress={close}/>}>{amounts}</CartSheet>:null}
 </View>;
}

function FulfillmentStatus({marketId,productId,addressId,method,disabled,load,onMethod}:{marketId:string;productId:string;addressId:string|null;method:Method;disabled:boolean;load?:typeof readGeneralFulfillmentPreview;onMethod:(value:Method)=>void}){
 const {options,retry}=useGeneralFulfillmentPreview(marketId,productId,addressId,load);
 const available=(value:Method)=>value==='store_pickup'?!!options?.pickup:options?.delivery_state==='available'||options?.delivery_state==='choose_address';
 return <View style={{gap:7}}><CartText>{fulfillmentCopy(options)}</CartText>
 {(['delivery','store_pickup'] as const).map(value=><View key={value} style={{flexDirection:'row',alignItems:'center',gap:8}}>
  <CartCheck label={value==='delivery'?'Delivery':'Store pickup'} checked={method===value&&available(value)} disabled={disabled||!available(value)} onPress={()=>onMethod(value)}/>
  <CartText>{value==='delivery'?'Delivery':'Store pickup'}{available(value)?'':' · unavailable'}</CartText>
 </View>)}
 {options?.pickup?<CartText>Pickup: {options.pickup.address}, {options.pickup.city}, {options.pickup.country}</CartText>:null}
 {options===null?<CartAction label="Retry delivery check" onPress={retry}/>:null}</View>;
}

function MerchantVoucherSelection({marketId,items,choice,disabled,onChange}:{marketId:string;items:GeneralCartItem[];choice?:string;disabled:boolean;onChange:(code?:string)=>void}){
 const {styles:u}=useCommerceTheme(cartUI,{}),first=items[0],currency=first.currency,business=first.business_id;
 const [rows,setRows]=useState<GeneralVoucher[]|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();setRows(null);setError(false);void readGeneralVouchers(marketId,business,currency,controller.signal).then(value=>{if(!controller.signal.aborted)setRows(value);}).catch(()=>{if(!controller.signal.aborted)setError(true);});return()=>controller.abort();},[marketId,business,currency,attempt]);
 const subtotal=items.reduce((sum,row)=>sum+row.price_minor*row.quantity,0);
 return <View style={{gap:8,paddingVertical:6}}><CartText>{first.merchant_name}</CartText>
 {choice?<CartAction label={'Remove '+choice} onPress={()=>onChange(undefined)}/>:null}
 {error?<CartAction label="Could not load vouchers · Retry" onPress={()=>setAttempt(v=>v+1)}/>:rows===null?<CartText style={u.hint}>Loading vouchers…</CartText>:!rows.length?<CartText style={u.hint}>No redeemable shop vouchers.</CartText>:rows.map(v=><Pressable key={v.id} disabled={disabled||subtotal<v.minimum_subtotal_minor} accessibilityRole="radio" accessibilityState={{checked:choice===v.code,disabled:disabled||subtotal<v.minimum_subtotal_minor}} onPress={()=>onChange(choice===v.code?undefined:v.code)} style={u.row}><CartCheck checked={choice===v.code} disabled={disabled||subtotal<v.minimum_subtotal_minor} label={v.code} onPress={()=>onChange(choice===v.code?undefined:v.code)}/><View style={u.flex}><CartText>{v.discount_type==='percent'?v.discount_value/100+'% off':generalMoney(v.discount_value,currency)+' off'} · {v.code}</CartText><CartText style={u.hint}>Minimum {generalMoney(v.minimum_subtotal_minor,currency)}{v.maximum_discount_minor!=null?' · Up to '+generalMoney(v.maximum_discount_minor,currency):''}</CartText></View></Pressable>)}
 </View>;
}
