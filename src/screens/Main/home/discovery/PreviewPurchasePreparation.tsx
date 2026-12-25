import {useGeneralQuantityPreview} from '../../../../lib/useGeneralQuantityPreview';
import {GeneralQuantityPricingStrip} from '../GeneralQuantityPricingStrip';
import {generalQuantityCopy,generalQuantityMinimum,generalQuantityUnitPrice,generalQuantityScopeCount,generalQuantityShortfalls,type GeneralQuantityTier,type GeneralQuantityScope} from '../../../../lib/generalQuantityPricing';
import {addGeneralSelection,canAddGeneralSelection,generalReviewSubtotal,type GeneralPreparedReview,type GeneralReviewAddon} from '../../../../lib/generalPurchaseReview';
import {CartAddressSheet} from './PreviewCartControls';
import {SavedAddressRow} from '../../../../shared/addresses/SavedAddressRow';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import {productVoucherQuote,productVoucherGroup,copyVoucherChoice,type PreviewVoucherChoice} from './previewVoucherModel';
import {VoucherEntry,VoucherChoices} from './PreviewVoucherSheet';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useFonts} from 'expo-font';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PreviewAddressEditor} from './PreviewAddressEditor';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import {PreviewChatQuickMenu, type ChatQuickMenuPage} from './PreviewChatQuickMenu';
import type {QuickMenuAction} from '../../../../shared/quickMenu/menuContract';
import {QUICK_MENU_DOT_SIZES} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import {PreviewImage, colors} from './PreviewPrimitives';
import {PREVIEW_PRODUCTS} from './previewCatalog';
import {chosenDemoAddress, demoShipping, saveDemoAddress, setDemoDefault, selectDemoAddress,
  visibleDemoAddresses, chosenDemoPickup, demoPickupPoints, selectDemoPickup, canConfirmDemoDelivery, type DemoAddress, type DemoDelivery} from './previewProductDisclosureModel';
import {formatShoppingPrice,formatPreviewPrice, getPreviewVisualRailOption, type PreviewProduct, type PreviewSelection} from './previewTypes';
import {normalizePreviewSelection, previewPurchaseUnitCents, previewCartKey, addPreviewPurchaseSelection, canAddPreviewPurchaseSelection, activePreviewPurchaseSelections} from './previewState';

type IconName='back'|'close'|'next'|'pin'|'edit'|'plus'|'minus'|'check'|'list'|'grid'|'expand'|'share'|'qr'|'wallet'|'paymentCard'|'hug'|'info'|'shuffle'|'home'|'cart'|'saved'|'message';
const paths:Record<IconName,string>={
 back:'M19 12H5m7-7-7 7 7 7',close:'M6 6l12 12M18 6 6 18',next:'m9 5 7 7-7 7',
 pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
 edit:'m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 check:'m5 12 5 5 9-10',list:'M4 5h4v4H4zM4 15h4v4H4zM12 7h8M12 17h8',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 share:'M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9',qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-7z',
 wallet:'M4 5h15v4H4a2 2 0 0 1 0-4Zm-2 2v12a2 2 0 0 0 2 2h17V9H4m17 4h-6v4h6',
 paymentCard:'M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5ZM2 10h20M6 15h4m4 0h2',
 // Two friends embracing: separate heads, curved shoulders and overlapping arms.
 hug:'M7.6 8.8a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM16.4 8.8a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM3 20v-4.6c0-3 2-5.2 4.7-5.2 1.7 0 3 .8 4.1 2.1l2.8 3.1a1.8 1.8 0 0 0 2.7-2.3l-1.4-1.6M21 20v-4.6c0-3-2-5.2-4.7-5.2-1.2 0-2.4.5-3.3 1.2M6.8 14l2.5 2.7a2.4 2.4 0 0 0 3.3.2l1.2-1M6.8 20v-3.3M17.2 20v-3.7',
 info:'M12 11v6m0-10v1M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
 shuffle:'M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c4 0 6-12 10-12h5m-4-4 4 4-4 4',
 home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',cart:'M2 4h3l3 11h12l2-8H6m3 12h.1m9 0h.1',
 saved:'M6 3h12v18l-6-4-6 4Z',message:'M3 4h18v13H9l-6 4z'
};
function Icon({name,size=18,color}:{name:IconName;size?:number;color?:string}){
 const {colors}=useTheme();color=color??colors.ink;
 return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d={paths[name]}/></Svg>;
}
function Check({selected}:{selected:boolean}){
 const {styles:s}=useTheme();
 return <View style={[s.check,selected&&s.checked]}>{selected?<Icon name="check" color="#fff" size={13}/>:null}</View>;
}
function Copy({children,style,numberOfLines}:{children:React.ReactNode;style?:any;numberOfLines?:number}){
 const {styles:s}=useTheme();
 return <Text numberOfLines={numberOfLines} style={[s.copy,style]}>{children}</Text>;
}
function Button({label,onPress,testID,disabled=false}:{label:string;onPress:()=>void;testID?:string;disabled?:boolean}){
 const {styles:s}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.primary,pressed&&s.pressed,disabled&&s.disabled]}><Copy style={s.primaryText}>{label}</Copy></Pressable>;
}
const ADDON_LIMIT=10;
const sampleAddonPrices=[288,488,388,680,780,980,1280,1480,1680,1880,2180,2480];
const friendNames=['Alex M.','Jamie R.','Morgan L.','Taylor C.','Casey D.','Jordan P.','Riley S.','Sam K.'];
type Page='main'|'addresses'|'editor'|'remarks'|'addons'|'image'|'methods'|'friend'|'menu'|'share'|'complete'|'vouchers';
type Payment='wallet'|'other'|'friend';
type CataloguePreparation={
 marketId?:string;
 quantityPriceTiers?:readonly GeneralQuantityTier[];
 quantityScope?:GeneralQuantityScope;
 quantityMinimum?:number;
 quantityLocale?:string;
 variants:readonly {id:string;name:string;priceMinor:number;regularMinor:number;stock:number;available:boolean;photoIndex?:number;sharedStock?:boolean}[];
 renderOptions?:(selection:PreviewSelection,onChange:(value:PreviewSelection)=>void)=>React.ReactNode;
 purchaseReview?:boolean;
 checkoutAvailable?:boolean;
 save?:(selection:PreviewSelection,review?:GeneralPreparedReview)=>Promise<void>;
 addons?:readonly GeneralReviewAddon[];addonsLoading?:boolean;addonsError?:boolean;retryAddons?:()=>void;
 delivery?:string;
 editing?:boolean;
};

