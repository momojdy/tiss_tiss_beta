import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import Svg, {Path} from 'react-native-svg';
import {PreviewImage, colors} from './PreviewPrimitives';
import {formatShoppingPrice, formatPreviewPrice, type PreviewProduct} from './previewTypes';
import {getPreviewGroupOffer} from './previewWalletGroupPolicy';

// One compact, full-width section rhythm for the product page and its deep sections.
export const PRODUCT_SECTION_DIVIDER = {height: 7, backgroundColor: '#F0F2F3'} as const;
export const PRODUCT_SECTION_BORDER = {borderTopWidth: PRODUCT_SECTION_DIVIDER.height, borderTopColor: PRODUCT_SECTION_DIVIDER.backgroundColor} as const;

type ShopTab = 'featured' | 'group' | 'new' | 'popular' | 'rated' | 'all';
type Fit = 'Fitted' | 'Slim' | 'Regular' | 'Relaxed' | 'Oversized';
type SizeOption = PreviewProduct['options'][number];

const TABS: ReadonlyArray<{id: ShopTab; label: string}> = [
  {id: 'featured', label: 'Shop picks'}, {id: 'group', label: 'Group buys'}, {id:'new',label:'New arrivals'}, {id: 'popular', label: 'Popular'},
  {id: 'rated', label: 'Top rated'}, {id: 'all', label: 'All items'},
];
const FITS: readonly Fit[] = ['Fitted', 'Slim', 'Regular', 'Relaxed', 'Oversized'];
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const parsePicks = (text: string) => Number.parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;

export function getPreviewGarmentSizeOption(product: PreviewProduct): SizeOption | null {
  // Do not put a clothing-fit chart on headphones, furniture or EU shoe sizes.
  if (product.category !== 'Style' ||
      !/shirt|tee|hoodie|jacket|sweater|coat|dress|blouse|trouser|pants|jeans|top/i.test(product.title)) return null;
  return product.options.find(option => option.label.toLowerCase() === 'size' &&
    option.values.length > 1 && option.values.every(v => SIZE_ORDER.includes(v.toUpperCase()))) ?? null;
}

/** Illustrative mapping only; not a seller-provided size recommendation. */
export function previewExampleSize(values: readonly string[], height: number, weight: number, fit: Fit): string | null {
  if (!values.length || !Number.isFinite(height) || !Number.isFinite(weight) ||
      height < 120 || height > 230 || weight < 30 || weight > 220) return null;
  const order = [...values].sort((a, b) => SIZE_ORDER.indexOf(a.toUpperCase()) - SIZE_ORDER.indexOf(b.toUpperCase()));
  const weightRank = weight < 53 ? 0 : weight < 63 ? 1 : weight < 73 ? 2 : weight < 83 ? 3 : weight < 96 ? 4 : 5;
  const fitShift = fit === 'Fitted' || fit === 'Slim' ? -1 : fit === 'Relaxed' ? 1 : fit === 'Oversized' ? 2 : 0;
  const heightShift = height >= 185 ? 1 : height < 150 ? -1 : 0;
  const targetIndex = Math.max(0, Math.min(SIZE_ORDER.length - 1, weightRank + fitShift + heightShift));
  return order.reduce((best, value) =>
    Math.abs(SIZE_ORDER.indexOf(value.toUpperCase()) - targetIndex) <
    Math.abs(SIZE_ORDER.indexOf(best.toUpperCase()) - targetIndex) ? value : best, order[0]);
}

