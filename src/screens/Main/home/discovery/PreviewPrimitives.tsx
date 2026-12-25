import {generalShoppingText} from '../../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../../lib/wantissLanguage';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useState, type ReactNode} from 'react';
import {Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type ImageStyle, type StyleProp, type ViewStyle} from 'react-native';
import {Image as CachedImage} from 'expo-image';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {formatPreviewPrice, formatShoppingPrice, getPreviewHomeOffer, type PreviewProduct} from './previewTypes';
import {BLACK87, GOLD, LAVENDER, MAGENTA, PINK_BG} from '../homeConstants';

export const colors = {
  accent: MAGENTA, magenta: MAGENTA, pink: PINK_BG, blush: PINK_BG,
  gold: GOLD, lavender: LAVENDER, ink: BLACK87, muted: '#605567',
  background: '#FFFFFF', bg: '#FFFFFF', surface: '#FFFFFF', soft: '#F6F0F3',
  line: '#EDE5E9', green: '#34765E', danger: '#BE4456', red: '#BE4456', cream: '#FAF3E8',
} as const;

const fallbackImage: ImageSourcePropType = require('../../../../assets/icon.png');

/** A server-reviewed label is a presentation layer, not a replacement photo.
 * Fail closed on malformed data and leave the genuine image untouched. */
type LegacyPhotoTextLabel={version:1;kind:'supplier_china_stock'|'two_piece_set';x:number;y:number;w:number;h:number;width:number;height:number};
type PhotoLabelLocale='en'|'fr'|'ht'|'es';
type PhotoLabelRegion={x:number;y:number;w:number;h:number;tone:'light'|'dark';copy:Record<PhotoLabelLocale,string>};
type ReviewedPhotoTextLabel={version:2;width:number;height:number;regions:PhotoLabelRegion[]};
type PhotoTextLabel=LegacyPhotoTextLabel|ReviewedPhotoTextLabel;
function readReviewedRegion(raw:unknown,width:number,height:number):PhotoLabelRegion|undefined{
 if(!raw||typeof raw!=='object')return;
 const r=raw as Partial<PhotoLabelRegion>;
 const {x,y,w,h,tone,copy}=r;
 if(typeof x!=='number'||typeof y!=='number'||typeof w!=='number'||typeof h!=='number'||![x,y,w,h].every(Number.isSafeInteger)||x<0||y<0||w<1||h<1||x+w>width||y+h>height||(tone!=='light'&&tone!=='dark')||!copy||typeof copy!=='object')return;
 const {en,fr,ht,es}=copy;
 if(![en,fr,ht,es].every(v=>typeof v==='string'&&v.trim().length>0&&v.length<=600))return;
 return {x,y,w,h,tone,copy:{en,fr,ht,es}};
}
export function readPhotoTextLabel(source:ImageSourcePropType):PhotoTextLabel|undefined{
 if(typeof source!=='object'||!source||Array.isArray(source)||!('wantissLabel' in source)||!source.uri?.startsWith('https://'))return;
 const l=(source as {wantissLabel?:unknown}).wantissLabel;
 if(!l||typeof l!=='object')return;
 const reviewed=l as Partial<ReviewedPhotoTextLabel>;
 if(reviewed.version===2){
  const {width,height,regions}=reviewed;
  if(typeof width!=='number'||typeof height!=='number'||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!Array.isArray(regions)||regions.length<1||regions.length>64)return;
  const checked=regions.map(r=>readReviewedRegion(r,width,height));
  if(checked.some(r=>!r))return;
  return {version:2,width,height,regions:checked as PhotoLabelRegion[]};
 }
 const v=l as Partial<LegacyPhotoTextLabel>;
 if(v.version!==1||(v.kind!=='supplier_china_stock'&&v.kind!=='two_piece_set'))return;
 const {x,y,w,h,width,height}=v;
 if(typeof x!=='number'||typeof y!=='number'||typeof w!=='number'||typeof h!=='number'||typeof width!=='number'||typeof height!=='number'||![x,y,w,h,width,height].every(Number.isSafeInteger)||x<0||y<0||w<1||h<1||width<1||height<1||x+w>width||y+h>height)return;
 return {version:1,kind:v.kind,x,y,w,h,width,height};
}
export function photoTextLabelFrame(label:Pick<LegacyPhotoTextLabel,'x'|'y'|'w'|'h'|'width'|'height'>,frame:{width:number;height:number},fit:'cover'|'contain'|'stretch'|'center'){
 if(frame.width<=0||frame.height<=0)return;
 const sx=frame.width/label.width,sy=frame.height/label.height,scale=fit==='cover'?Math.max(sx,sy):fit==='contain'?Math.min(sx,sy):1;
 const xScale=fit==='stretch'?sx:scale,yScale=fit==='stretch'?sy:scale;
 const left=(frame.width-label.width*xScale)/2+label.x*xScale,top=(frame.height-label.height*yScale)/2+label.y*yScale;
 return {left,top,width:label.w*xScale,height:label.h*yScale};
}
const photoLabelCopy={
 supplier_china_stock:{en:'China stock',fr:'Stock Chine',ht:'Stock Lachin',es:'Stock China'},
 two_piece_set:{en:'TEE + PANTS\n2-PIECE SET',fr:'T-SHIRT + PANTALON\n2 PIÈCES',ht:'MAYO + PANTALON\n2 PYÈS',es:'CAMISETA + PANTALÓN\n2 PIEZAS'}
} as const;
export function photoTextLabelCopy(kind:LegacyPhotoTextLabel['kind'],locale:string){
 if(locale==='zh-Hans')return null; // The original supplier text already matches.
 const choices=photoLabelCopy[kind];return choices[locale as keyof typeof choices]??choices.en;
}
function LocalizedPhotoText({label,fit}:{label:LegacyPhotoTextLabel;fit:'cover'|'contain'|'stretch'|'center'}){
 const {locale}=useWantissLanguage();
 const [frame,setFrame]=useState({width:0,height:0});
 const box=photoTextLabelFrame(label,frame,fit),copy=photoTextLabelCopy(label.kind,locale);
 if(copy===null)return null;
 const lines=copy.split('\n'),longest=Math.max(...lines.map(line=>line.length));
 const size=box?Math.max(1,Math.min(box.height/(lines.length*1.3),box.width/(Math.max(1,longest)*0.64))):0;
 return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]} onLayout={event=>{const {width,height}=event.nativeEvent.layout;setFrame(previous=>previous.width===width&&previous.height===height?previous:{width,height});}}>
  {box?<View style={{position:'absolute',...box,backgroundColor:'#101514',alignItems:'center',justifyContent:'center',overflow:'hidden'}}><Text numberOfLines={lines.length} allowFontScaling={false} style={{color:'#FFFFFF',fontSize:size,lineHeight:size*1.18,textAlign:'center'}}>{copy}</Text></View>:null}
 </View>;
}

