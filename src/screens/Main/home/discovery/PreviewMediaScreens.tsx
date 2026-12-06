import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_PRODUCTS, getPreviewProduct } from './previewCatalog';
import {getPreviewImmersiveEntries, getPreviewPanoramaLayout, type PreviewImmersiveEntry} from './previewImmersiveFeed';
import {PreviewMerchantHeader, PreviewMerchantMenu, type MerchantMenuSection} from './PreviewMerchantControls';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import { PreviewImage, PreviewHeader } from './PreviewPrimitives';
import { formatPreviewPrice, type PreviewProduct } from './previewTypes';

type DiscoveryProps = {
  initialProductId: string;
  mode?: 'showcase' | 'offers';
  favorites: readonly string[];
  followedSellerIds: readonly string[];
  cartCount: number;
  onBack: () => void;
  onProduct: (id: string) => void;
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
  onProduct, onMessage, onQuickAdd, onQuickBuy, onToggleFavorite, onLive, onCompareOffers,
  offerPosition, offerCount,
}: {
  product: PreviewProduct;
  width: number;
  height: number;
  mediaHeight: number;
  detailHeight: number;
  saved: boolean;
  kind: PreviewImmersiveEntry['kind'];
  offerPosition?: number;
  offerCount?: number;
} & Pick<DiscoveryProps, 'onProduct' | 'onMessage' | 'onQuickAdd' | 'onQuickBuy' | 'onToggleFavorite' | 'onLive' | 'onCompareOffers'>) {
  const [media, setMedia] = useState(0);
  const context = offerPosition ? `Seller ${offerPosition}/${offerCount} · demo item`
    : kind === 'similar' ? 'Similar product' : kind === 'explore' ? 'More to discover' : 'Sample showcase';
  return <View style={{width, height, backgroundColor: '#F5F0F2'}} testID={`preview-discovery-${product.id}`}>
    <View style={{width, height: mediaHeight, backgroundColor: product.color}}>
      <ScrollView horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled
        showsHorizontalScrollIndicator={false} scrollEventThrottle={64}
        onScroll={event => setMedia(Math.max(0, Math.min(product.images.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}
        accessibilityLabel={`${product.title} panoramic photos`}>
        {product.images.map((source, photoIndex) => <View key={photoIndex} style={{width, height: mediaHeight}}>
          <PreviewImage source={source} contentFit="cover" style={{width, height: mediaHeight}}
            accessibilityLabel={`${product.title}, photo ${photoIndex + 1}`}/>
        </View>)}
      </ScrollView>
      {product.live ? <Pressable accessibilityRole="button"
        accessibilityLabel={`Open live preview for ${product.title}`}
        onPress={() => onLive(product.id)} style={s.panoramaLive}>
        <MaterialCommunityIcons name="broadcast" size={14} color="#fff"/><Text style={s.whiteSmall}>LIVE</Text>
      </Pressable> : null}
      <View pointerEvents="none" style={s.panoramaProgress}>
        {product.images.map((_, photoIndex) => <View key={photoIndex}
          style={[s.panoramaProgressSegment, photoIndex === media && s.panoramaProgressSelected]}/>)}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Explore related items for ${product.title}`}
        onPress={() => onCompareOffers(product.id)} style={s.relatedSearch}>
        <MaterialCommunityIcons name="magnify" size={16} color="#fff"/>
        <Text numberOfLines={1} style={s.relatedSearchText}>Explore related products</Text>
        <MaterialCommunityIcons name="chevron-right" size={17} color="#fff"/>
      </Pressable>
    </View>
    <View style={[s.panoramaInfo, {height: detailHeight}]}>
      <View style={s.panoramaSummary}>
        <PreviewImage source={product.images[0]} style={s.panoramaThumb}/>
        <View style={s.panoramaIdentity}>
          <View style={s.panoramaPriceRow}>
            <Text style={s.panoramaPrice}>{formatPreviewPrice(product.price)}</Text>
            {product.originalPrice && product.originalPrice > product.price ?
              <Text numberOfLines={1} style={s.panoramaOldPrice}>{formatPreviewPrice(product.originalPrice)}</Text> : null}
            <Text numberOfLines={1} style={s.panoramaCategory}>{context}</Text>
          </View>
          <Text numberOfLines={1} style={s.panoramaTitle}>{product.title}</Text>
        </View>
        <Pressable testID="preview-discovery-detail" accessibilityRole="button"
          accessibilityLabel={`View product details for ${product.title}`} onPress={() => onProduct(product.id)}
          style={s.panoramaDetails}><Text style={s.panoramaDetailsText}>Details</Text>
          <MaterialCommunityIcons name="chevron-right" color="#BF008E" size={17}/></Pressable>
      </View>
      <View style={s.panoramaActions}>
        <Pressable testID="preview-discovery-message" accessibilityRole="button"
          accessibilityLabel={`Message ${product.sellerName} about ${product.title}`}
          onPress={() => onMessage(product.id)} style={s.panoramaActionIcon}>
          <MaterialCommunityIcons name="message-outline" size={23} color="#4A324B"/>
          <Text style={s.panoramaActionLabel}>Message</Text>
        </Pressable>
        <Pressable testID="preview-discovery-save" accessibilityRole="button"
          accessibilityLabel={saved ? `Unsave ${product.title}` : `Save ${product.title}`}
          aria-pressed={saved} accessibilityState={{selected: saved}}
          onPress={() => onToggleFavorite(product.id)} style={s.panoramaActionIcon}>
          <MaterialCommunityIcons name={saved ? 'star' : 'star-outline'} size={25}
            color={saved ? '#BF008E' : '#4A324B'}/>
          <Text style={s.panoramaActionLabel}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
        <Pressable testID="preview-discovery-add" accessibilityRole="button"
          accessibilityLabel={`Add ${product.title} to preview cart`}
          onPress={() => onQuickAdd(product.id)} style={s.panoramaAdd}>
          <Text style={s.panoramaButtonText}>Add to cart</Text>
        </Pressable>
        <Pressable testID="preview-discovery-buy" accessibilityRole="button"
          accessibilityLabel={`Buy ${product.title} in checkout preview`}
          onPress={() => onQuickBuy(product.id)} style={s.panoramaBuy}>
          <Text style={s.panoramaButtonText}>Buy now</Text>
        </Pressable>
      </View>
    </View>
    <View style={s.panoramaBetween}/>
  </View>;
}

export function PreviewDiscoveryScreen({
  initialProductId, mode = 'showcase', favorites, followedSellerIds, cartCount,
  onBack, onProduct, onShop, onCart, onMessage, onExitHome, onQuickAdd, onQuickBuy,
  onToggleFavorite, onToggleFollow, onCompareOffers, onLive,
}: DiscoveryProps) {
  const {width} = useWindowDimensions();
  const [pageHeight, setPageHeight] = useState(0);
  const [batches, setBatches] = useState(1);
  const [menuSection, setMenuSection] = useState<MerchantMenuSection>(null);
  const entries = useMemo(() => getPreviewImmersiveEntries(initialProductId, mode, batches),
    [initialProductId, mode, batches]);
  const initialIndex = Math.max(0, entries.findIndex(entry => entry.product.id === initialProductId));
  const [index, setIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<PreviewImmersiveEntry>>(null);
  const lastEndLength = useRef(0);
  const active = entries[Math.min(index, entries.length - 1)] ?? entries[0];
  const activeProduct = active.product;
  const followed = followedSellerIds.includes(activeProduct.sellerId);
  const panorama = useMemo(() => getPreviewPanoramaLayout(pageHeight), [pageHeight]);
  const closeOverlay = useCallback(() => {
    if (!menuSection) return false;
    setMenuSection(null);
    return true;
  }, [menuSection]);
  usePreviewOverlayBack(closeOverlay);
  const back = () => {if (!closeOverlay()) onBack();};
  const extendFeed = useCallback(() => {
    if (lastEndLength.current === entries.length) return;
    lastEndLength.current = entries.length;
    setBatches(previous => previous + 1);
  }, [entries.length]);
  const context = active.kind === 'seller' ? 'Same demo item'
    : active.kind === 'similar' ? 'Similar product'
    : active.kind === 'explore' ? 'More to discover' : 'Showcase';
  return <View style={s.screen} testID={mode === 'offers' ? 'preview-merchant-offers-screen' : 'preview-discovery-screen'}>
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
        onScroll={event => setIndex(Math.max(0, Math.min(entries.length - 1,
          Math.round(event.nativeEvent.contentOffset.y / panorama.entryHeight))))}
        renderItem={({item}) => <DiscoveryPage product={item.product} kind={item.kind}
          width={width} height={panorama.entryHeight} mediaHeight={panorama.mediaHeight}
          detailHeight={panorama.detailHeight} saved={favorites.includes(item.product.id)}
          onProduct={onProduct} onMessage={onMessage} onQuickAdd={onQuickAdd} onQuickBuy={onQuickBuy}
          onToggleFavorite={onToggleFavorite} onLive={onLive} onCompareOffers={onCompareOffers}
          offerPosition={item.sellerPosition} offerCount={item.sellerCount}/>} /> : null}
    </View>
    <PreviewMerchantHeader product={activeProduct} context={context} following={followed} cartCount={cartCount}
      menuOpen={!!menuSection} onBack={back} onCart={onCart}
      onMore={() => setMenuSection(value => value ? null : 'options')}
      onFollow={() => onToggleFollow(activeProduct.sellerId)}
      onShop={() => onShop(activeProduct.sellerId)}/>
    <PreviewMerchantMenu section={menuSection} product={activeProduct} kind={active.kind}
      following={followed} saved={favorites.includes(activeProduct.id)}
      onClose={() => setMenuSection(null)} onSection={setMenuSection}
      onShop={() => onShop(activeProduct.sellerId)}
      onFollow={() => onToggleFollow(activeProduct.sellerId)}
      onSave={() => onToggleFavorite(activeProduct.id)}
      onCompare={() => onCompareOffers(activeProduct.id)}
      onMessage={() => onMessage(activeProduct.id)} onCart={onCart} onExitHome={onExitHome}/>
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
      <View style={{ flex: 1 }}><Text style={s.liveHost}>{origin.live?.host ?? origin.sellerName}</Text><Text style={s.liveSub}>Live shopping · design preview</Text></View>
      <Pressable testID="preview-live-close" accessibilityRole="button" accessibilityLabel="Return to previous screen" onPress={onBack} style={s.liveCircle}><MaterialCommunityIcons name="close" size={24} color="#fff" /></Pressable>
    </View>
    <View style={s.liveStage}>
      <PreviewImage source={origin.live?.poster ?? origin.images[0]} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={s.posterShade} />
      <View style={s.livePreviewBadge}><View style={s.statusDot} /><Text style={s.whiteSmall}>LIVE PREVIEW</Text></View>
      <View style={s.liveCaption}><Text style={s.liveHeadline}>{origin.live?.title ?? 'A closer look at your favourites'}</Text><Text style={s.liveSub}>Sample presentation · no broadcast connected</Text></View>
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
  home: { eyebrow: 'AT HOME', title: 'Find your softer side.', body: ['Natural textures, warm light and a few thoughtful details. A room does not need to be full to feel complete.', 'Explore this sample edit, open an item and come back to continue reading.'], category: 'Home' },
  local: { eyebrow: 'LOCAL STORIES', title: 'Meet the makers around you.', body: ['Behind an everyday favourite is someone with a story to tell. This sample story leaves room for the person, the process and the place.', 'Regional publishing and actual vendor information will connect in a later backend phase. This is an editorial design preview.'] },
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

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  muted: {color: '#716A73', fontSize: 11, flexShrink: 1},
  previewLabel: {color: '#8F337A', fontSize: 10, fontWeight: '600'},
  whiteSmall: {color: '#fff', fontSize: 11, fontWeight: '600'},
  // These styles still belong to the independent General Content story screen.
  eyebrow: {color: '#8F337A', fontSize: 10, letterSpacing: 1.2, fontWeight: '700'},
  small: {color: '#3A303B', fontSize: 13, lineHeight: 19},
  price: {color: '#BF008E', fontSize: 22, fontWeight: '600'},
  panoramaProgress: {position: 'absolute', left: 14, right: 14, bottom: 37,
    flexDirection: 'row', gap: 4},
  panoramaProgressSegment: {flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.48)'},
  panoramaProgressSelected: {backgroundColor: '#fff'},
  panoramaLive: {position: 'absolute', left: 15, top: 90, backgroundColor: '#BF008E',
    borderRadius: 7, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9,
    paddingVertical: 6},
  relatedSearch: {position: 'absolute', bottom: 0, left: 0, right: 0, minHeight: 34,
    backgroundColor: 'rgba(36,18,34,0.46)', paddingHorizontal: 15, flexDirection: 'row',
    alignItems: 'center', gap: 7},
  relatedSearchText: {fontSize: 11, color: '#fff', flex: 1},
  panoramaInfo: {backgroundColor: '#fff', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    paddingHorizontal: 10, paddingTop: 9, justifyContent: 'space-between'},
  panoramaSummary: {flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 51},
  panoramaThumb: {width: 47, height: 47, borderRadius: 6},
  panoramaIdentity: {flex: 1, minWidth: 0, gap: 4},
  panoramaPriceRow: {flexDirection: 'row', alignItems: 'baseline', gap: 6, minWidth: 0},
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
  panoramaBetween: {height: 8, backgroundColor: '#211B21'},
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
