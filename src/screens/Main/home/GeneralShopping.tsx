import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {visibleRecommendations,addSavedGeneralCart} from '../../../lib/generalShopper';
import {useGeneralHiddenProducts} from '../../../lib/generalRecommendationPreferences';
import {GeneralComparisonScreen,GeneralWatchScreen,GeneralSavedManage,GeneralHiddenScreen,type SavedCartSelection} from './GeneralShopperPanels';
import {readGeneralProductCards} from '../../../lib/generalCommerce';
import {supabase} from '../../../lib/supabase';
import {readSavedAddresses,savedAddressPresentation,type SavedAddress} from '../../../lib/savedAddresses';
import {freshDiscovery,discoveryPage} from '../../../lib/personalizedDiscovery';
import {useDiscoveryReturn} from './useDiscoveryReturn';
import {beginGeneralCheckout,beginGeneralVoucherCheckout,quoteGeneralVouchers,type GeneralVoucherChoices,changeGeneralCart,generalCatalogueState,generalMoney,generalOperationId,generalOrderAction,listGeneralOrders,quoteGeneralCart,readGeneralCart,openGeneralShopThread,type GeneralCartChange,type GeneralCartGroup,type GeneralCartItem,type GeneralCartQuote,type GeneralCatalogueState,type GeneralOrder,type GeneralProduct,type GeneralCheckout} from '../../../lib/generalCommerce';
import {clearGeneralPending,pendingGeneralKey,readGeneralPending,writeGeneralPending} from '../../../lib/generalPending';
import type {CardPaymentProps} from './GeneralCardPayment';
import {GeneralLiveTypographyContext} from '../../../shared/appearance/commerceStyles';
import {GeneralQuickActionContext,type GeneralQuickAction} from './GeneralSignatureMenu';
import {MAGENTA} from './homeConstants';
import {asShoppingProduct,useCover,GeneralProductPresentation,GeneralPurchasePreparation,GeneralQuickCartOptions,GeneralSavedCatalogue,useGeneralSavedProducts,GeneralSearchCatalogue,GeneralShowcase,GeneralStorefront} from './GeneralProductPresentation';
import {GeneralOrderDetailsPanel} from '../../../components/GeneralOrderDetailsPanel';
import {GeneralFollowedShopsWorkspace,type FavsDirectoryAction} from './GeneralFollowedShopsWorkspace';
import {recordFavsVisit,type ShopDirectoryRow} from '../../../lib/generalFavs';
import {GeneralFootprints,type FootprintFeatureChannels} from './GeneralFootprints';
import {rememberSearchProduct,rememberShopFootprint,rememberChannelFootprint} from '../../../lib/searchFootprint';
import {GeneralArrivals} from './GeneralArrivals';
import {GeneralCategoryBrowser} from './general-category-browser';
import {categoryName} from '../../../lib/generalCategories';
import {useWantissLanguage,useConfirmedWantissLocale} from '../../../lib/wantissLanguage';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {mergeGeneralLocalizedDisplay} from '../../../lib/generalLocalizedDisplay';
import {GeneralCheckoutWorkspace} from './GeneralCheckoutWorkspace';
import {GeneralCartWorkspace} from './GeneralCartWorkspace';
import {GeneralCoverMedia,useGeneralCover} from './GeneralCoverMedia';
import {ShoppingFavoriteChooser} from './discovery/HomePreviewJourney';
import {CartHeader} from './discovery/PreviewCartControls';
import {useGeneralShoppingPreferences} from '../../../lib/generalShoppingPreferences';
import {generalJustInUntil,isGeneralJustIn} from '../../../lib/generalJustIn';
import {generalReviewRows,type GeneralPreparedReview} from '../../../lib/generalPurchaseReview';
import {generalReviewPaymentEnabled,selectedGeneralReviewItems} from '../../../lib/generalOrderReview';
import {PreviewEmpty,PreviewProductTile} from './discovery/PreviewPrimitives';
import type {HostNavigation} from './discovery/PreviewCartWorkspaceScreen';
import type {InquiryAction} from '../../../shared/messaging/GeneralInquiryCard';
import type {GeneralShopThreadSnapshot} from '../../../lib/generalShopChat';
import {ChatHeader,ChatMerchantMark} from './discovery/PreviewSellerChatSettings';
import {conversationPalette,darkConversationPalette} from '../../../shared/messaging/ConversationVisuals';
import type {PreviewSelection} from './discovery/previewTypes';
import {useShoppingFeedTheme} from './discovery/DiscoveryPreviewFeed';
import {PreviewBackProvider,usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {PreviewSearchScreen} from './discovery/PreviewBrowseScreens';
import {PreviewCartSearchScreen} from './discovery/PreviewCartSearchScreen';
import {continuityKey,loadContinuity,storeContinuity} from '../../../lib/shopperContinuity';
export type GeneralRequest={kind:'cart'|'showcase'|'arrivals'|'categories'|'orders'|'saved'|'favShops'}|{kind:'footprints';initialTab?:'channels'}|{kind:'product'|'directProduct'|'shop'|'shopCatalogue';product:GeneralProduct}|{kind:'inquiry';product:GeneralProduct;action:InquiryAction;selection?:PreviewSelection};
type RouteDestination=
 {kind:'showcase';product:GeneralProduct;items?:GeneralProduct[];offers?:boolean;resumeProductId?:string;resumePhoto?:number} |
 {kind:'detail';product:GeneralProduct;photo:number;initialSku?:string} | {kind:'compare'|'watch';product:GeneralProduct;skuId:string} | {kind:'hidden'} | {kind:'savedManage';collection:string} |
 {kind:'prepare';product:GeneralProduct;selection:PreviewSelection;editing?:GeneralCartItem;quick?:boolean;buy?:boolean} |
 {kind:'cart'|'orders'|'saved'|'categories'|'favShops'} | {kind:'footprints';initialTab?:'channels'} |
 {kind:'similarShops';source:ShopDirectoryRow} |
 {kind:'categoryResults';categoryId:string;title:string} |
 {kind:'checkout';direct?:{product:GeneralProduct;selection:PreviewSelection;review?:GeneralPreparedReview}} |
 {kind:'message';product:GeneralProduct} |
 {kind:'shop';product:GeneralProduct;pane:'home'|'catalog'} |
 {kind:'search'|'results';query:string;fromCart?:boolean;excludeId?:string;visualProductId?:string};
type ShoppingRoute=RouteDestination & {key:number};
type PendingCheckout={hash:string;key:string;rail:'wallet'|'card';groups:GeneralCartGroup[];quote:GeneralCartQuote;vouchers?:GeneralVoucherChoices};
type Palette={bg:string;ink:string;mut:string;line:string;accent:string};
const colors=(dark:boolean):Palette=>({bg:dark?'#141414':'#fff',ink:dark?'#fff':'#242424',mut:dark?'#aaa':'#777',line:dark?'#383838':'#e4e4e4',accent:'#A74053'});
const msg=(e:unknown)=>{const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(m.includes('GENERAL_VOUCHER'))return 'Voucher unavailable or conditions not met. Review the voucher or remove it and get a new quote.';if(m.includes('GENERAL_SELF_PURCHASE'))return 'You cannot purchase products from your own business.';if(m.includes('GENERAL_CHECKOUT_DISABLED'))return 'Checkout is not available for this market or listing.';if(m.includes('GENERAL_ITEM_UNAVAILABLE'))return 'This item is no longer available for the selected quantity.';if(m.includes('GENERAL_RESUME_PENDING_CARD'))return 'Open General Orders and resume or check your pending card payment before starting another checkout.';if(m.includes('GENERAL_DELIVERY_AREA_UNAVAILABLE'))return 'A merchant does not deliver to that area or accept the selected pickup method. Change the fulfillment method.';if(m.includes('GENERAL_MIXED_CURRENCY'))return 'These products cannot yet be combined across currencies.';if(m.includes('GENERAL_QUOTE_CHANGED')||m.includes('GENERAL_STOCK'))return 'Price or stock changed. Refresh your cart and request a new quote.';return 'Could not confirm. Refresh and retry the same operation before making a new payment.';};
function Action({label,onPress,c,disabled=false,primary=false}:{label:string;onPress:()=>void;c:Palette;disabled?:boolean;primary?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{opacity:disabled ? 0.5 : 1,borderWidth:1,borderColor:primary?c.accent:c.line,borderRadius:9,paddingHorizontal:12,paddingVertical:8,backgroundColor:primary?c.accent:c.bg}}><Text style={{color:primary?'#fff':c.ink,fontSize:13,textAlign:'center'}}>{label}</Text></Pressable>;}
function CatalogueProductTile({product,marketId,pink,onOpen,onLongPress}:{product:GeneralProduct;marketId:string;pink:boolean;onOpen:()=>void;onLongPress?:()=>void}){
 const {locale}=useWantissLanguage();
 const url=useGeneralCover(marketId,product.id)?.url;
 const [clock,setClock]=useState(()=>Date.now());
 const until=generalJustInUntil(product);
 useEffect(()=>{
  setClock(Date.now());
  if(until===null||until<=Date.now())return;
  const timer=setTimeout(()=>setClock(Date.now()),Math.max(0,until-Date.now())+1);
  return()=>clearTimeout(timer);
 },[until]);
 const previous=product.compare_at_minor??0;
 const saving=Math.max(0,previous-product.price_minor);
 return <PreviewProductTile cardBackgroundColor={pink?'#FBEAF0':'#FCEFD9'} showSkeleton
  product={{id:product.id,title:product.title,sellerName:product.merchant_name,images:url?[{uri:url}]:[],
   isNew:isGeneralJustIn(product,clock),imageRatio:pink?0.86:1.14,priceLabel:generalMoney(product.price_minor,product.currency),
   previousPriceLabel:saving?generalMoney(previous,product.currency):undefined,
   savingsLabel:saving?generalShoppingText('Save {amount}',locale,{amount:generalMoney(saving,product.currency)}):undefined}}
  onPress={onOpen} onLongPress={onLongPress}/>;
}

export function GeneralProductGrid({products,marketId,onProduct,onOptions}:{products:GeneralProduct[];marketId:string;onProduct:(product:GeneralProduct)=>void;onOptions?:(product:GeneralProduct)=>void}){
 const {styles}=useShoppingFeedTheme();
 const columns:[GeneralProduct[],GeneralProduct[]]=[[],[]];
 products.forEach((product,index)=>columns[index%2].push(product));
 return <View style={styles.columns} testID="general-shopping-grid">
  {columns.map((column,columnIndex)=><View key={columnIndex} style={styles.column}>
   {column.map((product,rowIndex)=><CatalogueProductTile product={product} marketId={marketId} key={product.id}
    pink={(rowIndex+columnIndex)%2===0} onOpen={()=>onProduct(product)} onLongPress={onOptions?()=>onOptions(product):undefined}/>)}
  </View>)}
 </View>;
}

function GeneralShopConversation({product,marketId,ownerId,dark,visible,onBack,onAction,onQuickAction}:{product:GeneralProduct;marketId:string;ownerId:string;dark:boolean;visible:boolean;onBack:()=>void;onQuickAction:(action:GeneralQuickAction)=>void;onAction:(product:GeneralProduct,action:InquiryAction,selection?:PreviewSelection)=>void}){
 const {locale}=useWantissLanguage();
 const t=(s:string)=>generalShoppingText(s,locale);
 const [thread,setThread]=useState<GeneralShopThreadSnapshot>();
 const [attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false);
 const {registerBack}=useShopThreadBack();
 const colors=dark?darkConversationPalette:conversationPalette;
 useEffect(()=>{
  const controller=new AbortController();
  setFailed(false);
  openGeneralShopThread(marketId,product.id,controller.signal).then(snapshot=>{
   if(snapshot.conversation.customer_id!==ownerId||snapshot.conversation.business_id!==product.business_id)throw new Error('GENERAL_SHOP_THREAD_UNAVAILABLE');
   if(!controller.signal.aborted)setThread(snapshot);
  }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return()=>controller.abort();
 },[marketId,product.id,product.business_id,ownerId,attempt]);
 if(thread){
  const MessagesScreen=require('../mainMessagesScreen').default as typeof import('../mainMessagesScreen').default;
  return <MessagesScreen initialConversationId={thread.conversation.id} initialGeneralThread={thread} threadOnly onBack={onBack} onUniversalAction={action=>{if(action!=='dark')onQuickAction(action);}} registerConnectionBack={registerBack} generalInquiry={{product,marketId,active:visible,onAction}}/>;
 }
 return <View style={{flex:1,backgroundColor:colors.canvas}} testID="general-shop-connecting">
  <ChatHeader dark={dark} title={product.merchant_name} leading={<ChatMerchantMark name={product.merchant_name} size={32}/>} onBack={onBack}/>
  <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:12}}>
   {failed?<><Text style={{color:colors.ink,textAlign:'center'}}>{t('Could not connect to this shop.')}</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(value=>value+1)}><Text style={{color:colors.accent,fontWeight:'400'}}>{t('Retry')}</Text></Pressable></>:<><ActivityIndicator color={colors.accent}/><Text style={{color:colors.muted}}>{t('Connecting…')}</Text></>}
  </View>
 </View>;
}

