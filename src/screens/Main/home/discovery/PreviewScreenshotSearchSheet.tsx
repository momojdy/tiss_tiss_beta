import {FULL_VISUAL_CROP,cropsClose,visualSheetHeight,type VisualCrop} from '../../../../lib/visualCrop';
import {VisualCropEditor} from '../VisualCropEditor';
import {generalShoppingText} from '../../../../lib/generalShoppingCopy';
import {useMainAppearance} from '../../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../../shared/appearance/mainStyles';
import {useWantissLanguage} from '../../../../lib/wantissLanguage';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageStyle, type StyleProp} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {visualSearchFailure,remainingSearchSeconds,type VisualSearchFailure} from '../../../../lib/visualSearchLimit';
import {VisualSearchLimitNotice,useVisualSearchRemaining} from '../VisualSearchLimitNotice';
import Svg, {Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PREVIEW_PRODUCTS, getPreviewBaseProductId, getPreviewSellerOffers} from './previewCatalog';
import {PreviewImage} from './PreviewPrimitives';
import {formatShoppingPrice, type PreviewProduct} from './previewTypes';

export type CatalogueSimilarBindings = {
  load: (photoIndex:number,crop?:VisualCrop) => Promise<{products:PreviewProduct[];indexPending:boolean}>;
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
  const {dark}=useMainAppearance();
  const palette=dark?{accent:MAIN_DARK.accent,ink:MAIN_DARK.ink,muted:MAIN_DARK.muted}:{accent:'#BF008E',ink:'#473D49',muted:'#766577'};
  const s=useMemo(()=>makeStyles(dark),[dark]);
  const {height,width} = useWindowDimensions();
  const resultPhotoSize=Math.max(1,Math.floor((width-16)*.49));
  const gallery = origin === 'gallery';
  const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
  const [sheetHeight,setSheetHeight]=useState(()=>visualSheetHeight(height*.49,height,insets.top,150));
  const drag=useRef({height:sheetHeight,start:sheetHeight,window:height,inset:insets.top});
  drag.current.height=sheetHeight;drag.current.window=height;drag.current.inset=insets.top;
  const sheetGesture=useRef(PanResponder.create({
    onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{drag.current.start=drag.current.height;},
    onPanResponderMove:(_,gesture)=>{const d=drag.current;setSheetHeight(visualSheetHeight(d.start-gesture.dy,d.window,d.inset,150));},
    onPanResponderRelease:(_,gesture)=>{const d=drag.current;setSheetHeight(visualSheetHeight(d.start-gesture.dy,d.window,d.inset,150));},
  })).current;
  useEffect(()=>setSheetHeight(current=>visualSheetHeight(current,height,insets.top,150)),[height,insets.top]);
  const [crop,setCrop]=useState<VisualCrop>(FULL_VISUAL_CROP),[committedCrop,setCommittedCrop]=useState<VisualCrop>(FULL_VISUAL_CROP);
  const cropTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(cropTimer.current),[]);
  const commitCrop=(value:VisualCrop)=>{setCrop(value);clearTimeout(cropTimer.current);if(cropsClose(value,committedCrop))return;
    cropTimer.current=setTimeout(()=>{setCommittedCrop(value);setTab('similar');setSort('match');setCategory(null);setCheaper(false);},600);};
  const choosePhoto=(index:number)=>{if(index===selectedPhoto)return;clearTimeout(cropTimer.current);setCrop(FULL_VISUAL_CROP);setCommittedCrop(FULL_VISUAL_CROP);setSelectedPhoto(index);setCategory(null);setCheaper(false);};

  const [selectedPhoto, setSelectedPhoto] = useState(() => Math.max(0, Math.min(product.images.length - 1, initialPhotoIndex)));
  const [sort, setSort] = useState<'match' | 'popular' | 'priceLow' | 'priceHigh'>('match');
  const [tab, setTab] = useState<'similar' | 'sellers'>('similar');
  const [category,setCategory]=useState<string|null>(null),[cheaper,setCheaper]=useState(false);
  const [live,setLive]=useState<PreviewProduct[]>([]);
  const [pending,setPending]=useState(!!catalogue),[failed,setFailed]=useState<VisualSearchFailure|undefined>(undefined),[attempt,setAttempt]=useState(0);
  const quotaUntil=useRef<number|undefined>(undefined);
  const remaining=useVisualSearchRemaining(failed?.retryAt);
  const load=catalogue?.load;
  useEffect(()=>{
    if(!load||remainingSearchSeconds(quotaUntil.current)>0)return;
    let current=true;
    setPending(true);setFailed(undefined);setLive([]);
    load(selectedPhoto,gallery?committedCrop:undefined).then(result=>{if(current){setLive(result.products);}}).catch(error=>{if(current){const failure=visualSearchFailure(error);quotaUntil.current=failure.retryAt;setFailed(failure);}})
      .finally(()=>{if(current)setPending(false);});
    return()=>{current=false;};
  },[load,attempt,selectedPhoto,committedCrop,gallery]);
  const offers = useMemo(() => catalogue?[]:getPreviewSellerOffers(product.id), [catalogue,product.id]);
  const related = useMemo(() => catalogue?[]:PREVIEW_PRODUCTS.filter(item =>
    item.category === product.category && item.id !== product.id).slice(0, 12), [catalogue,product.id, product.category]);
  const results = useMemo(() => {
    // Do not offer the exact currently open listing again.
    const candidates = catalogue?(tab==='sellers'?live.filter(item=>item.sellerId!==product.sellerId):live):tab === 'sellers' ? offers : [...offers, ...related];
    if (!gallery) return candidates;
    const distinct = Array.from(new Map(candidates.filter(item => item.id !== product.id
      && (!category||item.category===category) && (!cheaper||(item.currency===product.currency&&item.price<=product.price))
      && (catalogue || tab !== 'sellers' || getPreviewBaseProductId(item.id) === getPreviewBaseProductId(product.id)))
      .map(item => [item.id, item])).values());
    if (sort === 'priceLow' && (!catalogue||new Set(distinct.map(item=>item.currency)).size<=1)) distinct.sort((a, b) => a.price - b.price);
    if (sort === 'priceHigh' && (!catalogue||new Set(distinct.map(item=>item.currency)).size<=1)) distinct.sort((a, b) => b.price - a.price);
    if (sort === 'popular') distinct.sort((a, b) => (parseInt(b.soldLabel, 10) || 0) - (parseInt(a.soldLabel, 10) || 0));
    return distinct;
  }, [tab, offers, related, gallery, product.id, product.sellerId, sort,catalogue,live,category,cheaper,product.price,product.currency]);
  const availableCategories=useMemo(()=>Array.from(new Map(live.filter(item=>item.category).map(item=>[item.category,item.sourceLabel||item.category])).entries()),[live]);
  const canFilterPrice=live.some(item=>item.currency===product.currency&&item.price<=product.price);
  const source=product.images[selectedPhoto]||product.images[0];
  const sourceUri=source&&typeof source==='object'&&'uri' in source&&typeof source.uri==='string'?source.uri:undefined;
  return <View testID={gallery ? "preview-gallery-similar-sheet" : "preview-screenshot-search-sheet"} style={[s.backdrop,gallery&&catalogue&&{backgroundColor:'rgba(15,10,18,.82)'}]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
    <Pressable accessibilityRole="button" accessibilityLabel={gallery ? "Close similar products" : "Close screenshot suggestions"} onPress={onClose}
      style={StyleSheet.absoluteFill}/>
    {gallery&&sourceUri&&catalogue?<View style={{flex:1,paddingTop:insets.top}}><VisualCropEditor key={selectedPhoto} uri={sourceUri} crop={crop} onChange={setCrop} onCommit={commitCrop} label={t('Selected photo')}/></View>:null}
    <View role="dialog" accessibilityLabel={gallery ? "Find similar products" : "Screenshot product suggestions"}
      style={[s.sheet, gallery && s.gallerySheet, {height: gallery ? (catalogue?sheetHeight:Math.min(height*.92,height-insets.top-10)) : Math.min(height * 0.64, 650), paddingBottom: Math.max(insets.bottom, 12)}]}>
      {gallery?<View testID="visual-sheet-drag-handle" accessible accessibilityRole="adjustable" accessibilityLabel={t('Resize results')} accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={event=>setSheetHeight(current=>visualSheetHeight(current+(event.nativeEvent.actionName==='increment'?80:-80),height,insets.top,150))} style={s.dragHandle} {...sheetGesture.panHandlers}><View style={s.handle}/></View>:<View style={s.handle}/>}
      <ScrollView testID={gallery ? "preview-gallery-similar-results" : "preview-screenshot-results"} style={s.scroll} keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false}>

      <View style={s.topRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.thumbnails} accessibilityLabel="Product photos">
          {product.images.map((source, i) =>
            <Pressable key={i} accessibilityRole="button" testID={`preview-screenshot-photo-${i}`}
              accessibilityLabel={`Select product photo ${i + 1}`}
              accessibilityState={{selected: selectedPhoto === i}}
              onPress={() => choosePhoto(i)}
              style={[s.thumbFrame, selectedPhoto === i && s.thumbFrameSelected]}>
              <PreviewImage source={source} style={s.thumb} contentFit="cover"/>
            </Pressable>)}
        </ScrollView>
        <Pressable testID="preview-screenshot-search" accessibilityRole="button"
          accessibilityLabel="Show related products" disabled={pending||remaining>0} onPress={() => {setTab('similar'); setSort('match');if(catalogue)setAttempt(value=>value+1);}}
          style={s.searchButton}>
          <Feather name="search" size={20} color={palette.ink}/>
          <Text style={s.searchText}>{t('Search')}</Text>
        </Pressable>
        <Pressable testID="preview-screenshot-close" accessibilityRole="button" accessibilityLabel="Close visual search"
          onPress={onClose} style={s.close}>
          <Feather name="x" size={24} color={palette.ink}/>
        </Pressable>
      </View>
      {gallery ? <>
        <View style={s.gallerySource}>
          <View style={s.gallerySourceInfo}>
            <Text numberOfLines={1} style={s.gallerySourceTitle}>{product.title}</Text>
            <Text style={s.gallerySourcePrice}>{formatShoppingPrice(product)}</Text>
          </View>
          {onShop?<Pressable accessibilityRole="button" accessibilityLabel={product.sellerName} onPress={()=>onShop(product.sellerId)} style={s.galleryShop}><Text numberOfLines={1} style={s.galleryShopText}>{product.sellerName}</Text><Feather name="chevron-right" size={14} color={palette.ink}/></Pressable>:null}
        </View>

      </> : null}
      <View style={s.tabs}>
        <Pressable testID="preview-screenshot-similar" accessibilityRole="button"
          accessibilityState={{selected: tab === 'similar'}} onPress={() => {setTab('similar');setCategory(null);setCheaper(false);}}
          style={[s.tab, tab === 'similar' && s.tabActive]}>
          <Text style={[s.tabText, tab === 'similar' && s.tabTextActive]}>{t('Similar items')}</Text>
        </Pressable>
        <Pressable testID="preview-screenshot-sellers" accessibilityRole="button"
          accessibilityState={{selected: tab === 'sellers'}} onPress={() => {setTab('sellers');setCategory(null);setCheaper(false);}}
          style={[s.tab, tab === 'sellers' && s.tabActive]}>
          <Text style={[s.tabText, tab === 'sellers' && s.tabTextActive]}>{t('Other sellers')}</Text>
        </Pressable>
      </View>
      {gallery ? <View style={s.gallerySort}>
        <Pressable testID="preview-gallery-sort-match" accessibilityRole="button" accessibilityState={{selected: sort === 'match'}} onPress={() => setSort('match')} style={s.gallerySortButton}><Text style={[s.tabText, sort === 'match' && s.tabTextActive]}>{t('Best match')}</Text></Pressable>
        {(!catalogue||live.some(item=>parseInt(item.soldLabel,10)>0))?<Pressable testID="preview-gallery-sort-popular" accessibilityRole="button" accessibilityState={{selected: sort === 'popular'}} onPress={() => setSort('popular')} style={s.gallerySortButton}><Text style={[s.tabText, sort === 'popular' && s.tabTextActive]}>{t('Popular')}</Text></Pressable>:null}
        {(!catalogue||new Set(live.map(item=>item.currency)).size<=1)?<Pressable testID="preview-gallery-sort-price" accessibilityRole="button"
          accessibilityLabel={sort === 'priceLow' ? 'Price: low to high. Switch to high to low' : sort === 'priceHigh' ? 'Price: high to low. Switch to low to high' : 'Sort by price: low to high'}
          accessibilityState={{selected: sort === 'priceLow' || sort === 'priceHigh'}}
          onPress={() => setSort(current => current === 'priceLow' ? 'priceHigh' : 'priceLow')}
          style={[s.gallerySortButton, s.galleryPriceSort]}>
          <Text style={[s.tabText, (sort === 'priceLow' || sort === 'priceHigh') && s.tabTextActive]}>{t('Price')}</Text>
          <Svg width={11} height={14} viewBox="0 0 12 16" fill="none" strokeWidth={1.4}
            strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Path d="M2 6 6 2 10 6" stroke={sort === 'priceLow' ? palette.accent : palette.muted}/>
            <Path d="M2 10 6 14 10 10" stroke={sort === 'priceHigh' ? palette.accent : palette.muted}/>
          </Svg>
        </Pressable>:null}
      </View> : null}
      {gallery&&catalogue&&live.length>0?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
        <Pressable accessibilityRole="button" accessibilityState={{selected:category===null&&!cheaper}} onPress={()=>{setCategory(null);setCheaper(false);}} style={[s.filter,category===null&&!cheaper&&s.tabActive]}><Text style={[s.tabText,category===null&&!cheaper&&s.tabTextActive]}>{t('All matches')}</Text></Pressable>
        {availableCategories.map(([id,label])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:category===id}} onPress={()=>setCategory(current=>current===id?null:id)} style={[s.filter,category===id&&s.tabActive]}><Text style={[s.tabText,category===id&&s.tabTextActive]}>{label}</Text></Pressable>)}
        {canFilterPrice?<Pressable accessibilityRole="button" accessibilityState={{selected:cheaper}} onPress={()=>setCheaper(value=>!value)} style={[s.filter,cheaper&&s.tabActive]}><Text style={[s.tabText,cheaper&&s.tabTextActive]}>≤ {formatShoppingPrice(product)}</Text></Pressable>:null}
      </ScrollView>:null}
      <View style={[s.grid, gallery && s.galleryGrid]}>
        {catalogue&&pending?<ActivityIndicator color={palette.accent} style={{width:'100%',marginTop:24}}/>:null}
        {catalogue&&failed?(failed.retryAt!==undefined?<VisualSearchLimitNotice failure={failed} remaining={remaining} ink={palette.ink} muted={palette.muted} accent={palette.accent} onRetry={()=>setAttempt(value=>value+1)}/>:<Pressable onPress={()=>setAttempt(value=>value+1)} accessibilityRole="button" style={{width:'100%'}}><Text style={s.galleryEmpty}>{t(failed.message)}</Text></Pressable>):null}
        {!pending&&!failed&&results.length === 0 ? <Text style={s.galleryEmpty}>{t('No visually similar products found.')}</Text> : null}
        {!pending&&!failed&&results.map(item => <Pressable testID={`preview-screenshot-result-${item.id}`} key={item.id}
          accessibilityRole="button" accessibilityLabel={`View ${item.title} from ${item.sellerName}`}
          onPress={() => catalogue?catalogue.onProduct(item.id):onProduct(item.id)} style={[s.card, gallery && s.galleryCard]}>
          <View testID="visual-similar-product-photo" style={{width:'100%',height:resultPhotoSize,overflow:'hidden'}}>
            {catalogue?catalogue.cover(item.id,s.photo):<PreviewImage source={item.images[0]} style={s.photo} contentFit="cover" showSkeleton/>}
          </View>
          <Text numberOfLines={2} style={s.title}>{item.title}</Text>
          <Text numberOfLines={1} style={s.seller}>{item.sellerName}</Text>
          <Text style={s.price}>{formatShoppingPrice(item)}{gallery ? <Text style={s.gallerySourceSold}>  {item.soldLabel.replace(/ sample picks?$/i, ' sold')}</Text> : null}</Text>
        </Pressable>)}
      </View>
      </ScrollView>
    </View>
  </View>;
}

