import {SavedAddressRow} from '../../../../shared/addresses/SavedAddressRow';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import {cartVoucherChoice} from './previewVoucherModel';
import {cartVoucherGroups} from './previewCheckoutQuote';
import {PreviewVoucherSheet,VoucherEntry} from './PreviewVoucherSheet';
import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View,type LayoutChangeEvent,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFonts} from 'expo-font';
import * as Clipboard from 'expo-clipboard';
import {colors,PreviewImage} from './PreviewPrimitives';
import {CartAction,CartAddressSheet,CartButton,CartCheck,CartChip,CartDisclosure,CartEmpty,CartHeader,CartIcon,CartIconButton,CartSheet,CartText,cartUI as lightCartUI,money} from './PreviewCartControls';
import {CartAmountDetails} from './PreviewCartOverlays';
import {cartImage,cartLineAmounts,cartOptions,cartSelection,groupCartRows,resolveCartRows,type CartLine,type CartRow} from './previewCartModel';
import {cartQuote,merchantDeliveryOptions,type CartDeliveryChoice} from './previewCheckoutQuote';
import {chosenDemoAddress} from './previewProductDisclosureModel';
import {PREVIEW_PRODUCTS,getPreviewProduct} from './previewCatalog';
import {addPreviewCartLine} from './previewState';
import {initialPreviewSelection,type PreviewProduct} from './previewTypes';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import type {HomeDesignPreviewModel} from './useHomeDesignPreview';

const ANCHORS=['Address','Delivery','Details','Payment'] as const;
type Anchor=typeof ANCHORS[number];
type Payment='wallet'|'other'|'friend';
type Invoice={kind:'none'|'personal'|'business';name:string;taxId:string};
const noInvoice=():Invoice=>({kind:'none',name:'',taxId:''});
type Panel={type:'address'|'delivery'|'returns'|'invoice'|'note'|'addons'|'methods'|'amount'|'privacy'|'vouchers';merchant?:string};
type CheckoutRoute={lines:readonly CartLine[];couponIds:readonly string[]};
const flip=(items:readonly string[],id:string)=>items.includes(id)?items.filter(value=>value!==id):[...items,id];
const FRIENDS=['Alex M.','Jamie R.','Morgan L.','Taylor C.','Casey D.','Jordan P.','Riley S.','Sam K.'];

/** WTX-TB-002. A selected-cart snapshot; no changes to the direct purchase sheet.
 * All pricing and fulfillment below are local, illustrative values, never a real quote.
 * Confirmation cannot create an order, charge a wallet or transmit a payment request. */
