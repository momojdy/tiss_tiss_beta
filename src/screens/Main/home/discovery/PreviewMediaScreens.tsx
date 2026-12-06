import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_PRODUCTS, getPreviewProduct } from './previewCatalog';
import { PreviewImage, PreviewHeader } from './PreviewPrimitives';
import { formatPreviewPrice, type PreviewProduct } from './previewTypes';

type DiscoveryProps = { initialProductId: string; favorites: readonly string[]; onBack: () => void; onProduct: (id: string) => void; onToggleFavorite: (id: string) => void; onLive: (id: string) => void };

function DiscoveryPage({ product, width, height, saved, onProduct, onToggleFavorite, onLive }: { product: PreviewProduct; width: number; height: number; saved: boolean } & Pick<DiscoveryProps, 'onProduct' | 'onToggleFavorite' | 'onLive'>) {
  const [media, setMedia] = useState(0);
  const mediaHeight = Math.max(180, height - 196);
  return <View style={{ width, height, backgroundColor: product.color }} testID={`preview-discovery-${product.id}`}>
    <View style={{ height: mediaHeight }}>
      <ScrollView horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false}
        scrollEventThrottle={64} onScroll={event => setMedia(Math.max(0, Math.min(product.images.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))} accessibilityLabel={`${product.title} images`}>
        {product.images.map((source, index) => <View key={index} style={{ width, height: mediaHeight, padding: 14 }}>
          <PreviewImage source={source} contentFit="cover" style={{ flex: 1, borderRadius: 16 }} />
        </View>)}
      </ScrollView>
      <View pointerEvents="none" style={s.imageCount}><Text style={s.whiteSmall}>{media + 1}/{product.images.length}</Text></View>
      {product.live ? <Pressable accessibilityRole="button" accessibilityLabel={`Open live preview for ${product.title}`} onPress={() => onLive(product.id)} style={s.liveChip}><MaterialCommunityIcons name="broadcast" size={14} color="#fff" /><Text style={s.whiteSmall}>Live preview</Text></Pressable> : null}
    </View>
    <View style={s.discoveryInfo}>
      <View style={s.row}><Text style={s.eyebrow}>{product.sourceLabel}</Text><Text style={s.muted}>Sample listing</Text></View>
      <Text numberOfLines={2} style={s.discoveryTitle}>{product.title}</Text>
      <View style={s.row}><View style={s.priceRow}><Text style={s.price}>{formatPreviewPrice(product.price)}</Text>{product.originalPrice ? <Text style={s.oldPrice}>{formatPreviewPrice(product.originalPrice)}</Text> : null}</View><Text style={s.muted}>{product.sellerName}</Text></View>
      <View style={[s.row, { marginTop: 12 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={saved ? `Unsave ${product.title}` : `Save ${product.title}`} onPress={() => onToggleFavorite(product.id)} style={s.save}><MaterialCommunityIcons name={saved ? 'heart' : 'heart-outline'} size={23} color="#BF008E" /><Text style={s.small}>{saved ? 'Saved' : 'Save'}</Text></Pressable>
        <Pressable testID="preview-discovery-detail" accessibilityRole="button" onPress={() => onProduct(product.id)} style={s.primary}><Text style={s.primaryText}>View product</Text><MaterialCommunityIcons name="arrow-top-right" size={18} color="#fff" /></Pressable>
      </View>
    </View>
  </View>;
}

export function PreviewDiscoveryScreen({ initialProductId, favorites, onBack, onProduct, onToggleFavorite, onLive }: DiscoveryProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [pageHeight, setPageHeight] = useState(0);
  const [index, setIndex] = useState(Math.max(0, PREVIEW_PRODUCTS.findIndex(product => product.id === initialProductId)));
  return <View style={s.screen} testID="preview-discovery-screen">
    <PreviewHeader title="Showcase" onBack={onBack}><Text style={s.muted}>{index + 1}/{PREVIEW_PRODUCTS.length}</Text></PreviewHeader>
    <View style={s.hintRow}><Text style={s.muted}>Swipe up for more · swipe across for photos</Text><Text style={s.previewLabel}>Preview</Text></View>
    <View style={{ flex: 1 }} onLayout={event => setPageHeight(Math.round(event.nativeEvent.layout.height))}>
      {pageHeight > 0 ? <FlatList key={`${width}:${pageHeight}`} data={PREVIEW_PRODUCTS} keyExtractor={product => product.id}
        initialScrollIndex={index} getItemLayout={(_, itemIndex) => ({ length: pageHeight, offset: pageHeight * itemIndex, index: itemIndex })}
        pagingEnabled decelerationRate="fast" directionalLockEnabled nestedScrollEnabled showsVerticalScrollIndicator={false}
        windowSize={3} initialNumToRender={2} maxToRenderPerBatch={3} extraData={favorites}
        scrollEventThrottle={64} onScroll={event => setIndex(Math.max(0, Math.min(PREVIEW_PRODUCTS.length - 1, Math.round(event.nativeEvent.contentOffset.y / pageHeight))))}
        renderItem={({ item }) => <DiscoveryPage product={item} width={width} height={pageHeight} saved={favorites.includes(item.id)} onProduct={onProduct} onToggleFavorite={onToggleFavorite} onLive={onLive} />} /> : null}
    </View>
    <View style={{ height: Math.max(insets.bottom, 8), backgroundColor: '#fff' }} />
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
  hintRow: { minHeight: 34, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  muted: { color: '#716A73', fontSize: 11, flexShrink: 1 }, previewLabel: { color: '#8F337A', fontSize: 10, fontWeight: '600' },
  imageCount: { position: 'absolute', right: 25, bottom: 25, borderRadius: 14, backgroundColor: '#241523B3', paddingHorizontal: 10, paddingVertical: 5 },
  whiteSmall: { color: '#fff', fontSize: 11, fontWeight: '600' }, liveChip: { position: 'absolute', top: 25, left: 25, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#BF008E' },
  discoveryInfo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14 }, eyebrow: { color: '#8F337A', fontSize: 10, letterSpacing: 1.2, fontWeight: '700' },
  discoveryTitle: { color: '#29212A', fontSize: 20, lineHeight: 26, fontWeight: '600', marginVertical: 9 }, priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  price: { color: '#BF008E', fontSize: 22, fontWeight: '600' }, oldPrice: { color: '#8F8790', textDecorationLine: 'line-through', fontSize: 12 },
  save: { minHeight: 44, minWidth: 64, flexDirection: 'row', alignItems: 'center', gap: 6 }, small: { color: '#3A303B', fontSize: 13, lineHeight: 19 },
  primary: { minHeight: 45, flex: 1, borderRadius: 12, backgroundColor: '#BF008E', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginLeft: 20 }, primaryText: { color: '#fff', fontSize: 14, fontWeight: '600' },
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
