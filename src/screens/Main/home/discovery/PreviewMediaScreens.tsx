import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_PRODUCTS, getPreviewProduct } from './previewCatalog';
import {getPreviewImmersiveEntries, getPreviewPanoramaLayout, type PreviewImmersiveEntry} from './previewImmersiveFeed';
import {PreviewMerchantHeader, PreviewMerchantMenu, type MerchantMenuSection} from './PreviewMerchantControls';
import {FloatingQuickMenuButton} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import {ThinMenuIcon} from '../../../../shared/quickMenu/ThinMenuIcon';
import {PreviewBookmarkIcon} from './PreviewBookmarkIcon';
import {getPreviewGroupOffer} from './previewWalletGroupPolicy';
import Svg, {Circle, Path} from 'react-native-svg';
import {PreviewScreenshotSearchSheet} from './PreviewScreenshotSearchSheet';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import { colors, PreviewImage, PreviewHeader } from './PreviewPrimitives';
import { useCommerceTheme } from '../../../../shared/appearance/commerceStyles';
import { useMainAppearance } from '../../../../shared/appearance/useAppearance';
import { formatShoppingPrice, formatPreviewPrice, type PreviewProduct } from './previewTypes';

type CatalogueDiscovery = {
  products: readonly PreviewProduct[];
  preferencesReady: boolean;
  loadPhotos: (id:string)=>Promise<PreviewProduct['images']>;
  canAdd: (id:string)=>boolean;
  onMore?: ()=>void;
  onPhoto: (id:string,index:number)=>void;
  initialPhoto: (id:string)=>number;
  onCurrentProduct?: (id:string)=>void;
  onShop: (id:string)=>void;
  menu: (product:PreviewProduct,onClose:()=>void)=>React.ReactNode;
};