export function PreviewCartCheckoutScreen({route,model}:{route:CheckoutRoute;model:HomeDesignPreviewModel}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const insets=useSafeAreaInsets();
 const [italicLoaded]=useFonts({Inter_400Regular_Italic:require('@expo-google-fonts/inter/400Regular_Italic/Inter_400Regular_Italic.ttf')});
 const [loading,setLoading]=useState(true);
 const [reduced,setReduced]=useState(false);
 const [panel,setPanel]=useState<Panel|null>(null);
 const [anchor,setAnchor]=useState<Anchor>('Address');
 const currentAnchor=useRef<Anchor>('Address');
 const anchorOffsets=useRef<Partial<Record<Anchor,number>>>({});
 const scroll=useRef<ScrollView>(null);
 const childBack=useRef<(()=>void)|null>(null);
 const [choices,setChoices]=useState<Record<string,CartDeliveryChoice>>({});
 const [notes,setNotes]=useState<Record<string,string>>({});
 const [noteDraft,setNoteDraft]=useState('');
 const [invoices,setInvoices]=useState<Record<string,Invoice>>({});
 const [invoiceDraft,setInvoiceDraft]=useState<Invoice>(noInvoice);
 const [addonIds,setAddonIds]=useState<string[]>([]);
 const [addonDraft,setAddonDraft]=useState<string[]>([]);
 const [addonTab,setAddonTab]=useState<'recommended'|'selected'>('recommended');
 const [candidate,setCandidate]=useState(0);
 const [payment,setPayment]=useState<Payment>('wallet');
 const [otherMethod,setOtherMethod]=useState('');
 const [privacy,setPrivacy]=useState(true);
 const [stage,setStage]=useState<'checkout'|'friend'|'complete'>('checkout');
 const [friendPhone,setFriendPhone]=useState('');
 const [requested,setRequested]=useState<string[]>([]);
 const [shareMode,setShareMode]=useState<'share'|'scan'|null>(null);
 const [friendNotice,setFriendNotice]=useState('');
 const [friendLoading,setFriendLoading]=useState(false);
 const submitGuard=useRef(false);
 const delivery=model.cartAddress;
 const address=chosenDemoAddress(delivery);
 const baseGroups=useMemo(()=>groupCartRows(resolveCartRows(route.lines)),[route.lines]);
 const recommendations=useMemo(()=>{
  const merchants=new Set(baseGroups.map(group=>group.id)), selected=new Set(route.lines.map(line=>line.productId));
  // Existing merchants only: no unseen delivery merchant or automatic additional order.
  return PREVIEW_PRODUCTS.filter(product=>merchants.has(product.sellerId)&&!selected.has(product.id)).slice(0,12);
 },[baseGroups,route.lines]);
 const addonLines=useMemo(()=>recommendations.filter(product=>addonIds.includes(product.id)).flatMap(product=>addPreviewCartLine([],product,initialPreviewSelection(product),'recording')),[recommendations,addonIds]);
 const lines=useMemo(()=>[...route.lines,...addonLines],[route.lines,addonLines]);
 const voucherGroups=useMemo(()=>cartVoucherGroups(lines),[lines]);
 const voucherChoice=cartVoucherChoice(route.couponIds,model.voucherChoice);
 const quote=useMemo(()=>cartQuote(lines,route.couponIds,delivery,choices,model.voucherChoice),[lines,route.couponIds,delivery,choices,model.voucherChoice]);
 const addonTotal=resolveCartRows(addonLines).reduce((sum,row)=>sum+cartLineAmounts(row).net,0);
 const activeMerchant=quote.groups.find(group=>group.id===panel?.merchant);
 const currentRecommendation=recommendations[candidate%Math.max(1,recommendations.length)];
 const allowed=quote.count>0&&quote.validDelivery&&(payment!=='other'||!!otherMethod);
 const invoiceValid=invoiceDraft.kind==='none'||(!!invoiceDraft.name.trim()&&(invoiceDraft.kind!=='business'||!!invoiceDraft.taxId.trim()));
 const phoneValid=/^\+?[\d\s().-]{7,20}$/.test(friendPhone.trim())&&friendPhone.replace(/\D/g,'').length>=7;
 useEffect(()=>{const timer=setTimeout(()=>setLoading(false),350);return()=>clearTimeout(timer);},[]);
 useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(alive)setReduced(value);}).catch(()=>undefined);const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{alive=false;sub.remove();};},[]);
 useEffect(()=>{if(stage!=='friend')return;setFriendLoading(true);const timer=setTimeout(()=>setFriendLoading(false),300);return()=>clearTimeout(timer);},[stage]);
 const closePanel=useCallback(()=>{Keyboard.dismiss();childBack.current=null;setPanel(null);},[]);
 const returnToCheckout=()=>{Keyboard.dismiss();setShareMode(null);setStage('checkout');submitGuard.current=false;};
 const back=()=>{if(panel){if(childBack.current)childBack.current();else closePanel();return true;}if(shareMode){setShareMode(null);return true;}if(stage!=='checkout'){returnToCheckout();return true;}return false;};
 usePreviewOverlayBack(back);
 const goBack=()=>{if(!back())model.pop();};
 const highlight=(value:Anchor)=>{if(currentAnchor.current===value)return;currentAnchor.current=value;setAnchor(value);};
 const rememberOffset=(value:Anchor)=>(event:LayoutChangeEvent)=>{anchorOffsets.current[value]=event.nativeEvent.layout.y;};
 const jump=(value:Anchor)=>{highlight(value);scroll.current?.scrollTo({y:anchorOffsets.current[value]??0,animated:!reduced});};
 const syncAnchor=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  const {contentOffset,layoutMeasurement,contentSize}=event.nativeEvent;
  const y=contentOffset.y;
  let next:Anchor='Address';
  for(const value of ANCHORS){if((anchorOffsets.current[value]??Number.POSITIVE_INFINITY)<=y+28)next=value;}
  if(contentSize.height>layoutMeasurement.height&&y+layoutMeasurement.height>=contentSize.height-10)next='Payment';
  highlight(next);
 };
 const editNote=(id:string)=>{setNoteDraft(notes[id]??'');setPanel({type:'note',merchant:id});};
 const editInvoice=(id:string)=>{setInvoiceDraft({...invoices[id]??noInvoice()});setPanel({type:'invoice',merchant:id});};
 const openAddons=()=>{setAddonDraft([...addonIds]);setAddonTab('recommended');setPanel({type:'addons'});};
 const toggleAddon=(ids:readonly string[],id:string)=>ids.includes(id)?ids.filter(value=>value!==id):ids.length<5?[...ids,id]:[...ids];
 const submit=()=>{
  if(!allowed||loading||submitGuard.current)return;
  submitGuard.current=true;
  Keyboard.dismiss();
  setStage(payment==='friend'?'friend':'complete');
 };
 const amountRow=(label:string,cents:number,savings=false)=><View style={s.amountRow}><CartText style={u.hint}>{label}</CartText><CartText style={savings?u.accent:undefined}>{savings?'−':''}{money(cents)}</CartText></View>;
 const productRow=(row:CartRow)=><Pressable key={row.line.key} accessibilityRole="button" accessibilityLabel={'View '+row.product.title} onPress={()=>model.openProduct(row.product.id,cartSelection(row))} style={s.productRow}>
  <PreviewImage source={cartImage(row)} style={s.productImage}/><View style={u.flex}><CartText lines={2}>{row.product.title}</CartText><CartText style={u.hint} lines={2}>{cartOptions(row)||'Standard'}</CartText>{addonIds.includes(row.product.id)?<CartText style={s.addonTag}>Add-on</CartText>:null}<View style={u.between}><CartText style={u.price}>{money(cartLineAmounts(row).gross-cartLineAmounts(row).merchantSaving)}</CartText><CartText style={u.hint}>×{row.line.quantity}</CartText></View></View>
 </Pressable>;
 const addonRow=(product:PreviewProduct,ids:readonly string[],onToggle:()=>void)=><View key={product.id} style={s.productRow}>
  <Pressable accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={()=>model.openProduct(product.id)}><PreviewImage source={product.images[0]} style={s.productImage}/></Pressable>
  <View style={u.flex}><CartText lines={2}>{product.title}</CartText><CartText style={u.hint}>{product.sellerName}</CartText><CartText style={u.price}>{money(Math.round(product.price*100))}</CartText></View>
  <CartCheck label={'Add '+product.title} checked={ids.includes(product.id)} disabled={!ids.includes(product.id)&&ids.length>=5} onPress={onToggle}/>
 </View>;
 const phoneText=privacy?(address?.contact?.replace(/\d(?=.{4})/g,'•')??''):address?.contact??'';
 const friendRequest=(key:string)=>{if(requested.includes(key))return;setRequested(previous=>[...previous,key]);setFriendNotice('Request prepared. Nothing was sent.');};
 const copySummary=()=>{void Clipboard.setStringAsync('Wantiss · '+quote.count+' items · '+money(quote.payable)).then(()=>setFriendNotice('Amount copied')).catch(()=>setFriendNotice('Could not copy the amount'));};
 return <View style={u.screen} testID="preview-cart-checkout-screen">
  <View style={u.screen} pointerEvents={stage==='checkout'?'auto':'none'} accessibilityElementsHidden={stage!=='checkout'||!!panel} importantForAccessibility={stage!=='checkout'||panel?'no-hide-descendants':'auto'}>
   <CartHeader title="Confirm order" onBack={goBack}><CartAction label="Details" onPress={()=>setPanel({type:'amount'})}/></CartHeader>
   <View style={s.anchors}>{ANCHORS.map(value=><Pressable key={value} testID={'preview-checkout-anchor-'+value.toLowerCase()} accessibilityRole="tab" accessibilityState={{selected:anchor===value,disabled:loading}} disabled={loading} onPress={()=>jump(value)} style={[s.anchor,anchor===value&&s.anchorActive]}><CartText style={{color:anchor===value?colors.accent:colors.muted,fontSize:13}}>{value}</CartText></Pressable>)}</View>
   {loading?<View testID="preview-checkout-loading" accessibilityLabel="Loading order" style={s.loading}>{[0,1,2,3].map(index=><View key={index} style={s.skeletonBlock}><View style={s.skeletonLine}/><View style={u.row}><View style={s.skeletonImage}/><View style={u.flex}><View style={s.skeletonLine}/><View style={[s.skeletonLine,{width:'50%'}]}/><View style={[s.skeletonLine,{width:'35%'}]}/></View></View></View>)}</View>:!quote.count?<CartEmpty title="No selected items" detail="Choose items in your cart." action={model.pop} label="Return to cart"/>:<ScrollView ref={scroll} testID="preview-checkout-scroll" style={s.scroll} contentContainerStyle={s.content} onScroll={syncAnchor} scrollEventThrottle={64} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View onLayout={rememberOffset('Address')} style={s.block}>
     <>{address?<SavedAddressRow address={{...address,contact:phoneText??''}} colors={colors} defaultAddress={address.id===delivery.defaultId}
      testID="preview-checkout-address" onOpen={()=>setPanel({type:'address'})}/>:<Pressable accessibilityRole="button" testID="preview-checkout-address" accessibilityLabel="Choose delivery address" onPress={()=>setPanel({type:'address'})} style={[u.row,s.address]}>
      <CartIcon name="pin" color={colors.accent} size={22}/><CartText style={u.flex}>Choose delivery address</CartText><CartIcon name="next" size={15} color={colors.muted}/>
     </Pressable>}</>
     <VoucherEntry groups={voucherGroups} value={voucherChoice} onPress={()=>setPanel({type:'vouchers'})} testID="preview-checkout-vouchers"/>
    </View>
    <View onLayout={rememberOffset('Delivery')} style={s.merchants}>
     {quote.groups.map(group=><View key={group.id} testID={'preview-checkout-merchant-'+group.id} style={s.block}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Visit '+group.name} onPress={()=>model.openShop(group.id)} style={s.merchantHeading}><CartIcon name="store" color={colors.accent} size={17}/><CartText style={{flex:1}} lines={1}>{group.name}</CartText><CartIcon name="next" size={12} color={colors.muted}/></Pressable>
      {group.rows.map(productRow)}
      <View style={u.line}/>
      {delivery.account?<CartText style={u.hint}>Delivery rates unavailable</CartText>:<><CartDisclosure label="Delivery" icon="truck" detail={group.option?(group.option.pickup?'Collection':group.option.label)+' · '+money(group.shipping):'Choose'} onPress={()=>setPanel({type:'delivery',merchant:group.id})}/>
      <CartText style={[u.hint,{paddingLeft:23,paddingBottom:4}]}>{group.option?.detail??'Choose a delivery option'}</CartText></>}
      <CartDisclosure label="Return benefits" detail="View conditions" onPress={()=>setPanel({type:'returns',merchant:group.id})}/>
      <CartDisclosure label="Invoice" detail={invoices[group.id]?.kind==='business'?'Business':invoices[group.id]?.kind==='personal'?'Personal':'Not requested'} onPress={()=>editInvoice(group.id)}/>
      <Pressable accessibilityRole="button" testID={'preview-checkout-note-'+group.id} accessibilityLabel={notes[group.id]?'Edit note to '+group.name:'Note to merchant '+group.name} onPress={()=>editNote(group.id)} style={s.noteAction}>
       <View style={s.noteLink}><CartIcon name="edit" size={14} color={colors.accent}/><CartText style={u.accent}>Note to merchant</CartText></View>
       {notes[group.id]?<View style={s.noteBackground}><CartText style={[u.accent,s.noteText,italicLoaded?{fontFamily:'Inter_400Regular_Italic',fontStyle:'normal'}:null]}>{notes[group.id]}</CartText></View>:null}
      </Pressable>
      {group.platformSaving>0?amountRow('Multi-item discount',group.platformSaving,true):null}
       {group.coupon>0?amountRow('Shop voucher',group.coupon,true):null}
       {group.wantiss>0?amountRow('Wantiss voucher',group.wantiss,true):null}
      <View style={[u.between,s.merchantTotal]}><CartText style={u.hint}>{group.units} {group.units===1?'unit':'units'} · Merchant total</CartText><CartText style={u.price}>{money(group.payable)}</CartText></View>
     </View>)}
    </View>
    <View onLayout={rememberOffset('Details')} style={s.merchants}>
     {currentRecommendation?<View style={s.block}>
      <View style={{alignItems:'flex-end'}}><CartAction label="Shuffle" icon="shuffle" disabled={recommendations.length<2} onPress={()=>setCandidate(previous=>previous+1)}/></View>
      {addonRow(currentRecommendation,addonIds,()=>setAddonIds(previous=>toggleAddon(previous,currentRecommendation.id)))}
      <CartDisclosure label={'Selected '+addonIds.length+'/5'} detail={money(addonTotal)} onPress={openAddons}/>
     </View>:null}
     <View style={s.block}>
      <Pressable accessibilityRole="button" onPress={()=>setPanel({type:'amount'})} style={u.between}><CartText>Amount details</CartText><CartIcon name="next" size={14} color={colors.muted}/></Pressable>
      {amountRow('Merchandise total',quote.gross)}
      {quote.merchantSaving>0?amountRow('Merchant discounts',quote.merchantSaving,true):null}
      {quote.platformSaving>0?amountRow('Quantity savings',quote.platformSaving,true):null}
      {quote.coupon>0?amountRow('Shop vouchers',quote.coupon,true):null}
       {quote.wantiss>0?amountRow('Wantiss voucher',quote.wantiss,true):null}
      {delivery.account?null:amountRow('Delivery',quote.shipping)}
      <View style={u.line}/>
      <View style={u.between}><CartText>{delivery.account?'Subtotal':'Amount payable'}</CartText><CartText style={u.price}>{money(quote.payable)}</CartText></View>
     </View>
    </View>
    <View onLayout={rememberOffset('Payment')} style={s.block}>
     <CartText>Payment method</CartText>
     <Pressable testID="preview-checkout-payment-wallet" accessibilityRole="radio" accessibilityState={{checked:payment==='wallet'}} onPress={()=>setPayment('wallet')} style={s.paymentRow}><CartIcon name="wallet" size={19} color={colors.accent}/><CartText style={{flex:1}}>Wantiss Wallet</CartText><CartCheck label="Wantiss Wallet" checked={payment==='wallet'} onPress={()=>setPayment('wallet')}/></Pressable>
     <Pressable testID="preview-checkout-payment-other" accessibilityRole="button" onPress={()=>setPanel({type:'methods'})} style={s.paymentRow}><CartIcon name="card" size={19} color={colors.accent}/><View style={u.flex}><CartText>Other payment methods</CartText>{payment==='other'&&otherMethod?<CartText style={u.hint}>{otherMethod}</CartText>:null}</View><CartIcon name="next" size={15} color={colors.muted}/></Pressable>
     <Pressable testID="preview-checkout-payment-friend" accessibilityRole="radio" accessibilityState={{checked:payment==='friend'}} onPress={()=>setPayment('friend')} style={s.paymentRow}><CartIcon name="hug" size={19} color={colors.accent}/><CartText style={{flex:1}}>Ask a friend to pay</CartText><CartCheck label="Ask a friend to pay" checked={payment==='friend'} onPress={()=>setPayment('friend')}/></Pressable>
     <View style={u.line}/>
     <View style={s.paymentRow}><CartIcon name="shield" size={18} color={colors.muted}/><View style={u.flex}><CartText>Protect my phone number</CartText><CartText style={u.hint}>Hide contact details in the order summary</CartText></View><CartCheck label="Protect my phone number" checked={privacy} onPress={()=>setPrivacy(value=>!value)}/><CartIconButton name="info" size={14} label="Phone number privacy" onPress={()=>setPanel({type:'privacy'})}/></View>
    </View>
   </ScrollView>}
   <View style={[s.payBar,{paddingBottom:Math.max(10,insets.bottom)}]}>
    <Pressable accessibilityRole="button" accessibilityLabel="View amount details" disabled={loading||!quote.count} onPress={()=>setPanel({type:'amount'})} style={u.flex}><CartText style={u.hint}>{quote.count} selected {quote.count===1?'item':'items'}{quote.saving>0?' · Saved '+money(quote.saving):''}</CartText><View style={u.row}><CartText style={[u.price,{fontSize:19}]}>{money(quote.payable)}</CartText><CartIcon name="up" size={12} color={colors.accent}/></View></Pressable>
    <CartButton testID="preview-checkout-pay" label={payment==='friend'?'Ask a friend':'Pay now'} disabled={!allowed||loading} onPress={submit}/>
   </View>
  </View>
  {stage==='friend'?<View style={s.stage} testID="preview-cart-pay-for-me"><CartHeader title="Pay for me" onBack={returnToCheckout}/><View style={s.friendAmount}><CartText style={u.hint}>Amount to pay</CartText><CartText style={[u.price,{fontSize:26,lineHeight:34}]}>{money(quote.payable)}</CartText><CartText style={u.hint}>{quote.count} items · {quote.units} units</CartText></View><View style={s.friendPhone}><TextInput accessibilityLabel="Phone number" value={friendPhone} onChangeText={setFriendPhone} maxLength={20} placeholder="Enter a phone number" keyboardType="phone-pad" placeholderTextColor={colors.muted} style={[s.input,u.flex]}/><CartButton label="Request" secondary disabled={!phoneValid||requested.includes('phone:'+friendPhone.trim())} onPress={()=>friendRequest('phone:'+friendPhone.trim())}/></View><CartText style={{paddingHorizontal:14,paddingVertical:8}}>Choose a friend</CartText><ScrollView style={u.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:14}}>
   {friendLoading?FRIENDS.slice(0,4).map(name=><View key={name} style={s.friendRow}><View style={s.avatar}/><View style={u.flex}><View style={s.skeletonLine}/></View></View>):FRIENDS.map((name,index)=><View key={name} style={s.friendRow}><View style={[s.avatar,{backgroundColor:index%2?colors.soft:colors.blush}]}><CartText>{name[0]}</CartText></View><CartText style={{flex:1}}>{name}</CartText><CartButton label={requested.includes(name)?'Prepared':'Ask to pay'} secondary disabled={requested.includes(name)} onPress={()=>friendRequest(name)}/></View>)}
   </ScrollView>{friendNotice?<CartText style={[u.hint,{paddingHorizontal:14,paddingVertical:6}]}>{friendNotice}</CartText>:null}<View style={[s.shareBar,{paddingBottom:Math.max(insets.bottom,12)}]}><CartAction label="Copy amount" icon="share" onPress={copySummary}/><CartAction label="Share" icon="message" onPress={()=>setShareMode('share')}/><CartAction label="Scan in person" icon="qr" onPress={()=>setShareMode('scan')}/></View>
   {shareMode?<CartSheet title={shareMode==='share'?'Share amount':'Scan in person'} onClose={()=>setShareMode(null)} footer={<CartButton label="Done" secondary onPress={()=>setShareMode(null)}/>}>
    <View style={s.friendAmount}><CartIcon name={shareMode==='scan'?'qr':'share'} size={46} color={colors.muted}/><CartText style={u.price}>{money(quote.payable)}</CartText><CartText style={u.hint}>{shareMode==='scan'?'A payment code will be available when payments are connected.':'Copy the amount to share it with a friend.'}</CartText>{shareMode==='share'?<CartButton label="Copy amount" onPress={copySummary}/>:null}</View>
   </CartSheet>:null}
  </View>:null}
  {stage==='complete'?<View style={s.stage}><CartHeader title="Order summary" onBack={returnToCheckout}/><View style={s.complete}><CartIcon name="receipt" size={44} color={colors.accent}/><CartText style={{fontSize:16}}>Order summary</CartText><CartText style={[u.price,{fontSize:23}]}>{money(quote.payable)}</CartText><CartText style={u.hint}>{quote.count} items · {quote.groups.length} merchants</CartText><CartText style={[u.hint,{textAlign:'center'}]}>No order was placed and no payment was taken.</CartText><CartButton label="Return to cart" onPress={model.finishCartCheckout}/><CartAction label="Review order" onPress={returnToCheckout}/></View></View>:null}
  {panel?.type==='address'?<CartAddressSheet delivery={delivery} onChange={model.updateCartAddress} onClose={closePanel} backRef={childBack}/>:null}
  {panel?.type==='vouchers'?<PreviewVoucherSheet groups={voucherGroups} value={voucherChoice} onApply={value=>{model.setVoucherChoice(value);closePanel();}} onClose={closePanel}/>:null}
   {panel?.type==='amount'?<CartAmountDetails quote={quote} checkout onClose={closePanel}/>:null}
  {panel?.type==='delivery'&&activeMerchant?<CartSheet title="Delivery options" height="56%" onClose={closePanel} footer={<CartButton label="Done" onPress={closePanel}/>}>
   <CartText>{activeMerchant.name}</CartText>{merchantDeliveryOptions(activeMerchant,delivery).map(option=><View key={option.id} style={s.optionRow}><CartCheck label={option.label} checked={activeMerchant.option?.id===option.id} disabled={!option.pickup&&!address} onPress={()=>setChoices(previous=>({...previous,[activeMerchant.id]:option.id}))}/><View style={u.flex}><CartText>{option.label}</CartText><CartText style={u.hint}>{option.detail}</CartText></View><CartText style={u.price}>{money(option.cents)}</CartText></View>)}{!address?<CartAction label="Choose delivery address" accent onPress={()=>setPanel({type:'address'})}/>:null}
  </CartSheet>:null}
  {panel?.type==='returns'&&activeMerchant?<CartSheet title="Return benefits" onClose={closePanel} footer={<CartButton label="Done" secondary onPress={closePanel}/>}>
   <CartText>{activeMerchant.name}</CartText><CartText style={u.hint}>Return eligibility depends on the item and merchant’s conditions. Check the return window and requirements with the merchant before paying.</CartText>{activeMerchant.rows.map(row=><View key={row.line.key} style={s.optionRow}><PreviewImage source={cartImage(row)} style={s.smallImage}/><CartText style={{flex:1}} lines={2}>{row.product.title}</CartText><CartAction label="View" onPress={()=>model.openProduct(row.product.id,cartSelection(row))}/></View>)}<CartAction label="Contact merchant" icon="message" accent onPress={()=>{closePanel();model.openShopChat(activeMerchant.id);}}/>
  </CartSheet>:null}
  {panel?.type==='invoice'&&activeMerchant?<CartSheet title="Invoice details" keyboard onClose={closePanel} footer={<CartButton label="Confirm" disabled={!invoiceValid} onPress={()=>{setInvoices(previous=>({...previous,[activeMerchant.id]:{...invoiceDraft,name:invoiceDraft.name.trim(),taxId:invoiceDraft.taxId.trim()}}));closePanel();}}/>}>
   <CartText>{activeMerchant.name}</CartText><View style={s.chips}>{(['none','personal','business'] as const).map(kind=><CartChip key={kind} label={kind==='none'?'No invoice':kind==='personal'?'Personal':'Business'} selected={invoiceDraft.kind===kind} onPress={()=>setInvoiceDraft(previous=>({...previous,kind}))}/>)}</View>
   {invoiceDraft.kind!=='none'?<TextInput accessibilityLabel="Invoice name" placeholder={invoiceDraft.kind==='business'?'Business name':'Full name'} placeholderTextColor={colors.muted} value={invoiceDraft.name} onChangeText={name=>setInvoiceDraft(previous=>({...previous,name}))} maxLength={100} style={s.input}/>:null}
   {invoiceDraft.kind==='business'?<TextInput accessibilityLabel="Tax identification number" placeholder="Tax identification number" placeholderTextColor={colors.muted} value={invoiceDraft.taxId} onChangeText={taxId=>setInvoiceDraft(previous=>({...previous,taxId}))} maxLength={40} style={s.input}/>:null}
  </CartSheet>:null}
  {panel?.type==='note'&&activeMerchant?<CartSheet title="Note to merchant" keyboard onClose={closePanel} testID="preview-checkout-note-editor" footer={<CartButton testID="preview-checkout-note-confirm" label="Confirm" onPress={()=>{setNotes(previous=>({...previous,[activeMerchant.id]:noteDraft.trim()}));closePanel();}}/>}>
   <CartText style={u.hint}>{activeMerchant.name}</CartText><View style={s.noteWarning}><CartIcon name="info" size={14} color={colors.muted}/><CartText style={[u.hint,{flex:1}]}>Requests outside your order aren’t guaranteed, but the merchant will do their best to accommodate them.</CartText></View>
   <TextInput accessibilityLabel="Note to merchant" placeholder="Add a note for the merchant" placeholderTextColor={colors.muted} value={noteDraft} onChangeText={setNoteDraft} multiline maxLength={200} style={[s.input,s.noteInput]}/><CartText style={[u.hint,{textAlign:'right'}]}>{noteDraft.length}/200</CartText>
  </CartSheet>:null}
  {panel?.type==='addons'?<CartSheet title="Select products" height="86%" onClose={closePanel} toolbar={<View style={s.addonTabs}>{(['recommended','selected'] as const).map(tab=><CartChip key={tab} label={tab==='recommended'?'Recommended':'Selected products'} selected={addonTab===tab} onPress={()=>setAddonTab(tab)}/>)}</View>} footer={<CartButton label={'Confirm ('+addonDraft.length+'/5)'} onPress={()=>{setAddonIds([...addonDraft]);closePanel();}}/>}>
   {recommendations.filter(product=>addonTab==='recommended'||addonDraft.includes(product.id)).map(product=>addonRow(product,addonDraft,()=>setAddonDraft(previous=>toggleAddon(previous,product.id))))}
   {addonTab==='selected'&&!addonDraft.length?<CartEmpty title="No products selected"/>:null}
  </CartSheet>:null}
  {panel?.type==='methods'?<CartSheet title="Payment methods" onClose={closePanel}>{['Credit or debit card','Other eligible methods'].map(method=><CartDisclosure key={method} label={method} detail={otherMethod===method&&payment==='other'?'Selected':undefined} onPress={()=>{setOtherMethod(method);setPayment('other');closePanel();}}/>)}</CartSheet>:null}
  {panel?.type==='privacy'?<CartSheet title="Phone number privacy" onClose={closePanel} footer={<CartButton label="Done" secondary onPress={closePanel}/>}><CartText style={u.hint}>Your order summary can hide part of your contact number. This setting changes how it is displayed here, not how a carrier receives delivery information.</CartText><View style={u.row}><CartCheck label="Hide phone number" checked={privacy} onPress={()=>setPrivacy(value=>!value)}/><CartText>Hide contact number</CartText></View></CartSheet>:null}
 </View>;
}

