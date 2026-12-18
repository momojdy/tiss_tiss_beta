import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {supabase} from '../../../lib/supabase';
import {readSavedAddresses,type SavedAddress} from '../../../lib/savedAddresses';
import {beginGeneralCheckout,browseGeneralProducts,generalCatalogueState,generalMoney,generalOperationId,generalOrderAction,getPublishedGeneralImages,listGeneralOrders,quoteGeneralCart,readGeneralCart,setGeneralCart,type GeneralCartGroup,type GeneralCartItem,type GeneralCartQuote,type GeneralCatalogueState,type GeneralOrder,type GeneralProduct,type GeneralCheckout} from '../../../lib/generalCommerce';
import {clearGeneralPending,pendingGeneralKey,readGeneralPending,writeGeneralPending} from '../../../lib/generalPending';
import type {CardPaymentProps} from './GeneralCardPayment';
import {MAGENTA} from './homeConstants';
import {GeneralProductPresentation,GeneralSearchCatalogue,GeneralShowcase,GeneralStorefront} from './GeneralProductPresentation';
import {GeneralArrivals} from './GeneralArrivals';
import {PreviewProductTile} from './discovery/PreviewPrimitives';
import {useShoppingFeedTheme} from './discovery/DiscoveryPreviewFeed';
import {PreviewBackProvider} from './discovery/PreviewNavigationContext';
import {PreviewSearchScreen} from './discovery/PreviewBrowseScreens';
export type GeneralRequest={kind:'cart'|'showcase'|'arrivals'}|{kind:'product';product:GeneralProduct};
type RouteDestination=
 {kind:'showcase';product:GeneralProduct;items?:GeneralProduct[]} |
 {kind:'detail';product:GeneralProduct;photo:number;adding?:boolean} |
 {kind:'shop';product:GeneralProduct;pane:'home'|'catalog'} |
 {kind:'search'|'results';query:string};
type ShoppingRoute=RouteDestination & {key:number};
type PendingCheckout={hash:string;key:string;rail:'wallet'|'card';groups:GeneralCartGroup[];quote:GeneralCartQuote};
type Palette={bg:string;ink:string;mut:string;line:string;accent:string};
const colors=(dark:boolean):Palette=>({bg:dark?'#141414':'#fff',ink:dark?'#fff':'#242424',mut:dark?'#aaa':'#777',line:dark?'#383838':'#e4e4e4',accent:'#A74053'});
const msg=(e:unknown)=>{const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(m.includes('GENERAL_RESUME_PENDING_CARD'))return 'Open General Orders and resume or check your pending card payment before starting another checkout.';if(m.includes('GENERAL_DELIVERY_AREA_UNAVAILABLE'))return 'A merchant does not deliver to that area or accept the selected pickup method. Change the fulfillment method.';if(m.includes('GENERAL_MIXED_CURRENCY'))return 'These products cannot yet be combined across currencies.';if(m.includes('GENERAL_QUOTE_CHANGED')||m.includes('GENERAL_STOCK'))return 'Price or stock changed. Refresh your cart and request a new quote.';return 'Could not confirm. Refresh and retry the same operation before making a new payment.';};
function Action({label,onPress,c,disabled=false,primary=false}:{label:string;onPress:()=>void;c:Palette;disabled?:boolean;primary?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{opacity:disabled ? 0.5 : 1,borderWidth:1,borderColor:primary?c.accent:c.line,borderRadius:9,paddingHorizontal:12,paddingVertical:8,backgroundColor:primary?c.accent:c.bg}}><Text style={{color:primary?'#fff':c.ink,fontSize:13,textAlign:'center'}}>{label}</Text></Pressable>;}
function CatalogueProductTile({product,marketId,pink,onOpen}:{product:GeneralProduct;marketId:string;pink:boolean;onOpen:()=>void}){
 const [url,setUrl]=useState<string>();
 useEffect(()=>{
  let current=true;
  setUrl(undefined);
  getPublishedGeneralImages(marketId,product.id,true).then(([cover])=>{if(current)setUrl(cover?.url??undefined);}).catch(()=>{});
  return()=>{current=false;};
 },[marketId,product.id]);
 const previous=product.compare_at_minor??0;
 const saving=Math.max(0,previous-product.price_minor);
 return <PreviewProductTile cardBackgroundColor={pink?'#FBEAF0':'#FCEFD9'} showSkeleton
  product={{id:product.id,title:product.title,sellerName:product.merchant_name,images:url?[{uri:url}]:[],
   isNew:product.is_new,imageRatio:pink?0.86:1.14,priceLabel:generalMoney(product.price_minor,product.currency),
   previousPriceLabel:saving?generalMoney(previous,product.currency):undefined,
   savingsLabel:saving?'Save '+generalMoney(saving,product.currency):undefined}}
  onPress={onOpen} onDiscover={onOpen}/>;
}

