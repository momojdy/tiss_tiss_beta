import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageStyle, type StyleProp} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Svg, {Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PREVIEW_PRODUCTS, getPreviewBaseProductId, getPreviewSellerOffers} from './previewCatalog';
import {PreviewImage} from './PreviewPrimitives';
import {formatShoppingPrice, type PreviewProduct} from './previewTypes';

export type CatalogueSimilarBindings = {
  load: (photoIndex:number) => Promise<{products:PreviewProduct[];indexPending:boolean}>;
  cover: (id:string,style:StyleProp<ImageStyle>)=>React.ReactNode;
  onProduct: (id:string)=>void;
};

/** The native screenshot event supplies no screenshot bitmap.
 * Suggestions are based solely on the item currently visible in the preview. */
export function PreviewScreenshotSearchSheet({product, onClose, onProduct, origin = 'screenshot', initialPhotoIndex = 0, onShop, catalogue}: {
  product: PreviewProduct;
  onClose: () => void;
  onProduct: (id: string) => void;
  origin?: 'screenshot' | 'gallery';
  initialPhotoIndex?: number;
  onShop?: (sellerId: string) => void;
  catalogue?: CatalogueSimilarBindings;
}) {
  const insets = useSafeAreaInsets();
  const {height} = useWindowDimensions();
  const gallery = origin === 'gallery';
  const [selectedPhoto, setSelectedPhoto] = useState(() => Math.max(0, Math.min(product.images.length - 1, initialPhotoIndex)));
  const [sort, setSort] = useState<'match' | 'popular' | 'priceLow' | 'priceHigh'>('match');
  const [tab, setTab] = useState<'similar' | 'sellers'>('similar');
  const [live,setLive]=useState<PreviewProduct[]>([]);
  const [pending,setPending]=useState(!!catalogue),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  const [indexPending,setIndexPending]=useState(false);
  const load=catalogue?.load;
  useEffect(()=>{
    if(!load)return;
    let current=true;
    setPending(true);setFailed(false);setLive([]);setIndexPending(false);
    load(selectedPhoto).then(result=>{if(current){setLive(result.products);setIndexPending(result.indexPending);}}).catch(()=>{if(current)setFailed(true);})
      .finally(()=>{if(current)setPending(false);});
    return()=>{current=false;};
  },[load,attempt,selectedPhoto]);
  const offers = useMemo(() => catalogue?[]:getPreviewSellerOffers(product.id), [catalogue,product.id]);
  const related = useMemo(() => catalogue?[]:PREVIEW_PRODUCTS.filter(item =>
    item.category === product.category && item.id !== product.id).slice(0, 12), [catalogue,product.id, product.category]);
  const results = useMemo(() => {
    // Gallery scans use the known local item identity, NOT the image pixels.
    // Do not offer the exact currently open listing again.
    const candidates = catalogue?(tab==='sellers'?live.filter(item=>item.sellerId!==product.sellerId):live):tab === 'sellers' ? offers : [...offers, ...related];
    if (!gallery) return candidates;
    const distinct = Array.from(new Map(candidates.filter(item => item.id !== product.id
      && (catalogue || tab !== 'sellers' || getPreviewBaseProductId(item.id) === getPreviewBaseProductId(product.id)))
      .map(item => [item.id, item])).values());
    if (sort === 'priceLow' && (!catalogue||new Set(distinct.map(item=>item.currency)).size<=1)) distinct.sort((a, b) => a.price - b.price);
    if (sort === 'priceHigh' && (!catalogue||new Set(distinct.map(item=>item.currency)).size<=1)) distinct.sort((a, b) => b.price - a.price);
    if (sort === 'popular') distinct.sort((a, b) => (parseInt(b.soldLabel, 10) || 0) - (parseInt(a.soldLabel, 10) || 0));
    return distinct;
  }, [tab, offers, related, gallery, product.id, product.sellerId, sort,catalogue,live]);
  return <View testID={gallery ? "preview-gallery-similar-sheet" : "preview-screenshot-search-sheet"} style={s.backdrop} accessibilityViewIsModal onAccessibilityEscape={onClose}>
    <Pressable accessibilityRole="button" accessibilityLabel={gallery ? "Close similar products" : "Close screenshot suggestions"} onPress={onClose}
      style={StyleSheet.absoluteFill}/>
    <View role="dialog" accessibilityLabel={gallery ? "Find similar products" : "Screenshot product suggestions"}
      style={[s.sheet, gallery && s.gallerySheet, {height: gallery ? Math.min(height * 0.92, height - insets.top - 10) : Math.min(height * 0.64, 650), paddingBottom: Math.max(insets.bottom, 12)}]}>
      <View style={s.handle}/>
      <View style={s.topRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.thumbnails} accessibilityLabel="Product photos">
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
          accessibilityLabel="Show related products" onPress={() => {setTab('similar'); setSort('match');if(catalogue)setAttempt(value=>value+1);}}
          style={s.searchButton}>
          <MaterialCommunityIcons name="magnify" size={20} color="#5F3D5F"/>
          <Text style={s.searchText}>Search</Text>
        </Pressable>
        <Pressable testID="preview-screenshot-close" accessibilityRole="button" accessibilityLabel="Close visual search"
          onPress={onClose} style={s.close}>
          <MaterialCommunityIcons name="close" size={24} color="#473D49"/>
        </Pressable>
      </View>
      {gallery ? <>
        <View style={s.gallerySource}>
          <PreviewImage source={product.images[selectedPhoto] || product.images[0]} contentFit="cover" style={s.gallerySourcePhoto}/>
          <View style={s.gallerySourceInfo}>
            <Text numberOfLines={2} style={s.gallerySourceTitle}>{product.title}</Text>
            <Text style={s.gallerySourcePrice}>{formatShoppingPrice(product)} <Text style={s.gallerySourceSold}>{product.soldLabel.replace(/ sample picks?$/i, ' sold')}</Text></Text>
            {onShop ? <Pressable accessibilityRole="button" accessibilityLabel={`Visit ${product.sellerName}`} onPress={() => onShop(product.sellerId)} style={s.galleryShop}>
              <Text numberOfLines={1} style={s.galleryShopText}>{product.sellerName}</Text><MaterialCommunityIcons name="chevron-right" size={14} color="#473D49"/>
            </Pressable> : <Text numberOfLines={1} style={s.galleryShopText}>{product.sellerName}</Text>}
          </View>
        </View>
      </> : null}
      {catalogue?<Text style={s.gallerySourceNote}>{indexPending?'Visually similar photos · catalogue indexing in progress':'Visually similar product photos'}</Text>:null}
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
      {gallery ? <View style={s.gallerySort}>
        <Pressable testID="preview-gallery-sort-match" accessibilityRole="button" accessibilityState={{selected: sort === 'match'}} onPress={() => setSort('match')} style={s.gallerySortButton}><Text style={[s.tabText, sort === 'match' && s.tabTextActive]}>Best match</Text></Pressable>
        {!catalogue?<Pressable testID="preview-gallery-sort-popular" accessibilityRole="button" accessibilityState={{selected: sort === 'popular'}} onPress={() => setSort('popular')} style={s.gallerySortButton}><Text style={[s.tabText, sort === 'popular' && s.tabTextActive]}>Popular</Text></Pressable>:null}
        {(!catalogue||new Set(live.map(item=>item.currency)).size<=1)?<Pressable testID="preview-gallery-sort-price" accessibilityRole="button"
          accessibilityLabel={sort === 'priceLow' ? 'Price: low to high. Switch to high to low' : sort === 'priceHigh' ? 'Price: high to low. Switch to low to high' : 'Sort by price: low to high'}
          accessibilityState={{selected: sort === 'priceLow' || sort === 'priceHigh'}}
          onPress={() => setSort(current => current === 'priceLow' ? 'priceHigh' : 'priceLow')}
          style={[s.gallerySortButton, s.galleryPriceSort]}>
          <Text style={[s.tabText, (sort === 'priceLow' || sort === 'priceHigh') && s.tabTextActive]}>Price</Text>
          <Svg width={11} height={14} viewBox="0 0 12 16" fill="none" strokeWidth={1.4}
            strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Path d="M2 6 6 2 10 6" stroke={sort === 'priceLow' ? '#BF008E' : '#766577'}/>
            <Path d="M2 10 6 14 10 10" stroke={sort === 'priceHigh' ? '#BF008E' : '#766577'}/>
          </Svg>
        </Pressable>:null}
      </View> : null}
      <ScrollView testID={gallery ? "preview-gallery-similar-results" : "preview-screenshot-results"} style={s.scroll} contentContainerStyle={[s.grid, gallery && s.galleryGrid]}
        nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {catalogue&&pending?<ActivityIndicator color="#BF008E" style={{width:'100%',marginTop:24}}/>:null}
        {catalogue&&failed?<Pressable onPress={()=>setAttempt(value=>value+1)} accessibilityRole="button" style={{width:'100%'}}><Text style={s.galleryEmpty}>Could not search product photos. Tap to retry.</Text></Pressable>:null}
        {!pending&&!failed&&results.length === 0 ? <Text style={s.galleryEmpty}>{indexPending?'No matching photos indexed yet. Try again later.':'No matching products.'}</Text> : null}
        {!pending&&!failed&&results.map(item => <Pressable testID={`preview-screenshot-result-${item.id}`} key={item.id}
          accessibilityRole="button" accessibilityLabel={`View ${item.title} from ${item.sellerName}`}
          onPress={() => catalogue?catalogue.onProduct(item.id):onProduct(item.id)} style={[s.card, gallery && s.galleryCard]}>
          {catalogue?catalogue.cover(item.id,s.photo):<PreviewImage source={item.images[0]} style={s.photo} contentFit="cover" showSkeleton/>}
          <Text numberOfLines={2} style={s.title}>{item.title}</Text>
          <Text numberOfLines={1} style={s.seller}>{item.sellerName}</Text>
          <Text style={s.price}>{formatShoppingPrice(item)}{gallery ? <Text style={s.gallerySourceSold}>  {item.soldLabel.replace(/ sample picks?$/i, ' sold')}</Text> : null}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
  </View>;
}

const s = StyleSheet.create({
  backdrop: {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(14,9,18,0.5)', zIndex: 130,
    justifyContent: 'flex-end', elevation: 35},
  sheet: {backgroundColor: '#F8F3F7', borderTopLeftRadius: 21, borderTopRightRadius: 21, paddingTop: 11,
    overflow: 'hidden'},
  gallerySheet: {backgroundColor: '#FFF', borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingTop: 7},
  gallerySource: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 5},
  gallerySourcePhoto: {width: 72, height: 72, borderRadius: 5},
  gallerySourceInfo: {flex: 1, minWidth: 0, gap: 3},
  gallerySourceTitle: {fontSize: 14, lineHeight: 19, color: '#362C37', fontWeight: '600'},
  gallerySourcePrice: {fontSize: 17, lineHeight: 22, color: '#BF008E', fontWeight: '600'},
  gallerySourceSold: {fontSize: 10, lineHeight: 15, color: '#766577', fontWeight: '400'},
  galleryShop: {flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 28},
  galleryShopText: {fontSize: 11, lineHeight: 16, color: '#473D49', flexShrink: 1},
  gallerySourceNote: {fontSize: 10, lineHeight: 14, color: '#766577', paddingHorizontal: 14, marginBottom: 9},
  gallerySort: {flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 13, gap: 16, paddingBottom: 6},
  gallerySortButton: {minHeight: 32, justifyContent: 'center'},
  galleryPriceSort: {flexDirection: 'row', alignItems: 'center', gap: 4},
  galleryGrid: {rowGap: 10, paddingHorizontal: 8},
  galleryCard: {borderRadius: 5},
  galleryEmpty: {fontSize: 12, color: '#766577', textAlign: 'center', width: '100%', paddingVertical: 30},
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