function useShopThreadBack(){
 const handler=useRef<(()=>boolean)|undefined>(undefined);
 usePreviewOverlayBack(()=>handler.current?.()??false);
 return {registerBack:(back:()=>boolean)=>{handler.current=back;return()=>{if(handler.current===back)handler.current=undefined;};}};
}

export function GeneralFeedLoading(){
 const {locale}=useWantissLanguage();
 return <View testID="general-feed-loading" accessibilityRole="progressbar" accessibilityLabel={generalShoppingText("Loading products",locale)}
  style={{minHeight:220,justifyContent:'center',alignItems:'center'}}>
  <ActivityIndicator color={MAGENTA}/>
 </View>;
}

export function GeneralShopping({marketId,ownerId,dark,showFeed,showFavorites=false,favsHost=false,footprintsHost=false,featureChannels,request,onRequestHandled,onAvailability,feedPager,feedRefresh,onSearch,searchHistory=[],cartHost,onCartCount,renderFeed,onExit,onRootClose,onHomeExit,onDirectoryAction}:{marketId:string;ownerId:string;dark:boolean;showFeed:boolean;showFavorites?:boolean;favsHost?:boolean;footprintsHost?:boolean;featureChannels?:FootprintFeatureChannels;feedPager:React.MutableRefObject<(() => void)|null>;feedRefresh?:React.MutableRefObject<(()=>Promise<boolean>)|null>;onSearch:(query:string)=>void;searchHistory?:readonly string[];cartHost?:HostNavigation;onCartCount?:(value:number)=>void;request?:GeneralRequest;onRequestHandled:()=>void;onAvailability:(enabled:boolean)=>void;renderFeed:(catalogue?:React.ReactNode)=>React.ReactNode;onExit?:()=>void;onRootClose?:()=>void;onHomeExit?:()=>void;onDirectoryAction?:(action:FavsDirectoryAction)=>void}){
 const c=colors(dark),[flags,setFlags]=useState<GeneralCatalogueState|null>(null),[products,setProducts]=useState<GeneralProduct[]>([]),[cart,setCart]=useState<GeneralCartItem[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0),[more,setMore]=useState(false);
 const [feedStatus,setFeedStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [attempt,setAttempt]=useState(0);
 const feedGeneration=useRef(0),feedOrder=useRef<{ids:string[];next:number}>({ids:[],next:0});
 const state=flags??(products.length||favsHost||footprintsHost?{catalogue_enabled:true,checkout_enabled:false,wallet_enabled:false,card_enabled:false}:null);
 const [routes,setRoutes]=useState<ShoppingRoute[]>([]);
 const [arrivals,setArrivals]=useState(false);
 const cover=useCover(marketId);
 const {locale}=useWantissLanguage();
 const t=(s:string,values?:Record<string,string|number>)=>generalShoppingText(s,locale,values);
 const displayLocale=useConfirmedWantissLocale();
 const localeScope=useRef({ownerId,marketId,locale:displayLocale});
 const routeSnapshot=useRef(routes);
 useEffect(()=>{routeSnapshot.current=routes;},[routes]);
 const preferences=useGeneralShoppingPreferences(ownerId,marketId);
 const recommendation=useGeneralHiddenProducts(ownerId,marketId);
 const visibleProducts=visibleRecommendations(products,recommendation.hidden);
 const hiddenCards=useGeneralSavedProducts(marketId,recommendation.hidden);
 const showHidden=()=>push({kind:'hidden'});
 const hideProduct=(product:GeneralProduct,fromShowcase=false)=>{void recommendation.change(product.id,true).then(()=>{if(fromShowcase)close();setCartNotice('Product hidden from recommendations');}).catch(()=>Alert.alert(t('Could not hide product'),t('Please try again.')));};
 const productOptions=(product:GeneralProduct)=>Alert.alert(product.title,t('Recommendation preferences'),[{text:t('Cancel'),style:'cancel'},{text:t('Hidden products'),onPress:showHidden},{text:t('Not interested'),onPress:()=>hideProduct(product)}]);
 const saved=useGeneralSavedProducts(marketId,preferences.saved);
 const [cartNotice,setCartNotice]=useState('');
 const showSaved=()=>push({kind:'saved'});
 const preferenceError=()=>setCartNotice('Could not save that change. Try again.');
 const [saveProduct,setSaveProduct]=useState<GeneralProduct>();
 const [savePending,setSavePending]=useState(false);
 const toggleSave=(id:string)=>void preferences.toggleSave(id).catch(preferenceError);
 const toggleListingSave=(product:GeneralProduct)=>{
  if(savePending)return;
  const wasSaved=preferences.saved.includes(product.id);
  setSavePending(true);
  void preferences.toggleSave(product.id).then(()=>{if(!wasSaved)setSaveProduct(product);})
   .catch(preferenceError).finally(()=>setSavePending(false));
 };
 const closeSave=()=>setSaveProduct(undefined);
 const assignSave=(name:string)=>{
  if(!saveProduct||savePending)return;
  setSavePending(true);
  void preferences.assignCollection(saveProduct.id,name).then(()=>{closeSave();setCartNotice(t('Saved to {name}',{name:name.trim()}));})
   .catch(preferenceError).finally(()=>setSavePending(false));
 };
 useEffect(()=>{if(!cartNotice)return;const timer=setTimeout(()=>setCartNotice(''),2600);return()=>clearTimeout(timer);},[cartNotice]);
 const sequence=useRef(0),backHandlers=useRef(new Map<number,()=>boolean>());
 const handled=useRef<GeneralRequest|undefined>(undefined);
 const push=(route:RouteDestination)=>{if(route.kind==='detail'||route.kind==='showcase')void rememberSearchProduct(ownerId,marketId,route.product.id);if(route.kind==='shop'){void rememberShopFootprint(ownerId,marketId,route.product.business_id);void recordFavsVisit(marketId,route.product.business_id).catch(()=>undefined);}if(route.kind==='categories'||route.kind==='favShops'||route.kind==='saved')void rememberChannelFootprint(ownerId,marketId,route.kind);const key=++sequence.current;setRoutes(previous=>[...previous,{...route,key}]);setError('');};
 const goHome=()=>{setRoutes([]);setArrivals(false);setError('');onHomeExit?.();onExit?.();};
 const currentRoute=routes.at(-1);
 useEffect(()=>{if(footprintsHost&&flags&&!flags.catalogue_enabled){Alert.alert(t('Footprints'),t('Shopping is unavailable in this market.'));onExit?.();}},[footprintsHost,flags?.catalogue_enabled]);
 const [voucherChoices,setVoucherChoices]=useState<GeneralVoucherChoices>({merchant:{}});
 const quotedVouchers=useRef<GeneralVoucherChoices|undefined>(undefined);
 useEffect(()=>{setVoucherChoices({merchant:{}});},[currentRoute?.key]);
 const arrivalsVisible=arrivals&&!currentRoute;
 const arrivalsBehindSheet=currentRoute?.kind==='prepare'&&routes.length===1;
 const registerBack=(key:number,visible:boolean)=>(handler:()=>boolean)=>{
  if(!visible)return()=>{};
  backHandlers.current.set(key,handler);
  return()=>{if(backHandlers.current.get(key)===handler)backHandlers.current.delete(key);};
 };
 const [selectedAddress,setSelectedAddress]=useState<string|null>(null),[addressesLoading,setAddressesLoading]=useState(false),[addressesFailed,setAddressesFailed]=useState(false);
 const [addresses,setAddresses]=useState<SavedAddress[]>([]),[methods,setMethods]=useState<Record<string,'delivery'|'store_pickup'>>({}),[addressIds,setAddressIds]=useState<Record<string,string>>({}),[quote,setQuote]=useState<GeneralCartQuote|null>(null),[orders,setOrders]=useState<GeneralOrder[]>([]),[orderPage,setOrderPage]=useState(0),[reasons,setReasons]=useState<Record<string,string>>({}),[cardKey,setCardKey]=useState<string|null>(null),[cardParent,setCardParent]=useState<string|null>(null);
 const cartRevision=useRef(0);
 const lock=useRef(false),active=useRef(true),operation=useRef<PendingCheckout|null>(null),quotedGroups=useRef<GeneralCartGroup[]>([]);
 const storageKey=pendingGeneralKey('checkout',ownerId,marketId),[retryReady,setRetryReady]=useState(false);
 useEffect(()=>{active.current=true;const generation=++feedGeneration.current;let current=true;setFlags(null);setFeedStatus('loading');setProducts([]);setPage(0);setMore(false);setCart([]);setRoutes([]);setArrivals(false);setCardParent(null);setCardKey(null);operation.current=null;setRetryReady(false);
  readGeneralPending<PendingCheckout>(storageKey).then(saved=>{if(current){operation.current=saved;setRetryReady(true);}}).catch(()=>{if(current)setError('Checkout retry storage is unavailable. Payment is disabled.');});
  if(!favsHost&&!footprintsHost)freshDiscovery(marketId).then(result=>{
   if(current&&feedGeneration.current===generation){feedOrder.current=result;setProducts(result.rows);setMore(result.more);setFeedStatus('ready');}
  }).catch(()=>{if(current&&feedGeneration.current===generation)setFeedStatus('error');});else setFeedStatus('ready');
  const initialCartRead=++cartRevision.current;
  void readGeneralCart(marketId).then(rows=>{if(current&&initialCartRead===cartRevision.current)setCart(rows);}).catch(()=>{});
  generalCatalogueState(marketId).then(async access=>{
   if(!current)return;
   setFlags(access);
   if(access.checkout_enabled&&access.card_enabled&&Platform.OS!=='web'){
    const {data}=await supabase.functions.invoke('wantiss-general-payments',{body:{action:'availability'}});
    if(current&&data?.enabled&&typeof data.publishable_key==='string')setCardKey(data.publishable_key);
   }
  }).catch(()=>{});
  return()=>{current=false;active.current=false;};},[marketId,ownerId,storageKey,attempt,favsHost,footprintsHost]);
 // A persisted language change must not reset checkout, pending payment, cart selection, or navigation.
 useEffect(()=>{
  const previous=localeScope.current;
  localeScope.current={ownerId,marketId,locale:displayLocale};
  if(previous.ownerId!==ownerId||previous.marketId!==marketId||previous.locale===displayLocale)return;
  let current=true;const generation=++feedGeneration.current;
  if(!favsHost&&!footprintsHost){
   setFeedStatus('loading');setProducts([]);setPage(0);setMore(false);
   void freshDiscovery(marketId).then(result=>{
    if(current&&active.current&&feedGeneration.current===generation){feedOrder.current=result;setProducts(result.rows);setMore(result.more);setFeedStatus('ready');}
   }).catch(()=>{if(current&&active.current&&feedGeneration.current===generation)setFeedStatus('error');});
  }
  const revision=++cartRevision.current;
  void readGeneralCart(marketId).then(rows=>{if(current&&active.current&&revision===cartRevision.current)setCart(rows);}).catch(()=>{});
  const ids=routeSnapshot.current.flatMap(route=>[
   ...('product' in route?[route.product.id]:[]),
   ...(route.kind==='showcase'?(route.items??[]).map(item=>item.id):[]),
   ...(route.kind==='checkout'&&route.direct?[route.direct.product.id]:[])
  ]);
  if(ids.length)void readGeneralProductCards(marketId,ids).then(rows=>{
   if(!current||!active.current||feedGeneration.current!==generation)return;
   const index=new Map(rows.map(row=>[row.id,row]));
   const localized=(item:GeneralProduct)=>mergeGeneralLocalizedDisplay(item,index.get(item.id));
   setRoutes(previous=>previous.map(route=>{
    if(route.kind==='showcase')return {...route,product:localized(route.product),items:route.items?.map(localized)};
    if(route.kind==='checkout'&&route.direct)return {...route,direct:{...route.direct,product:localized(route.direct.product)}};
    if('product' in route)return {...route,product:localized(route.product)};
    return route;
   }));
  }).catch(()=>{});
  return()=>{current=false;};
 },[ownerId,marketId,displayLocale,favsHost,footprintsHost]);
 const actualAvailability=flags?.catalogue_enabled??(products.length>0);
 useEffect(()=>{onAvailability(actualAvailability);},[actualAvailability,onAvailability]);
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(active.current)setError(msg(e));}finally{lock.current=false;if(active.current)setBusy(false);}};
 const invalidate=()=>{setQuote(null);quotedGroups.current=[];quotedVouchers.current=undefined;};
 const update=async(changes:GeneralCartChange[])=>{
  if(lock.current||operation.current)throw Error('GENERAL_CART_BUSY');
  ++cartRevision.current;lock.current=true;setBusy(true);
  try{setCart(await changeGeneralCart(marketId,changes));invalidate();}
  catch(error){
   const message=error&&typeof error==='object'&&'message' in error?String(error.message):'';
   if(/GENERAL_CART_CHANGED|GENERAL_ITEM_UNAVAILABLE/.test(message)){
    invalidate();
    const latest=await readGeneralCart(marketId).catch(()=>null);
    if(latest&&active.current)setCart(latest);
   }
   throw error;
  }
  finally{lock.current=false;if(active.current)setBusy(false);}
 };
 const cartCount=cart.reduce((count,item)=>count+item.quantity,0);
 useEffect(()=>{onCartCount?.(cartCount);},[cartCount,onCartCount]);
 const loadAddresses=useCallback(async()=>{
  setAddressesLoading(true);setAddressesFailed(false);
  try{
   const result=await readSavedAddresses(ownerId);
   if(result.error)throw result.error;
   if(active.current)setAddresses((result.data??[]) as SavedAddress[]);
  }catch{if(active.current)setAddressesFailed(true);}
  finally{if(active.current)setAddressesLoading(false);}
 },[ownerId]);
 const defaultAddress=addresses.find(address=>address.is_default)?.id??null;
 const delivery={addresses:addresses.map(address=>savedAddressPresentation(address)),selectedId:selectedAddress??defaultAddress,defaultId:defaultAddress,
  account:{ownerId,loading:addressesLoading,failed:addressesFailed,refresh:loadAddresses}};
 const showCart=()=>{
  if(currentRoute?.kind!=='cart')push({kind:'cart'});
  void loadAddresses();
  void run(async()=>{
   const revision=++cartRevision.current;
   const rows=await readGeneralCart(marketId);
   if(active.current&&revision===cartRevision.current)setCart(rows);
  });
 };
 const openProduct=(product:GeneralProduct,items?:GeneralProduct[],offers=true)=>push({kind:'showcase',product,items,offers});
 useEffect(()=>{
  if(!request||!state||handled.current===request)return;
  if(!state.catalogue_enabled&&(request.kind==='directProduct'||request.kind==='product'||request.kind==='categories'||request.kind==='inquiry'||request.kind==='shop'||request.kind==='shopCatalogue'||request.kind==='saved'||request.kind==='footprints')){handled.current=request;onRequestHandled();Alert.alert(t('General shopping'),t('The General catalogue is unavailable in this market.'));onExit?.();return;}
  if(!state.catalogue_enabled&&request.kind!=='arrivals'&&request.kind!=='orders'&&request.kind!=='favShops')return;
  handled.current=request;
  if(request.kind==='arrivals'){setArrivals(true);setRoutes([]);}
  else if(request.kind==='favShops')push({kind:'favShops'});
  else if(request.kind==='footprints')push({kind:'footprints',initialTab:request.initialTab});
  else if(request.kind==='categories')push({kind:'categories'});
  else if(request.kind==='cart')void showCart();
  else if(request.kind==='orders')showOrders();
  else if(request.kind==='saved')showSaved();
  else if(request.kind==='product')openProduct(request.product);
  else if(request.kind==='directProduct')openDetails(request.product);
  else if(request.kind==='shop'||request.kind==='shopCatalogue')push({kind:'shop',product:request.product,pane:request.kind==='shopCatalogue'?'catalog':'home'});
  else if(request.kind==='inquiry'){openDetails(request.product);if(request.action!=='product')prepare(request.product,request.selection?.mediaIndex??0,request.selection,undefined,false,request.action==='buy');}
  else if(products.length)openProduct(products[0],undefined,false);
  else void run(async()=>{
   const {rows:items}=await freshDiscovery(marketId);
   if(!active.current)return;
   if(items.length)openProduct(items[0],items,false);
   else Alert.alert(t('Showcase'),t('There are no products available in this market yet.'));
  });
  onRequestHandled();
 },[request,state,products]);
 // Only non-transactional browsing routes resume. Products are re-resolved under current market rules.
 type ResumeRoute={kind:string;productId?:string;photo?:number;initialSku?:string;skuId?:string;pane?:'home'|'catalog';collection?:string;query?:string;categoryId?:string;title?:string;excludeId?:string;visualProductId?:string;initialTab?:'channels';offers?:boolean;resumeProductId?:string;resumePhoto?:number;itemsIds?:string[]};
 const navigationKey=continuityKey(ownerId,marketId,footprintsHost?'footprints-routes':favsHost?'favs-routes':'general-routes');
 const [restoredKey,setRestoredKey]=useState<string>();
 const incoming=useRef(request);incoming.current=request;
 useEffect(()=>{
  if(!flags||restoredKey===navigationKey)return;
  let alive=true;
  if(request||routes.length||!flags.catalogue_enabled){setRestoredKey(navigationKey);return;}
  void loadContinuity<{routes:ResumeRoute[];arrivals:boolean}>(navigationKey).then(async data=>{
   if(!alive||incoming.current||!data||!Array.isArray(data.routes))return;
   const snapshot=data.routes.slice(0,30);
   const rows=await readGeneralProductCards(marketId,snapshot.flatMap(r=>[...(typeof r.productId==='string'?[r.productId]:[]),...(Array.isArray(r.itemsIds)?r.itemsIds.filter(id=>typeof id==='string').slice(0,100):[]),...(typeof r.resumeProductId==='string'?[r.resumeProductId]:[])]));
   if(!alive||incoming.current)return;
   const result:ShoppingRoute[]=[];
   for(const r of snapshot){const p=rows.find(row=>row.id===r.productId);let next:RouteDestination|undefined;
    if((r.kind==='detail'||r.kind==='showcase'||r.kind==='shop'||r.kind==='compare'||r.kind==='watch')&&!p)break;
    if(r.kind==='detail'&&p)next={kind:'detail',product:p,photo:Math.max(0,Math.min(50,Number(r.photo)||0)),initialSku:p.skus.some(s=>s.id===r.initialSku)?r.initialSku:undefined};
    else if(r.kind==='showcase'&&p)next={kind:'showcase',product:p,offers:r.offers,items:r.itemsIds?.flatMap(id=>{const found=rows.find(x=>x.id===id);return found?[found]:[];}),resumeProductId:rows.some(x=>x.id===r.resumeProductId)?r.resumeProductId:undefined,resumePhoto:r.resumePhoto};
    else if(r.kind==='shop'&&p)next={kind:'shop',product:p,pane:r.pane==='catalog'?'catalog':'home'};
    else if((r.kind==='compare'||r.kind==='watch')&&p&&p.skus.some(s=>s.id===r.skuId))next={kind:r.kind,product:p,skuId:r.skuId!};
    else if(r.kind==='saved'||r.kind==='hidden'||r.kind==='categories'||r.kind==='favShops')next={kind:r.kind};
    else if(r.kind==='footprints')next={kind:'footprints',initialTab:r.initialTab};
    else if(r.kind==='savedManage'&&typeof r.collection==='string')next={kind:'savedManage',collection:r.collection};
    else if(r.kind==='categoryResults'&&r.categoryId&&r.title)next={kind:'categoryResults',categoryId:r.categoryId,title:r.title};
    else if((r.kind==='search'||r.kind==='results')&&typeof r.query==='string')next={kind:r.kind,query:r.query,excludeId:r.excludeId,visualProductId:r.visualProductId};
    if(!next)break;result.push({...next,key:++sequence.current});
   }
   if(alive&&!incoming.current){setRoutes(previous=>previous.length?previous:result);if(data.arrivals)setArrivals(true);}
  }).catch(()=>{}).finally(()=>{if(alive)setRestoredKey(navigationKey);});
  return()=>{alive=false;};
 },[navigationKey,flags,request,restoredKey]);
 useEffect(()=>{if(restoredKey!==navigationKey)return;const snapshot:ResumeRoute[]=[];
  for(const route of routes){
   if(['prepare','cart','checkout','orders','message','similarShops'].includes(route.kind))break;
   const {key,...data}=route;const product='product' in data?data.product:undefined;
   const {kind}=data;let serialized:ResumeRoute={kind,...(product?{productId:product.id}:{})};
   for(const field of ['photo','initialSku','skuId','pane','collection','query','categoryId','title','excludeId','visualProductId','initialTab','offers','resumeProductId','resumePhoto'] as const)if(field in data)Object.assign(serialized,{[field]:(data as unknown as Record<string,unknown>)[field]});
   if(route.kind==='showcase'){const source=route.items??products;serialized.itemsIds=source.slice(0,100).map(x=>x.id);if(route.resumeProductId&&!serialized.itemsIds.includes(route.resumeProductId))serialized.itemsIds.push(route.resumeProductId);}
   snapshot.push(serialized);
  }
  void storeContinuity(navigationKey,{routes:snapshot,arrivals}).catch(()=>{});
 },[navigationKey,restoredKey,routes,arrivals,products]);
 const hasOpenShowcase=routes.some(route=>route.kind==='showcase'&&!route.items);
 useEffect(()=>{
  if(!favsHost||!hasOpenShowcase||products.length)return;
  let current=true;setFeedStatus('loading');
  void freshDiscovery(marketId).then(result=>{if(current&&active.current){feedOrder.current=result;setProducts(result.rows);setMore(result.more);setFeedStatus('ready');}}).catch(()=>{if(current&&active.current)setFeedStatus('error');});
  return()=>{current=false;};
 },[favsHost,hasOpenShowcase,marketId,products.length]);
 const loadMoreProducts=()=>void run(async()=>{
  const generation=feedGeneration.current,order=feedOrder.current;
  const next=await discoveryPage(marketId,order.ids,order.next);
  if(!active.current||feedGeneration.current!==generation)return;
  feedOrder.current={ids:order.ids,next:next.next};
  setProducts(previous=>[...previous,...next.rows.filter(product=>!previous.some(item=>item.id===product.id))]);
  setPage(previous=>previous+1);
  setMore(next.more);
 });
 useEffect(()=>{
  if(!showFeed||!more||busy||error||arrivals||currentRoute)return;
  feedPager.current=loadMoreProducts;
  return()=>{if(feedPager.current===loadMoreProducts)feedPager.current=null;};
 },[feedPager,showFeed,more,busy,error,arrivals,currentRoute,page,marketId]);
 useEffect(()=>{
  if(!feedRefresh||!showFeed||favsHost||footprintsHost||currentRoute||arrivals||busy||feedStatus==='loading')return;
  let current=true;
  const refresh=async()=>{
   if(!current||lock.current||!active.current)return false;
   const generation=feedGeneration.current;
   lock.current=true;setBusy(true);setError('');
   try{
    const result=await freshDiscovery(marketId);
    if(!active.current||feedGeneration.current!==generation)return false;
    feedOrder.current=result;setProducts(result.rows);setPage(0);setMore(result.more);setFeedStatus('ready');return true;
   }catch{
    if(active.current&&feedGeneration.current===generation){if(!products.length)setFeedStatus('error');else setError('Could not refresh products. Pull to retry.');}
    return false;
   }finally{lock.current=false;if(active.current)setBusy(false);}
  };
  feedRefresh.current=refresh;
  return()=>{current=false;if(feedRefresh.current===refresh)feedRefresh.current=null;};
 },[feedRefresh,showFeed,favsHost,footprintsHost,currentRoute,arrivals,busy,feedStatus,marketId,ownerId,products.length]);
 useDiscoveryReturn(showFeed&&!favsHost&&!footprintsHost&&!currentRoute&&!arrivals,()=>{void feedRefresh?.current?.();});
 const showOrders=()=>{if(currentRoute?.kind!=='orders')push({kind:'orders'});void run(async()=>{setOrders(await listGeneralOrders(null,0));setOrderPage(0);});};
 const direct=currentRoute?.kind==='checkout'?currentRoute.direct:undefined;
 const directSku=direct?.product.skus.find(sku=>sku.id===direct.selection.options.sku);
 const selectedCart=selectedGeneralReviewItems(cart);
 const selected:GeneralCartItem[]=direct?[...generalReviewRows(direct.product,direct.review?.selections??[direct.selection],direct.review?.quantityQuote),...(direct.review?.addons??[])]:selectedCart;
 // Until the review metadata is supported by order placement, never charge for a
 // draft that would lose merchant notes or additional selections.
 const reviewOnly=!!direct?.review&&(!!direct.review.note||direct.review.selections.length!==1||direct.review.addons.length>0)||!generalReviewPaymentEnabled(state,selected,directSku);
 const merchants=[...new Set(selected.map(x=>x.business_id))];
 const quoteCart=()=>run(async()=>{if(reviewOnly||!state?.checkout_enabled)throw Error('GENERAL_CHECKOUT_DISABLED');if(operation.current)throw Error('PENDING_PAYMENT');const groups:GeneralCartGroup[]=merchants.map(id=>({business_id:id,items:selected.filter(i=>i.business_id===id).map(i=>({sku_id:i.sku_id,quantity:i.quantity})),fulfillment_method:methods[id]??'delivery',...((methods[id]??'delivery')==='delivery'?{address_id:addressIds[id]??delivery.selectedId??addresses[0]?.id}: {})}));const choices:GeneralVoucherChoices={merchant:Object.fromEntries(Object.entries(voucherChoices.merchant).filter(([id])=>merchants.includes(id)))};const vouchers=Object.keys(choices.merchant).length?choices:undefined;const q=vouchers?await quoteGeneralVouchers(marketId,groups,vouchers):await quoteGeneralCart(marketId,groups);quotedGroups.current=groups;quotedVouchers.current=vouchers;setQuote(q);});
 const executePayment=async(pending:PendingCheckout)=>{if(!retryReady)throw Error('RETRY_STORAGE_UNAVAILABLE');
  await writeGeneralPending(storageKey,pending);operation.current=pending;
  let p:GeneralCheckout;
  try{p=pending.vouchers?await beginGeneralVoucherCheckout(marketId,pending.groups,pending.rail,pending.key,pending.quote,pending.vouchers):await beginGeneralCheckout(marketId,pending.groups,pending.rail,pending.key,pending.quote);}
  catch(e){const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(/GENERAL_QUOTE_CHANGED|GENERAL_STOCK_CHANGED|GENERAL_ITEM_UNAVAILABLE|GENERAL_RESUME_PENDING_CARD|GENERAL_VOUCHER_(UNAVAILABLE|LIMIT|MINIMUM|NO_VALUE|CHECKOUT_DISABLED)/.test(m)){await clearGeneralPending(storageKey);operation.current=null;invalidate();}throw e;}
  if(pending.rail==='card'&&p.payment_state==='unpaid'&&!p.cancelled){setCardParent(p.id);setRoutes(previous=>[...previous.slice(0,-1),{kind:'orders',key:++sequence.current}]);setOrders(await listGeneralOrders());return;}
  await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setRoutes(previous=>[...previous.slice(0,-1),{kind:'orders',key:++sequence.current}]);
 };
 const confirmPayment=(pending:PendingCheckout)=>Alert.alert(t('Confirm checkout'),generalMoney(pending.quote.total_minor,pending.quote.currency)+' · '+pending.rail,[{text:t('Cancel'),style:'cancel'},{text:t('Confirm'),onPress:()=>void run(()=>executePayment(pending))}]);
 const pay=(rail:'wallet'|'card')=>{if(reviewOnly||!state?.checkout_enabled||!quote||!retryReady||!quote.payment_methods.includes(rail)||(rail==='card'&&!cardKey))return;const q=quote,groups=quotedGroups.current,vouchers=quotedVouchers.current,hash=JSON.stringify([marketId,groups,rail,q.total_minor,q.currency,...(vouchers?[vouchers]:[])]);if(operation.current&&operation.current.hash!==hash){setError('Resume the previously confirmed checkout first.');return;}confirmPayment(operation.current??{hash,key:generalOperationId(),rail,groups,quote:q,...(vouchers?{vouchers}: {})});};
 const cardDone=()=>{setCardParent(null);void run(async()=>{await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setRoutes(previous=>[...previous.slice(0,-1),{kind:'orders',key:++sequence.current}]);});};
 const unavailableFeed=showFeed&&feedStatus==='loading'?<GeneralFeedLoading/>:
  showFeed&&feedStatus==='error'?<PreviewEmpty title={t('Products could not load')} message={t('Try again to load products in this market.')} actionLabel={t('Retry')} onAction={()=>setAttempt(value=>value+1)}/>:undefined;
 if(!state||(!state.catalogue_enabled&&!arrivals&&!routes.some(route=>route.kind==='favShops')))return renderFeed(unavailableFeed);
 const close=()=>{
  if(busy)return;
  if(onExit&&routes.length<=1){onExit();return;}
  if(currentRoute){setRoutes(previous=>previous.slice(0,-1));if(routes.length===1)onRootClose?.();}
  else setArrivals(false);
  setError('');
 };
 const hardwareBack=()=>{if(saveProduct){closeSave();return;}if(backHandlers.current.get(currentRoute?.key??0)?.())return;close();};
 const line={color:c.mut,fontSize:12},heading={fontSize:15,fontWeight:'400' as const,color:c.ink};
 // Loaded only when the independently guarded provider is available.
 const CardPayment=cardKey&&cardParent?(require('./GeneralCardPayment').GeneralCardPayment as React.ComponentType<CardPaymentProps>):null;
 const openDetails=(product:GeneralProduct,photo=0,initialSku?:string)=>{push({kind:'detail',product,photo,initialSku});void loadAddresses();};
 const prepare=(product:GeneralProduct,photo=0,selection?:PreviewSelection,editing?:GeneralCartItem,quick=false,buy=false)=>{
  const sku=editing?.sku_id??(product.skus.length===1?product.skus[0].id:'');
  push({kind:'prepare',product,selection:selection??{options:{sku},quantity:editing?.quantity??1,mediaIndex:photo},editing,quick,buy});
  if(!quick)void loadAddresses();
 };
 const openExactOffer=async(id:string,skuId:string)=>{const [product]=await readGeneralProductCards(marketId,[id]);if(!product?.skus.some(s=>s.id===skuId)||!active.current)throw Error('GENERAL_ITEM_UNAVAILABLE');openDetails(product,0,skuId);};
 const addSavedToCart=async(rows:SavedCartSelection[])=>{
  if(!rows.length||rows.length>100||!active.current)throw Error('GENERAL_INVALID_CART');
  const fresh=await readGeneralCart(marketId);
  const changes=rows.map(row=>{if(!saved.products.some(p=>p.skus.some(s=>s.id===row.skuId&&s.available)))throw Error('GENERAL_ITEM_UNAVAILABLE');const old=fresh.find(x=>x.sku_id===row.skuId);return {sku_id:row.skuId,quantity:(old?.quantity??0)+row.quantity,expected_quantity:old?.quantity??0};});
  if(lock.current||operation.current)throw Error('GENERAL_CART_BUSY');
  lock.current=true;++cartRevision.current;setBusy(true);
  try{const result=await addSavedGeneralCart(marketId,changes);if(active.current){setCart(result);invalidate();}}
  catch(e){const latest=await readGeneralCart(marketId).catch(()=>null);if(!latest||!changes.every(ch=>latest.some(x=>x.sku_id===ch.sku_id&&x.quantity===ch.quantity)))throw e;if(active.current){setCart(latest);invalidate();}}
  finally{lock.current=false;if(active.current)setBusy(false);}
  if(active.current)setCartNotice('Selected variants added to cart');
 };
 const quickAdd=(product:GeneralProduct)=>prepare(product,0,undefined,undefined,true);
 const savePrepared=async(selection:PreviewSelection,editing?:GeneralCartItem,review?:GeneralPreparedReview)=>{
  const sku_id=selection.options.sku;
  const quantity=selection.quantity;
  const changes:GeneralCartChange[]=!editing?(review?.selections??[selection]).map(row=>({sku_id:row.options.sku,delta:row.quantity,selected:true})):
   editing.sku_id===sku_id?[{sku_id,quantity,expected_quantity:editing.quantity}]:
   [{sku_id:editing.sku_id,quantity:0,expected_quantity:editing.quantity},{sku_id,delta:quantity,selected:editing.selected?true:undefined}];
  await update(changes);
  setRoutes(previous=>previous.at(-1)?.kind==='prepare'?previous.slice(0,-1):previous);
  setCartNotice(editing?'Cart updated':'Added to your cart');
 };
 const reviewPurchase=(product:GeneralProduct,selection?:PreviewSelection,photo=0)=>prepare(product,photo,selection,undefined,false,true);
 const continuePurchase=async(product:GeneralProduct,selection:PreviewSelection,review?:GeneralPreparedReview)=>{
  // Use the existing authenticated quote/payment route, without adding unrelated cart lines.
  // Review is a navigation-only action. Payment guards are evaluated at quote/pay, not here.
  const selections=review?.selections??[selection];
  if(generalReviewRows(product,selections,review?.quantityQuote).length!==selections.length||!selections.length)throw Error('GENERAL_ITEM_UNAVAILABLE');
  invalidate();
  setAddressIds(previous=>{const next={...previous};delete next[product.business_id];return next;});
  push({kind:'checkout',direct:{product,selection,review}});
 };
 const messageShop=(product:GeneralProduct)=>push({kind:'message',product});
 const openShowcase=()=>{if(products[0])openProduct(products[0],undefined,false);};
 const showCheckout=()=>{invalidate();push({kind:'checkout'});};
 const cards=showFavorites?saved.products:products;
 const renderOrderPanel=(panel:'checkout'|'orders')=>panel==='checkout'?<GeneralCheckoutWorkspace marketId={marketId} items={selected} delivery={delivery} initialNotes={direct?.review?.note?{[direct.product.business_id]:direct.review.note}:undefined} addonIds={direct?.review?.addons.map(row=>row.sku_id)}
  methods={methods} addressIds={addressIds} fallbackAddressId={addresses[0]?.id} quote={quote} busy={busy} locked={!!operation.current} retryReady={retryReady}
  voucherChoices={voucherChoices} onVoucherChoices={value=>{if(!busy&&!operation.current){setVoucherChoices(value);invalidate();}}} cardAvailable={!!cardKey} paymentEnabled={!reviewOnly&&state.checkout_enabled} error={t(error)} onBack={close} onDelivery={value=>{setSelectedAddress(value.selectedId);invalidate();}}
  onMerchantAddress={(id,value)=>{if(value.selectedId){setAddressIds(previous=>({...previous,[id]:value.selectedId!}));invalidate();}}}
  onMethod={(id,value)=>{setMethods(previous=>({...previous,[id]:value}));invalidate();}} onQuote={quoteCart} onPay={pay}
  onResume={operation.current&&retryReady&&!busy&&!cardParent?()=>{if(operation.current)confirmPayment(operation.current);}:undefined}/>:
 <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
 <CartHeader title={t('General orders')} onBack={close}/>
 <ScrollView contentContainerStyle={{padding:14,gap:12}} keyboardShouldPersistTaps="handled">
 <><Action c={c} label={t('Refresh orders')} onPress={showOrders} disabled={busy}/>{orders.map(o=><View key={o.id} style={{borderBottomWidth:1,borderColor:c.line,gap:6,paddingBottom:8}}><Text style={heading}>{o.merchant_name} · {o.state.replaceAll('_',' ')}</Text><Text style={line}>{o.payment_state.replaceAll('_',' ')} · {generalMoney(o.total_minor,o.currency)}</Text>{o.items.map(i=><Text key={i.sku_id} style={{color:c.ink}}>{i.quantity} × {i.title} · {i.sku_name}</Text>)}{o.fulfillment_reference?<Text style={line}>{o.fulfillment_reference}</Text>:null}<GeneralOrderDetailsPanel order={o} merchant={false} colors={{ink:c.ink,muted:c.mut,accent:MAGENTA,surface:c.bg,line:c.line}}/>
 {o.state==='payment_pending'&&o.payment_rail==='card'&&cardKey?<Action c={c} label={t('Resume card payment')} disabled={busy} onPress={()=>setCardParent(o.parent_id)}/>:null}
 {o.state==='awaiting_acceptance'&&o.payment_state==='paid'?<Action c={c} label={t('Cancel before acceptance')} disabled={busy} onPress={()=>Alert.alert(t('Cancel order'),t('The original payment rail will be refunded.'),[{text:t('Keep order')},{text:t('Cancel order'),style:'destructive',onPress:()=>void run(async()=>{await generalOrderAction(o.id,'cancel');setOrders(await listGeneralOrders());})}])}/>:null}
 {o.state==='shipped'&&o.payment_state==='paid'?<Action c={c} label={t('Confirm receipt')} disabled={busy} onPress={()=>Alert.alert(t('Confirm receipt'),t('Only confirm if you received the goods. This starts the return window.'),[{text:t('Not received')},{text:t('Received'),onPress:()=>void run(async()=>{await generalOrderAction(o.id,'confirm_receipt');setOrders(await listGeneralOrders());})}])}/>:null}
 {o.state==='delivered'&&o.payment_state==='paid'&&o.settle_after&&Date.parse(o.settle_after)>Date.now()?<><TextInput placeholder={t('Reason for return')} placeholderTextColor={c.mut} value={reasons[o.id]??''} onChangeText={v=>setReasons(x=>({...x,[o.id]:v}))} style={{borderWidth:1,borderColor:c.line,color:c.ink,padding:8,borderRadius:8}}/><Action c={c} label={t('Request return')} disabled={busy||(reasons[o.id]??'').trim().length<3} onPress={()=>void run(async()=>{await generalOrderAction(o.id,'request_return',reasons[o.id]);setOrders(await listGeneralOrders());})}/></>:null}
 </View>)}{!orders.length?<Text style={line}>{t('No General orders yet.')}</Text>:null}<View style={{flexDirection:'row',gap:6}}>{orderPage>0?<Action c={c} label={t('Previous')} disabled={busy} onPress={()=>void run(async()=>{setOrders(await listGeneralOrders(null,(orderPage-1)*30));setOrderPage(v=>v-1);})}/>:null}{orders.length===30?<Action c={c} label={t('Next')} disabled={busy} onPress={()=>void run(async()=>{setOrders(await listGeneralOrders(null,(orderPage+1)*30));setOrderPage(v=>v+1);})}/>:null}</View></>
 {CardPayment&&cardParent&&cardKey?<CardPayment parentId={cardParent} publishableKey={cardKey} onClose={cardDone}/>:null}
 {error?<Text accessibilityRole="alert" style={{color:c.accent}}>{t(error)}</Text>:null}
 </ScrollView></SafeAreaView>;
 const generalQuickAction=(action:GeneralQuickAction)=>{if(action==='home')goHome();else if(action==='orders')showOrders();else if(action==='saved')showSaved();else if(action==='messages'&&cartHost?.onMessages){setRoutes([]);setArrivals(false);cartHost.onMessages();}else if(onDirectoryAction){setRoutes([]);setArrivals(false);onDirectoryAction(action);}};
 return <GeneralQuickActionContext.Provider value={generalQuickAction}><GeneralCoverMedia marketId={marketId} ownerId={ownerId}>
 {renderFeed(showFeed&&visibleProducts.length>0?<><GeneralLiveTypographyContext.Provider value={true}>
  <GeneralProductGrid products={visibleProducts} marketId={marketId} onProduct={openProduct} onOptions={recommendation.ready?productOptions:undefined}/>
  {more&&busy?<ActivityIndicator color={MAGENTA}/>:null}
 </GeneralLiveTypographyContext.Provider></>:showFeed&&products.length>0&&recommendation.ready?<PreviewEmpty title={t('No recommendations to show')} message={t('Restore hidden products to see more recommendations.')} onAction={showHidden} actionLabel={t('Hidden products')}/>:showFavorites&&state.catalogue_enabled?(cards.length?<GeneralLiveTypographyContext.Provider value={true}><GeneralProductGrid products={cards} marketId={marketId} onProduct={product=>openProduct(product,cards)}/></GeneralLiveTypographyContext.Provider>:
  saved.pending?<ActivityIndicator color={MAGENTA}/>:<PreviewEmpty title={t(saved.error?'Could not load saved products':'Your saved products')} message={t(saved.error?'Try loading your saved products again.':'Save a product to find it here.')} onAction={saved.error?saved.retry:undefined} actionLabel={t('Retry')}/>):unavailableFeed)}
 {error&&!currentRoute?<Text accessibilityRole="alert" style={line}>{t(error)}</Text>:null}
 <GeneralLiveTypographyContext.Provider value={true}><Modal visible={!!currentRoute||arrivals} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={hardwareBack}>
 <View style={{flex:1,backgroundColor:c.bg}}>
 {arrivals?<View pointerEvents={arrivalsVisible?'auto':'none'} aria-hidden={!arrivalsVisible}
  style={[StyleSheet.absoluteFill,{opacity:arrivalsVisible||arrivalsBehindSheet?1:0}]} accessibilityElementsHidden={!arrivalsVisible}
  importantForAccessibility={arrivalsVisible?'auto':'no-hide-descendants'}>
  <PreviewBackProvider register={registerBack(0,arrivalsVisible)}>
   <GeneralArrivals marketId={marketId} active={arrivalsVisible} onBack={close} onCart={showCart}
    onProduct={product=>openDetails(product)} onQuick={quickAdd} onSaved={showSaved}/>
  </PreviewBackProvider>
 </View>:null}
 {routes.map((route,index)=>{
  const visible=currentRoute?.key===route.key;
  const behindSheet=currentRoute?.kind==='prepare'&&index===routes.length-2;
  const toShop=(product:GeneralProduct,pane:'home'|'catalog'='home')=>push({kind:'shop',product,pane});
  return <View key={route.key} pointerEvents={visible?'auto':'none'} aria-hidden={!visible}
   style={[StyleSheet.absoluteFill,{opacity:visible||behindSheet?1:0}]} accessibilityElementsHidden={!visible}
   importantForAccessibility={visible?'auto':'no-hide-descendants'}>
   <PreviewBackProvider register={registerBack(route.key,visible)}>
    {route.kind==='favShops'||route.kind==='similarShops'?<GeneralFollowedShopsWorkspace relatedShop={route.kind==='similarShops'?route.source:undefined} onSimilarShop={source=>push({kind:'similarShops',source})} marketId={marketId} ownerId={ownerId} active={visible} onBack={close} onShop={product=>toShop(product,'catalog')} onProduct={openDetails} onSimilar={product=>push({kind:'results',query:product.category,excludeId:product.id,visualProductId:product.id})} onQuickAction={generalQuickAction}/>:route.kind==='categories'?<GeneralCategoryBrowser marketId={marketId} ownerId={ownerId} dark={dark} onBack={close} onCart={state.catalogue_enabled?showCart:undefined} onResults={node=>push({kind:'categoryResults',categoryId:node.id,title:categoryName(node,locale)})}/>:
     route.kind==='footprints'?<GeneralFootprints onAroundOpen={featureChannels?(feature,id)=>{if(!featureChannels.available.includes(feature)||featureChannels.offline)return false;featureChannels.onLaunch(feature,id);return true;}:undefined} ownerId={ownerId} marketId={marketId} dark={dark} active={visible} onBack={close} onProduct={openDetails} onShop={product=>toShop(product,'catalog')} onSimilar={product=>push({kind:'results',query:product.category,excludeId:product.id,visualProductId:product.id})} onSave={preferences.ready?preferences.save:undefined} onQuickAction={action=>{if(footprintsHost&&action!=='home'&&action!=='orders'&&action!=='saved')onExit?.();generalQuickAction(action);}}/>:route.kind==='categoryResults'?<GeneralSearchCatalogue query="" categoryId={route.categoryId} categoryTitle={route.title} marketId={marketId} active={visible} onBack={close} onProduct={openDetails} saved={preferences.saved} onToggleSave={preferences.ready?toggleListingSave:undefined}/>:
     route.kind==='showcase'?<GeneralShowcase initialProduct={route.product} resumeProductId={route.resumeProductId} resumePhoto={route.resumePhoto} onRemember={(id,photo)=>setRoutes(prev=>prev.map(r=>r.key===route.key&&r.kind==='showcase'&&(r.resumeProductId!==id||r.resumePhoto!==photo)?{...r,resumeProductId:id,resumePhoto:photo}:r))} products={route.offers?[route.product,...visibleRecommendations(route.items??products,recommendation.hidden).filter(item=>item.id!==route.product.id)]:visibleRecommendations(route.items??products,recommendation.hidden)}
      marketId={marketId} active={visible} cartCount={cartCount} preferences={preferences} offers={route.offers} onHide={recommendation.ready?product=>hideProduct(product,true):undefined} onHidden={showHidden} onCompare={product=>{const skuId=product.skus.find(s=>s.available)?.id??product.skus[0]?.id;if(skuId)push({kind:'compare',product,skuId});}} onWatch={product=>{const skuId=product.skus.find(s=>s.available)?.id??product.skus[0]?.id;if(skuId)push({kind:'watch',product,skuId});}} onSaved={showSaved} onSave={toggleListingSave} onBuy={reviewPurchase} onMessage={messageShop} onPreferenceError={preferenceError} onBack={close} onDetails={(product,photo,adding)=>adding?prepare(product,photo):openDetails(product,photo)}
      onStore={toShop} onCart={showCart} onHome={goHome} onMore={!route.items&&more&&!busy&&!error?loadMoreProducts:undefined}/>:
     route.kind==='detail'?<GeneralProductPresentation product={route.product} marketId={marketId} active={visible} cartCount={cartCount}
      initialPhoto={route.photo} initialSku={route.initialSku} onSelectionRemember={value=>setRoutes(previous=>previous.map(r=>r.key===route.key&&r.kind==='detail'&&(r.photo!==value.mediaIndex||r.initialSku!==value.options.sku)?{...r,photo:value.mediaIndex,initialSku:value.options.sku}:r))} preferences={preferences} delivery={delivery} onDelivery={value=>{setSelectedAddress(value.selectedId);invalidate();}} onSaved={showSaved} onOffers={skuId=>push({kind:'compare',product:route.product,skuId})} onWatch={skuId=>push({kind:'watch',product:route.product,skuId})} onHidden={showHidden} onPreferenceError={preferenceError} busy={busy}
      onBack={close} onStore={pane=>toShop(route.product,pane)} onCart={showCart} onPrepare={selection=>prepare(route.product,selection.mediaIndex,selection)}
      onSave={()=>toggleListingSave(route.product)} onBuy={selection=>reviewPurchase(route.product,selection)} onMessage={()=>messageShop(route.product)}
      onProduct={openDetails} onSearch={query=>push({kind:'search',query})} onHome={goHome}/>:
     route.kind==='shop'?<GeneralStorefront ownerId={ownerId} product={route.product} marketId={marketId} pane={route.pane} active={visible} cartCount={cartCount}
      onBack={close} onProduct={openDetails} onSave={toggleListingSave} onMessage={()=>messageShop(route.product)} onPrepare={quickAdd} onCart={showCart} onHome={goHome} preferences={preferences} onSaved={showSaved} onPreferenceError={preferenceError}/>:
     route.kind==='message'?<GeneralShopConversation product={route.product} marketId={marketId} ownerId={ownerId} dark={dark} visible={visible} onBack={close} onQuickAction={generalQuickAction} onAction={(product,action,selection)=>action==='product'?openDetails(product):action==='options'?prepare(product,selection?.mediaIndex??0,selection):reviewPurchase(product,selection)}/>:
     route.kind==='search'?(route.fromCart?<PreviewCartSearchScreen history={searchHistory} onBack={close}
      catalogue={{products:products.slice(0,16).map(product=>asShoppingProduct(product)),cover}}
      onSearch={query=>{onSearch(query);push({kind:'results',query,fromCart:true});}}/>:
      <PreviewSearchScreen catalogue initialQuery={route.query} history={searchHistory} onBack={close}
       onSearch={query=>{onSearch(query);push({kind:'results',query});}}/>):
     route.kind==='results'?<GeneralSearchCatalogue query={route.query} marketId={marketId} active={visible} onBack={close} onProduct={openProduct} excludeId={route.excludeId} visualProductId={route.visualProductId}
      saved={preferences.saved} onToggleSave={preferences.ready?toggleListingSave:undefined}/>:
     route.kind==='compare'?<GeneralComparisonScreen marketId={marketId} product={route.product} skuId={route.skuId} onBack={close} onOpen={openExactOffer}/>:
     route.kind==='watch'?<GeneralWatchScreen marketId={marketId} product={route.product} skuId={route.skuId} onBack={close}/>:
     route.kind==='hidden'?<GeneralHiddenScreen marketId={marketId} ids={recommendation.hidden} products={hiddenCards.products} onBack={close} onRestore={id=>recommendation.change(id,false)}/>:
     route.kind==='savedManage'?<GeneralSavedManage marketId={marketId} collection={route.collection} products={saved.products.filter(p=>!route.collection||preferences.collections[p.id]?.includes(route.collection))} onBack={close} onAdd={addSavedToCart}
      onRename={async name=>{await preferences.manageCollection(route.collection,name);setRoutes(prev=>prev.map(r=>r.key===route.key?{...route,collection:name}:r));}} onRemoveCollection={async()=>{await preferences.manageCollection(route.collection,null);setRoutes(prev=>prev.map(r=>r.key===route.key?{...route,collection:''}:r));}}/>:
     route.kind==='saved'?<GeneralSavedCatalogue ownerId={ownerId} marketId={marketId} saved={saved} collections={preferences.collections} onBack={close} onProduct={openDetails} onToggleSave={toggleSave} onManage={collection=>push({kind:'savedManage',collection})}/>: 
     route.kind==='prepare'?(route.quick&&!route.product.quantity_price_tiers?.length&&(route.product.quantity_minimum_order??1)<=1?<GeneralQuickCartOptions product={route.product} marketId={marketId} selection={route.selection}
      onBack={close} onSave={selection=>savePrepared(selection)}/>:<GeneralPurchasePreparation product={route.product} marketId={marketId} selection={route.selection} editing={!!route.editing} purchaseReview={route.buy}
      onBack={close} checkoutAvailable delivery={delivery} onDelivery={value=>{setSelectedAddress(value.selectedId);invalidate();}}
      onSave={route.buy?(selection,review)=>continuePurchase(route.product,selection,review) :(selection,review)=>savePrepared(selection,route.editing,review)}/>):
     route.kind==='cart'?<GeneralCartWorkspace marketId={marketId} items={cart} busy={busy} canEdit={(!state.checkout_enabled||retryReady)&&!operation.current} checkoutEnabled={state.checkout_enabled&&(state.wallet_enabled||state.card_enabled)}
      error={error} onChange={update} onBack={close} onHome={goHome} onOrders={showOrders} onShowcase={openShowcase}
      onEdit={(product,row)=>prepare(product,0,undefined,row)} onShop={toShop} onProduct={openDetails}
      onSearch={()=>push({kind:'search',query:'',fromCart:true})} onSimilar={(row,product)=>push({kind:'results',query:product?.category.trim()||row.title.trim().slice(0,200),excludeId:row.product_id,visualProductId:product?row.product_id:undefined,fromCart:true})} onCheckout={showCheckout} host={cartHost}
      onResume={state.checkout_enabled&&operation.current&&retryReady&&!busy&&!cardParent?
       ()=>{if(operation.current)confirmPayment(operation.current);}:undefined}
      delivery={delivery} onDelivery={value=>{setSelectedAddress(value.selectedId);invalidate();}}
      onSave={preferences.ready?items=>preferences.save(items.map(item=>item.id)):undefined}/>:
     route.kind==='orders'||route.kind==='checkout'?renderOrderPanel(route.kind):null}
   </PreviewBackProvider>
  </View>;
 })}
 {saveProduct?<ShoppingFavoriteChooser key={saveProduct.id} title={saveProduct.title} productRoute={currentRoute?.kind==='detail'}
  names={preferences.collectionNames} onDismiss={closeSave} onAssign={assignSave} manageLabel={t('View saved products')}
  onManage={()=>{closeSave();showSaved();}}/>:null}
 {cartNotice?<View pointerEvents="none" style={{position:'absolute',left:18,right:18,bottom:114,alignItems:'center'}}><Text accessibilityLiveRegion="polite" style={{color:'#fff',backgroundColor:'#382630',padding:9,borderRadius:6}}>{t(cartNotice)}</Text></View>:null}
 </View></Modal></GeneralLiveTypographyContext.Provider>
 </GeneralCoverMedia></GeneralQuickActionContext.Provider>;
}
