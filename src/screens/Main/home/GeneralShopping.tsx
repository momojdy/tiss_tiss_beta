import React,{useEffect,useRef,useState} from 'react';
import {Alert,Image,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {supabase} from '../../../lib/supabase';
import {readSavedAddresses,type SavedAddress} from '../../../lib/savedAddresses';
import {beginGeneralCheckout,browseGeneralProducts,browseGeneralStorefront,discoverGeneralProducts,generalCatalogueState,generalMoney,generalOperationId,generalOrderAction,getPublishedGeneralImages,listGeneralOrders,quoteGeneralCart,readGeneralCart,setGeneralCart,type GeneralCartGroup,type GeneralCartItem,type GeneralCartQuote,type GeneralCatalogueState,type GeneralOrder,type GeneralProduct,type GeneralCheckout} from '../../../lib/generalCommerce';
import {clearGeneralPending,pendingGeneralKey,readGeneralPending,writeGeneralPending} from '../../../lib/generalPending';
import type {CardPaymentProps} from './GeneralCardPayment';
import {BLACK87,MAGENTA} from './homeConstants';
import {GeneralProductPresentation,GeneralShowcase} from './GeneralProductPresentation';
export type GeneralRequest={kind:'cart'|'showcase'}|{kind:'product';product:GeneralProduct};
type PendingCheckout={hash:string;key:string;rail:'wallet'|'card';groups:GeneralCartGroup[];quote:GeneralCartQuote};
type Palette={bg:string;ink:string;mut:string;line:string;accent:string};
const colors=(dark:boolean):Palette=>({bg:dark?'#141414':'#fff',ink:dark?'#fff':'#242424',mut:dark?'#aaa':'#777',line:dark?'#383838':'#e4e4e4',accent:'#A74053'});
const msg=(e:unknown)=>{const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(m.includes('GENERAL_RESUME_PENDING_CARD'))return 'Open General Orders and resume or check your pending card payment before starting another checkout.';if(m.includes('GENERAL_DELIVERY_AREA_UNAVAILABLE'))return 'A merchant does not deliver to that area or accept the selected pickup method. Change the fulfillment method.';if(m.includes('GENERAL_MIXED_CURRENCY'))return 'These products cannot yet be combined across currencies.';if(m.includes('GENERAL_QUOTE_CHANGED')||m.includes('GENERAL_STOCK'))return 'Price or stock changed. Refresh your cart and request a new quote.';return 'Could not confirm. Refresh and retry the same operation before making a new payment.';};
function Action({label,onPress,c,disabled=false,primary=false}:{label:string;onPress:()=>void;c:Palette;disabled?:boolean;primary?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{opacity:disabled ? 0.5 : 1,borderWidth:1,borderColor:primary?c.accent:c.line,borderRadius:9,paddingHorizontal:12,paddingVertical:8,backgroundColor:primary?c.accent:c.bg}}><Text style={{color:primary?'#fff':c.ink,fontSize:13,textAlign:'center'}}>{label}</Text></Pressable>;}
function Picture({market,id,size=130,c,gallery=false,aspectRatio}:{market:string;id:string;size?:number;c:Palette;gallery?:boolean;aspectRatio?:number}){
 const [photos,setPhotos]=useState<Awaited<ReturnType<typeof getPublishedGeneralImages>>>([]);
 useEffect(()=>{let live=true;setPhotos([]);getPublishedGeneralImages(market,id).then(assets=>{if(live)setPhotos(assets.filter(a=>a.url));}).catch(()=>{});return()=>{live=false;};},[market,id]);
 const frame=aspectRatio ? {aspectRatio,borderRadius:7,width:'100%' as const} : {height:size,borderRadius:9,width:'100%' as const};
 return photos.length?<View style={{gap:8}}>{(gallery?photos:photos.slice(0,1)).map(photo=>
  <Image key={photo.id} source={{uri:photo.url??undefined}} style={frame} resizeMode={gallery||(aspectRatio&&photo.width/photo.height>aspectRatio*1.25)?'contain':'cover'}/>
 )}</View>:<View style={[frame,{backgroundColor:c.line,alignItems:'center',justifyContent:'center'}]}><MaterialCommunityIcons name="image-outline" size={24} color={c.mut}/></View>;
}

export function GeneralProductGrid({products,marketId,dark,onProduct}:{products:GeneralProduct[];marketId:string;dark:boolean;onProduct:(product:GeneralProduct)=>void}){
 const c=colors(dark);
 const columns:[GeneralProduct[],GeneralProduct[]]=[[],[]];
 products.forEach((product,index)=>columns[index%2].push(product));
 return <View style={grid.columns} testID="general-shopping-grid">
  {columns.map((column,columnIndex)=><View key={columnIndex} style={grid.column}>
   {column.map((product,rowIndex)=>{
    const pink=(rowIndex+columnIndex)%2===0;
    const price=generalMoney(product.price_minor,product.currency);
    return <Pressable key={product.id} testID={'general-product-'+product.id} accessibilityRole="button"
     accessibilityLabel={product.title+', '+price} onPress={()=>onProduct(product)}
     style={({pressed})=>[grid.tile,{opacity:pressed?0.82:1,backgroundColor:dark?(pink?'#392336':'#3B3021'):(pink?'#FBEAF0':'#FCEFD9')}]}>
     <Picture market={marketId} id={product.id} c={c} aspectRatio={pink?0.86:1.14}/>
     {product.is_new?<View style={grid.newBadge}><Text style={grid.newLabel}>JUST IN</Text></View>:null}
     <View style={grid.expand}><MaterialCommunityIcons name="arrow-expand" size={15} color={BLACK87}/></View>
     <View style={grid.body}>
      <Text numberOfLines={2} style={[grid.title,{color:dark?c.ink:BLACK87}]}>{product.title}</Text>
      <View style={grid.priceLine}>
       <Text style={[grid.price,dark&&{color:'#F485D2'}]}>{price}</Text>
       {product.compare_at_minor!=null&&product.compare_at_minor>product.price_minor?<Text style={[grid.previousPrice,{color:c.mut}]}>{generalMoney(product.compare_at_minor,product.currency)}</Text>:null}
      </View>
     </View>
    </Pressable>;
   })}
  </View>)}
 </View>;
}

const grid=StyleSheet.create({
 columns:{flexDirection:'row',gap:12,paddingHorizontal:12},
 column:{flex:1,minWidth:0},
 tile:{borderRadius:11,padding:10,marginBottom:15},
 expand:{position:'absolute',top:17,right:17,width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.93)'},
 newBadge:{position:'absolute',top:17,left:17,backgroundColor:'#FFF4D9',borderRadius:4,paddingHorizontal:6,paddingVertical:4},
 newLabel:{fontSize:8,letterSpacing:0.8,fontWeight:'700',color:'#72552D'},
 body:{paddingTop:12,gap:4},
 title:{fontSize:13,lineHeight:17,fontWeight:'500'},
 priceLine:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:4},
 price:{fontSize:14,lineHeight:18,fontWeight:'600',color:MAGENTA},
 previousPrice:{fontSize:10,textDecorationLine:'line-through'},
});