export const useCheckoutTheme=()=>useCommerceTheme(s,colors);
const useTheme=useCheckoutTheme;
const s=StyleSheet.create({
 anchors:{flexDirection:'row',alignItems:'center',paddingHorizontal:14,borderBottomWidth:0.5,borderBottomColor:colors.line},
 anchor:{flex:1,alignItems:'center',justifyContent:'center',minHeight:39,borderBottomWidth:1,borderBottomColor:'transparent'},anchorActive:{borderBottomColor:colors.accent},
 scroll:{flex:1,backgroundColor:'#F8F5F7'},content:{paddingHorizontal:9,paddingTop:7,paddingBottom:15,gap:8},block:{backgroundColor:colors.surface,borderRadius:6,paddingHorizontal:12,paddingVertical:9,gap:4},merchants:{gap:8},
 address:{minHeight:60,paddingVertical:5},couponBanner:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.blush,borderRadius:5,padding:7},
 merchantHeading:{flexDirection:'row',alignItems:'center',gap:6,minHeight:33},productRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:7},productImage:{width:68,height:68,borderRadius:5},smallImage:{width:44,height:44,borderRadius:5},
 noteAction:{alignItems:'flex-end',paddingVertical:5,gap:4},noteLink:{flexDirection:'row',alignItems:'center',gap:5,minHeight:28},noteBackground:{alignSelf:'stretch',backgroundColor:colors.blush,borderRadius:5,paddingHorizontal:8,paddingVertical:5},noteText:{textAlign:'right',fontStyle:'italic',fontWeight:'400'},
 noteWarning:{flexDirection:'row',alignItems:'flex-start',gap:6,backgroundColor:colors.soft,borderRadius:5,padding:8},noteInput:{minHeight:85,textAlignVertical:'top',paddingTop:9},merchantTotal:{minHeight:36,borderTopWidth:0.5,borderTopColor:colors.line},addonTag:{fontSize:10,color:colors.accent},amountRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:27,gap:8},
 paymentRow:{flexDirection:'row',alignItems:'center',minHeight:43,gap:8},payBar:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'rgba(255,255,255,0.97)',paddingHorizontal:14,paddingTop:8,borderTopWidth:0.5,borderTopColor:colors.line},
 loading:{flex:1,padding:10,gap:9,backgroundColor:'#F8F5F7'},skeletonBlock:{backgroundColor:colors.surface,borderRadius:6,padding:13,gap:7},skeletonLine:{height:10,width:'85%',backgroundColor:colors.soft,borderRadius:3,marginVertical:5},skeletonImage:{width:66,height:66,backgroundColor:colors.soft,borderRadius:5},
 stage:{...StyleSheet.absoluteFill,backgroundColor:colors.surface,zIndex:10},friendAmount:{alignItems:'center',paddingHorizontal:18,paddingVertical:14,gap:6},friendPhone:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:14},friendRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:57,borderBottomWidth:0.5,borderBottomColor:colors.line},avatar:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:colors.blush},
 shareBar:{flexDirection:'row',justifyContent:'space-around',gap:6,paddingHorizontal:10,paddingTop:7,borderTopWidth:0.5,borderTopColor:colors.line},complete:{flex:1,justifyContent:'center',alignItems:'center',gap:12,paddingHorizontal:24},
 optionRow:{flexDirection:'row',alignItems:'center',gap:7,minHeight:48,borderBottomWidth:0.5,borderBottomColor:colors.line},input:{minHeight:43,paddingHorizontal:10,paddingVertical:8,borderRadius:5,backgroundColor:colors.soft,color:colors.ink,fontFamily:'Inter_400Regular',fontSize:13},chips:{flexDirection:'row',flexWrap:'wrap',gap:6},addonTabs:{flexDirection:'row',gap:8,paddingHorizontal:14,paddingBottom:8}
});