type DiscoveryProps = {
  initialProductId: string;
  catalogue?: CatalogueDiscovery;
  mode?: 'showcase' | 'offers';
  screenActive?: boolean;
  favorites: readonly string[];
  followedSellerIds: readonly string[];
  cartCount: number;
  onBack: () => void;
  onProduct: (id: string) => void;
  onGroupBuy: (id: string) => void;
  onShop: (sellerId: string) => void;
  onCart: () => void;
  onMessage: (productId: string) => void;
  onExitHome: () => void;
  onQuickAdd: (productId: string) => void;
  onQuickBuy: (productId: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleFollow: (sellerId: string) => void;
  onCompareOffers: (id: string) => void;
  onLive: (id: string) => void;
};

function DiscoveryPage({product, width, height, mediaHeight, detailHeight, saved, kind,
  onProduct, onGroupBuy, onMessage, onQuickAdd, onQuickBuy, onToggleFavorite, onLive,
  active, reducedMotion, appActive, catalogue,
}: {
  product: PreviewProduct;
  catalogue?: CatalogueDiscovery;
  width: number;
  height: number;
  mediaHeight: number;
  detailHeight: number;
  saved: boolean;
  kind: PreviewImmersiveEntry['kind'];
  active: boolean;
  reducedMotion: boolean;
  appActive: boolean;
} & Pick<DiscoveryProps, 'onProduct' | 'onGroupBuy' | 'onMessage' | 'onQuickAdd' | 'onQuickBuy' | 'onToggleFavorite' | 'onLive'>) {
  const {styles: themedStyles, colors: palette, dark} = useCommerceTheme(mediaStyles, colors);
  const s = catalogue ? themedStyles : mediaStyles;
  const [media, setMedia] = useState(()=>catalogue?.initialPhoto(product.id)??0);
  const [loaded,setLoaded]=useState<PreviewProduct['images']>();
  const loadPhotos=catalogue?.loadPhotos;
  const photos=catalogue?loaded??[]:product.images;
  useEffect(()=>{
    if(!loadPhotos)return;
    let current=true;
    loadPhotos(product.id).then(images=>{if(current)setLoaded(images);}).catch(()=>{if(current)setLoaded([]);});
    return()=>{current=false;};
  },[loadPhotos,product.id]);
  const galleryRef = useRef<ScrollView>(null);
  const currentMediaRef = useRef(media);
  const resumeAtRef = useRef(0);
  // Taobao reference: product media and details occupy the full viewport width.
  const mediaWidth = Math.max(1, width);
  const context = kind === 'explore' ? 'More to discover' : '';
  const groupOffer = catalogue?null:getPreviewGroupOffer(product);

  // With local fixture photos we can auto-advance the panorama gallery, not
  // manufacture a true 360-degree turntable. Only the visible item rotates;
  // gesture interaction pauses it for eight seconds, as do overlays/back routes.
  useEffect(() => {
    if (!active || !appActive || reducedMotion || photos.length < 2) return;
    const interval = setInterval(() => {
      if (Date.now() < resumeAtRef.current) return;
      const next = (currentMediaRef.current + 1) % photos.length;
      currentMediaRef.current = next;
      galleryRef.current?.scrollTo({x: next * mediaWidth, animated: true});
      setMedia(next);
    }, 3600);
    return () => clearInterval(interval);
  }, [active, appActive, reducedMotion, product.id, photos.length, mediaWidth]);
  const updatePhoto = (offset: number) => {
    const next = Math.max(0, Math.min(photos.length - 1, Math.round(offset / mediaWidth)));
    if (next !== currentMediaRef.current) currentMediaRef.current = next;
    catalogue?.onPhoto(product.id,next);
    setMedia(previous => previous === next ? previous : next);
  };
  return <View style={{width, height, paddingBottom: 8}}
    testID={`preview-discovery-${product.id}`}>
    <View testID="preview-immersive-card" style={{width: mediaWidth, height: height - 8,
      backgroundColor: catalogue ? palette.surface : '#FFF', borderRadius: 8, overflow: 'hidden'}}>
      <View style={{width: mediaWidth, height: mediaHeight, backgroundColor: catalogue && dark ? palette.cream : product.color}}>
        {catalogue&&!photos.length?<View style={{flex:1,alignItems:'center',justifyContent:'center'}}>
          {loaded?<Text style={{color:palette.muted}}>Photos unavailable</Text>:<ActivityIndicator color={palette.accent}/>}
        </View>:null}
        <ScrollView ref={galleryRef} horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled
          showsHorizontalScrollIndicator={false} scrollEventThrottle={64}
          onContentSizeChange={catalogue?(contentWidth)=>{if(contentWidth>=mediaWidth*(currentMediaRef.current+1))galleryRef.current?.scrollTo({x:currentMediaRef.current*mediaWidth,animated:false});}:undefined}
          onScrollBeginDrag={() => {resumeAtRef.current = Date.now() + 8000;}}
          onScroll={event => updatePhoto(event.nativeEvent.contentOffset.x)}
          onMomentumScrollEnd={event => updatePhoto(event.nativeEvent.contentOffset.x)}
          accessibilityLabel={`${product.title} panoramic photos`}>
          {photos.map((source, photoIndex) => <Pressable key={photoIndex} testID={`preview-discovery-photo-${product.id}-${photoIndex}`}
            accessibilityRole="button" accessibilityLabel={`Open ${product.title} product page`}
            onPress={() => onProduct(product.id)} style={{width: mediaWidth, height: mediaHeight}}>
            <PreviewImage source={source} contentFit="cover" style={{width: mediaWidth, height: mediaHeight}}
              accessibilityLabel={`${product.title}, photo ${photoIndex + 1}`}/>
          </Pressable>)}
        </ScrollView>
      {product.live ? <Pressable accessibilityRole="button"
        accessibilityLabel={`Open live preview for ${product.title}`}
        onPress={() => onLive(product.id)} style={s.panoramaLive}>
        <MaterialCommunityIcons name="broadcast" size={14} color="#fff"/><Text style={s.whiteSmall}>LIVE</Text>
      </Pressable> : null}
      <View pointerEvents="none" style={s.panoramaProgress}>
        {photos.map((_, photoIndex) => <View key={photoIndex}
          style={[s.panoramaProgressSegment, photoIndex === media && s.panoramaProgressSelected]}/>)}
      </View>
    </View>
    <View style={[s.panoramaInfo, {height: detailHeight}]}>
      <View style={s.panoramaSummary}>
        {photos[0]?<PreviewImage source={photos[0]} style={s.panoramaThumb}/>:<View style={s.panoramaThumb}/>}
        <View style={s.panoramaIdentity}>
          <View style={s.panoramaPriceRow}>
            <Text style={s.panoramaPrice}>{formatShoppingPrice(product)}</Text>
            {product.originalPrice && product.originalPrice > product.price ?
              <Text numberOfLines={1} style={s.panoramaOldPrice}>{formatShoppingPrice(product,product.originalPrice)}</Text> : null}
            {groupOffer ? <Pressable testID="preview-discovery-group-buy" accessibilityRole="button"
              accessibilityLabel={`View group buying for ${product.title}`} hitSlop={6} onPress={() => onGroupBuy(product.id)} style={s.panoramaGroup}>
              <Svg width={21} height={19} viewBox="0 0 24 22" fill="none" stroke="#BF008E" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden>
                <Circle cx={12} cy={5} r={2.7}/><Circle cx={4.8} cy={7.1} r={2.1}/><Circle cx={19.2} cy={7.1} r={2.1}/>
                <Path d="M6.8 19v-2.2a5.2 5.2 0 0 1 10.4 0V19M1 17.7v-1.8a3.8 3.8 0 0 1 5.5-3.4M23 17.7v-1.8a3.8 3.8 0 0 0-5.5-3.4"/>
              </Svg>
            </Pressable> : null}
            {context && !groupOffer ? <Text numberOfLines={1} style={s.panoramaCategory}>{context}</Text> : null}
          </View>
          <Text numberOfLines={1} style={s.panoramaTitle}>{product.title}</Text>
        </View>
        <Pressable testID="preview-discovery-detail" accessibilityRole="button"
          accessibilityLabel={`View product details for ${product.title}`} onPress={() => onProduct(product.id)}
          style={s.panoramaDetails}><Text style={s.panoramaDetailsText}>Details</Text>
          <MaterialCommunityIcons name="chevron-right" color={catalogue ? palette.accent : "#BF008E"} size={17}/></Pressable>
      </View>
      <View style={s.panoramaActions}>
        <Pressable testID="preview-discovery-message" accessibilityRole="button"
          accessibilityLabel={`Message ${product.sellerName} about ${product.title}`}
          onPress={() => onMessage(product.id)} style={s.panoramaActionIcon}>
          <ThinMenuIcon name="message-circle" color={catalogue ? palette.ink : "#4A324B"}/>
          <Text style={s.panoramaActionLabel}>Message</Text>
        </Pressable>
        <Pressable testID="preview-discovery-save" disabled={!!catalogue&&!catalogue.preferencesReady} accessibilityRole="button"
          accessibilityLabel={saved ? `Unsave ${product.title}` : `Save ${product.title}`}
          aria-pressed={saved} accessibilityState={{selected: saved}}
          onPress={() => onToggleFavorite(product.id)} style={s.panoramaActionIcon}>
          <PreviewBookmarkIcon saved={saved} color={catalogue ? saved ? palette.accent : palette.ink : saved ? '#BF008E' : '#4A324B'}/>
          <Text style={s.panoramaActionLabel}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
        <Pressable testID="preview-discovery-add" disabled={!!catalogue&&!catalogue.canAdd(product.id)} accessibilityRole="button"
          accessibilityLabel={`Add ${product.title} to ${catalogue?'cart':'preview cart'}`}
          onPress={() => onQuickAdd(product.id)} style={s.panoramaAdd}>
          <Text style={s.panoramaButtonText}>Add to cart</Text>
        </Pressable>
        <Pressable testID="preview-discovery-buy" accessibilityRole="button"
          accessibilityLabel={`Buy ${product.title} in ${catalogue?'purchase review':'checkout preview'}`}
          onPress={() => onQuickBuy(product.id)} style={s.panoramaBuy}>
          <Text style={s.panoramaButtonText}>Buy now</Text>
        </Pressable>
      </View>
    </View>
  </View>
  </View>;
}

export function PreviewDiscoveryScreen(props: DiscoveryProps) {
  const {ready, error} = useMainAppearance();
  if (props.catalogue && !ready && !error) return null;
  return <DiscoveryScreenContent {...props} />;
}

function DiscoveryScreenContent({
  initialProductId, catalogue, mode = 'showcase', screenActive = true, favorites, followedSellerIds, cartCount,
  onBack, onProduct, onGroupBuy, onShop, onCart, onMessage, onExitHome, onQuickAdd, onQuickBuy,
  onToggleFavorite, onToggleFollow, onCompareOffers, onLive,
}: DiscoveryProps) {
  const {dark, colors: palette} = useCommerceTheme(s, colors);
  const {width} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [reducedMotion, setReducedMotion] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {if (mounted) setReducedMotion(value);}).catch(() => undefined);
    const motionSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const appSubscription = AppState.addEventListener('change', next => setAppActive(next === 'active'));
    return () => {mounted = false; motionSubscription.remove(); appSubscription.remove();};
  }, []);
  const [pageHeight, setPageHeight] = useState(0);
  const [batches, setBatches] = useState(1);
  const [menuSection, setMenuSection] = useState<MerchantMenuSection>(null);
  const [screenshotProduct, setScreenshotProduct] = useState<PreviewProduct | null>(null);
  const entries = useMemo(() => {
    if(!catalogue)return getPreviewImmersiveEntries(initialProductId,mode,batches);
    const origin=catalogue.products.find(product=>product.id===initialProductId);
    return catalogue.products.map(product=>({key:product.id,product,kind:mode==='showcase'?'showcase':
      product.id===initialProductId?'seller':product.category===origin?.category?'similar':'explore'} as PreviewImmersiveEntry));
  },
    [catalogue?.products, initialProductId, mode, batches]);
  const initialIndex = Math.max(0, entries.findIndex(entry => entry.product.id === initialProductId));
  const [index, setIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<PreviewImmersiveEntry>>(null);
  const lastEndLength = useRef(0);
  const active = entries[Math.min(index, entries.length - 1)] ?? entries[0];
  const activeProduct = active.product;
  const activeProductRef = useRef(activeProduct);
  activeProductRef.current = activeProduct;
  // Screenshot callbacks do not carry image pixels. Suggest matches for the
  // currently visible product, never claim to have analyzed the screenshot.
  useEffect(() => {
    if (catalogue || !screenActive || !appActive || menuSection || screenshotProduct || Platform.OS === 'web') return;
    // Android 13 and lower requires broad photo permissions; deliberately
    // do not request that access for this optional design-preview feature.
    if (Platform.OS === 'android' && Number(Platform.Version) < 34) return;
    let subscription: {remove: () => void} | null = null;
    let mounted = true;
    ScreenCapture.isAvailableAsync().then(available => {
      if (!available || !mounted) return;
      subscription = ScreenCapture.addScreenshotListener(() => {
        if (mounted) setScreenshotProduct(activeProductRef.current);
      });
    }).catch(() => undefined);
    return () => {mounted = false; subscription?.remove();};
  }, [catalogue,screenActive, appActive, menuSection, screenshotProduct]);
  const followed = followedSellerIds.includes(activeProduct.sellerId);
  const panorama = useMemo(() => getPreviewPanoramaLayout(pageHeight), [pageHeight]);
  const closeOverlay = useCallback(() => {
    if (!menuSection) return false;
    setMenuSection(null);
    return true;
  }, [menuSection]);
  const closeTopOverlay = useCallback(() => {
    if (screenshotProduct) {setScreenshotProduct(null); return true;}
    return closeOverlay();
  }, [screenshotProduct, closeOverlay]);
  usePreviewOverlayBack(closeTopOverlay);
  const back = () => {if (!closeTopOverlay()) onBack();};
  const extendFeed = useCallback(() => {
    if(catalogue){catalogue.onMore?.();return;}
    if (lastEndLength.current === entries.length) return;
    lastEndLength.current = entries.length;
    setBatches(previous => previous + 1);
  }, [catalogue,entries.length]);
  const context = active.kind === 'seller' || active.kind === 'similar' ? 'Product'
    : active.kind === 'explore' ? 'More to discover' : 'Showcase';
  return <View style={[s.screen, {backgroundColor: '#181818'}]} testID={mode === 'offers' ? 'preview-merchant-offers-screen' : 'preview-discovery-screen'}>
    <View style={{flex: 1}} onLayout={event => {
      const next = Math.round(event.nativeEvent.layout.height);
      if (next > 0) setPageHeight(next);
    }}>
      {pageHeight > 0 && entries.length ? <FlatList ref={listRef}
        key={`${mode}:${width}:${pageHeight}`}
        data={entries} keyExtractor={entry => entry.key} extraData={favorites}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, itemIndex) => ({
          length: panorama.entryHeight, offset: panorama.entryHeight * itemIndex, index: itemIndex,
        })}
        snapToInterval={panorama.entryHeight} snapToAlignment="start"
        decelerationRate="fast" directionalLockEnabled nestedScrollEnabled
        windowSize={5} initialNumToRender={2} maxToRenderPerBatch={4}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={2} onEndReached={extendFeed}
        scrollEventThrottle={64}
        onScroll={event => {const next=Math.max(0,Math.min(entries.length-1,Math.round(event.nativeEvent.contentOffset.y/panorama.entryHeight)));setIndex(next);if(screenActive&&entries[next])catalogue?.onCurrentProduct?.(entries[next].product.id);}}
        renderItem={({item}) => <DiscoveryPage catalogue={catalogue} product={item.product} kind={item.kind}
          width={width} height={panorama.entryHeight} mediaHeight={panorama.mediaHeight}
          detailHeight={panorama.detailHeight} saved={favorites.includes(item.product.id)}
          active={screenActive && item.key === active.key && !menuSection && !screenshotProduct} reducedMotion={reducedMotion} appActive={appActive}
          onProduct={onProduct} onGroupBuy={onGroupBuy} onMessage={onMessage} onQuickAdd={onQuickAdd} onQuickBuy={onQuickBuy}
          onToggleFavorite={onToggleFavorite} onLive={onLive}/>} /> : null}
    </View>
    <PreviewMerchantHeader product={activeProduct} context={context} following={followed} cartCount={cartCount}
      onBack={back} onCart={onCart}
      onFollow={catalogue&&!catalogue.preferencesReady?undefined:() => onToggleFollow(activeProduct.sellerId)}
      onShop={() => catalogue?catalogue.onShop(activeProduct.id):onShop(activeProduct.sellerId)}/>
    {!menuSection ? <FloatingQuickMenuButton testID="preview-discovery-more"
      label="Open Wantiss quick menu" top={insets.top + 6} right={9}
      background={catalogue && dark ? palette.surface : "rgba(255,255,255,0.96)"} color={catalogue ? palette.accent : "#BF008E"}
      onPress={() => setMenuSection('options')}/> : null}
    {catalogue&&menuSection?catalogue.menu(activeProduct,()=>setMenuSection(null)):null}
    {!catalogue?<PreviewMerchantMenu section={menuSection} product={activeProduct} kind={active.kind}
      following={followed} saved={favorites.includes(activeProduct.id)}
      onClose={() => setMenuSection(null)} onSection={setMenuSection}
      onShop={() => onShop(activeProduct.sellerId)}
      onFollow={() => onToggleFollow(activeProduct.sellerId)}
      onSave={() => onToggleFavorite(activeProduct.id)}
      onCompare={() => onCompareOffers(activeProduct.id)}
      onMessage={() => onMessage(activeProduct.id)} onCart={onCart} onExitHome={onExitHome}/>:null}
    {screenshotProduct ? <PreviewScreenshotSearchSheet product={screenshotProduct}
      onClose={() => setScreenshotProduct(null)}
      onProduct={id => {setScreenshotProduct(null); onProduct(id);}}/> : null}
  </View>;
}