export function PreviewShopRecommendations({sellerName, items, width, onProduct, onShop, onGroupBuy, cover}: {
  sellerName: string;
  items: readonly PreviewProduct[];
  width: number;
  onProduct: (id: string) => void;
  onShop: () => void;
  onGroupBuy?: (id:string)=>void;
  cover?: (id:string,style:React.ComponentProps<typeof PreviewImage>['style'])=>React.ReactNode;
}) {
 const {styles,colors}=useTheme();
  const [tab, setTab] = useState<ShopTab>('featured');
  const listings = useMemo(() => {
    if(cover&&(tab==='group'||tab==='popular'||tab==='rated'))return [];
    const next = tab==='group'?items.filter(item=>getPreviewGroupOffer(item)):tab==='new'?items.filter(item=>item.isNew):[...items];
    if (tab === 'popular') next.sort((a, b) => parsePicks(b.soldLabel) - parsePicks(a.soldLabel));
    if (tab === 'rated') next.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    if (tab === 'all') next.sort((a, b) => a.title.localeCompare(b.title));
    return next;
  }, [items, tab, cover]);
  const itemWidth = Math.max(76, Math.floor((width - 48) / 3));
  return <View testID="preview-product-shop-recommendations" style={styles.recommendations}>
    <View style={styles.shopTabRow}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shopTabScroll} contentContainerStyle={styles.tabs}
        accessibilityLabel="Sort shop products">
        {TABS.map(item => <Pressable key={item.id} testID={'preview-shop-tab-' + item.id}
          accessibilityRole="tab" accessibilityState={{selected: tab === item.id}}
          onPress={() => setTab(item.id)} style={styles.tab}>
          <Text style={[styles.tabText, tab === item.id && styles.tabActive]}>{item.label}</Text>
          {tab === item.id ? <View style={styles.tabLine}/> : null}
        </Pressable>)}
      </ScrollView>
      <Pressable testID="preview-shop-recommendations-all" accessibilityRole="button"
        accessibilityLabel={'Browse ' + sellerName + ' shop'} onPress={onShop} style={styles.shopTabMore}>
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="m9 5 7 7-7 7"/></Svg>
      </Pressable>
    </View>
    {listings.length ? <View style={styles.grid}>
      {listings.map(item => <Pressable key={item.id} testID={'preview-shop-recommendation-' + item.id}
        accessibilityRole="button" accessibilityLabel={'View ' + item.title + ' from ' + item.sellerName}
        onPress={() => tab==='group'&&onGroupBuy?onGroupBuy(item.id):onProduct(item.id)} style={[styles.gridItem, {width: itemWidth}]}>
        {cover?cover(item.id,styles.gridImage):<PreviewImage source={item.images[0]} contentFit="cover" style={styles.gridImage} showSkeleton/>}
        <Text numberOfLines={2} style={styles.gridName}>{item.title}</Text>
        <View style={styles.priceRow}>
          <Text numberOfLines={1} style={styles.gridPrice}>{cover?formatShoppingPrice(item):formatPreviewPrice(tab==='group'?(getPreviewGroupOffer(item)?.groupPricePhp??item.price):item.price)}</Text>
          {!cover?<Text numberOfLines={1} style={styles.sold}>{item.soldLabel.replace(/ sample picks?/i, ' sold')}</Text>:null}
        </View>
      </Pressable>)}
    </View> : <Text style={styles.note}>{tab==='group'?'No group offers from this shop.':cover&&(tab==='popular'||tab==='rated')?'Shop rankings are unavailable.':tab==='new'?'No new arrivals from this shop.':'No products available from this shop.'}</Text>}
  </View>;
}

const SIZE_LABELS: Record<string, string> = {
  XS:'Smaller fit', S:'Small fit', M:'Medium fit', L:'Large fit', XL:'Extra large',
  '2XL':'2× large', '3XL':'3× large', '4XL':'4× large', '5XL':'5× large',
};
const REFERENCE_HEIGHTS = [160, 170, 180];
const REFERENCE_WEIGHTS = [50, 60, 70, 80];

