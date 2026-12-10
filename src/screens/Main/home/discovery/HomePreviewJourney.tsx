import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, {Path} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_PRODUCTS, getPreviewProduct, selectPreviewProducts } from './previewCatalog';
import { PreviewProductScreen } from './PreviewProductScreen';
import { PreviewCatalogScreen, PreviewSearchScreen } from './PreviewBrowseScreens';
import { PreviewStorefrontScreen } from './PreviewStorefrontScreen';
import { PreviewCheckoutScreen } from './PreviewCommerceScreens';
import {PreviewCartWorkspaceScreen} from './PreviewCartWorkspaceScreen';
import {PreviewCartCheckoutScreen} from './PreviewCartCheckoutScreen';
import {PreviewCartSearchScreen} from './PreviewCartSearchScreen';
import {PreviewPurchasePreparation} from './PreviewPurchasePreparation';
import { PreviewDiscoveryScreen, PreviewLiveScreen, PreviewStoryScreen } from './PreviewMediaScreens';
import {PreviewSellerChatScreen} from './PreviewSellerChatScreen';
import {PreviewShopImpressionScreen} from './PreviewShopImpressionScreen';
import { PreviewBackProvider } from './PreviewNavigationContext';
import type { PreviewRoute } from './previewTypes';
import {PreviewWishlistScreen} from './PreviewWishlistScreen';
import type { HomeDesignPreviewModel } from './useHomeDesignPreview';

export function HomePreviewModeBar({ model }: { model: HomeDesignPreviewModel }) {
  return <View style={s.mode} testID="home-preview-mode">
    <View style={s.modeLabel}><MaterialCommunityIcons name="palette-outline" size={13} color="#9C3888" /><Text style={s.modeText}>{model.enabled ? `Design preview · ${PREVIEW_PRODUCTS.length} sample products` : 'Explore the new shopping flow'}</Text></View>
    {model.enabled?<Pressable accessibilityRole="button" accessibilityLabel="Open preview wishlists" testID="home-preview-wishlists" onPress={model.openWishlists} hitSlop={5} style={s.modeToggle}><MaterialCommunityIcons name="gift-outline" size={17} color="#BF008E"/></Pressable>:null}
    <Pressable accessibilityRole="button" testID="home-preview-toggle" onPress={model.toggleEnabled} hitSlop={6} style={s.modeToggle}><Text style={s.modeAction}>{model.enabled ? 'Exit preview' : 'Open preview'}</Text></Pressable>
  </View>;
}

function PreviewToast({ model }: { model: HomeDesignPreviewModel }) {
  const insets = useSafeAreaInsets();
  const {toast, setToast} = model;
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast, setToast]);
  if (!model.toast) return null;
  return <View pointerEvents="none" style={[s.toast, { top: insets.top + 54 }]}><Text accessibilityLiveRegion="polite" style={s.toastText}>{model.toast}</Text></View>;
}