/** Multiple reviewed text regions share the exact same original-image fit math.
 * This never changes the source, layout, hit targets or garment pixels outside
 * the reviewed text rectangles. Chinese displays the original photograph. */
function LocalizedPhotoRegions({label,fit}:{label:ReviewedPhotoTextLabel;fit:'cover'|'contain'|'stretch'|'center'}){
 const {locale}=useWantissLanguage();
 const [frame,setFrame]=useState({width:0,height:0});
 if(locale==='zh-Hans')return null;
 return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]} onLayout={event=>{const {width,height}=event.nativeEvent.layout;setFrame(previous=>previous.width===width&&previous.height===height?previous:{width,height});}}>
  {label.regions.map((region,index)=>{
   const box=photoTextLabelFrame({...region,width:label.width,height:label.height},frame,fit);
   if(!box)return null;
   const copy=locale==='fr'||locale==='ht'||locale==='es'?region.copy[locale]:region.copy.en;
   const lines=copy.split('\n'),longest=Math.max(...lines.map(line=>line.length));
   const size=Math.max(1,Math.min(box.height/(lines.length*1.32),box.width/(Math.max(1,longest)*0.64)));
   return <View key={index} style={{position:'absolute',...box,backgroundColor:region.tone==='dark'?'#101514':'#FFFFFF',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
    <Text numberOfLines={lines.length} allowFontScaling={false} style={{color:region.tone==='dark'?'#FFFFFF':'#161616',fontSize:size,lineHeight:size*1.18,textAlign:'center'}}>{copy}</Text>
   </View>;
  })}
 </View>;
}

/** All catalog assets are bundled. A final branded fallback keeps failed images usable. */
export function PreviewImage({source, style, contentFit = 'cover', testID, accessibilityLabel, showSkeleton = false, priority = 'normal'}: {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain' | 'stretch' | 'center';
  testID?: string;
  accessibilityLabel?: string;
  showSkeleton?: boolean;
  priority?: 'low'|'normal'|'high';
}) {
  const {styles: styles}=useTheme();
  const key = typeof source === 'number' ? String(source) : JSON.stringify(source);
  const label=readPhotoTextLabel(source);
  // Never forward presentation metadata to native image decoding.
  const originalSource=typeof source==='object'&&!Array.isArray(source)&&source&&'wantissLabel' in source?{uri:source.uri,width:source.width,height:source.height}:source;
  const [failed, setFailed] = useState<string | null>(null);
  const useFallback = failed === key;
  const [loaded, setLoaded] = useState<string | null>(null);
  const pending = showSkeleton && !useFallback && loaded !== key;
  const [frame,setFrame]=useState<{width:number;height:number}|null>(null);
  // Native images receive measured numeric dimensions, not a competing combination
  // of absolute edges and percentage sizing. Keep the existing web layout intact.
  const nativeFrame=Platform.OS!=='web'&&frame&&frame.width>0&&frame.height>0?frame:null;
  // Bundled RN Web images inject their intrinsic dimensions. A View owns layout
  // so aspect-ratio, flex and absolute-fill callers cannot inherit that height.
  return <View testID={testID} style={[styles.image, style as StyleProp<ViewStyle>]} onLayout={Platform.OS==='web'?undefined:event=>{const {width,height}=event.nativeEvent.layout;setFrame(previous=>previous?.width===width&&previous?.height===height?previous:{width,height});}}>
    {!useFallback && typeof source==='object' && !Array.isArray(source) && source?.uri?.startsWith('https://') ?
      <CachedImage source={originalSource} contentFit={contentFit==='stretch'?'fill':contentFit==='center'?'none':contentFit}
        cachePolicy="memory" priority={priority} transition={0} recyclingKey={key}
        accessibilityLabel={accessibilityLabel} accessible={!!accessibilityLabel}
        onLoad={()=>setLoaded(key)} onError={()=>{setFailed(key);setLoaded(key);}}
        style={StyleSheet.absoluteFill}/> :
    <Image key={key+(useFallback?':fallback':'')} source={useFallback ? fallbackImage : source}
      resizeMode={useFallback ? 'contain' : contentFit}
      accessibilityLabel={accessibilityLabel} accessible={!!accessibilityLabel}
      accessibilityIgnoresInvertColors
      onLoadEnd={() => setLoaded(key)} onError={() => {setFailed(key);setLoaded(key);}} style={Platform.OS==='web'?[StyleSheet.absoluteFill, {width: '100%', height: '100%'}]:{position:'absolute',top:0,left:0,width:nativeFrame?.width??'100%',height:nativeFrame?.height??'100%'}} />}
    {!useFallback&&loaded===key&&label?(label.version===1?<LocalizedPhotoText label={label} fit={contentFit}/>:<LocalizedPhotoRegions label={label} fit={contentFit}/>):null}
    {pending?<View testID="preview-image-skeleton" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill,styles.imageSkeleton]}/>:null}
  </View>;
}