export function PreviewSizeAssistant({product, option, selectedSize, onChooseSize}: {
  product: PreviewProduct;
  option: SizeOption;
  selectedSize: string;
  onChooseSize: (size: string) => void;
}) {
 const {styles,colors}=useTheme();
  // An editable example profile. No private user measurements are read or saved.
  const [height, setHeight] = useState('168');
  const [weight, setWeight] = useState('79');
  const [editing, setEditing] = useState(false);
  const [fit, setFit] = useState<Fit>('Regular');
  const [allSizes, setAllSizes] = useState(false);
  const [examplePhoto, setExamplePhoto] = useState(false);
  const sizes = useMemo(() => [...option.values].sort((a, b) =>
    SIZE_ORDER.indexOf(a.toUpperCase()) - SIZE_ORDER.indexOf(b.toUpperCase())), [option.values]);
  const suggested = previewExampleSize(sizes, Number(height), Number(weight), fit);
  return <View testID="preview-product-size-assistant" style={styles.sizing}>
    <View style={styles.titleRow}>
      <Text accessibilityRole="header" style={styles.title}>Size assistant</Text>
      <Pressable testID="preview-size-edit" accessibilityRole="button"
        accessibilityLabel="Edit measurements" onPress={() => setEditing(v => !v)}
        style={styles.editRow}>
        <Text numberOfLines={1} style={styles.smallMuted}>{height || '—'} cm · {weight || '—'} kg</Text>
        <Text style={styles.editLabel}>{editing ? 'Done' : 'Edit'} ›</Text>
      </Pressable>
    </View>
    {editing ? <View testID="preview-size-edit-form" style={styles.form}>
      <View style={styles.formGroup}>
        <Text style={styles.smallMuted}>Height (cm)</Text>
        <TextInput testID="preview-size-height" value={height} keyboardType="number-pad"
          accessibilityLabel="Height in centimeters" maxLength={3}
          onChangeText={v => {setHeight(v.replace(/[^0-9]/g, ''));}}
          style={styles.input} placeholder="168" placeholderTextColor={colors.muted}/>
      </View>
      <View style={styles.formGroup}>
        <Text style={styles.smallMuted}>Weight (kg)</Text>
        <TextInput testID="preview-size-weight" value={weight} keyboardType="number-pad"
          accessibilityLabel="Weight in kilograms" maxLength={3}
          onChangeText={v => {setWeight(v.replace(/[^0-9]/g, ''));}}
          style={styles.input} placeholder="79" placeholderTextColor={colors.muted}/>
      </View>
      <Pressable testID="preview-size-edit-done" accessibilityRole="button" onPress={() => setEditing(false)}
        style={styles.done}><Text style={styles.doneText}>Done</Text></Pressable>
    </View> : null}
    <View style={styles.suggestion}>
      <Text style={styles.suggestionText}>{suggested ? <>Suggested size: <Text style={styles.accentSize}>{suggested}</Text></> :
        'Enter your measurements to see a suggested size'}</Text>
      {suggested ? <Pressable testID="preview-size-apply" accessibilityRole="button"
        accessibilityLabel={'Select size ' + suggested} onPress={() => onChooseSize(suggested)}
        style={styles.selectSize}>
        <Text style={styles.selectText}>{selectedSize === suggested ? 'Selected' : 'Select'}</Text>
      </Pressable> : null}
    </View>
    <Text style={styles.note}>Not a seller-provided fit recommendation or verified size chart.</Text>
    <Text style={styles.subtitle}>Choose your fit</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fitChoices}>
      {FITS.map(value => <Pressable key={value} testID={'preview-size-fit-' + value.toLowerCase()}
        accessibilityRole="radio" accessibilityState={{checked: fit === value}} onPress={() => setFit(value)}
        style={[styles.fitOption, fit === value && styles.fitSelected]}>
        <Text style={[styles.fitText, fit === value && styles.fitTextSelected]}>{value}</Text>
      </Pressable>)}
    </ScrollView>
    <Text style={styles.subtitle}>Height / weight guide <Text style={styles.unit}>cm / kg</Text></Text>
    <View testID="preview-size-reference-grid" style={styles.table}>
      <View style={styles.tableRow}>
        <Text style={[styles.cell, styles.stub, styles.headingCell]}>cm / kg</Text>
        {REFERENCE_WEIGHTS.map((kg, i) => <Text key={kg} style={[styles.cell, styles.headingCell]}>
          {i === 0 ? '≤55' : i === 3 ? '76–90' : String(kg - 4) + '–' + String(kg + 5)}</Text>)}
      </View>
      {REFERENCE_HEIGHTS.map(cm => <View key={cm} style={styles.tableRow}>
        <Text style={[styles.cell, styles.stub]}>{cm - 10}–{cm}</Text>
        {REFERENCE_WEIGHTS.map(kg => {
          const size = previewExampleSize(sizes, cm - 3, kg + 2, fit);
          return <Pressable key={kg} accessibilityRole="button"
            accessibilityLabel={'Select size ' + (size ?? 'unavailable')}
            onPress={() => {if (size) onChooseSize(size);}}
            style={[styles.tableButton, size === selectedSize && styles.selectedCell]}>
            <Text style={[styles.cell, size === selectedSize && styles.selectedText]}>{size ?? '—'}</Text>
          </Pressable>;
        })}
      </View>)}
    </View>
    <Text style={styles.subtitle}>Size table <Text style={styles.unit}>Fit guide</Text></Text>
    <View testID="preview-size-chart" style={styles.chart}>
      <View style={styles.chartRow}>
        <Text style={styles.chartHeading}>Size</Text><Text style={styles.chartHeading}>Fit</Text>
        <Text style={styles.chartHeading}>Choose</Text>
      </View>
      {(allSizes ? sizes : sizes.slice(0, 3)).map(value =>
        <Pressable key={value} testID={'preview-size-chart-' + value.toLowerCase()}
          accessibilityRole="button" accessibilityLabel={'Choose ' + value} onPress={() => onChooseSize(value)}
          style={[styles.chartRow, selectedSize === value && styles.chartSelected]}>
          <Text style={[styles.chartText, selectedSize === value && styles.selectedText]}>{value}</Text>
          <Text style={styles.chartText}>{SIZE_LABELS[value.toUpperCase()] ?? 'Standard fit'}</Text>
          <Ionicons name={selectedSize === value ? 'checkmark-circle' : 'ellipse-outline'} size={18}
            color={selectedSize === value ? colors.accent : colors.muted}/>
        </Pressable>)}
    </View>
    <View style={styles.actions}>
      <Pressable testID="preview-size-photo" accessibilityRole="button" onPress={() => setExamplePhoto(v => !v)}
        style={styles.action}><Ionicons name="sparkles-outline" size={17} color={colors.accent}/>
        <Text style={styles.actionText}>{examplePhoto ? 'Hide photo' : 'View photo'}</Text></Pressable>
      <View style={styles.actionDivider}/>
      <Pressable testID="preview-size-more" accessibilityRole="button" onPress={() => setAllSizes(v => !v)}
        style={styles.action}><Ionicons name="resize-outline" size={17} color={colors.accent}/>
        <Text style={styles.actionText}>{allSizes ? 'Less sizes' : 'Full size table'}</Text></Pressable>
    </View>
    {examplePhoto ? <View testID="preview-size-photo-example" style={styles.photoRow}>
      <PreviewImage source={product.images[0]} contentFit="cover" style={styles.photo}/>
      <Text style={styles.photoNote}>Product photo · Virtual try-on unavailable.</Text>
    </View> : null}
  </View>;
}

