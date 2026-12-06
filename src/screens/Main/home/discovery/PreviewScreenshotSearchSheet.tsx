import React, {useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PREVIEW_PRODUCTS, getPreviewSellerOffers} from './previewCatalog';
import {PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';

/** The native screenshot event supplies no screenshot bitmap.
 * Suggestions are based solely on the item currently visible in the preview. */
export function PreviewScreenshotSearchSheet({product, onClose, onProduct}: {
  product: PreviewProduct;
  onClose: () => void;
  onProduct: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const {height} = useWindowDimensions();
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [tab, setTab] = useState<'similar' | 'sellers'>('similar');
  const offers = useMemo(() => getPreviewSellerOffers(product.id), [product.id]);
  const related = useMemo(() => PREVIEW_PRODUCTS.filter(item =>
    item.category === product.category && item.id !== product.id).slice(0, 12), [product.id, product.category]);
  const results = tab === 'sellers' ? offers : [...offers, ...related];
  return <View testID="preview-screenshot-search-sheet" style={s.backdrop} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel="Close screenshot suggestions" onPress={onClose}
      style={StyleSheet.absoluteFill}/>
    <View role="dialog" accessibilityLabel="Screenshot product suggestions"
      style={[s.sheet, {height: Math.min(height * 0.64, 650), paddingBottom: Math.max(insets.bottom, 12)}]}>
      <View style={s.handle}/>
      <View style={s.topRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.thumbnails} accessibilityLabel="Photos of the currently viewed sample product">
          {product.images.map((source, i) =>
            <Pressable key={i} accessibilityRole="button" testID={`preview-screenshot-photo-${i}`}
              accessibilityLabel={`Select product photo ${i + 1}`}
              accessibilityState={{selected: selectedPhoto === i}}
              onPress={() => setSelectedPhoto(i)}
              style={[s.thumbFrame, selectedPhoto === i && s.thumbFrameSelected]}>
              <PreviewImage source={source} style={s.thumb} contentFit="cover"/>
            </Pressable>)}
        </ScrollView>
        <Pressable testID="preview-screenshot-search" accessibilityRole="button"
          accessibilityLabel="Show related demo products" onPress={() => setTab('similar')}
          style={s.searchButton}>
          <MaterialCommunityIcons name="magnify" size={20} color="#5F3D5F"/>
          <Text style={s.searchText}>Search</Text>
        </Pressable>
        <Pressable testID="preview-screenshot-close" accessibilityRole="button" accessibilityLabel="Close visual search"
          onPress={onClose} style={s.close}>
          <MaterialCommunityIcons name="close" size={24} color="#473D49"/>
        </Pressable>
      </View>
      <Text numberOfLines={1} style={s.sourceNote}>Suggestions from this product · sample catalogue, not screenshot image recognition</Text>
      <View style={s.tabs}>
        <Pressable testID="preview-screenshot-similar" accessibilityRole="button"
          accessibilityState={{selected: tab === 'similar'}} onPress={() => setTab('similar')}
          style={[s.tab, tab === 'similar' && s.tabActive]}>
          <Text style={[s.tabText, tab === 'similar' && s.tabTextActive]}>Similar items</Text>
        </Pressable>
        <Pressable testID="preview-screenshot-sellers" accessibilityRole="button"
          accessibilityState={{selected: tab === 'sellers'}} onPress={() => setTab('sellers')}
          style={[s.tab, tab === 'sellers' && s.tabActive]}>
          <Text style={[s.tabText, tab === 'sellers' && s.tabTextActive]}>Other sellers</Text>
        </Pressable>
      </View>
      <ScrollView testID="preview-screenshot-results" style={s.scroll} contentContainerStyle={s.grid}
        showsVerticalScrollIndicator={false}>
        {results.map(item => <Pressable testID={`preview-screenshot-result-${item.id}`} key={item.id}
          accessibilityRole="button" accessibilityLabel={`View ${item.title} from ${item.sellerName}`}
          onPress={() => onProduct(item.id)} style={s.card}>
          <PreviewImage source={item.images[0]} style={s.photo} contentFit="cover"/>
          <Text numberOfLines={2} style={s.title}>{item.title}</Text>
          <Text numberOfLines={1} style={s.seller}>{item.sellerName}</Text>
          <Text style={s.price}>{formatPreviewPrice(item.price)}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
  </View>;
}

const s = StyleSheet.create({
  backdrop: {...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,9,18,0.5)', zIndex: 130,
    justifyContent: 'flex-end', elevation: 35},
  sheet: {backgroundColor: '#F8F3F7', borderTopLeftRadius: 21, borderTopRightRadius: 21, paddingTop: 11,
    overflow: 'hidden'},
  handle: {width: 37, height: 4, backgroundColor: '#C7B9C2', borderRadius: 3,
    alignSelf: 'center', marginBottom: 11},
  topRow: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, minHeight: 58},
  thumbnails: {gap: 6, alignItems: 'center'},
  thumbFrame: {width: 51, height: 54, borderWidth: 1.5, borderColor: 'transparent',
    borderRadius: 7, overflow: 'hidden'},
  thumbFrameSelected: {borderColor: '#BF008E'},
  thumb: {width: '100%', height: '100%'},
  searchButton: {minHeight: 39, paddingHorizontal: 11, borderRadius: 8, backgroundColor: '#fff',
    flexDirection: 'row', gap: 3, alignItems: 'center'},
  searchText: {fontSize: 12, color: '#5F3D5F', fontWeight: '600'},
  close: {width: 35, height: 44, alignItems: 'center', justifyContent: 'center'},
  sourceNote: {fontSize: 9, lineHeight: 12, color: '#8B788A', paddingHorizontal: 14,
    marginTop: 3, marginBottom: 8},
  tabs: {flexDirection: 'row', gap: 7, paddingHorizontal: 13, paddingBottom: 8},
  tab: {backgroundColor: '#EEE5ED', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7},
  tabActive: {backgroundColor: '#F5DDEB'},
  tabText: {fontSize: 11, color: '#766577'},
  tabTextActive: {color: '#BF008E', fontWeight: '600'},
  scroll: {flex: 1},
  grid: {flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 9, paddingBottom: 8,
    justifyContent: 'space-between', rowGap: 12},
  card: {width: '49%', paddingBottom: 3, backgroundColor: '#fff', borderRadius: 8, overflow: 'hidden'},
  photo: {width: '100%', aspectRatio: 1},
  title: {fontSize: 11, lineHeight: 15, fontWeight: '500', color: '#362C37', marginHorizontal: 7,
    marginTop: 6, minHeight: 30},
  seller: {fontSize: 9, color: '#8B798B', marginHorizontal: 7, marginTop: 3},
  price: {fontSize: 14, color: '#BF008E', fontWeight: '600', marginHorizontal: 7, marginTop: 3},
});