export function GeneralShopping({marketId,ownerId,dark,recent=false,showFeed,request,onRequestHandled,onAvailability,renderFeed}:{marketId:string;ownerId:string;dark:boolean;recent?:boolean;showFeed:boolean;request?:GeneralRequest;onRequestHandled:()=>void;onAvailability:(enabled:boolean)=>void;renderFeed:(catalogue?:React.ReactNode)=>React.ReactNode}){
 const c=colors(dark),[state,setState]=useState<GeneralCatalogueState|null>(null),[products,setProducts]=useState<GeneralProduct[]>([]),[cart,setCart]=useState<GeneralCartItem[]>([]),[detail,setDetail]=useState<GeneralProduct|null>(null),[panel,setPanel]=useState<'cart'|'orders'|null>(null),[sku,setSku]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0),[more,setMore]=useState(false);
 const [store,setStore]=useState<{id:string;name:string;items:GeneralProduct[];offset:number;more:boolean}|null>(null);
 const [showcase,setShowcase]=useState(true),handled=useRef<GeneralRequest|undefined>(undefined);
 const [addresses,setAddresses]=useState<SavedAddress[]>([]),[methods,setMethods]=useState<Record<string,'delivery'|'store_pickup'>>({}),[addressIds,setAddressIds]=useState<Record<string,string>>({}),[quote,setQuote]=useState<GeneralCartQuote|null>(null),[orders,setOrders]=useState<GeneralOrder[]>([]),[orderPage,setOrderPage]=useState(0),[reasons,setReasons]=useState<Record<string,string>>({}),[cardKey,setCardKey]=useState<string|null>(null),[cardParent,setCardParent]=useState<string|null>(null);
 const lock=useRef(false),active=useRef(true),operation=useRef<PendingCheckout|null>(null),quotedGroups=useRef<GeneralCartGroup[]>([]);
 const storageKey=pendingGeneralKey('checkout',ownerId,marketId),[retryReady,setRetryReady]=useState(false);
 useEffect(()=>{active.current=true;let current=true;setState(null);setProducts([]);setCart([]);setPanel(null);setDetail(null);setStore(null);setCardParent(null);setCardKey(null);operation.current=null;setRetryReady(false);
  readGeneralPending<PendingCheckout>(storageKey).then(saved=>{if(current){operation.current=saved;setRetryReady(true);}}).catch(()=>{if(current)setError('Checkout retry storage is unavailable. Payment is disabled.');});
  generalCatalogueState(marketId).then(async s=>{if(!current)return;setState(s);if(!s.catalogue_enabled)return;const [p,k]=await Promise.all([recent?discoverGeneralProducts(marketId,{recent}):browseGeneralProducts(marketId),readGeneralCart(marketId)]);if(current){setProducts(p);setMore(p.length===30);setCart(k);}if(s.card_enabled&&Platform.OS!=='web'){const {data}=await supabase.functions.invoke('wantiss-general-payments',{body:{action:'availability'}});if(current&&data?.enabled&&typeof data.publishable_key==='string')setCardKey(data.publishable_key);}}).catch(()=>{if(current)setError('General products unavailable. Refresh later.');});
  return()=>{current=false;active.current=false;};},[marketId,ownerId,recent,storageKey]);
 useEffect(()=>{onAvailability(state?.catalogue_enabled===true);},[state?.catalogue_enabled,onAvailability]);
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(active.current)setError(msg(e));}finally{lock.current=false;if(active.current)setBusy(false);}};
 const invalidate=()=>{setQuote(null);quotedGroups.current=[];};
 const update=(skuId:string,qty:number,selected:boolean)=>run(async()=>{if(operation.current)throw Error('PENDING_PAYMENT');setCart(await setGeneralCart(marketId,skuId,qty,selected));invalidate();});
 const loadAddresses=async()=>{if(state?.checkout_enabled){const addr=await readSavedAddresses(ownerId);if(!addr.error)setAddresses((addr.data??[]) as SavedAddress[]);}};
 const showCart=()=>run(async()=>{setPanel('cart');setStore(null);setDetail(null);const [rows]=await Promise.all([readGeneralCart(marketId),loadAddresses()]);setCart(rows);});
 const openProduct=(product:GeneralProduct)=>{setPanel(null);setDetail(product);setShowcase(true);setSku(product.skus.find(k=>k.available)?.id??'');setError('');};
 useEffect(()=>{
  if(!request||!state?.catalogue_enabled||handled.current===request)return;
  if(request.kind==='showcase'&&!products.length)return;
  handled.current=request;
  if(request.kind==='cart')void showCart();
  else openProduct(request.kind==='product'?request.product:products[0]);
  onRequestHandled();
 },[request,state,products]);
 const loadStore=(product:GeneralProduct)=>run(async()=>{
  const items=await browseGeneralStorefront(marketId,product.business_id);
  setStore({id:product.business_id,name:product.merchant_name,items,offset:0,more:items.length===30});
  setDetail(null);
 });
 const loadMoreStore=()=>{if(store)void run(async()=>{
  const offset=store.offset+30;
  const items=await browseGeneralStorefront(marketId,store.id,offset);
  setStore({...store,items:[...store.items,...items.filter(item=>!store.items.some(previous=>previous.id===item.id))],offset,more:items.length===30});
 });};
 const loadMoreProducts=()=>void run(async()=>{
  const offset=(page+1)*30;
  const next=recent?await discoverGeneralProducts(marketId,{recent,offset}):await browseGeneralProducts(marketId,offset);
  setProducts(previous=>[...previous,...next.filter(product=>!previous.some(item=>item.id===product.id))]);
  setPage(previous=>previous+1);
  setMore(next.length===30);
 });
 const showOrders=()=>run(async()=>{setPanel('orders');setStore(null);setDetail(null);setOrders(await listGeneralOrders(null,0));setOrderPage(0);});
 const selected=cart.filter(x=>x.selected&&x.checkout_eligible!==false),merchants=[...new Set(selected.map(x=>x.business_id))];
 const quoteCart=()=>run(async()=>{if(operation.current)throw Error('PENDING_PAYMENT');const groups:GeneralCartGroup[]=merchants.map(id=>({business_id:id,items:selected.filter(i=>i.business_id===id).map(i=>({sku_id:i.sku_id,quantity:i.quantity})),fulfillment_method:methods[id]??'delivery',...((methods[id]??'delivery')==='delivery'?{address_id:addressIds[id]??addresses[0]?.id}: {})}));const q=await quoteGeneralCart(marketId,groups);quotedGroups.current=groups;setQuote(q);});
 const executePayment=async(pending:PendingCheckout)=>{if(!retryReady)throw Error('RETRY_STORAGE_UNAVAILABLE');
  await writeGeneralPending(storageKey,pending);operation.current=pending;
  let p:GeneralCheckout;
  try{p=await beginGeneralCheckout(marketId,pending.groups,pending.rail,pending.key,pending.quote);}
  catch(e){const m=e&&typeof e==='object'&&'message'in e?String(e.message):'';if(/GENERAL_QUOTE_CHANGED|GENERAL_STOCK_CHANGED|GENERAL_ITEM_UNAVAILABLE|GENERAL_RESUME_PENDING_CARD/.test(m)){await clearGeneralPending(storageKey);operation.current=null;invalidate();}throw e;}
  if(pending.rail==='card'&&p.payment_state==='unpaid'&&!p.cancelled){setCardParent(p.id);setPanel('orders');setStore(null);setDetail(null);setOrders(await listGeneralOrders());return;}
  await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setPanel('orders');setDetail(null);
 };
 const confirmPayment=(pending:PendingCheckout)=>Alert.alert('Confirm checkout',generalMoney(pending.quote.total_minor,pending.quote.currency)+' · '+pending.rail,[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>void run(()=>executePayment(pending))}]);
 const pay=(rail:'wallet'|'card')=>{if(!quote||!retryReady)return;const q=quote,groups=quotedGroups.current,hash=JSON.stringify([marketId,groups,rail,q.total_minor,q.currency]);if(operation.current&&operation.current.hash!==hash){setError('Resume the previously confirmed checkout first.');return;}confirmPayment(operation.current??{hash,key:generalOperationId(),rail,groups,quote:q});};
 const cardDone=()=>{setCardParent(null);void run(async()=>{await clearGeneralPending(storageKey);operation.current=null;invalidate();setCart(await readGeneralCart(marketId));setOrders(await listGeneralOrders());setPanel('orders');});};
 if(!state?.catalogue_enabled)return renderFeed();
 const close=()=>{if(!busy){if(detail){if(showcase)setDetail(null);else setShowcase(true);}else{setPanel(null);setStore(null);}setError('');}};
 const line={color:c.mut,fontSize:12},heading={fontSize:17,fontWeight:'600' as const,color:c.ink};
 // Loaded only when the independently guarded provider is available.
 const CardPayment=cardKey&&cardParent?(require('./GeneralCardPayment').GeneralCardPayment as React.ComponentType<CardPaymentProps>):null;
 const addSelected=()=>void run(async()=>{
  const old=cart.find(item=>item.sku_id===sku);
  setCart(await setGeneralCart(marketId,sku,(old?.quantity??0)+1,true));
  setDetail(null);setStore(null);setPanel('cart');invalidate();await loadAddresses();
 });
 const currentProducts=store?.items??products;
 return <>
 {renderFeed(showFeed&&products.length>0?<>
  <GeneralProductGrid products={products} marketId={marketId} dark={dark} onProduct={openProduct}/>
  {more?<View style={{marginHorizontal:12}}><Action c={c} label="See more" disabled={busy} onPress={loadMoreProducts}/></View>:null}
 </>:undefined)}
 {error&&!panel&&!detail&&!store?<Text accessibilityRole="alert" style={line}>{error}</Text>:null}
 <Modal visible={!!detail||!!panel||!!store} animationType="slide" onRequestClose={close}>
 {detail?showcase?
  <GeneralShowcase key={detail.id} initialProduct={detail} products={currentProducts} marketId={marketId}
   onDetails={item=>{openProduct(item);setShowcase(false);}} onBack={close} onStore={loadStore} onCart={showCart}
   onMore={store?(store.more?loadMoreStore:undefined):(more?loadMoreProducts:undefined)}/>:
  <GeneralProductPresentation key={detail.id} product={detail} marketId={marketId} sku={sku}
   busy={busy||!!operation.current} onSku={setSku} onBack={close} onStore={()=>loadStore(detail)} onCart={showCart} onAdd={addSelected}/>:
 <SafeAreaView style={{flex:1,backgroundColor:c.bg}}><View style={{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderBottomWidth:1,borderColor:c.line}}><Pressable accessibilityLabel="Back" onPress={close}><MaterialCommunityIcons name="chevron-left" color={c.ink} size={28}/></Pressable><Text style={heading}>{panel==='cart'?'Cart':store?store.name:'General orders'}</Text></View>
 <ScrollView contentContainerStyle={{padding:14,gap:12}} keyboardShouldPersistTaps="handled">
 {store?<>{store.items.length?<GeneralProductGrid products={store.items} marketId={marketId} dark={dark} onProduct={openProduct}/>:<Text style={line}>No published General products.</Text>}
 {store.more?<Action c={c} label="See more" disabled={busy} onPress={loadMoreStore}/>:null}</>:null}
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
 </ScrollView></SafeAreaView>}</Modal>
 </>;
}