const useTheme=()=>useCommerceTheme(styles,colors);
const styles = StyleSheet.create({
  recommendations: {backgroundColor: colors.surface, ...PRODUCT_SECTION_BORDER,
    paddingTop: 0, paddingHorizontal: 16, paddingBottom: 14},
  sizing: {backgroundColor: colors.surface, ...PRODUCT_SECTION_BORDER,
    paddingHorizontal: 16, paddingTop: 18, paddingBottom: 17},
  titleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9, minHeight: 36},
  title: {fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.ink},
  shopTabRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 10},
  shopTabScroll: {flex: 1, minWidth: 0},
  shopTabMore: {width: 25, minHeight: 40, alignItems: 'flex-end', justifyContent: 'center'},
  tabs: {gap: 16, alignItems: 'center', flexGrow: 1, justifyContent: 'space-between', paddingRight: 7},
  tab: {minHeight: 40, paddingTop: 3, paddingBottom: 6, justifyContent: 'center'},
  tabText: {fontSize: 12, lineHeight: 18, color: colors.muted},
  tabActive: {color: colors.ink, fontWeight: '600'},
  tabLine: {position: 'absolute', bottom: 3, alignSelf: 'center', width: 17, height: 2,
    borderRadius: 2, backgroundColor: colors.accent},
  grid: {flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 15},
  gridItem: {gap: 4, minWidth: 0},
  gridImage: {width: '100%', aspectRatio: 1, borderRadius: 7, overflow: 'hidden'},
  gridName: {fontSize: 11, lineHeight: 15, minHeight: 30, color: colors.ink},
  priceRow: {flexDirection: 'row', alignItems: 'baseline', gap: 4},
  gridPrice: {fontSize: 13, lineHeight: 19, color: colors.accent, fontWeight: '600'},
  sold: {fontSize: 9, lineHeight: 15, color: colors.muted, flexShrink: 1},
  note: {color: colors.muted, fontSize: 9, lineHeight: 15, marginTop: 9},
  editRow: {flexDirection: 'row', alignItems: 'center', maxWidth: '62%', gap: 4},
  smallMuted: {color: colors.muted, fontSize: 10, lineHeight: 15, flexShrink: 1},
  editLabel: {color: colors.accent, fontSize: 10, fontWeight: '600'},
  form: {flexDirection: 'row', gap: 9, alignItems: 'flex-end', marginTop: 10},
  formGroup: {flex: 1, minWidth: 65},
  input: {minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 7,
    paddingHorizontal: 9, fontSize: 14, color: colors.ink},
  done: {minHeight: 42, paddingHorizontal: 12, borderRadius: 7, justifyContent: 'center', backgroundColor: colors.accent},
  doneText: {fontSize: 11, fontWeight: '600', color: '#fff'},
  suggestion: {minHeight: 55, backgroundColor: colors.blush, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8},
  suggestionText: {flex: 1, fontSize: 12, lineHeight: 18, color: colors.ink, fontWeight: '500'},
  accentSize: {fontSize: 16, fontWeight: '700', color: colors.accent},
  selectSize: {minHeight: 34, backgroundColor: colors.surface, paddingHorizontal: 11, borderRadius: 7,
    justifyContent: 'center'},
  selectText: {color: colors.accent, fontSize: 11, fontWeight: '600'},
  subtitle: {fontSize: 13, fontWeight: '600', color: colors.ink, marginTop: 20, marginBottom: 10},
  unit: {fontWeight: '400', color: colors.muted, fontSize: 10},
  fitChoices: {gap: 5, paddingBottom: 7},
  fitOption: {minHeight: 40, paddingHorizontal: 10, paddingVertical: 10,
    borderBottomWidth: 2, borderBottomColor: colors.line},
  fitSelected: {borderBottomColor: colors.accent},
  fitText: {fontSize: 11, color: colors.muted},
  fitTextSelected: {fontWeight: '700', color: colors.accent},
  table: {backgroundColor: colors.soft, borderRadius: 7, overflow: 'hidden'},
  tableRow: {minHeight: 49, flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  stub: {flex: 1.25},
  cell: {fontSize: 10, color: colors.ink, textAlign: 'center', flex: 1},
  headingCell: {fontWeight: '600'},
  tableButton: {flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center'},
  selectedCell: {backgroundColor: colors.blush},
  selectedText: {color: colors.accent, fontWeight: '700'},
  chart: {backgroundColor: colors.soft, borderRadius: 7, overflow: 'hidden'},
  chartRow: {minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  chartHeading: {width: '32%', fontSize: 11, fontWeight: '600', color: colors.ink},
  chartText: {width: '32%', fontSize: 11, color: colors.ink},
  chartSelected: {backgroundColor: colors.blush},
  actions: {minHeight: 49, flexDirection: 'row', alignItems: 'center', marginTop: 7},
  action: {flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6},
  actionText: {fontSize: 11, color: colors.ink, fontWeight: '500'},
  actionDivider: {height: 24, width: StyleSheet.hairlineWidth, backgroundColor: colors.line},
  photoRow: {flexDirection: 'row', gap: 11, alignItems: 'center', padding: 9, borderRadius: 8,
    backgroundColor: colors.soft, marginTop: 6},
  photo: {width: 83, height: 94, borderRadius: 6},
  photoNote: {flex: 1, fontSize: 11, lineHeight: 18, color: colors.muted},
});

export {useTheme as useShoppingPicksTheme,TABS as shoppingPicksTabs};