const makeStyles=(dark:boolean)=>StyleSheet.create({
  backdrop: {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(14,9,18,0.5)', zIndex: 130,
    justifyContent: 'flex-end', elevation: 35},
  sheet: {backgroundColor: dark?MAIN_DARK.background:'#F8F3F7', borderTopLeftRadius: 21, borderTopRightRadius: 21, paddingTop: 11,
    overflow: 'hidden'},
  gallerySheet: {backgroundColor: dark?MAIN_DARK.background:'#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 7},
  gallerySource: {flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginVertical: 8, padding: 10, borderRadius: 8, backgroundColor: dark?MAIN_DARK.raised:'#FBEDF3'},
  gallerySourcePhoto: {width: 72, height: 72, borderRadius: 5},
  gallerySourceInfo: {flex: 1, minWidth: 0, gap: 3},
  gallerySourceTitle: {fontSize: 14, lineHeight: 19, color: dark?MAIN_DARK.ink:'#362C37', fontWeight: '400'},
  gallerySourcePrice: {fontSize: 17, lineHeight: 22, color: dark?MAIN_DARK.accent:'#BF008E', fontWeight: '400'},
  gallerySourceSold: {fontSize: 10, lineHeight: 15, color: dark?MAIN_DARK.muted:'#766577', fontWeight: '400'},
  galleryShop: {flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 28},
  galleryShopText: {fontSize: 11, lineHeight: 16, color: dark?MAIN_DARK.ink:'#473D49', flexShrink: 1},
  gallerySort: {flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 13, gap: 16, paddingBottom: 6},
  gallerySortButton: {minHeight: 32, justifyContent: 'center'},
  galleryPriceSort: {flexDirection: 'row', alignItems: 'center', gap: 4},
  galleryGrid: {rowGap: 10, paddingHorizontal: 8},
  galleryCard: {borderRadius: 5},
  galleryEmpty: {fontSize: 12, color: dark?MAIN_DARK.muted:'#766577', textAlign: 'center', width: '100%', paddingVertical: 30},
  filters: {gap:6,paddingHorizontal:12,paddingBottom:9},
  filter: {minHeight:36,justifyContent:'center',borderRadius:7,backgroundColor:dark?MAIN_DARK.raised:'#F5F1F4',paddingHorizontal:10},
  dragHandle: {minHeight:24,alignItems:'center',justifyContent:'center'},
  handle: {width: 37, height: 4, backgroundColor: dark?MAIN_DARK.muted:'#C7B9C2', borderRadius: 3,
    alignSelf: 'center', marginBottom: 11},
  topRow: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, minHeight: 58},
  thumbnails: {gap: 6, alignItems: 'center'},
  thumbFrame: {width: 51, height: 54, borderWidth: 1.5, borderColor: 'transparent',
    borderRadius: 7, overflow: 'hidden'},
  thumbFrameSelected: {borderColor: dark?'#D5CED6':'#847D86'},
  thumb: {width: '100%', height: '100%'},
  searchButton: {minHeight: 39, paddingHorizontal: 11, borderRadius: 8, backgroundColor: dark?MAIN_DARK.surface:'#fff',
    flexDirection: 'row', gap: 3, alignItems: 'center'},
  searchText: {fontSize: 12, color: dark?MAIN_DARK.ink:'#5F3D5F', fontWeight: '400'},
  close: {width: 35, height: 44, alignItems: 'center', justifyContent: 'center'},
  sourceNote: {fontSize: 9, lineHeight: 12, color: dark?MAIN_DARK.muted:'#8B788A', paddingHorizontal: 14,
    marginTop: 3, marginBottom: 8},
  tabs: {flexDirection: 'row', gap: 7, paddingHorizontal: 13, paddingBottom: 8},
  tab: {backgroundColor: dark?MAIN_DARK.raised:'#EEE5ED', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7},
  tabActive: {backgroundColor: dark?MAIN_DARK.pink:'#F5DDEB'},
  tabText: {fontSize: 11, color: dark?MAIN_DARK.muted:'#766577'},
  tabTextActive: {color: dark?MAIN_DARK.accent:'#BF008E', fontWeight: '400'},
  scroll: {flex: 1},
  grid: {flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 9, paddingBottom: 8,
    justifyContent: 'space-between', rowGap: 12},
  card: {width: '49%', paddingBottom: 3, backgroundColor: dark?MAIN_DARK.surface:'#fff', borderRadius: 8, overflow: 'hidden'},
  photo: {width: '100%', height: '100%'},
  title: {fontSize: 13, lineHeight: 18, fontWeight: '400', color: dark?MAIN_DARK.ink:'#362C37', marginHorizontal: 7,
    marginTop: 6, minHeight: 30},
  seller: {fontSize: 11, color: dark?MAIN_DARK.muted:'#8B798B', marginHorizontal: 7, marginTop: 3},
  price: {fontSize: 16, color: dark?MAIN_DARK.accent:'#BF008E', fontWeight: '400', marginHorizontal: 7, marginTop: 3},
});