export function GeneralProductGrid({products,marketId,onProduct}:{products:GeneralProduct[];marketId:string;onProduct:(product:GeneralProduct)=>void}){
 const {styles}=useShoppingFeedTheme();
 const columns:[GeneralProduct[],GeneralProduct[]]=[[],[]];
 products.forEach((product,index)=>columns[index%2].push(product));
 return <View style={styles.columns} testID="general-shopping-grid">
  {columns.map((column,columnIndex)=><View key={columnIndex} style={styles.column}>
   {column.map((product,rowIndex)=><CatalogueProductTile product={product} marketId={marketId} key={product.id}
    pink={(rowIndex+columnIndex)%2===0} onOpen={()=>onProduct(product)}/>)}
  </View>)}
 </View>;
}

export function GeneralShopping({marketId,ownerId,dark,showFeed,request,onRequestHandled,onAvailability,feedPager,onSearch,searchHistory=[],renderFeed}:{marketId:string;ownerId:string;dark:boolean;showFeed:boolean;feedPager:React.MutableRefObject<(() => void)|null>;onSearch:(query:string)=>void;searchHistory?:readonly string[];request?:GeneralRequest;onRequestHandled:()=>void;onAvailability:(enabled:boolean)=>void;renderFeed:(catalogue?:React.ReactNode)=>React.ReactNode}){
 const c=colors(dark),[state,setState]=useState<GeneralCatalogueState|null>(null),[products,setProducts]=useState<GeneralProduct[]>([]),[cart,setCart]=useState<GeneralCartItem[]>([]),[panel,setPanel]=useState<'cart'|'orders'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0),[more,setMore]=useState(false);
 const [routes,setRoutes]=useState<ShoppingRoute[]>([]);
 const [arrivals,setArrivals]=useState(false);
 const sequence=useRef(0),backHandlers=useRef(new Map<number,()=>boolean>());
 const handled=useRef<GeneralRequest|undefined>(undefined);
 const push=(route:RouteDestination)=>{const key=++sequence.current;setRoutes(previous=>[...previous,{...route,key}]);setError('');};
 const goHome=()=>{setRoutes([]);setArrivals(false);setPanel(null);setError('');};
 const currentRoute=routes.at(-1);
 const arrivalsVisible=arrivals&&!currentRoute&&!panel;
 const registerBack=(key:number,visible:boolean)=>(handler:()=>boolean)=>{
  if(!visible)return()=>{};
  backHandlers.current.set(key,handler);
  return()=>{if(backHandlers.current.get(key)===handler)backHandlers.current.delete(key);};
 };
 const [addresses,setAddresses]=useState<SavedAddress[]>([]),[methods,setMethods]=useState<Record<string,'delivery'|'store_pickup'>>({}),[addressIds,setAddressIds]=useState<Record<string,string>>({}),[quote,setQuote]=useState<GeneralCartQuote|null>(null),[orders,setOrders]=useState<GeneralOrder[]>([]),[orderPage,setOrderPage]=useState(0),[reasons,setReasons]=useState<Record<string,string>>({}),[cardKey,setCardKey]=useState<string|null>(null),[cardParent,setCardParent]=useState<string|null>(null);
 const lock=useRef(false),active=useRef(true),operation=useRef<PendingCheckout|null>(null),quotedGroups=useRef<GeneralCartGroup[]>([]);
 const storageKey=pendingGeneralKey('checkout',ownerId,marketId),[retryReady,setRetryReady]=useState(false);
 useEffect(()=>{active.current=true;let current=true;setState(null);setProducts([]);setCart([]);setPanel(null);setRoutes([]);setArrivals(false);setCardParent(null);setCardKey(null);operation.current=null;setRetryReady(false);
  readGeneralPending<PendingCheckout>(storageKey).then(saved=>{if(current){operation.current=saved;setRetryReady(true);}}).catch(()=>{if(current)setError('Checkout retry storage is unavailable. Payment is disabled.');});
  generalCatalogueState(marketId).then(async s=>{if(!current)return;setState(s);if(!s.catalogue_enabled)return;const [p,k]=await Promise.all([browseGeneralProducts(marketId),readGeneralCart(marketId)]);if(current){setProducts(p);setMore(p.length===30);setCart(k);}if(s.card_enabled&&Platform.OS!=='web'){const {data}=await supabase.functions.invoke('wantiss-general-payments',{body:{action:'availability'}});if(current&&data?.enabled&&typeof data.publishable_key==='string')setCardKey(data.publishable_key);}}).catch(()=>{if(current)setError('General products unavailable. Refresh later.');});
  return()=>{current=false;active.current=false;};},[marketId,ownerId,storageKey]);
 useEffect(()=>{onAvailability(state?.catalogue_enabled===true);},[state?.catalogue_enabled,onAvailability]);
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(active.current)setError(msg(e));}finally{lock.current=false;if(active.current)setBusy(false);}};
 const invalidate=()=>{setQuote(null);quotedGroups.current=[];};
 const update=(skuId:string,qty:number,selected:boolean)=>run(async()=>{if(operation.current)throw Error('PENDING_PAYMENT');setCart(await setGeneralCart(marketId,skuId,qty,selected));invalidate();});
 const loadAddresses=async()=>{if(state?.checkout_enabled){const addr=await readSavedAddresses(ownerId);if(!addr.error)setAddresses((addr.data??[]) as SavedAddress[]);}};
 const showCart=()=>run(async()=>{setPanel('cart');const [rows]=await Promise.all([readGeneralCart(marketId),loadAddresses()]);setCart(rows);});
 const openProduct=(product:GeneralProduct,items?:GeneralProduct[])=>{setPanel(null);push({kind:'showcase',product,items});};
 useEffect(()=>{
  if(!request||!state||(!state.catalogue_enabled&&request.kind!=='arrivals')||handled.current===request)return;
  handled.current=request;
  if(request.kind==='arrivals'){setArrivals(true);setRoutes([]);setPanel(null);}
  else if(request.kind==='cart')void showCart();
  else if(request.kind==='product')openProduct(request.product);
  else if(products.length)openProduct(products[0]);
  else void run(async()=>{
   const items=await browseGeneralProducts(marketId);
   if(!active.current)return;
   if(items.length)openProduct(items[0]);
   else Alert.alert('Showcase','There are no products available in this market yet.');
  });
  onRequestHandled();
 },[request,state,products]);
 const loadMoreProducts=()=>void run(async()=>{
  const offset=(page+1)*30;
  const next=await browseGeneralProducts(marketId,offset);
  setProducts(previous=>[...previous,...next.filter(product=>!previous.some(item=>item.id===product.id))]);
  setPage(previous=>previous+1);
  setMore(next.length===30);
 });
 useEffect(()=>{
  if(!showFeed||!more||busy||error||arrivals||currentRoute||panel)return;
  feedPager.current=loadMoreProducts;
  return()=>{if(feedPager.current===loadMoreProducts)feedPager.current=null;};
 },[feedPager,showFeed,more,busy,error,arrivals,currentRoute,panel,page,marketId]);
 const showOrders=()=>run(async()=>{setPanel('orders');setOrders(await listGeneralOrders(null,0));setOrderPage(0);});
 const selected=cart.filter(x=>x.selected&&x.checkout_eligible!==false),merchants=[...new Set(selected.map(x=>x.business_id))];
 const quoteCart=()=>run(async()=>{if(operation.current)throw Error('PENDING_PAYMENT');const groups:GeneralCartGroup[]=merchants.map(id=>({business_id:id,items:selected.filter(i=>i.business_id===id).map(i=>({sku_id:i.sku_id,quantity:i.quantity})),fulfillment_method:methods[id]??'delivery',...((methods[id]??'delivery')==='delivery'?{address_id:addressIds[id]??addresses[0]?.id}: {})}));const q=await quoteGeneralCart(marketId,groups);quotedGroups.current=groups;setQuote(q);});
 const executePayment=async(pending:PendingCheckout)=>{if(!retryReady)throw Error('RETRY_STORAGE_UNAVAILABLE');
  await writeGeneralPending(storageKey,pending);operation.current=pending;
  let p:GeneralCheckout;
  try{p=await beginGeneralCheckout(marketId,pending.groups,pending.rail,pending.key,pending.quote);}
  catch(e){const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(/GENERAL_QUOTE_CHANGED|GENERAL_STOCK_CHANGED|GENERAL_ITEM_UNAVAILABLE|GENERAL_RESUME_PENDING_CARD/.test(m)){await clearGeneralPending(storageKey);operation.current=null;invalidate();}throw e;}
  if(pending.rail==='card'&&p.payment_state==='unpaid'&&!p.cancelled){setCardParent(p.id);setPanel('orders');setOrders(await listGeneralOrders());return;}
  await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setPanel('orders');
 };
 const confirmPayment=(pending:PendingCheckout)=>Alert.alert('Confirm checkout',generalMoney(pending.quote.total_minor,pending.quote.currency)+' · '+pending.rail,[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>void run(()=>executePayment(pending))}]);
 const pay=(rail:'wallet'|'card')=>{if(!quote||!retryReady)return;const q=quote,groups=quotedGroups.current,hash=JSON.stringify([marketId,groups,rail,q.total_minor,q.currency]);if(operation.current&&operation.current.hash!==hash){setError('Resume the previously confirmed checkout first.');return;}confirmPayment(operation.current??{hash,key:generalOperationId(),rail,groups,quote:q});};
 const cardDone=()=>{setCardParent(null);void run(async()=>{await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setPanel('orders');});};
 if(!state||(!state.catalogue_enabled&&!arrivals))return renderFeed();
 const close=()=>{
  if(busy)return;
  if(panel){setPanel(panel==='orders'?'cart':null);}
  else if(currentRoute)setRoutes(previous=>previous.slice(0,-1));
  else setArrivals(false);
  setError('');
 };
 const hardwareBack=()=>{if(!panel&&backHandlers.current.get(currentRoute?.key??0)?.())return;close();};
 const line={color:c.mut,fontSize:12},heading={fontSize:17,fontWeight:'600' as const,color:c.ink};
 // Loaded only when the independently guarded provider is available.
 const CardPayment=cardKey&&cardParent?(require('./GeneralCardPayment').GeneralCardPayment as React.ComponentType<CardPaymentProps>):null;
 const addSelected=async(skuId:string,quantity:number)=>{
  if(lock.current||operation.current)throw Error('GENERAL_CART_BUSY');
  lock.current=true;setBusy(true);
  try{
   const old=cart.find(item=>item.sku_id===skuId);
   setCart(await setGeneralCart(marketId,skuId,(old?.quantity??0)+quantity,true));
   invalidate();setPanel('cart');await loadAddresses().catch(()=>{});
  }finally{lock.current=false;if(active.current)setBusy(false);}
 };
 const openDetails=(product:GeneralProduct,photo=0,adding=false)=>push({kind:'detail',product,photo,adding});
 return <>
 {renderFeed(showFeed&&products.length>0?<>
  <GeneralProductGrid products={products} marketId={marketId} onProduct={openProduct}/>
  {more&&busy?<ActivityIndicator color={MAGENTA}/>:null}
 </>:undefined)}
 {error&&!panel&&!currentRoute?<Text accessibilityRole="alert" style={line}>{error}</Text>:null}
 <Modal visible={!!currentRoute||!!panel||arrivals} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={hardwareBack}>
 <View style={{flex:1,backgroundColor:c.bg}}>
 {arrivals?<View pointerEvents={arrivalsVisible?'auto':'none'} aria-hidden={!arrivalsVisible}
  style={[StyleSheet.absoluteFill,{opacity:arrivalsVisible?1:0}]} accessibilityElementsHidden={!arrivalsVisible}
  importantForAccessibility={arrivalsVisible?'auto':'no-hide-descendants'}>
  <PreviewBackProvider register={registerBack(0,arrivalsVisible)}>
   <GeneralArrivals marketId={marketId} active={arrivalsVisible} onBack={close} onCart={showCart}
    onProduct={openProduct} onQuick={product=>openDetails(product,0,true)}/>
  </PreviewBackProvider>
 </View>:null}
 {routes.map(route=>{
  const visible=currentRoute?.key===route.key&&!panel;
  const toShop=(product:GeneralProduct,pane:'home'|'catalog'='home')=>push({kind:'shop',product,pane});
  return <View key={route.key} pointerEvents={visible?'auto':'none'} aria-hidden={!visible}
   style={[StyleSheet.absoluteFill,{opacity:visible?1:0}]} accessibilityElementsHidden={!visible}
   importantForAccessibility={visible?'auto':'no-hide-descendants'}>
   <PreviewBackProvider register={registerBack(route.key,visible)}>
    {route.kind==='showcase'?<GeneralShowcase initialProduct={route.product} products={route.items??products}
      marketId={marketId} active={visible} cartCount={cart.length} onBack={close} onDetails={openDetails}
      onStore={toShop} onCart={showCart} onHome={goHome} onMore={!route.items&&more&&!busy&&!error?loadMoreProducts:undefined}/>:
     route.kind==='detail'?<GeneralProductPresentation product={route.product} marketId={marketId} active={visible} cartCount={cart.length}
      initialPhoto={route.photo} initiallyAdding={route.adding} busy={busy||!!operation.current}
      onBack={close} onStore={pane=>toShop(route.product,pane)} onCart={showCart} onAdd={addSelected}
      onProduct={openDetails} onSearch={query=>push({kind:'search',query})} onHome={goHome}/>:
     route.kind==='shop'?<GeneralStorefront product={route.product} marketId={marketId} pane={route.pane} active={visible} cartCount={cart.length}
      onBack={close} onProduct={openDetails} onCart={showCart} onHome={goHome}/>:
     route.kind==='search'?<PreviewSearchScreen catalogue initialQuery={route.query} history={searchHistory} onBack={close}
      onSearch={query=>{onSearch(query);push({kind:'results',query});}}/>:
     <GeneralSearchCatalogue query={route.query} marketId={marketId} active={visible} onBack={close} onProduct={openDetails}/>}
   </PreviewBackProvider>
  </View>;
 })}
 {panel?
 <SafeAreaView style={{flex:1,backgroundColor:c.bg}}><View style={{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderBottomWidth:1,borderColor:c.line}}><Pressable accessibilityLabel="Back" onPress={close}><MaterialCommunityIcons name="chevron-left" color={c.ink} size={28}/></Pressable><Text style={heading}>{panel==='cart'?'Cart':'General orders'}</Text></View>
 <ScrollView contentContainerStyle={{padding:14,gap:12}} keyboardShouldPersistTaps="handled">
 {panel==='cart'?<><Action c={c} label="Orders" onPress={showOrders}/>
 {operation.current&&retryReady?<Action c={c} label="Resume previous checkout" disabled={busy||!!cardParent} onPress={()=>{if(operation.current)confirmPayment(operation.current);}}/>:null}
 {cart.map(i=><View key={i.sku_id} style={{borderBottomWidth:1,borderColor:c.line,paddingBottom:8,gap:6}}><Text style={{color:c.ink}}>{i.title} · {i.sku_name}</Text><Text style={line}>{i.merchant_name} · {generalMoney(i.price_minor,i.currency)}{i.available?'':' · unavailable'}{i.checkout_eligible===false?' · pilot listing':''}</Text><View style={{flexDirection:'row',gap:5,flexWrap:'wrap'}}><Action c={c} label={i.selected?'✓ Selected':'Select'} disabled={busy||!i.available||!!operation.current} onPress={()=>update(i.sku_id,i.quantity,!i.selected)}/><Action c={c} label="−" disabled={busy||i.quantity<=1||!!operation.current} onPress={()=>update(i.sku_id,i.quantity-1,i.selected)}/><Text style={{color:c.ink,padding:8}}>{i.quantity}</Text><Action c={c} label="+" disabled={busy||!i.available||!!operation.current} onPress={()=>update(i.sku_id,i.quantity+1,i.selected)}/><Action c={c} label="Remove" disabled={busy||!!operation.current} onPress={()=>update(i.sku_id,0,false)}/></View></View>)}
 {!cart.length?<Text style={line}>Your General cart is empty.</Text>:null}
 {state.checkout_enabled?merchants.map(id=><View key={id} style={{gap:6}}><Text style={heading}>{selected.find(x=>x.business_id===id)?.merchant_name}</Text><View style={{flexDirection:'row',gap:8}}>{(['delivery','store_pickup'] as const).map(m=><Action key={m} c={c} label={m==='delivery'?'Delivery':'Store pickup'} primary={(methods[id]??'delivery')===m} disabled={busy||!!operation.current} onPress={()=>{setMethods(v=>({...v,[id]:m}));invalidate();}}/>)}</View>
 {(methods[id]??'delivery')==='delivery'?addresses.length?addresses.map(a=><Action c={c} key={a.id} primary={(addressIds[id]??addresses[0]?.id)===a.id} disabled={busy||!!operation.current} label={a.street_address+', '+a.city} onPress={()=>{setAddressIds(v=>({...v,[id]:a.id}));invalidate();}}/>):<Text style={line}>Add a delivery address in Me / Settings.</Text>:null}</View>):null}
 {state.checkout_enabled?<Action c={c} label="Get checkout total" primary disabled={busy||!retryReady||!selected.length||selected.some(i=>!i.available)||!!operation.current} onPress={quoteCart}/>:<Text style={line}>General checkout is not available yet.</Text>}
 {quote?<View style={{gap:6}}><Text style={line}>Products {generalMoney(quote.subtotal_minor,quote.currency)}</Text><Text style={line}>Delivery {generalMoney(quote.shipping_minor,quote.currency)} · Tax {generalMoney(quote.tax_minor,quote.currency)}</Text><Text style={heading}>Total {generalMoney(quote.total_minor,quote.currency)}</Text>{quote.payment_methods.includes('wallet')?<Action c={c} label="Pay with Wantiss Wallet" primary disabled={busy||!!cardParent||!retryReady} onPress={()=>pay('wallet')}/>:null}{quote.payment_methods.includes('card')&&cardKey?<Action c={c} label="Pay by card" primary disabled={busy||!!cardParent||!retryReady} onPress={()=>pay('card')}/>:null}{!quote.payment_methods.length?<Text style={line}>Payment methods are not enabled.</Text>:null}</View>:null}</>:null}
 {panel==='orders'?<><Action c={c} label="Refresh orders" onPress={showOrders} disabled={busy}/>{orders.map(o=><View key={o.id} style={{borderBottomWidth:1,borderColor:c.line,gap:6,paddingBottom:8}}><Text style={heading}>{o.merchant_name} · {o.state.replaceAll('_',' ')}</Text><Text style={line}>{o.payment_state.replaceAll('_',' ')} · {generalMoney(o.total_minor,o.currency)}</Text>{o.items.map(i=><Text key={i.sku_id} style={{color:c.ink}}>{i.quantity} × {i.title} · {i.sku_name}</Text>)}{o.fulfillment_reference?<Text style={line}>{o.fulfillment_reference}</Text>:null}
 {o.state==='payment_pending'&&o.payment_rail==='card'&&cardKey?<Action c={c} label="Resume card payment" disabled={busy} onPress={()=>setCardParent(o.parent_id)}/>:null}
 {o.state==='awaiting_acceptance'&&o.payment_state==='paid'?<Action c={c} label="Cancel before acceptance" disabled={busy} onPress={()=>Alert.alert('Cancel order','The original payment rail will be refunded.',[{text:'Keep order'},{text:'Cancel order',style:'destructive',onPress:()=>void run(async()=>{await generalOrderAction(o.id,'cancel');setOrders(await listGeneralOrders());})}])}/>:null}
 {o.state==='shipped'&&o.payment_state==='paid'?<Action c={c} label="Confirm receipt" disabled={busy} onPress={()=>Alert.alert('Confirm receipt','Only confirm if you received the goods. This starts the return window.',[{text:'Not received'},{text:'Received',onPress:()=>void run(async()=>{await generalOrderAction(o.id,'confirm_receipt');setOrders(await listGeneralOrders());})}])}/>:null}
 {o.state==='delivered'&&o.payment_state==='paid'&&o.settle_after&&Date.parse(o.settle_after)>Date.now()?<><TextInput placeholder="Reason for return" placeholderTextColor={c.mut} value={reasons[o.id]??''} onChangeText={v=>setReasons(x=>({...x,[o.id]:v}))} style={{borderWidth:1,borderColor:c.line,color:c.ink,padding:8,borderRadius:8}}/><Action c={c} label="Request return" disabled={busy||(reasons[o.id]??'').trim().length<3} onPress={()=>void run(async()=>{await generalOrderAction(o.id,'request_return',reasons[o.id]);setOrders(await listGeneralOrders());})}/></>:null}
 </View>)}{!orders.length?<Text style={line}>No General orders yet.</Text>:null}<View style={{flexDirection:'row',gap:6}}>{orderPage>0?<Action c={c} label="Previous" disabled={busy} onPress={()=>void run(async()=>{setOrders(await listGeneralOrders(null,(orderPage-1)*30));setOrderPage(v=>v-1);})}/>:null}{orders.length===30?<Action c={c} label="Next" disabled={busy} onPress={()=>void run(async()=>{setOrders(await listGeneralOrders(null,(orderPage+1)*30));setOrderPage(v=>v+1);})}/>:null}</View></>:null}
 {CardPayment&&cardParent&&cardKey?<CardPayment parentId={cardParent} publishableKey={cardKey} onClose={cardDone}/>:null}
 {error?<Text accessibilityRole="alert" style={{color:c.accent}}>{error}</Text>:null}
 </ScrollView></SafeAreaView>:null}</View></Modal>
 </>;
}