type CartHost={onMessages?:()=>void;onMe?:()=>void};
function Scene({ route, active, model, cartHost }: { route: PreviewRoute; active: boolean; model: HomeDesignPreviewModel; cartHost?:CartHost }) {
  const {registerBack: registerRouteBack} = model;
  const registerBack = useCallback((handler: () => boolean) => registerRouteBack(route.key, handler), [registerRouteBack, route.key]);
  const actions = { onBack: model.pop, onSearch: model.search, onProduct: model.openProduct, onShop: model.openShop, onShopProducts: model.openShopProducts, onGroupProduct: model.openGroupProduct, onCompareOffers: model.compareOffers, onMessage: model.openChat, onExitHome: model.close, onLive: model.openLive, onToggleFavorite: model.toggleFavorite, onCart: model.openCart, onSaved: model.openSavedProducts, onConfigureCart: model.configureCart, onAddToCart: model.add, onBuy: model.buy };
  let content: React.ReactNode = null;
  switch (route.type) {
    case 'product': {
      const product = getPreviewProduct(route.productId);
      if (product) content = <PreviewProductScreen product={product} selection={model.selectionFor(product.id, route.key)} onSelectionChange={value => model.select(product.id, value, route.key)} saved={model.favorites.includes(product.id)} cartCount={model.cartCount}
        following={model.followedSellerIds.includes(product.sellerId)} onToggleFollow={() => model.toggleFollow(product.sellerId)}
        joinedGroupIds={model.joinedGroups.filter(group => group.productId === product.id).map(group => group.groupId)}
        previewCommitmentsUsdCents={model.previewCommitmentsUsdCents} onPreviewJoinGroup={model.previewJoinGroup}
        delivery={model.deliveryFor(product.id)} deliveryConfirmed={model.deliveryConfirmed} onDeliveryChange={value => model.confirmDelivery(product.id, value)}
        voucherChoice={model.voucherChoice} onVoucherChoice={model.setVoucherChoice} initialFocus={route.initialFocus} actions={{...actions,onShopImpression:model.openShopImpression}} active={active} />;
      break;
    }
    case 'search': content = route.fromCart ? <PreviewCartSearchScreen history={model.history} onSearch={model.searchResults} onBack={model.pop}/> : <PreviewSearchScreen initialQuery={route.query} history={model.history} onSearch={model.searchResults} onBack={model.pop} />; break;
    case 'catalog': content = route.sellerId ? <PreviewStorefrontScreen sellerId={route.sellerId} initialPane={route.shopPane} active={active} favorites={model.favorites}
      following={model.followedSellerIds.includes(route.sellerId)} onToggleFollow={() => model.toggleFollow(route.sellerId!)}
      cartCount={model.cartCount} onBack={model.pop} onProduct={model.openProduct} onToggleFavorite={model.toggleFavorite}
      onCart={model.openCart} onMessage={model.openShopChat} onExitHome={model.close} onAddToCart={model.add} selectionFor={model.selectionFor} />
      : <PreviewCatalogScreen title={route.title} category={route.category} query={route.query} favorites={model.favorites} fromCart={route.fromCart}
      onProduct={model.compareOffers} onToggleFavorite={model.toggleFavorite} onBack={model.pop} />; break;
    case 'cart': content = <PreviewCartWorkspaceScreen model={model} host={cartHost}/>; break;
    case 'purchase': {
      const product = getPreviewProduct(route.productId);
      if (product) content = <PreviewPurchasePreparation product={product} selection={route.selection}
        delivery={model.deliveryFor(product.id)} onDelivery={value => model.confirmDelivery(product.id, value)}
        onBack={model.pop} intent={route.intent} voucherChoice={model.voucherChoice} onVoucherChoice={model.setVoucherChoice} onDraft={route.draftKey ? selected => model.rememberCartDraft(route.draftKey!, selected) : undefined}
        shortcuts={{home:model.close,cart:model.openCart,saved:model.openSavedProducts,message:()=>model.openChat(product.id)}}
        onContinue={selected => route.intent==='cart' ? model.commitConfiguredCart(product.id, selected) : model.confirmPurchase(product.id, selected)}/>;
      break;
    }
    case 'checkout': content = route.couponIds!==undefined ? <PreviewCartCheckoutScreen route={{lines:route.lines,couponIds:route.couponIds}} model={model}/> : <PreviewCheckoutScreen lines={route.lines} delivery={model.deliveryFor(route.lines[0]?.productId ?? '')}
      onDelivery={value => {const id=route.lines[0]?.productId; if(id) model.confirmDelivery(id,value);}}
      onBack={model.pop} onFinish={model.finish} voucherChoice={model.voucherChoice} onVoucherChoice={model.setVoucherChoice} />; break;
    case 'discovery': content = <PreviewDiscoveryScreen initialProductId={route.productId} mode={route.mode ?? 'showcase'} screenActive={active} favorites={model.favorites} followedSellerIds={model.followedSellerIds}
      onBack={model.pop} onProduct={model.openProduct} onGroupBuy={model.openGroupProduct} onShop={model.openShop} onCart={model.openCart} cartCount={model.cartCount} onToggleFavorite={model.toggleFavorite}
      onToggleFollow={model.toggleFollow} onCompareOffers={model.compareOffers} onLive={model.openLive}
      onMessage={model.openChat} onExitHome={model.close}
      onQuickAdd={(id) => model.configureCart(id, model.selectionFor(id))}
      onQuickBuy={(id) => model.buy(id, model.selectionFor(id))} />; break;
    case 'shopImpression': {
      const product=selectPreviewProducts({sellerId:route.sellerId})[0];
      if(product)content=<PreviewShopImpressionScreen product={product} session={model.chatSession} following={model.followedSellerIds.includes(route.sellerId)} onBack={model.pop} onProduct={model.openProduct} onHome={model.close} onSaved={model.openWishlists} onMessage={model.openShopChat}/>;
      break;
    }
    case 'chat': {
      const product = getPreviewProduct(route.productId);
      if (product) content = <PreviewSellerChatScreen product={product} context={route.context ?? 'product'} active={active}
        following={model.followedSellerIds.includes(product.sellerId)} session={model.chatSession}
        onAction={model.updateChat} onBack={model.pop}
        onShop={model.openShopProducts} onProduct={model.openProduct}
        onExitHome={model.close} onOpenSaved={model.openWishlists} onOpenSellerChat={model.openShopChat}
        recentProductIds={model.recentProductIds} cart={model.cart} savedIds={model.favorites}
        selectionFor={model.selectionFor} onSelect={model.select} onBuy={model.buy} />;
      break;
    }
    case 'live': content = <PreviewLiveScreen productId={route.productId} onBack={model.pop} onProduct={model.openProduct} />; break;
    case 'story': content = <PreviewStoryScreen storyId={route.storyId} onBack={model.pop} onProduct={model.openProduct} />; break;
    case 'wishlists': content=<PreviewWishlistScreen model={model} active={active} initialPane={route.initialPane}/>;break;
  }
  // Retain each native scroll view and draft while a child route covers it.
  const previewBehindPurchase = !active && model.routes.at(-1)?.type === 'purchase' && model.routes.at(-2)?.key === route.key;
  return <PreviewBackProvider register={registerBack}><View pointerEvents={active ? 'auto' : 'none'} aria-hidden={!active} accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, { opacity: active || previewBehindPurchase ? 1 : 0 }]}>{content}</View></PreviewBackProvider>;
}