export function PreviewLiveScreen({ productId, onBack, onProduct }: { productId: string; onBack: () => void; onProduct: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const origin = getPreviewProduct(productId) ?? PREVIEW_PRODUCTS[0];
  const products = useMemo(() => [origin, ...PREVIEW_PRODUCTS.filter(item => item.id !== origin.id && item.sellerId === origin.sellerId)].slice(0, 5), [origin]);
  const [featuredId, setFeaturedId] = useState(origin.id);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState(false);
  const product = getPreviewProduct(featuredId) ?? origin;
  return <View style={[s.liveScreen, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 10) }]} testID="preview-live-screen">
    <View style={s.liveTop}>
      <View style={s.hostAvatar}><MaterialCommunityIcons name="storefront-outline" size={22} color="#F7DFB5" /></View>
      <View style={{ flex: 1 }}><Text style={s.liveHost}>{origin.live?.host ?? origin.sellerName}</Text><Text style={s.liveSub}>Live shopping</Text></View>
      <Pressable testID="preview-live-close" accessibilityRole="button" accessibilityLabel="Return to previous screen" onPress={onBack} style={s.liveCircle}><MaterialCommunityIcons name="close" size={24} color="#fff" /></Pressable>
    </View>
    <View style={s.liveStage}>
      <PreviewImage source={origin.live?.poster ?? origin.images[0]} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={s.posterShade} />
      <View style={s.livePreviewBadge}><View style={s.statusDot} /><Text style={s.whiteSmall}>LIVE PREVIEW</Text></View>
      <View style={s.liveCaption}><Text style={s.liveHeadline}>{origin.live?.title ?? 'A closer look at your favourites'}</Text><Text style={s.liveSub}>Broadcast unavailable</Text></View>
      <View style={s.liveTools}>
        <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Preview audio control: muted' : 'Preview audio control: unmuted'} onPress={() => setMuted(value => !value)} style={s.liveCircle}><MaterialCommunityIcons name={muted ? 'volume-off' : 'volume-high'} size={24} color="#fff" /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={liked ? 'Remove preview like' : 'Like preview'} onPress={() => setLiked(value => !value)} style={s.liveCircle}><MaterialCommunityIcons name={liked ? 'heart' : 'heart-outline'} size={25} color={liked ? '#FF83C8' : '#fff'} /></Pressable>
      </View>
    </View>
    <View style={{ paddingHorizontal: 14, paddingTop: 14 }}>
      <View style={s.row}><Text style={s.liveHost}>In this showcase</Text><Text style={s.liveSub}>Tap an item to highlight it</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingVertical: 10 }}>
        {products.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Highlight ${item.title}`} aria-pressed={item.id === featuredId} accessibilityState={{ selected: item.id === featuredId }} onPress={() => setFeaturedId(item.id)} style={[s.liveThumbnail, item.id === featuredId && { borderColor: '#E6BE7A' }]}><PreviewImage source={item.images[0]} style={{ width: 52, height: 52, borderRadius: 7 }} /></Pressable>)}
      </ScrollView>
      <View style={s.liveProduct}>
        <PreviewImage source={product.images[0]} style={{ width: 66, height: 66, borderRadius: 9 }} />
        <View style={{ flex: 1, gap: 5 }}><Text numberOfLines={2} style={s.liveHost}>{product.title}</Text><Text style={s.livePrice}>{formatPreviewPrice(product.price)}</Text></View>
        <Pressable testID="preview-live-view-product" accessibilityRole="button" onPress={() => onProduct(product.id)} style={s.liveView}><Text style={s.liveViewText}>View item</Text></Pressable>
      </View>
    </View>
  </View>;
}

const STORIES: Record<string, { eyebrow: string; title: string; body: string[]; category?: string }> = {
  everyday: { eyebrow: 'THE WANTISS EDIT', title: 'Small things. A little more joy.', body: ['Make room for the objects that make your day feel like yours. A favourite cup, a soft texture, an everyday tool that simply works.', 'This sample editorial shows how original General Content can sit alongside a considered selection of products. Each featured item keeps its own product page and shopping context.'] },
  home: { eyebrow: 'AT HOME', title: 'Find your softer side.', body: ['Natural textures, warm light and a few thoughtful details. A room does not need to be full to feel complete.', 'Tap a featured item for details.'], category: 'Home' },
  local: { eyebrow: 'LOCAL STORIES', title: 'Meet the makers around you.', body: ['Behind an everyday favourite is someone with a story to tell. Meet the people and places behind the things you love.'] },
};

export function PreviewStoryScreen({ storyId, onBack, onProduct }: { storyId: string; onBack: () => void; onProduct: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const story = STORIES[storyId] ?? STORIES.everyday;
  const items = PREVIEW_PRODUCTS.filter(product => !story.category || product.category.includes(story.category)).slice(0, 4);
  const selected = items.length ? items : PREVIEW_PRODUCTS.slice(0, 4);
  const open = useCallback((id: string) => onProduct(id), [onProduct]);
  return <View style={s.screen} testID="preview-story-screen">
    <PreviewHeader title="Wantiss edit" onBack={onBack}><Text style={s.previewLabel}>Preview</Text></PreviewHeader>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
      <PreviewImage source={selected[0].images[0]} style={{ height: 280, margin: 12, borderRadius: 14 }} />
      <View style={{ paddingHorizontal: 22, gap: 15 }}><Text style={s.eyebrow}>{story.eyebrow} · GENERAL CONTENT</Text><Text style={s.storyTitle}>{story.title}</Text>{story.body.map(paragraph => <Text key={paragraph} style={s.storyBody}>{paragraph}</Text>)}<Text style={s.storyShop}>Selected for this story</Text></View>
      {selected.map(product => <Pressable key={product.id} accessibilityRole="button" onPress={() => open(product.id)} style={s.storyProduct}><PreviewImage source={product.images[0]} style={{ width: 80, height: 84, borderRadius: 9 }} /><View style={{ flex: 1, gap: 7 }}><Text style={s.small}>{product.title}</Text><Text style={s.price}>{formatPreviewPrice(product.price)}</Text></View><MaterialCommunityIcons name="arrow-top-right" size={21} color="#BF008E" /></Pressable>)}
    </ScrollView>
  </View>;
}

const mediaStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  muted: {color: '#716A73', fontSize: 11, flexShrink: 1},
  previewLabel: {color: '#8F337A', fontSize: 10, fontWeight: '600'},
  whiteSmall: {color: '#fff', fontSize: 11, fontWeight: '600'},
  // These styles still belong to the independent General Content story screen.
  eyebrow: {color: '#8F337A', fontSize: 10, letterSpacing: 1.2, fontWeight: '700'},
  small: {color: '#3A303B', fontSize: 13, lineHeight: 19},
  price: {color: '#BF008E', fontSize: 22, fontWeight: '600'},
  panoramaProgress: {position: 'absolute', left: 14, right: 14, bottom: 11,
    flexDirection: 'row', gap: 4},
  panoramaProgressSegment: {flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.48)'},
  panoramaProgressSelected: {backgroundColor: '#fff'},
  panoramaLive: {position: 'absolute', left: 15, top: 90, backgroundColor: '#BF008E',
    borderRadius: 7, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9,
    paddingVertical: 6},
  panoramaInfo: {backgroundColor: '#fff', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    paddingHorizontal: 10, paddingTop: 9, justifyContent: 'space-between'},
  panoramaSummary: {flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 51},
  panoramaThumb: {width: 47, height: 47, borderRadius: 6},
  panoramaIdentity: {flex: 1, minWidth: 0, gap: 4},
  panoramaPriceRow: {flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0},
  panoramaGroup: {width: 27, minHeight: 26, flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
  panoramaPrice: {fontSize: 18, lineHeight: 22, color: '#BF008E', fontWeight: '700'},
  panoramaOldPrice: {fontSize: 9, color: '#928795', textDecorationLine: 'line-through', flexShrink: 1},
  panoramaCategory: {fontSize: 9, color: '#817183', flexShrink: 1},
  panoramaTitle: {fontSize: 12, lineHeight: 16, color: '#352638', fontWeight: '600'},
  panoramaDetails: {minWidth: 46, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 0},
  panoramaDetailsText: {fontSize: 11, fontWeight: '600', color: '#BF008E'},
  panoramaActions: {minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingTop: 4, paddingBottom: 8},
  panoramaActionIcon: {width: 48, minHeight: 47, justifyContent: 'center', alignItems: 'center'},
  panoramaActionLabel: {fontSize: 9, marginTop: 2, color: '#57455A'},
  panoramaAdd: {backgroundColor: '#D6A44D', flex: 1, minHeight: 43, borderTopLeftRadius: 9,
    borderBottomLeftRadius: 9, justifyContent: 'center', alignItems: 'center'},
  panoramaBuy: {backgroundColor: '#BF008E', flex: 1, minHeight: 43, borderTopRightRadius: 9,
    borderBottomRightRadius: 9, justifyContent: 'center', alignItems: 'center'},
  panoramaButtonText: {fontSize: 12, fontWeight: '600', color: '#fff'},
    liveScreen: { flex: 1, backgroundColor: '#241D28' }, liveTop: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }, hostAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#483148', alignItems: 'center', justifyContent: 'center' },
  liveHost: { color: '#fff', fontSize: 13, lineHeight: 18, fontWeight: '500' }, liveSub: { color: '#D2C7D5', fontSize: 10, lineHeight: 16, flexShrink: 1 },
  liveCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#241D2877', alignItems: 'center', justifyContent: 'center' },
  liveStage: { flex: 1, minHeight: 160, marginHorizontal: 12, borderRadius: 16, overflow: 'hidden' }, posterShade: { ...StyleSheet.absoluteFill, backgroundColor: '#150A1728' },
  livePreviewBadge: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#BF008E', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' }, liveCaption: { position: 'absolute', left: 14, right: 65, bottom: 15, backgroundColor: '#241D28A6', padding: 9, borderRadius: 8 },
  liveHeadline: { fontSize: 20, lineHeight: 26, color: '#fff', marginBottom: 6, fontWeight: '600' }, liveTools: { position: 'absolute', right: 10, bottom: 14, gap: 9 },
  liveThumbnail: { borderWidth: 2, borderColor: 'transparent', padding: 2, borderRadius: 11 }, liveProduct: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#3D2C40', padding: 10, borderRadius: 12 },
  livePrice: { fontSize: 20, fontWeight: '600', color: '#F5DAA9' }, liveView: { paddingHorizontal: 12, minHeight: 43, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#F5DAA9' }, liveViewText: { color: '#46302D', fontSize: 12, fontWeight: '600' },
  storyTitle: { fontSize: 34, lineHeight: 40, color: '#32232F', fontWeight: '500' }, storyBody: { fontSize: 15, lineHeight: 25, color: '#625365' }, storyShop: { fontSize: 18, color: '#32232F', fontWeight: '600', marginTop: 12 }, storyProduct: { marginHorizontal: 22, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EDE3EB', flexDirection: 'row', alignItems: 'center', gap: 13 },
});

// The live Showcase shares the shopping presentation.
export {s as shoppingShowcaseStyles};
const s = mediaStyles;