type ShoppingTileProduct=Pick<PreviewProduct,'id'|'title'|'sellerName'|'images'|'imageRatio'|'isNew'> & {
  priceLabel:string;
  previousPriceLabel?:string;
  savingsLabel?:string;
};

export function PreviewProductTile({product, onPress, onLongPress, onDiscover, saved = false, onSave, width, cardBackgroundColor, showSkeleton = false, sampleMediaIndex = 0, cover}: {
  product: PreviewProduct|ShoppingTileProduct;
  onPress: () => void;
  onLongPress?: () => void;
  onDiscover?: () => void;
  saved?: boolean;
  onSave?: () => void;
  width?: number;
  cardBackgroundColor?: string;
  showSkeleton?: boolean;
  sampleMediaIndex?: number;
  cover?: (id:string,style:StyleProp<ImageStyle>)=>ReactNode;
}) {
  const {styles: styles,colors,dark}=useTheme();
  const {locale}=useWantissLanguage();
  const t=(source:string)=>generalShoppingText(source,locale);
  const listing='priceLabel' in product?product:null;
  const label='priceLabel' in product?product.priceLabel:formatShoppingPrice(product);
  const photo=product.images[Math.min(sampleMediaIndex, product.images.length-1)] ?? product.images[0];
  const imageStyle=cardBackgroundColor ? (Platform.OS==='web'?styles.backedTileImage:styles.nativeBackedTileImage) : {width:'100%' as const,aspectRatio:product.imageRatio};
  return <View style={[styles.tile, width === undefined ? undefined : {width}, cardBackgroundColor && {backgroundColor: dark ? (cardBackgroundColor==='#FCEFD9' ? colors.cream : colors.pink) : cardBackgroundColor, borderRadius: 11}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${product.title}, ${label}, ${product.sellerName}`}
      testID={`${listing?'general':'preview'}-product-${product.id}`} onPress={onPress} onLongPress={onLongPress} accessibilityActions={onLongPress?[{name:"longpress",label:t("Product options")}]:undefined} onAccessibilityAction={onLongPress?event=>{if(event.nativeEvent.actionName==="longpress")onLongPress();}:undefined} style={({pressed}) => ({opacity: pressed ? 0.82 : 1})}>
      <View style={[styles.imageWrap, {backgroundColor: dark && cardBackgroundColor ? (cardBackgroundColor==='#FCEFD9' ? colors.cream : colors.pink) : cardBackgroundColor ?? ('color' in product?product.color:colors.soft)}, cardBackgroundColor && {aspectRatio: product.imageRatio}, cardBackgroundColor && Platform.OS!=='web' && styles.nativeBackedTile]}>
        {cover?cover(product.id,imageStyle):photo?<PreviewImage source={photo} style={imageStyle} showSkeleton={showSkeleton} />:<View style={[imageStyle,styles.imageSkeleton]}/>}
        {'live' in product && product.live ? <View style={[styles.liveBadge, cardBackgroundColor && styles.insetMediaBadge]}><View style={styles.liveDot}/><Text style={styles.liveText}>{t('SHOWCASE')}</Text></View>
          : product.isNew ? <View style={[styles.newBadge, cardBackgroundColor && styles.insetMediaBadge]}><Text style={styles.newText}>{t('JUST IN')}</Text></View> : null}
      </View>
      <View style={[styles.tileBody, cardBackgroundColor && styles.backedTileBody]}>
        {'priceLabel' in product ? <>
          <Text numberOfLines={2} style={styles.compactTitle}>{product.title}</Text>
          {product.savingsLabel?<View style={styles.compactPromoRow}>
            <MaterialCommunityIcons name="ticket-percent-outline" size={12} color={colors.accent}/>
            <Text numberOfLines={1} style={styles.compactPromoText}>{product.savingsLabel}</Text>
          </View>:null}
          <View style={styles.compactPriceRow}>
            <Text numberOfLines={1} style={styles.compactPrice}>{label}</Text>
            {product.previousPriceLabel?<Text numberOfLines={1} style={styles.compactOriginalPrice}>{product.previousPriceLabel}</Text>:null}
          </View>
        </>:cardBackgroundColor ? <>
          {/* Home-only commerce hierarchy: short title, preview-only offer, then
              a compact price/previous-price/sales line, as distinct text rows. */}
          <Text numberOfLines={2} style={styles.compactTitle}>{product.title}</Text>
          <View style={styles.compactPromoRow}>
            <MaterialCommunityIcons name="ticket-percent-outline" size={12} color={colors.accent}/>
            <Text numberOfLines={1} style={styles.compactPromoText}>{getPreviewHomeOffer(product).label}</Text>
          </View>
          <View style={styles.compactPriceRow}>
            <Text numberOfLines={1} style={styles.compactPrice}>{formatPreviewPrice(product.price)}</Text>
            {product.originalPrice ? <Text numberOfLines={1} style={styles.compactOriginalPrice}>{formatPreviewPrice(product.originalPrice)}</Text> : null}
            <Text numberOfLines={1} style={styles.compactSold}>{product.soldLabel.replace(/ sample picks?$/i, ' sold')}</Text>
          </View>
        </> : <>
          <Text numberOfLines={1} style={styles.source}>{product.sourceLabel}</Text>
          <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatShoppingPrice(product)}</Text>
            {product.originalPrice ? <Text style={styles.originalPrice}>{formatShoppingPrice(product,product.originalPrice)}</Text> : null}
          </View>
          <Text numberOfLines={1} style={styles.seller}>{product.sellerName}</Text>
          {!product.catalogue?<View style={styles.metaRow}>
            <MaterialCommunityIcons name="star" color={colors.gold} size={12}/>
            <Text style={styles.meta}>{product.rating.toFixed(1)} <Text style={{color: colors.muted}}>· {product.soldLabel.replace(/ sample picks?$/i, ' sold')}</Text></Text>
          </View>:null}
          {product.tags.length?<Text numberOfLines={1} style={styles.tag}>{product.tags[0]}</Text>:null}
        </>}
      </View>
    </Pressable>
    {onDiscover ? <Pressable onPress={onDiscover} accessibilityRole="button"
      accessibilityLabel={`${listing?'Open Showcase for':'Compare sellers for'} ${product.title}`} hitSlop={5}
      style={[styles.tileDiscoverOverlay, (saved || onSave) && styles.tileDiscoverOverlayBelowSave]}>
      <MaterialCommunityIcons name="arrow-expand" size={15} color={colors.ink}/>
    </Pressable> : null}
    {onSave ? <Pressable onPress={onSave} accessibilityRole="button" accessibilityLabel={`${saved ? 'Unsave' : 'Save'} ${product.title}`}
      aria-pressed={saved} accessibilityState={{selected: saved}} style={styles.saveButton}>
      <MaterialCommunityIcons name={saved ? 'heart' : 'heart-outline'} color={saved ? colors.accent : colors.ink} size={19}/>
    </Pressable> : saved ? <View style={[styles.savedIndicator, cardBackgroundColor && styles.insetSavedIndicator]} accessible accessibilityLabel="Saved">
      <MaterialCommunityIcons name="heart" color={colors.accent} size={16}/>
    </View> : null}
  </View>;
}

export function PreviewHeader({title, onBack, children}: {title: string; onBack: () => void; children?: ReactNode}) {
  const {styles: styles,colors}=useTheme();
  const insets = useSafeAreaInsets();
  return <View style={[styles.header, {paddingTop: insets.top}]}>
    <View style={styles.headerRow}>
      <Pressable testID="preview-back" onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back" style={styles.headerButton}>
        <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink}/>
      </Pressable>
      <Text numberOfLines={1} accessibilityRole="header" style={styles.headerTitle}>{title}</Text>
      {children}
    </View>
  </View>;
}

export function PreviewEmpty({title, message, onAction, actionLabel = 'Explore finds'}: {
  title: string; message: string; onAction?: () => void; actionLabel?: string;
}) {
  const {styles: styles,colors}=useTheme();
  return <View style={styles.empty}>
    <View style={styles.emptyMark}><MaterialCommunityIcons name="book-heart-outline" size={32} color={colors.accent}/></View>
    <Text accessibilityRole="header" style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyMessage}>{message}</Text>
    {onAction ? <Pressable onPress={onAction} accessibilityRole="button" style={styles.emptyAction}>
      <Text style={styles.emptyActionText}>{actionLabel}</Text>
    </Pressable> : null}
  </View>;
}

const useTheme=()=>useCommerceTheme(styles,colors);
const styles = StyleSheet.create({
  image: {backgroundColor: '#F4F0EC', overflow: 'hidden'},
  imageSkeleton:{backgroundColor:'#F1EEF0'},
  tile: {marginBottom: 15, minWidth: 0},
  imageWrap: {borderRadius: 11, overflow: 'hidden'},
  backedTileImage: {position: 'absolute', top: 10, bottom: 10, left: 10, right: 10, borderRadius: 7},
  nativeBackedTile:{width:'100%',padding:10},
  nativeBackedTileImage:{flex:1,alignSelf:'stretch',borderRadius:7},
  tileBody: {paddingTop: 8, paddingHorizontal: 1, gap: 4},
  backedTileBody: {paddingTop: 6, paddingHorizontal: 10, paddingBottom: 8, gap: 4},
  compactTitle: {fontSize: 12, lineHeight: 16, color: colors.ink, fontWeight: '500'},
  compactPromoRow: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: 3, paddingHorizontal: 4, paddingVertical: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(191,0,142,0.4)', borderRadius: 3, backgroundColor: 'rgba(191,0,142,0.10)'},
  compactPromoText: {fontSize: 9, lineHeight: 12, color: colors.accent, fontWeight: '500', flexShrink: 1},
  compactPriceRow: {flexDirection: 'row', alignItems: 'baseline', gap: 3, minWidth: 0},
  compactPrice: {fontSize: 13, lineHeight: 17, fontWeight: '600', letterSpacing: -0.2, color: colors.accent},
  compactOriginalPrice: {fontSize: 9, color: colors.muted, textDecorationLine: 'line-through', flexShrink: 1},
  compactSold: {fontSize: 9, lineHeight: 12, color: colors.muted, marginLeft: 'auto', textAlign: 'right', flexShrink: 0},
  tileDiscoverOverlay: {position: 'absolute', top: 17, right: 17, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.93)', zIndex: 2},
  tileDiscoverOverlayBelowSave: {top: 52},
  source: {fontSize: 9, letterSpacing: 0.65, color: colors.muted, fontWeight: '500', textTransform: 'uppercase'},
  title: {fontSize: 13, lineHeight: 18, color: colors.ink, fontWeight: '500'},
  priceRow: {flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap'},
  price: {fontSize: 18, fontWeight: '600', letterSpacing: -0.5, color: colors.accent},
  originalPrice: {fontSize: 10, color: colors.muted, textDecorationLine: 'line-through'},
  seller: {fontSize: 10, color: colors.muted},
  metaRow: {flexDirection: 'row', gap: 3, alignItems: 'center'},
  meta: {fontSize: 10, color: colors.ink},
  tag: {fontSize: 10, color: colors.green, marginTop: 1},
  liveBadge: {position: 'absolute', left: 7, top: 7, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 4, backgroundColor: colors.accent},
  insetMediaBadge: {left: 14, top: 14},
  liveDot: {width: 4, height: 4, borderRadius: 2, backgroundColor: '#fff'},
  liveText: {fontSize: 8, fontWeight: '600', letterSpacing: 0.6, color: '#fff'},
  newBadge: {position: 'absolute', left: 7, top: 7, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 4, backgroundColor: colors.cream},
  newText: {fontSize: 8, fontWeight: '600', letterSpacing: 0.6, color: '#765B2F'},
  saveButton: {position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)', borderBottomLeftRadius: 18, borderTopRightRadius: 11},
  savedIndicator: {position: 'absolute', right: 7, top: 7, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.95)'},
  insetSavedIndicator: {right: 14, top: 14},
  header: {backgroundColor: colors.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  headerRow: {height: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 5},
  headerButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  headerTitle: {flex: 1, fontSize: 17, fontWeight: '600', color: colors.ink},
  empty: {paddingHorizontal: 30, paddingVertical: 40, alignItems: 'center', gap: 10},
  emptyMark: {width: 64, height: 64, borderRadius: 32, backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center', marginBottom: 6},
  emptyTitle: {fontSize: 18, fontWeight: '600', color: colors.ink, textAlign: 'center'},
  emptyMessage: {fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: 'center', maxWidth: 330},
  emptyAction: {marginTop: 8, minHeight: 44, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 22, backgroundColor: colors.accent},
  emptyActionText: {color: '#fff', fontSize: 13, fontWeight: '600'},
});