function CollectionIcon({name,color,size=16}:{name:'close'|'folder'|'chevron';color:string;size?:number}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name==='close'?<Path d="m6 6 12 12M18 6 6 18"/>:name==='chevron'?<Path d="m9 5 7 7-7 7"/>:<><Path d="M3 7V5h6l2 3h10v12H3V7z"/><Path d="M12 17l-3-2.8a1.8 1.8 0 0 1 3-2 1.8 1.8 0 0 1 3 2L12 17z"/></>}
  </Svg>;
}

function PreviewFavoriteChooser({model}: {model: HomeDesignPreviewModel}) {
  const [draft, setDraft] = useState('');
  const insets=useSafeAreaInsets();
  const productRoute=model.routes.at(-1)?.type==='product';
  if (!model.pendingFavorite) return null;
  const product = getPreviewProduct(model.pendingFavorite);
  return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} testID="preview-favorite-collection-chooser" style={s.collectionLayer}>
    <Pressable accessibilityRole="button" accessibilityLabel="Keep product saved without assigning a collection"
      onPress={model.dismissFavoriteChooser} style={[s.collectionBackdrop,productRoute&&s.collectionBackdropLight]}/>
    <View style={[s.collectionSheet,productRoute&&s.collectionPopover,productRoute?{bottom:Math.max(insets.bottom,8)+75}:null]} accessibilityViewIsModal>
      <View style={s.collectionHeading}>
        <Text style={s.collectionTitle}>Saved to your finds</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close collections" onPress={model.dismissFavoriteChooser} hitSlop={10}>
          <CollectionIcon name="close" size={16} color="#806A7A"/>
        </Pressable>
      </View>
      {product ? <Text numberOfLines={1} style={s.collectionProduct}>{product.title}</Text> : null}
      <Text style={s.collectionHint}>Add to a collection, or continue browsing.</Text>
      <ScrollView style={{maxHeight:168}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {model.collectionNames.map(name => <Pressable key={name} testID={'preview-collection-' + name}
        accessibilityRole="button" accessibilityLabel={'Save to collection ' + name}
        onPress={() => model.assignFavoriteCollection(name)} style={s.collectionRow}>
        <CollectionIcon name="folder" size={16} color="#BF008E"/>
        <Text style={s.collectionName}>{name}</Text>
        <CollectionIcon name="chevron" size={14} color="#A98A9D"/>
      </Pressable>)}
      </ScrollView>
      <View style={s.collectionNew}>
        <TextInput testID="preview-collection-name" accessibilityLabel="New collection name"
          value={draft} onChangeText={setDraft} maxLength={40} placeholder="New collection" placeholderTextColor="#8A7080"
          returnKeyType="done" onSubmitEditing={() => { if (draft.trim()) model.assignFavoriteCollection(draft); }}
          style={s.collectionInput}/>
        <Pressable testID="preview-collection-create" accessibilityRole="button"
          accessibilityState={{disabled: !draft.trim()}} disabled={!draft.trim()}
          onPress={() => model.assignFavoriteCollection(draft)} style={[s.collectionCreate,!draft.trim()&&s.collectionCreateDisabled]}>
          <Text style={[s.collectionCreateLabel,!draft.trim()&&s.collectionCreateLabelDisabled]}>Save</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={model.openWishlists} style={s.manageWishes}><Text style={s.collectionName}>Manage wishlists</Text><CollectionIcon name="chevron" size={14} color="#A98A9D"/></Pressable>
    </View>
  </KeyboardAvoidingView>;
}