type Props={
 catalogue?:CataloguePreparation;
 product:PreviewProduct;selection:PreviewSelection;delivery:DemoDelivery;
 onDelivery:(value:DemoDelivery)=>void;onBack:()=>void;onContinue:(selection:PreviewSelection)=>void;
 intent?:'cart'|'buy';onDraft?:(selection:PreviewSelection)=>void;
  voucherChoice:PreviewVoucherChoice;onVoucherChoice:(value:PreviewVoucherChoice)=>void;
 shortcuts?:{home:()=>void;cart:()=>void;saved:()=>void;message:()=>void};
};
/** WTX-TB-001: a contextual, local-only purchase preview. No payment or messaging APIs. */
export function PreviewPurchasePreparation({product,catalogue,selection,delivery,onDelivery,onBack,onContinue,intent='buy',onDraft,shortcuts,voucherChoice,onVoucherChoice}:Props){
 const {styles:s,colors}=useTheme();
 const insets=useSafeAreaInsets();
 // A real italic face is needed: the named regular Inter font may not synthesize italics on native.
 const [noteFontLoaded]=useFonts({Inter_400Regular_Italic:require('@expo-google-fonts/inter/400Regular_Italic/Inter_400Regular_Italic.ttf')});
 const cartOnly=intent==='cart';
 const normalize=(value:PreviewSelection)=>{
  const result=normalizePreviewSelection(product,value);
  return catalogue?{...value,mediaIndex:Math.max(0,Math.trunc(value.mediaIndex||0)),quantity:Math.max(1,Math.min(10000,Math.trunc(Number.isFinite(value.quantity)?value.quantity:1)))}:result;
 };
 const [selected,setSelected]=useState(()=>normalize(selection));
 const [previewDraft,setDraft]=useState(delivery);
 const draft=delivery.account?delivery:previewDraft;
 const addressBack=useRef<(()=>void)|null>(null);
 const [page,setPage]=useState<Page>('main');
  const [voucherDraft,setVoucherDraft]=useState(()=>copyVoucherChoice(voucherChoice));
 const [edited,setEdited]=useState<DemoAddress|null>(null);
 const [makeDefault,setMakeDefault]=useState(false);
 const [note,setNote]=useState('');
 const [noteDraft,setNoteDraft]=useState('');
 const [list,setList]=useState(false);
 const [imageIndex,setImageIndex]=useState(0);
 const [payment,setPayment]=useState<Payment>('wallet');
 const [otherMethod,setOtherMethod]=useState<string|null>(null);
 const [addonIds,setAddonIds]=useState<string[]>([]);
 const [addonDraft,setAddonDraft]=useState<string[]>([]);
 const [addonTab,setAddonTab]=useState<'selected'|'recommended'>('recommended');
 const [candidate,setCandidate]=useState(0);
 const [loading,setLoading]=useState(false);
 const [quoting,setQuoting]=useState(false);
 const [recipientLoading,setRecipientLoading]=useState(true);
 const [phone,setPhone]=useState('');
 const [requested,setRequested]=useState<string[]>([]);
 const [shareKind,setShareKind]=useState('');
 const [notice,setNotice]=useState('');
 const [saving,setSaving]=useState(false);
 const [quickMenuPage,setQuickMenuPage]=useState<ChatQuickMenuPage>('menu');
 const [reducedMotion,setReducedMotion]=useState(false);
 useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReducedMotion(value);}).catch(()=>undefined);const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);return()=>{active=false;sub.remove();};},[]);
 const isFriend=page==='friend'||page==='menu'||page==='share';
 const [multi,setMulti]=useState(false);
 const [extraSelections,setExtraSelections]=useState<PreviewSelection[]>([]);
 const selectedRef=useRef(selected);selectedRef.current=selected;
 const commitGuard=useRef(false);
 const selectedAddress=chosenDemoAddress(draft);
 const selectedPickup=chosenDemoPickup(draft,product);
 const shipping=selectedPickup?{fee:selectedPickup.fee,days:selectedPickup.ready}:demoShipping(draft.account?null:selectedAddress);
 const validDelivery=canConfirmDemoDelivery(draft,product);
 const valid=!!edited?.name.trim()&&!!edited.region.trim()&&!!edited.line.trim();
 const visual=catalogue?(product.options[0]?.values.length>1&&product.images.length?product.options[0]:undefined):getPreviewVisualRailOption(product);
 const recommendations=useMemo(()=>catalogue?(catalogue.addons??[]).map(row=>({product:row.product,cents:row.item.price_minor})):PREVIEW_PRODUCTS.filter(row=>row.id!==product.id).filter((row,index,rows)=>rows.findIndex(item=>item.sellerId===row.sellerId)===index).slice(0,12).map((row,index)=>({product:row,cents:sampleAddonPrices[index]})),[catalogue,product.id]);
 const current=recommendations[candidate%Math.max(1,recommendations.length)];
 const addCents=(ids:readonly string[])=>recommendations.reduce((total,row)=>total+(ids.includes(row.product.id)?row.cents:0),0);
 // Shared sample quote: cart and the purchase sheet use the same SKU price.
 // The 5% quantity estimate and dimension surcharge are not real offers.
 const allSelections=activePreviewPurchaseSelections(selected,extraSelections,multi);
  const canAddVariant=catalogue?canAddGeneralSelection(extraSelections,selected,catalogue.variants):canAddPreviewPurchaseSelection(extraSelections,product,selected);
  const quantity=allSelections.reduce((sum,row)=>sum+row.quantity,0);
  const voucherGroups=[productVoucherGroup(product,allSelections)];
  const voucherQuote=productVoucherQuote(product,allSelections,voucherChoice);
  const liveVariant=catalogue?.variants.find(variant=>variant.id===selected.options.sku);
  const downloadedTiers=catalogue?.quantityPriceTiers??[],downloadedMinimum=generalQuantityMinimum(downloadedTiers,catalogue?.quantityMinimum);
  const liveQuote=useGeneralQuantityPreview(catalogue?.marketId,product.id,allSelections,!!catalogue&&(downloadedTiers.length>0||downloadedMinimum>1));
  const tiers=liveQuote.quote?.quantity_price_tiers??downloadedTiers,scope=liveQuote.quote?.quantity_price_scope??catalogue?.quantityScope??'product',quantityCopy=generalQuantityCopy(catalogue?.quantityLocale,scope),minimum=liveQuote.quote?.quantity_minimum_order??downloadedMinimum;
  const quoteReady=!liveQuote.required||!!liveQuote.quote;
  const qualificationQuantity=generalQuantityScopeCount(allSelections,scope,liveVariant?.id),shortfalls=generalQuantityShortfalls(allSelections,minimum,scope);
  const before=catalogue?(liveQuote.quote?.regular_subtotal_minor??generalReviewSubtotal(allSelections,catalogue.variants,'regularMinor')):voucherQuote.before;
  const itemsCents=catalogue?(liveQuote.quote?.subtotal_minor??generalReviewSubtotal(allSelections,catalogue.variants,'priceMinor',tiers,scope)):voucherQuote.estimate;
  const maxQuantity=catalogue?Math.max(1,Math.min(10000,liveVariant?.stock??0)):99;
  const canSave=!!catalogue&&quoteReady&&(cartOnly||shortfalls.length===0&&liveQuote.quote?.minimum_quantity_met!==false)&&allSelections.length>0&&allSelections.every(row=>canAddGeneralSelection([],row,catalogue.variants));
  const checkoutUnavailable=!!catalogue?.purchaseReview&&!catalogue.checkoutAvailable;
 const totalCents=itemsCents+(cartOnly?0:(catalogue?0:Math.round(shipping.fee*100))+addCents(addonIds));
 const money=(cents:number)=>catalogue?formatShoppingPrice(product,cents/100):formatPreviewPrice(cents/100);
 useEffect(()=>{if(!quoting)return;const timer=setTimeout(()=>setQuoting(false),220);return()=>clearTimeout(timer);},[selected,extraSelections,addonIds,draft,quoting]);
 useEffect(()=>{if(page!=='addons')return;setLoading(true);const timer=setTimeout(()=>setLoading(false),260);return()=>clearTimeout(timer);},[page]);
 useEffect(()=>{if(!isFriend)return;setRecipientLoading(true);const timer=setTimeout(()=>setRecipientLoading(false),500);return()=>clearTimeout(timer);},[isFriend]);
 const change=(value:PreviewSelection)=>{
   const next=normalize(value);selectedRef.current=next;setSelected(next);setQuoting(true);onDraft?.(next);
 };
 const choose=(id:string,value:string,index:number)=>{
   const previous=selectedRef.current;
   if(previous.options[id]===value)return;
   change({...previous,options:{...previous.options,[id]:value},quantity:id===visual?.id?1:previous.quantity,mediaIndex:catalogue?(catalogue.variants.find(row=>row.id===value)?.photoIndex??previous.mediaIndex):id===visual?.id?Math.min(index,product.images.length-1):previous.mediaIndex});
 };
 const step=(delta:number)=>{
  const previous=selectedRef.current;
  change({...previous,quantity:delta<0?Math.max(1,previous.quantity+delta):Math.min(maxQuantity,previous.quantity+delta)});
 };
 const close=()=>{
   if(page==='addresses'&&addressBack.current){addressBack.current();return;}
   if(page==='remarks'){Keyboard.dismiss();setPage('main');return;}
   if(page==='editor'){setPage('addresses');return;}
   if(page==='menu'){if(quickMenuPage!=='menu')setQuickMenuPage('menu');else setPage('friend');return;}
   if(page==='share'){setPage('friend');return;}
   if(page==='main'||page==='friend'||page==='complete'){onBack();return;}
   setPage('main');
 };
 usePreviewOverlayBack(()=>{close();return true;});
 const saveAddress=()=>{
   if(!edited||!valid)return;
   let next=saveDemoAddress(draft,edited);
   if(makeDefault)next=setDemoDefault(next,edited.id);
   next=selectDemoAddress(next,edited.id);
   setDraft(next);setEdited(null);setPage('addresses');onDelivery(next);setQuoting(true);
 };
 const toggleAddon=(ids:string[],id:string)=>ids.includes(id)?ids.filter(value=>value!==id):ids.length<ADDON_LIMIT?[...ids,id]:ids;
 const openAddons=()=>{setLoading(true);setAddonDraft([...addonIds]);setAddonTab('recommended');setPage('addons');};
 const openRemarks=()=>{setNoteDraft(note);setPage('remarks');};
 const finish=()=>{
   if(commitGuard.current||quoting||quantity===0||(!catalogue&&!cartOnly&&(!validDelivery||!!draft.account)))return;
   commitGuard.current=true;
   if(catalogue){
     if(checkoutUnavailable||!catalogue.save||!canSave||saving){commitGuard.current=false;return;}
     setSaving(true);setNotice('');
     const review:GeneralPreparedReview|undefined=cartOnly&&!extraSelections.length?undefined:{selections:allSelections,addons:(catalogue.addons??[]).filter(row=>addonIds.includes(row.item.product_id)).map(row=>row.item),note,quantityQuote:liveQuote.quote};
     void catalogue.save(selectedRef.current,review).catch(error=>{const message=error&&typeof error==='object'&&'message' in error?String(error.message):'';
       setNotice(message.includes('GENERAL_ITEM_UNAVAILABLE')?'This item is unavailable, exceeds available stock, or belongs to your own business.':message.includes('GENERAL_CART_BUSY')?'Finish your pending operation and try again.':'Could not save this selection. Check availability and try again.');})
       .finally(()=>{commitGuard.current=false;setSaving(false);});
     return;
   }
   if(cartOnly){onContinue(selectedRef.current);return;}
   onDelivery(draft);
   if(payment==='friend')setRecipientLoading(true);
   setPage(payment==='friend'?'friend':'complete');
 };
 const header=(title:string,onClose=close)=><View style={s.header}><View style={s.iconButton}/><Copy style={s.heading}>{title}</Copy><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.iconButton}><Icon name="close" size={20}/></Pressable></View>;
 const optionImage=(index:number)=>product.images[Math.min(catalogue?(catalogue.variants[index]?.photoIndex??selected.mediaIndex):index,Math.max(0,product.images.length-1))]??product.images[0];
 const optionGrid=product.options.map(option=><View key={option.id} style={s.optionGroup}>
   <View style={s.sectionRow}><Copy style={s.section}>{option.label} ({option.values.length})</Copy>
   {option.id===visual?.id?<Pressable accessibilityRole="button" testID="preview-purchase-grid-toggle" onPress={()=>setList(value=>!value)} style={s.inline}><Icon name={list?'grid':'list'} size={15}/><Copy style={s.hint}>{list?'Grid':'List'}</Copy></Pressable>:null}</View>
   {catalogue&&option.id===visual?.id&&!catalogue.variants.some(row=>row.photoIndex!==undefined)?<Copy style={s.tiny}>Product photos are shared across variants.</Copy>:null}
   <View style={option.id===visual?.id?(list?s.list:s.grid):s.chips}>
   {option.values.map((value,index)=>{
    const checked=selected.options[option.id]===value;
    const picture=option.id===visual?.id;
    const variant=catalogue?.variants.find(row=>row.id===value);
    const label=variant?.name??value;
    return <View key={value} style={picture?(list?s.listCell:s.gridCell):s.chipCell}>
     <Pressable testID={'preview-purchase-variant-'+option.id+'-'+index} accessibilityRole="radio" accessibilityLabel={option.label+': '+label} accessibilityState={{checked}} onPress={()=>choose(option.id,value,index)} style={({pressed})=>[picture?(list?s.listTile:s.tile):s.chip,checked&&s.selected,pressed&&s.pressed]}>
      {picture?<PreviewImage source={optionImage(index)} style={list?s.listImage:s.tileImage}/>:null}
      <Copy numberOfLines={2} style={[s.optionLabel,checked&&s.accent]}>{label}</Copy>
      {variant?<Copy style={s.tiny}>{money(variant.priceMinor)}{variant.available?'':' · Unavailable'}</Copy>:null}
      {!catalogue&&!picture&&/size|pack|capacity|length/i.test(option.label)?<Copy style={s.tiny}>{money(previewPurchaseUnitCents(product,{...selected.options,[option.id]:value}))}</Copy>:null}
     </Pressable>
     {picture?<Pressable accessibilityRole="button" accessibilityLabel={'Enlarge '+label} onPress={()=>{setImageIndex(catalogue?(variant?.photoIndex??selected.mediaIndex):index);setPage('image');}} style={s.expand}><Icon name="expand" size={12}/></Pressable>:null}
    </View>;
   })}</View></View>);
 const addonRow=(row:typeof recommendations[number],ids:string[],toggle:()=>void)=><View key={row.product.id} style={s.addonBlock}>
   <Copy numberOfLines={1} style={s.seller}>{row.product.sellerName}</Copy>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:ids.includes(row.product.id)}} onPress={toggle} style={s.addonRow}>
    {row.product.images[0]?<PreviewImage source={row.product.images[0]} style={s.addonImage}/>:<View style={[s.addonImage,{backgroundColor:colors.soft}]}/>}
    <View style={s.grow}><Copy numberOfLines={2}>{row.product.title}</Copy><Copy style={s.hint} numberOfLines={1}>{row.product.category}</Copy><Copy style={s.green}>{catalogue?'Available product':'Eligible add-on'}</Copy><Copy style={s.price}>{money(row.cents)}</Copy></View><Check selected={ids.includes(row.product.id)}/>
   </Pressable></View>;
 const openShare=(kind:string)=>{Keyboard.dismiss();setShareKind(kind);setPage('share');};
 const quickAction=(action:QuickMenuAction)=>{
   const destination=action==='home'?shortcuts?.home:action==='messages'?shortcuts?.message:action==='saved'?shortcuts?.saved:undefined;
   if(destination){setPage('friend');destination();}else setQuickMenuPage(action);
 };
 const friendView=<View style={[s.friend,{paddingBottom:Math.max(10,insets.bottom)}]} testID="preview-purchase-friend">
  {/* Full-page header matches the approved buyer Q&A header; no extra top inset. */}
  <View testID="preview-purchase-friend-header" style={s.friendHeader}>
   <Pressable testID="preview-purchase-friend-back" accessibilityRole="button" accessibilityLabel="Back to product" hitSlop={5} style={s.friendBack} onPress={onBack}><Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d="m15 5-7 7 7 7"/></Svg></Pressable>
   <Text accessibilityRole="header" numberOfLines={1} style={[s.friendHeaderTitle,s.grow]}>Pay for me</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Wantiss quick menu" onPress={()=>{Keyboard.dismiss();setQuickMenuPage('menu');setPage('menu');}} style={s.dots}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}</Pressable>
  </View>
  <View style={s.friendAmount}><Copy style={s.hint}>Amount to pay</Copy><Copy style={s.amount}>{money(totalCents)}</Copy><Copy style={s.hint}>{quantity+addonIds.length} products</Copy></View>
  <View style={s.phoneRow}><TextInput testID="preview-friend-phone" accessibilityLabel="Phone number" placeholder="Enter a phone number" placeholderTextColor={colors.muted} keyboardType="phone-pad" maxLength={20} value={phone} onChangeText={setPhone} style={s.phone}/><Pressable accessibilityRole="button" disabled={!/^\+?[\d\s().-]{7,20}$/.test(phone.trim())||phone.replace(/\D/g,'').length<7} onPress={()=>setNotice('No payment request was sent.')} style={s.request}><Copy style={s.accent}>Request</Copy></Pressable></View>
  <Copy style={[s.section,s.friendSection]}>Choose a friend</Copy>
  <ScrollView style={s.grow} keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
    {recipientLoading?friendNames.slice(0,5).map(name=><View key={name} style={s.recipient}><View style={s.skeletonAvatar}/><View style={s.grow}><View style={s.skeletonLine}/><View style={[s.skeletonLine,{width:64}]}/></View><View style={[s.skeletonLine,{width:68,height:26}]}/></View>):friendNames.map((name,index)=><View key={name} style={s.recipient}><View style={[s.avatar,{backgroundColor:index%2?colors.lavender:colors.blush}]}><Copy>{name.charAt(0)}</Copy></View><View style={s.grow}><Copy>{name}</Copy><Copy style={s.hint}>Wantiss contact</Copy></View><Pressable accessibilityRole="button" accessibilityLabel={'Request payment from '+name} disabled={requested.includes(name)} onPress={()=>{setRequested(previous=>[...previous,name]);setNotice('No payment request was sent.');}} style={[s.request,requested.includes(name)&&s.requestPrepared]}><Copy style={requested.includes(name)?s.requestPreparedText:s.accent}>{requested.includes(name)?'Prepared':'Ask to pay'}</Copy></Pressable></View>)}
  </ScrollView>
  {notice?<Copy style={s.notice}>{notice}</Copy>:null}
  <View style={s.shareRow}>{([{label:'Wantiss',icon:'message'},{label:'Share',icon:'share'},{label:'Scan in person',icon:'qr'}] as const).map(item=><Pressable key={item.label} accessibilityRole="button" onPress={()=>openShare(item.label)} style={s.shareAction}><View style={s.shareIcon}><Icon name={item.icon} size={23} color={colors.accent}/></View><Copy style={s.hint}>{item.label}</Copy></Pressable>)}</View>
  <Copy style={s.footerNote}>Payment requests are unavailable.</Copy>
 </View>;
 return <View testID="preview-purchase-preparation" style={s.screen}>
  {isFriend?friendView:<>
   <Pressable testID="preview-purchase-backdrop" accessibilityRole="button" accessibilityLabel="Close purchase preparation" onPress={close} style={s.backdrop}/>
   <KeyboardAvoidingView enabled={page!=='remarks'} behavior={Platform.OS==='ios'?'padding':undefined} pointerEvents="box-none" style={s.sheetWrap}>
    <View style={[s.sheet,{paddingBottom:Math.max(8,insets.bottom)}]}>
     <View style={s.topLine}><Pressable accessibilityRole="button" accessibilityLabel="Close purchase preparation" onPress={close} style={s.iconButton}><Icon name="close" size={20}/></Pressable></View>
     <View style={s.fixedSummary}>
      {selectedAddress&&!selectedPickup?<SavedAddressRow address={selectedAddress} colors={colors}
        defaultAddress={selectedAddress.id===draft.defaultId} testID="preview-purchase-address-open" onOpen={()=>setPage('addresses')}/>
      :<Pressable testID="preview-purchase-address-open" accessibilityRole="button" onPress={()=>setPage('addresses')} style={s.addressTop}>
        <Icon name="pin" size={17}/><View style={s.grow}><Copy>{catalogue&&delivery.account?.loading?'Loading saved addresses…':selectedPickup?.name??'Choose a delivery address'}</Copy>
        {selectedPickup?<Copy style={s.tiny}>{selectedPickup.region+' · '+shipping.days}</Copy>:null}</View>
        <Icon name="next" size={15} color={colors.muted}/>
      </Pressable>}
      {catalogue?.delivery?<Copy style={s.tiny}>{catalogue.delivery}</Copy>:null}

      <View style={s.productRow}>{product.images.length?<PreviewImage source={product.images[catalogue?(liveVariant?.photoIndex??selected.mediaIndex):selected.mediaIndex]??product.images[0]} style={s.image}/>:<View style={[s.image,{backgroundColor:colors.soft}]}/>}<View style={s.grow}>
       <View style={s.quoteRow}><Copy style={s.price}>{catalogue&&!liveVariant?'Choose options':money(totalCents)}</Copy>{quoting||liveQuote.pending?<ActivityIndicator size="small" color={colors.accent}/>:null}{!catalogue||liveVariant?<Copy style={s.hint}>{money(catalogue?(liveQuote.quote?.items.find(row=>row.sku_id===liveVariant?.id)?.unit_price_minor??generalQuantityUnitPrice(tiers,qualificationQuantity,liveVariant?.priceMinor??0)??liveVariant?.priceMinor??0):Math.round(itemsCents/Math.max(1,quantity)))}/unit</Copy>:null}</View>
       {!catalogue?<Copy style={s.offer}>2+ units · 5% savings</Copy>:before>itemsCents?<Copy style={s.offer}>Save {money(before-itemsCents)}</Copy>:null}
       <View style={s.stepRow}><View style={s.stepper}><Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={selected.quantity<=1} onPress={()=>step(-1)} style={s.step}><Icon name="minus" size={15}/></Pressable>{catalogue?<TextInput accessibilityLabel="Quantity" keyboardType="number-pad" selectTextOnFocus maxLength={5} value={String(selected.quantity)} onChangeText={value=>{if(/^\d+$/.test(value))change({...selectedRef.current,quantity:Math.max(1,Math.min(maxQuantity,Number(value)))});}} style={[s.copy,s.quantity,{minWidth:42,padding:0}]}/>:<Copy style={s.quantity}>{selected.quantity}</Copy>}<Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={selected.quantity>=maxQuantity} onPress={()=>step(1)} style={s.step}><Icon name="plus" size={15}/></Pressable></View><Copy style={s.hint}>{catalogue&&!liveVariant?'Choose options':catalogue&&!liveVariant?.available?'Unavailable':'In stock'}</Copy></View>
       {(!cartOnly||!!catalogue&&!catalogue.editing)?<Pressable accessibilityRole="button" onPress={()=>{setMulti(value=>!value);setQuoting(true);}} style={s.inline}><Copy style={s.accent}>{multi?'Done with multiple variants':'Choose multiple variants'}</Copy><Icon name="next" size={13} color={colors.accent}/></Pressable>:null}
      </View></View>
     </View>
     <ScrollView testID="preview-purchase-scroll" style={s.grow} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
      {catalogue?<GeneralQuantityPricingStrip tiers={tiers} minimum={minimum} scope={scope} locale={catalogue.quantityLocale} quantity={qualificationQuantity} money={money}/>:null}
      {catalogue?.renderOptions?catalogue.renderOptions(selected,change):optionGrid}
      {shortfalls.map(row=><Copy key={row.sku??'product'} style={s.accent}>{row.sku&&catalogue?((catalogue.variants.find(v=>v.id===row.sku)?.name??row.sku)+' · '):''}{quantityCopy.minimum}: {minimum} ({row.quantity}/{minimum})</Copy>)}
      {(!cartOnly||!!catalogue&&!catalogue.editing)&&(multi||extraSelections.length>0)?<View style={s.multi}>
       {multi?<Pressable testID="preview-purchase-add-variant" accessibilityRole="button" accessibilityState={{disabled:!canAddVariant}} disabled={!canAddVariant} onPress={()=>{setExtraSelections(previous=>catalogue?addGeneralSelection(previous,selectedRef.current,catalogue.variants):addPreviewPurchaseSelection(previous,product,selectedRef.current));setQuoting(true);}} style={[s.inline,!canAddVariant&&s.disabled]}><Icon name="plus" color={colors.accent}/><Copy style={s.accent}>Add this variant</Copy></Pressable>:null}
       {extraSelections.map(row=>{
        const key=previewCartKey(product.id,row.options);
        const label=catalogue?catalogue.variants.find(v=>v.id===row.options.sku)?.name??'Variant':Object.values(row.options).join(' · ');
        return <View key={key} testID="preview-purchase-selected-variant" style={s.sectionRow}><Copy numberOfLines={1} style={s.grow}>{label}</Copy><Text testID="preview-purchase-variant-quantity" style={[s.copy,s.hint]}>× {row.quantity}</Text><Pressable accessibilityRole="button" accessibilityLabel={'Remove '+label} onPress={()=>{setExtraSelections(previous=>previous.filter(line=>previewCartKey(product.id,line.options)!==key));setQuoting(true);}} hitSlop={6}><Icon name="close" size={16}/></Pressable></View>;
       })}
      </View>:null}
      {catalogue?<>{before>itemsCents?<View style={s.sectionRow}><Copy style={s.hint}>Items before discount</Copy><Copy>{canSave?money(before):'—'}</Copy></View>:null}
       {before>itemsCents?<View style={s.sectionRow}><Copy style={s.hint}>Price reduction</Copy><Copy style={s.accent}>−{money(before-itemsCents)}</Copy></View>:null}
       <View style={s.sectionRow}><Copy style={s.hint}>Total</Copy><Copy>{canSave?money(itemsCents):'—'}</Copy></View></>:<>
      <VoucherEntry groups={voucherGroups} value={voucherChoice} onPress={()=>{setVoucherDraft(copyVoucherChoice(voucherChoice));setPage('vouchers');}} testID="preview-purchase-vouchers"/>
       <View style={s.sectionRow}><Copy style={s.hint}>Items before discount</Copy><Copy>{money(before)}</Copy></View>
       {([{label:'Price reduction',value:voucherQuote.markdown},{label:'Multi-item discount',value:voucherQuote.quantitySaving},{label:'Shop voucher',value:voucherQuote.merchant},{label:'Wantiss voucher',value:voucherQuote.wantiss}]).filter(row=>row.value>0).map(row=><View key={row.label} style={s.sectionRow}><Copy style={s.hint}>{row.label}</Copy><Copy style={s.accent}>−{money(row.value)}</Copy></View>)}
       <View style={s.sectionRow}><Copy style={s.hint}>Items after discounts</Copy><Copy>{money(itemsCents)}</Copy></View>
       </>}
       {!cartOnly?<>{!catalogue?<Pressable accessibilityRole="button" accessibilityLabel={note?'Edit note to merchant: '+note:'Note to merchant'} testID="preview-purchase-note" onPress={openRemarks} style={({pressed})=>[s.notesLink,pressed&&s.pressed]}>
        <View style={s.notesAction}><Icon name="edit" size={14} color={colors.accent}/><Copy style={s.accent}>Note to merchant</Copy></View>
        {note?<View testID="preview-purchase-saved-note" style={s.savedNoteBackground}><Copy style={[s.accent,s.savedNote,noteFontLoaded&&s.savedNoteItalic]}>{note}</Copy></View>:null}
       </Pressable>:null}
       <View style={s.shuffleRow}><Pressable testID="preview-purchase-shuffle" accessibilityRole="button" accessibilityLabel="Shuffle recommendations" accessibilityState={{disabled:recommendations.length<2}} disabled={recommendations.length<2} onPress={()=>setCandidate(value=>value+1)} style={({pressed})=>[s.inline,pressed&&s.pressed]}><Icon name="shuffle" size={14} color={colors.muted}/><Copy style={s.hint}>Shuffle</Copy></Pressable></View>
       {current?<View testID="preview-purchase-accessory">{addonRow(current,addonIds,()=>{setAddonIds(previous=>toggleAddon(previous,current.product.id));setQuoting(true);})}</View>:<Copy style={s.hint}>{catalogue?.addonsLoading?'Loading recommendations…':catalogue?.addonsError?'Could not load recommendations.':catalogue?'No available recommendations':'No recommendations'}</Copy>}
       {catalogue?.addonsError?<Pressable accessibilityRole="button" onPress={catalogue.retryAddons}><Copy style={s.accent}>Retry recommendations</Copy></Pressable>:null}<Pressable accessibilityRole="button" testID="preview-purchase-addons-open" onPress={openAddons} style={s.addonSummary}><Copy style={s.hint}>Selected {addonIds.length}/{ADDON_LIMIT}</Copy><View style={s.grow}/><Copy style={s.accent}>{money(addCents(addonIds))}</Copy><Icon name="next" size={15}/></Pressable>
       {!catalogue?<>
       <View style={s.separator}/><Copy style={s.section}>Payment method</Copy>
       {(['wallet','other','friend'] as const).map(value=>value==='other'?
        <Pressable key={value} testID="preview-purchase-payment-other" accessibilityRole="button" accessibilityLabel={payment==='other'&&otherMethod?'Other payment methods, '+otherMethod+' selected':'Other payment methods'} disabled={!!catalogue} accessibilityState={{disabled:!!catalogue}} onPress={()=>setPage('methods')} style={[s.paymentRow,catalogue&&s.disabled]}>
         <Icon name="paymentCard" size={19} color={colors.accent}/><View style={s.grow}><Copy>Other payment methods</Copy>{payment==='other'&&otherMethod?<Copy style={s.tiny}>{otherMethod}</Copy>:null}</View><Icon name="next" size={15}/>
        </Pressable>:
        <Pressable key={value} testID={'preview-purchase-payment-'+value} accessibilityRole="radio" accessibilityState={{checked:!catalogue&&payment===value,disabled:!!catalogue}} disabled={!!catalogue} onPress={()=>setPayment(value)} style={[s.paymentRow,catalogue&&s.disabled]}><Icon name={value==='friend'?'hug':'wallet'} size={19} color={colors.accent}/><View style={s.grow}><Copy>{value==='wallet'?'Wantiss Wallet':'Ask a friend to pay'}</Copy>{value==='wallet'?<Copy style={s.tiny}>Payment method</Copy>:null}</View><Check selected={!catalogue&&payment===value}/></Pressable>)}
       </>:null}
       <View style={s.separator}/><View style={s.sectionRow}><Copy style={s.hint}>Delivery estimate</Copy><Copy>{catalogue?(catalogue.delivery??'Unavailable'):draft.account?'Unavailable':money(Math.round(shipping.fee*100))}</Copy></View><View style={s.sectionRow}><Copy style={s.hint}>Add-ons</Copy><Copy>{money(addCents(addonIds))}</Copy></View>
      </>:null}
     </ScrollView>
     <View style={s.footer}>{checkoutUnavailable?<Copy style={s.footerNote}>Checkout unavailable.</Copy>:null}{liveQuote.error?<Pressable onPress={liveQuote.retry}><Copy style={s.accent}>Price could not load. Try again.</Copy></Pressable>:null}{catalogue&&notice?<Copy style={s.notice}>{notice}</Copy>:null}<Button testID="preview-purchase-continue" label={checkoutUnavailable?'Checkout unavailable':saving?'Saving…':catalogue?.purchaseReview?'Review order':catalogue?.editing?'Save changes':cartOnly?'Add to cart':payment==='friend'?'Ask a friend · '+money(totalCents):'Pay now · '+money(totalCents)} disabled={checkoutUnavailable||quoting||quantity===0||!!catalogue&&(!canSave||saving)||(!catalogue&&!cartOnly&&(!validDelivery||!!draft.account))} onPress={finish}/>{cartOnly?null:<Copy style={s.footerNote}>{catalogue?'Payment is unavailable. Review your order without paying.':'Ordering and payment are unavailable.'}</Copy>}</View>
    </View>
   </KeyboardAvoidingView>
  </>}
  {page==='addresses'&&delivery.account?<CartAddressSheet delivery={delivery} onChange={onDelivery}
    onClose={()=>setPage('main')} backRef={addressBack} testID="preview-purchase-address-sheet"/>
  :page!=='main'&&page!=='friend'&&page!=='menu'&&page!=='complete'?<View style={s.childLayer}>
   <Pressable accessibilityRole="button" accessibilityLabel="Dismiss overlay" onPress={close} style={s.childBackdrop}/>
   <KeyboardAvoidingView testID={page==='remarks'?'preview-purchase-notes-keyboard':undefined} behavior={page==='remarks'?(Platform.OS==='web'?undefined:'height'):(Platform.OS==='ios'?'padding':undefined)} pointerEvents="box-none" style={s.sheetWrap}>
   <View accessibilityViewIsModal style={[s.child,{paddingBottom:Math.max(8,insets.bottom)},page==='remarks'&&s.remarksSheet]}>
    {header(page==='addresses'?'Delivery address':page==='editor'?'Edit address':page==='remarks'?'Note to merchant':page==='addons'?'Select products':page==='image'?'Product image':page==='methods'?'Payment methods':page==='vouchers'?'Vouchers':shareKind)}
    {page==='addresses'?<ScrollView style={s.grow} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
      {visibleDemoAddresses(draft).map(address=><SavedAddressRow key={address.id} address={address} colors={colors}
        selected={draft.method!=='pickup'&&draft.selectedId===address.id} testID={'preview-purchase-address-'+address.id}
        defaultAddress={draft.defaultId===address.id} onSelect={()=>{const next=selectDemoAddress(draft,address.id);setDraft(next);onDelivery(next);setQuoting(true);setPage('main');}}
        onEdit={()=>{setEdited({...address});setMakeDefault(draft.defaultId===address.id);setPage('editor');}}/>)}
      <Pressable testID="preview-purchase-add-address" accessibilityRole="button" onPress={()=>{setEdited({id:'preview-new-'+(draft.addresses.length+1),name:'',region:'',line:'',contact:'',source:'saved',features:['general']});setMakeDefault(false);setPage('editor');}} style={s.row}><Icon name="plus" color={colors.accent}/><Copy style={s.accent}>Add address</Copy></Pressable>
      {demoPickupPoints(product).length>0?<><View style={s.separator}/><Copy style={s.section}>Collect from the shop</Copy>{demoPickupPoints(product).map(point=><Pressable key={point.id} accessibilityRole="radio" accessibilityState={{checked:selectedPickup?.id===point.id}} onPress={()=>{const next=selectDemoPickup(draft,product,point.id);setDraft(next);onDelivery(next);setQuoting(true);setPage('main');}} style={s.addressRow}><Check selected={selectedPickup?.id===point.id}/><View style={s.grow}><Copy>{point.name}</Copy><Copy style={s.hint}>{point.line} · {point.hours}</Copy><Copy style={s.tiny}>{point.ready}</Copy></View></Pressable>)}</>:null}

    </ScrollView>:null}
    {page==='editor'&&edited?<><View style={s.grow}><PreviewAddressEditor address={edited} onChange={setEdited} isDefault={makeDefault} onDefaultChange={setMakeDefault}/></View><View style={s.footer}><Button testID="preview-purchase-save-address" label="Use this address" disabled={!valid} onPress={saveAddress}/></View></>:null}
    {page==='remarks'?<>
     <ScrollView testID="preview-purchase-notes-scroll" style={s.notesBody} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
      {!catalogue?<View testID="preview-purchase-notes-warning" style={s.notesWarning}><Icon name="info" size={14} color={colors.muted}/><Copy style={[s.hint,s.grow]}>Requests outside your order aren’t guaranteed, but the merchant will do their best to accommodate them.</Copy></View>:null}
      <TextInput testID="preview-purchase-remark-draft" accessibilityLabel="Note to merchant" placeholder="Add a note for the merchant" placeholderTextColor={colors.muted} value={noteDraft} onChangeText={setNoteDraft} maxLength={200} multiline style={s.note}/>
      <Copy style={[s.hint,{textAlign:'right'}]}>{noteDraft.length}/200</Copy>
     </ScrollView>
     <View style={s.notesFooter}><Button testID="preview-purchase-notes-confirm" label="Confirm" onPress={()=>{Keyboard.dismiss();setNote(noteDraft.trim());setPage('main');}}/></View>
    </>:null}
    {page==='addons'?<><View style={s.tabs}>{(['selected','recommended'] as const).map(tab=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:addonTab===tab}} onPress={()=>setAddonTab(tab)} style={[s.tab,addonTab===tab&&s.selected]}><Copy style={addonTab===tab?s.accent:undefined}>{tab==='selected'?'Selected products':'Recommended'}</Copy></Pressable>)}</View><ScrollView style={s.grow} contentContainerStyle={s.body}>{loading?<ActivityIndicator color={colors.accent} style={{marginTop:50}}/>:recommendations.filter(row=>addonTab==='recommended'||addonDraft.includes(row.product.id)).map(row=>addonRow(row,addonDraft,()=>setAddonDraft(previous=>toggleAddon(previous,row.product.id))))}{!loading&&addonTab==='selected'&&!addonDraft.length?<Copy style={s.hint}>No add-ons selected</Copy>:null}</ScrollView><View style={s.footer}><Button testID="preview-purchase-addons-confirm" label={'Confirm ('+addonDraft.length+'/'+ADDON_LIMIT+') · '+money(addCents(addonDraft))} onPress={()=>{setAddonIds([...addonDraft]);setQuoting(true);setPage('main');}}/></View></>:null}
    {page==='image'?<View style={s.grow}><PreviewImage source={product.images[imageIndex]??product.images[0]} contentFit="contain" style={s.fullImage}/></View>:null}
    {page==='vouchers'&&!catalogue?<><ScrollView style={s.grow} contentContainerStyle={s.body}><VoucherChoices groups={voucherGroups} value={voucherDraft} onChange={setVoucherDraft}/></ScrollView><View style={s.footer}><Button testID="preview-purchase-vouchers-confirm" label="Confirm" onPress={()=>{onVoucherChoice(voucherDraft);setQuoting(true);setPage('main');}}/></View></>:null}
     {page==='methods'?<View style={s.body}>{['Credit or debit card','Other eligible methods'].map(label=><Pressable key={label} accessibilityRole="button" onPress={()=>{setOtherMethod(label);setPayment('other');setPage('main');}} style={s.row}><Copy>{label}</Copy><View style={s.grow}/><Icon name="next"/></Pressable>)}<Copy style={s.hint}>Payment is unavailable.</Copy></View>:null}

    {page==='share'?<View style={s.body}><View style={s.sharePreview}><Icon name={shareKind==='Scan in person'?'qr':'share'} size={72} color={colors.muted}/><Copy>{money(totalCents)}</Copy><Copy style={s.hint}>Payment links are unavailable.</Copy></View><Button label="Done" onPress={()=>setPage('friend')}/></View>:null}
   </View></KeyboardAvoidingView>
  </View>:null}
  {page==='menu'?<PreviewChatQuickMenu page={quickMenuPage} reducedMotion={reducedMotion} onAction={quickAction} onBack={()=>setQuickMenuPage('menu')} onClose={()=>setPage('friend')} testID="preview-purchase-quick-menu"/>:null}
  {page==='complete'?<View style={s.childLayer}><View style={[s.friend,{paddingTop:insets.top,paddingBottom:insets.bottom,justifyContent:'center',paddingHorizontal:22}]}><View style={s.sharePreview}><Icon name="check" size={44} color={colors.accent}/><Copy style={s.heading}>Checkout ended</Copy><Copy style={s.amount}>{money(totalCents)}</Copy><Copy style={s.hint}>No order was placed. No payment was taken.</Copy></View><Button label="Back to product" onPress={onBack}/></View></View>:null}
 </View>;
}
const hair=0.5;
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'transparent'},backdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(24,16,23,0.34)'},sheetWrap:{flex:1,justifyContent:'flex-end'},sheet:{height:'85%',backgroundColor:colors.surface,borderTopLeftRadius:12,borderTopRightRadius:12,overflow:'hidden'},
 copy:{fontSize:13,lineHeight:18,color:colors.ink,fontFamily:'Inter_400Regular',fontWeight:'400'},heading:{fontSize:15,fontFamily:'Inter_400Regular',fontWeight:'400'},hint:{fontSize:11,lineHeight:16,color:colors.muted},tiny:{fontSize:10,lineHeight:14,color:colors.muted},accent:{color:colors.accent},green:{color:colors.green,fontSize:10},price:{fontSize:19,lineHeight:25,color:colors.accent,fontFamily:'Inter_500Medium'},amount:{fontSize:30,lineHeight:42,color:colors.ink,fontFamily:'Inter_400Regular'},
 header:{height:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:hair,borderColor:colors.line,paddingHorizontal:8},topLine:{height:36,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',paddingLeft:14},iconButton:{width:44,height:40,alignItems:'center',justifyContent:'center'},fixedSummary:{paddingHorizontal:14,borderBottomWidth:hair,borderColor:colors.line},addressTop:{flexDirection:'row',alignItems:'center',gap:8,minHeight:40,paddingBottom:5},productRow:{flexDirection:'row',gap:10,alignItems:'center',paddingVertical:8},image:{width:83,height:83,borderRadius:5},grow:{flex:1,minWidth:0},quoteRow:{flexDirection:'row',alignItems:'baseline',gap:7,flexWrap:'wrap'},offer:{fontSize:10,lineHeight:16,color:colors.accent,alignSelf:'flex-start',backgroundColor:colors.blush,borderRadius:3,paddingHorizontal:5},stepRow:{flexDirection:'row',alignItems:'center',gap:9,marginTop:4},stepper:{flexDirection:'row',alignItems:'center',backgroundColor:colors.soft,borderRadius:4},step:{width:30,minHeight:32,justifyContent:'center',alignItems:'center'},quantity:{minWidth:24,textAlign:'center',fontSize:12},inline:{flexDirection:'row',alignItems:'center',gap:5,minHeight:32},body:{paddingHorizontal:14,paddingTop:10,paddingBottom:14},section:{fontSize:13,lineHeight:19,color:colors.ink},sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:33},optionGroup:{paddingBottom:12},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:8},gridCell:{width:'31.7%',position:'relative'},tile:{backgroundColor:colors.soft,borderRadius:5,borderWidth:hair,borderColor:'transparent',overflow:'hidden'},tileImage:{width:'100%',aspectRatio:1,borderRadius:4},optionLabel:{fontSize:11,lineHeight:16,paddingHorizontal:5,paddingVertical:5},selected:{backgroundColor:colors.blush,borderColor:colors.accent},list:{gap:6},listCell:{position:'relative'},listTile:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:colors.soft,borderWidth:hair,borderColor:'transparent',borderRadius:5},listImage:{width:56,height:56,borderRadius:4},expand:{position:'absolute',left:4,top:4,width:24,height:24,borderRadius:4,backgroundColor:'rgba(255,255,255,.85)',alignItems:'center',justifyContent:'center'},chips:{flexDirection:'row',gap:7,flexWrap:'wrap'},chipCell:{maxWidth:'100%'},chip:{flexDirection:'row',alignItems:'center',gap:4,minHeight:32,paddingHorizontal:8,backgroundColor:colors.soft,borderWidth:hair,borderColor:'transparent',borderRadius:5},multi:{paddingVertical:5,borderBottomWidth:hair,borderColor:colors.line},row:{flexDirection:'row',alignItems:'center',gap:7,minHeight:45,borderBottomWidth:hair,borderColor:colors.line},addressRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:66,borderBottomWidth:hair,borderColor:colors.line},seller:{fontSize:12,lineHeight:18,color:colors.ink,marginBottom:4},addonBlock:{paddingVertical:6},addonRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:80},addonImage:{width:73,height:73,borderRadius:5},check:{width:18,height:18,borderRadius:9,borderWidth:hair,borderColor:colors.muted,justifyContent:'center',alignItems:'center'},checked:{backgroundColor:colors.accent,borderColor:colors.accent},addonSummary:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:colors.soft,borderRadius:4,paddingHorizontal:9,minHeight:34,marginTop:6},separator:{height:hair,backgroundColor:colors.line,marginVertical:10},paymentRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:43},footer:{paddingHorizontal:14,paddingTop:8,borderTopWidth:hair,borderColor:colors.line},primary:{minHeight:43,backgroundColor:colors.accent,borderRadius:9,alignItems:'center',justifyContent:'center',paddingHorizontal:10,paddingVertical:9},primaryText:{color:'#fff',fontSize:13},pressed:{opacity:.72},disabled:{opacity:.45},footerNote:{textAlign:'center',color:colors.muted,fontSize:10,marginTop:5,lineHeight:14},childLayer:{...StyleSheet.absoluteFill,zIndex:8},childBackdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(24,16,23,.34)'},child:{height:'88%',backgroundColor:colors.surface,borderTopLeftRadius:12,borderTopRightRadius:12,overflow:'hidden'},remarksSheet:{height:'auto',maxHeight:'100%',flexShrink:1},notesBody:{flexGrow:0,flexShrink:1,minHeight:0},notesFooter:{flexShrink:0,paddingHorizontal:14,paddingTop:8,paddingBottom:2},notesLink:{minHeight:36,paddingVertical:7,justifyContent:'center',alignItems:'flex-end'},notesAction:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:5},savedNoteBackground:{alignSelf:'stretch',marginTop:4,paddingHorizontal:8,paddingVertical:5,borderRadius:5,backgroundColor:colors.blush},savedNote:{fontStyle:'italic',textAlign:'right',fontFamily:Platform.OS==='ios'?'System':'sans-serif',fontWeight:'400'},savedNoteItalic:{fontFamily:'Inter_400Regular_Italic',fontStyle:'normal'},notesWarning:{flexDirection:'row',alignItems:'flex-start',gap:6,marginBottom:8},shuffleRow:{flexDirection:'row',justifyContent:'flex-end',alignItems:'center',minHeight:33},menuSheet:{height:'34%'},note:{minHeight:78,borderWidth:hair,borderColor:colors.line,borderRadius:5,padding:10,textAlignVertical:'top',fontSize:13,color:colors.ink,fontFamily:'Inter_400Regular'},tabs:{flexDirection:'row',gap:7,paddingHorizontal:14,paddingTop:10},tab:{minHeight:32,paddingHorizontal:9,justifyContent:'center',borderRadius:5,backgroundColor:colors.soft,borderWidth:hair,borderColor:'transparent'},fullImage:{flex:1,width:'100%'},friend:{flex:1,backgroundColor:colors.surface},friendHeader:{height:100,paddingHorizontal:18,paddingBottom:12,flexDirection:'row',alignItems:'flex-end',backgroundColor:colors.surface},friendBack:{width:38,height:38,marginRight:8,flexShrink:0,alignItems:'center',justifyContent:'center'},friendHeaderTitle:{fontSize:17,lineHeight:23,fontWeight:'600',color:colors.ink,height:38,textAlignVertical:'center',paddingTop:7},dots:{width:49,height:42,borderRadius:22,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,flexShrink:0,marginLeft:3},friendAmount:{alignItems:'center',paddingVertical:20},phoneRow:{marginHorizontal:18,backgroundColor:'#F8F5F7',borderRadius:7,flexDirection:'row',alignItems:'center',paddingHorizontal:9,minHeight:40},phone:{flex:1,fontSize:13,color:colors.ink,fontFamily:'Inter_400Regular',minHeight:40},request:{minHeight:31,borderRadius:6,paddingHorizontal:10,alignItems:'center',justifyContent:'center',backgroundColor:'#FFF2F8'},requestPrepared:{backgroundColor:'#F8F5F7'},requestPreparedText:{color:colors.muted},friendSection:{marginHorizontal:14,marginTop:17},recipient:{flexDirection:'row',alignItems:'center',gap:10,minHeight:57,borderBottomWidth:0.5,borderBottomColor:'#F6F0F3'},avatar:{width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center'},skeletonAvatar:{width:38,height:38,borderRadius:19,backgroundColor:colors.soft},skeletonLine:{width:105,height:9,borderRadius:4,backgroundColor:colors.soft,marginVertical:4},shareRow:{flexDirection:'row',justifyContent:'space-around',paddingTop:12,borderTopWidth:0.5,borderTopColor:'#F6F0F3'},shareAction:{flex:1,alignItems:'center',justifyContent:'center',gap:5,minHeight:57},shareIcon:{width:42,height:42,borderRadius:21,alignItems:'center',justifyContent:'center',backgroundColor:'#FFF2F8'},notice:{textAlign:'center',fontSize:11,color:colors.accent,padding:7},menuGrid:{flexDirection:'row',marginBottom:18},sharePreview:{alignItems:'center',gap:13,paddingVertical:25}
});