/** Only Following root entry uses the recorded horizontal push/pop. The
 * existing purchase/store/product Scene components and ordinary modal remain
 * unchanged. Retain the final scene during the exit, but disable its touches. */
function FollowingJourneyModal({model,cartHost,reducedMotion}:{model:HomeDesignPreviewModel;cartHost?:CartHost;reducedMotion:boolean}){
  const {width}=useWindowDimensions();
  const open=model.routes.length>0;
  const lastModel=useRef(model);
  if(open)lastModel.current=model;
  const [retained,setRetained]=useState(false);
  const x=useRef(new Animated.Value(width)).current;
  useLayoutEffect(()=>{
    if(open){
      setRetained(true);
      if(reducedMotion){x.setValue(0);return;}
      x.setValue(width);
      const enter=Animated.timing(x,{toValue:0,duration:250,easing:Easing.out(Easing.cubic),useNativeDriver:true});
      enter.start();return()=>enter.stop();
    }
    if(!retained){x.setValue(width);return;}
    if(reducedMotion){x.setValue(width);setRetained(false);return;}
    const exit=Animated.timing(x,{toValue:width,duration:230,easing:Easing.inOut(Easing.cubic),useNativeDriver:true});
    exit.start(({finished})=>{if(finished)setRetained(false);});
    return()=>exit.stop();
    // retained is a render-lifetime latch, not an animation trigger.
  },[open,width,reducedMotion,x]);
  const shown=open?model:lastModel.current;
  return <Modal transparent visible={open||retained} animationType="none" presentationStyle="overFullScreen" statusBarTranslucent onRequestClose={()=>{if(open)model.back();}}>
    <Animated.View style={[s.stage,{transform:[{translateX:x}]}]} pointerEvents={open?'auto':'none'} accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'} testID="following-journey-stage">
      {shown.routes.map((route,index)=><Scene key={route.key} route={route} active={index===shown.routes.length-1} model={shown} cartHost={cartHost}/>)}
      {open?<PreviewToast model={model}/>:null}
      {open&&model.pendingFavorite?<PreviewFavoriteChooser model={model}/>:null}
    </Animated.View>
  </Modal>;
}

export function HomePreviewJourney({ model, cartHost, followingEntry=false }: { model: HomeDesignPreviewModel; cartHost?:CartHost; followingEntry?:boolean }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReducedMotion(value); }).catch(() => undefined);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { active = false; listener.remove(); };
  }, []);
  const open = model.routes.length > 0;
  return <>
    {!open ? <PreviewToast model={model} /> : null}
    <Modal transparent visible={!open && !!model.pendingFavorite} animationType={reducedMotion ? 'none' : 'fade'} statusBarTranslucent onRequestClose={model.dismissFavoriteChooser}>
      <PreviewFavoriteChooser model={model}/>
    </Modal>
    {followingEntry?<FollowingJourneyModal model={model} cartHost={cartHost} reducedMotion={reducedMotion}/>:<Modal visible={open} animationType={reducedMotion ? 'none' : 'slide'} presentationStyle="fullScreen" statusBarTranslucent onRequestClose={model.back}>
      <View style={s.stage} testID="home-preview-journey">
        {model.routes.map((route, index) => <Scene key={route.key} route={route} active={index === model.routes.length - 1} model={model} cartHost={cartHost} />)}
        <PreviewToast model={model} />
        {model.pendingFavorite ? <PreviewFavoriteChooser model={model}/> : null}
      </View>
    </Modal>}
  </>;
}

const s = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#fff' },

  collectionLayer: { ...StyleSheet.absoluteFill, zIndex: 110, justifyContent: 'flex-end' },
  collectionBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(28,18,27,.16)' },
  collectionBackdropLight:{backgroundColor:'rgba(28,18,27,.06)'},
  collectionSheet: {backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 18, paddingTop: 17, paddingBottom: 30, gap: 8},
  collectionPopover:{position:'absolute',left:14,width:'80%',maxWidth:290,borderRadius:12,paddingHorizontal:12,paddingTop:10,paddingBottom:10,backgroundColor:'#fff',borderWidth:.5,borderColor:'#EADBE6',elevation:2,shadowColor:'#382B37',shadowOpacity:.065,shadowRadius:5,shadowOffset:{width:0,height:2}},
  manageWishes:{flexDirection:'row',alignItems:'center',paddingVertical:7},
  collectionHeading: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  collectionTitle: {fontSize: 13, lineHeight: 18, fontFamily:'Inter_400Regular', fontWeight: '400', color: '#BF008E'},
  collectionProduct: {fontSize: 12, lineHeight: 17, fontFamily:'Inter_400Regular', fontWeight:'400', color: '#605567'},
  collectionHint: {fontSize: 11, lineHeight: 16, fontFamily:'Inter_400Regular', fontWeight:'400', color: '#806A7A'},
  collectionRow: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: .5, borderBottomColor: '#F0E7EC'},
  collectionName: {flex: 1, color: '#382B37', fontSize: 12, lineHeight:17, fontFamily:'Inter_400Regular', fontWeight:'400'},
  collectionNew: {flexDirection: 'row', alignItems: 'center', gap: 8},
  collectionInput: {flex: 1, minHeight: 42, paddingHorizontal: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: '#EADBE6', borderRadius: 9, color: '#382B37',fontSize:12,fontFamily:'Inter_400Regular',fontWeight:'400'},
  collectionCreate: {minHeight: 42, paddingHorizontal: 15, backgroundColor: '#BF008E', borderRadius: 9, justifyContent: 'center'},
  collectionCreateDisabled:{backgroundColor:'#F8EDF4'},
  collectionCreateLabel: {color: '#fff', fontSize: 12, fontFamily:'Inter_400Regular', fontWeight: '400'},
  collectionCreateLabelDisabled:{color:'#806A7A'},

  mode: { minHeight: 28, marginHorizontal: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  modeLabel: { flexDirection: 'row', gap: 5, alignItems: 'center', flexShrink: 1 },
  modeText: { color: '#8A6B81', fontSize: 10, flexShrink: 1 }, modeToggle: { minHeight: 32, justifyContent: 'center', paddingLeft: 5 },
  modeAction: { color: '#9C3888', fontSize: 10, fontWeight: '600' },
  toast: { position: 'absolute', left: 24, right: 24, alignItems: 'center', zIndex: 100, pointerEvents: 'none' },
  toastText: { backgroundColor: '#352638ED', color: '#fff', fontSize: 12, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 11, overflow: 'hidden' },
});
