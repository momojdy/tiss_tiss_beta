import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useEffect, useMemo, useState} from 'react';
import {AccessibilityInfo, Animated, AppState, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {MaterialCommunityIcons, MaterialIcons} from '@expo/vector-icons';
import type {HomeChannelId} from '../../../../lib/homeChannelSelection';
import {BLACK87, TEASER_H} from '../homeConstants';
import {s as lightHomeStyles} from '../homeStyles';
import {useHome} from '../HomeContentContext';
import {PREVIEW_CATEGORIES, PREVIEW_PRODUCTS, selectPreviewProducts} from './previewCatalog';
import {PreviewEmpty, PreviewImage, PreviewProductTile, colors} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct, type PreviewFeedFilters} from './previewTypes';

type FeedProps = {
  channel: HomeChannelId;
  favorites: readonly string[];
  onProduct: (id: string) => void;
  onDiscover: (id?: string) => void;
  onShowcase?: () => void;
  onCategory: (category: string) => void;
  onStory: (id: string) => void;
  onSearch: () => void;
  onCart: () => void;
  cartCount: number;
  filters?: PreviewFeedFilters;
  onFiltersChange?: (filters: PreviewFeedFilters) => void;
};

const channelTitles: Record<HomeChannelId, string> = {
  forYou: 'Selected for you', favs: 'Your saved finds', flash: 'A little more for less',
  locals: 'From local collections', newArrivals: 'Just arrived', live: 'A closer look', categories: 'Explore your interests',
};
const categoryPhotos = PREVIEW_CATEGORIES.map(category => PREVIEW_PRODUCTS.find(product => product.category === category)!);

/** This body belongs to the existing Home ScrollView; it never owns another vertical list. */
export function DiscoveryPreviewFeed({channel, favorites, onDiscover, onShowcase, onCategory, onStory, onSearch, onCart, cartCount, filters: controlledFilters, onFiltersChange}: FeedProps) {
  const {styles: styles,colors}=useTheme();
  const directFeed = channel === 'forYou';
  const [localFilters, setLocalFilters] = useState<PreviewFeedFilters>({});
  const [spotlightMedia, setSpotlightMedia] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    let present=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(present)setReducedMotion(value);}).catch(()=>undefined);
    const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);
    const app=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return ()=>{present=false;motion.remove();app.remove();};
  }, []);
  const filters = controlledFilters ?? localFilters;
  // The main feed starts with products and must not retain a hidden category/sort restriction.
  const filter = (directFeed ? undefined : filters[channel]) ?? {category: 'All', sort: 'recommended' as const};
  const update = (next: Partial<typeof filter>) => {
    const value = {...filters, [channel]: {...filter, ...next}};
    if (onFiltersChange) onFiltersChange(value); else setLocalFilters(value);
  };
  const products = useMemo(() => {
    const list = selectPreviewProducts({category: filter.category, sort: filter.sort,
      favorites: channel === 'favs' ? favorites : undefined, liveOnly: channel === 'live',
      newOnly: channel === 'newArrivals', localOnly: channel === 'locals'});
    return channel === 'flash' ? list.filter(product => product.originalPrice !== undefined) : list;
  }, [channel, favorites, filter.category, filter.sort]);
  const spotlight = channel === 'forYou' ? products[0] : undefined;
  // One visible fixture tile changes photos; the rest stay still to avoid a distracting feed.
  useEffect(() => {
    setSpotlightMedia(0);
    if(!spotlight || spotlight.images.length<2 || reducedMotion || !foreground)return;
    const interval=setInterval(()=>setSpotlightMedia(index=>(index+1)%spotlight.images.length),4200);
    return ()=>clearInterval(interval);
  }, [spotlight?.id,spotlight?.images.length,reducedMotion,foreground]);
  const columns = useMemo(() => {
    const result: [PreviewProduct[], PreviewProduct[]] = [[], []];
    const heights = [0, 0];
    for (const product of products) {
      const column = heights[0] <= heights[1] ? 0 : 1;
      result[column].push(product);
      heights[column] += 1 / product.imageRatio + 0.76;
    }
    return result;
  }, [products]);

  return <View testID="home-preview-feed" style={styles.feed}>
    {!directFeed ? <View style={styles.headingRow}>
      <View style={{flex: 1}}>
        <Text accessibilityRole="header" style={styles.heading}>{channelTitles[channel]}</Text>
        <Text style={styles.subheading}>{products.length} sample {products.length === 1 ? 'find' : 'finds'}{channel === 'live' ? ' · live-room previews' : ''}</Text>
      </View>
      <Pressable onPress={() => onSearch()} accessibilityRole="button" accessibilityLabel="Search the sample collection" style={styles.iconButton}>
        <MaterialCommunityIcons name="magnify" size={23} color={colors.accent}/>
      </Pressable>
      <Pressable onPress={onCart} accessibilityRole="button" accessibilityLabel={`Open preview cart, ${cartCount} items`} style={styles.iconButton}>
        <MaterialCommunityIcons name="cart-outline" size={22} color={colors.accent}/>
        {cartCount > 0 ? <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text></View> : null}
      </Pressable>
    </View> : null}

    {channel === 'categories' ? <View style={styles.categoryGrid}>
      {categoryPhotos.map(product => <Pressable key={product.category} onPress={() => onCategory(product.category)}
        accessibilityRole="button" accessibilityLabel={`Explore ${product.category}`} style={styles.categoryTile}>
        <PreviewImage source={product.images[0]} style={styles.categoryImage}/>
        <Text numberOfLines={2} style={styles.categoryLabel}>{product.category}</Text>
      </Pressable>)}
    </View> : null}

    {!directFeed ? <><ScrollView horizontal showsHorizontalScrollIndicator={false} directionalLockEnabled nestedScrollEnabled
      keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filterRail} accessibilityLabel="Collection categories">
      {['All', ...PREVIEW_CATEGORIES].map(category => <Pressable key={category} onPress={() => update({category})}
        testID={`preview-filter-${category}`} accessibilityRole="button" aria-pressed={filter.category === category} accessibilityState={{selected: filter.category === category}}
        style={[styles.filterChip, filter.category === category && styles.filterSelected]}>
        <Text style={[styles.filterText, filter.category === category && styles.filterTextSelected]}>{category}</Text>
      </Pressable>)}
    </ScrollView>

    <View style={styles.sortRow}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{alignItems: 'center', gap: 14}}>
        {([['recommended', 'Selected'], ['priceLow', 'Price ↑'], ['priceHigh', 'Price ↓'], ['rating', 'Top rated']] as const).map(([sort, label]) =>
          <Pressable key={sort} onPress={() => update({sort})} accessibilityRole="button" aria-pressed={filter.sort === sort} accessibilityState={{selected: filter.sort === sort}}
            style={styles.sortButton}><Text style={[styles.sortText, filter.sort === sort && styles.activeSort]}>{label}</Text></Pressable>)}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Read the Wantiss everyday story" onPress={() => onStory('everyday')} style={styles.storyLink}>
        <MaterialCommunityIcons name="book-open-page-variant-outline" size={15} color={colors.accent}/><Text style={styles.storyLinkText}>The edit</Text>
      </Pressable>
    </View></> : null}

    {products.length ? <>
      {!directFeed ? <Pressable onPress={() => onShowcase ? onShowcase() : onDiscover()} accessibilityRole="button" accessibilityLabel="Explore this collection in Showcase" style={styles.showcase}>
        <MaterialCommunityIcons name="play-box-outline" size={19} color={colors.accent}/>
        <Text style={styles.showcaseText}>Explore in Showcase</Text>
        <Text style={styles.showcaseHint}>Swipe through the details</Text>
        <MaterialCommunityIcons name="chevron-right" size={19} color={colors.muted}/>
      </Pressable> : null}
      <View style={styles.columns}>
        {columns.map((column, columnIndex) => <View key={columnIndex} style={styles.column}>
          {column.map((product, rowIndex) => <View key={product.id}>
            <PreviewProductTile product={product} onPress={() => onDiscover(product.id)} onDiscover={() => onDiscover(product.id)}
              saved={favorites.includes(product.id)} sampleMediaIndex={spotlight?.id===product.id ? spotlightMedia : 0}
               cardBackgroundColor={(rowIndex + columnIndex) % 2 === 0 ? '#FBEAF0' : '#FCEFD9'}/>
          </View>)}
        </View>)}
      </View>
      <Text style={styles.endNote}>You’ve reached the end of this sample collection.</Text>
    </> : <PreviewEmpty title={channel === 'favs' && favorites.length === 0 ? 'Keep your favorite finds close' : 'No finds in this selection'}
      message={channel === 'favs' && favorites.length === 0 ? 'Save a product while you explore. Your saved items will appear here.' : 'Try another category or explore the full collection.'}
      onAction={() => filter.category !== 'All' ? update({category: 'All'}) : onCategory('All')} actionLabel={filter.category !== 'All' ? 'Clear category' : 'Explore all finds'}/>}
  </View>;
}

/** Original teaser geometry: 156dp collapses as the existing shortcut carousel expands. */
export function PreviewHomeTeaser({p, onProduct}: {p: Animated.Value; onProduct: (id: string) => void; onStory: (id: string) => void}) {
  const {styles: styles,colors,dark}=useTheme();
  const {styles:homeStyles}=useCommerceTheme(lightHomeStyles,colors);
  const {copy} = useHome();
  const [interactive, setInteractive] = useState(true);
  useEffect(() => {
    const listener = p.addListener(({value}) => setInteractive(value <= 0.85));
    return () => p.removeListener(listener);
  }, [p]);
  const product = PREVIEW_PRODUCTS.find(item => item.category === 'Tech') ?? PREVIEW_PRODUCTS[0];
  const deal = PREVIEW_PRODUCTS.find(item => item.originalPrice && item.id !== product.id) ?? PREVIEW_PRODUCTS[1];
  return <Animated.View pointerEvents={interactive ? 'auto' : 'none'}
    style={{height: p.interpolate({inputRange: [0, 1], outputRange: [TEASER_H, 0]}), opacity: p.interpolate({inputRange: [0, 1], outputRange: [1, 0]}), overflow: 'hidden'}}>
    <View style={{height: TEASER_H, flexDirection: 'row'}}>
      <View style={{flex: 1}}><View style={[homeStyles.teaserCard, {backgroundColor: dark ? colors.pink : '#FBEAF0'}]}>
        <View style={styles.teaserLabel}><MaterialIcons name="auto-awesome" size={14} color={colors.ink}/><Text style={styles.teaserHeading}>{copy.featured_label || 'Featured picks'}</Text></View>
        <Pressable onPress={() => onProduct(product.id)} accessibilityRole="button" accessibilityLabel={`Open featured product, ${product.title}`} style={styles.teaserPhoto}>
          <PreviewImage source={product.images[0]} style={{flex: 1, width: '100%'}}/>
        </Pressable>
        <Text numberOfLines={1} style={styles.teaserCaption}>{formatPreviewPrice(product.price)} · {product.subtitle}</Text>
      </View></View>
      <View style={{flex: 1}}><View style={[homeStyles.teaserCard, {backgroundColor: dark ? colors.cream : '#FCEFD9'}]}>
        <View style={styles.teaserLabel}><MaterialCommunityIcons name="clock" size={14} color={colors.ink}/><Text style={styles.teaserHeading}>{copy.flash_label || 'Flash deals'}</Text></View>
        <Pressable onPress={() => onProduct(deal.id)} accessibilityRole="button" accessibilityLabel={`Open sample flash deal, ${deal.title}`} style={styles.teaserPhoto}>
          <PreviewImage source={deal.images[0]} style={{flex: 1, width: '100%'}}/>
        </Pressable>
        <Text numberOfLines={1} style={styles.teaserCaption}>Sample price {formatPreviewPrice(deal.price)}</Text>
      </View></View>
    </View>
  </Animated.View>;
}

/** Fill the existing banner's four slots; retain its 150dp lavender outer surface. */
export function PreviewHomeBanner({onStory, onCategory}: {onStory: (id: string) => void; onCategory: (category: string) => void}) {
  const {styles: styles,colors,dark}=useTheme();
  const {styles:homeStyles}=useCommerceTheme(lightHomeStyles,colors);
  const home = PREVIEW_PRODUCTS.find(product => product.category === 'Home & Living')!;
  const style = PREVIEW_PRODUCTS.find(product => product.category === 'Style')!;
  const local = PREVIEW_PRODUCTS.find(product => product.category === 'Pantry')!;
  const slots = [
    {id: 'home', title: 'At home', image: home.images[0], action: () => onStory('home'), label: 'Read the General Content home story'},
    {id: 'style', title: 'Style finds', image: style.images[0], action: () => onCategory('Style'), label: 'Explore selected Style products'},
    {id: 'local', title: 'Local stories', image: local.images[0], action: () => onStory('local'), label: 'Read the General Content local story'},
  ];
  return <View style={{marginHorizontal: 6, marginTop: 6}}>
    <View testID="home-preview-promo-banner" style={homeStyles.banner}>
      <View style={{flexDirection: 'row'}}>
        <Pressable onPress={() => onStory('everyday')} accessibilityRole="button" accessibilityLabel="Open the General Content everyday edit" style={[homeStyles.voucher, {marginRight: 6}]}>
          <Text style={{fontSize: 17, fontWeight: '600', color: colors.lavender, textAlign: 'center'}}>THE{ '\n' }EDIT</Text>
          <Text style={{fontSize: 9, textAlign: 'center', marginTop: 3, color: colors.ink}}>General Content</Text>
        </Pressable>
        {slots.map((slot, index) => <Pressable key={slot.id} onPress={slot.action} accessibilityRole="button" accessibilityLabel={slot.label}
          style={[homeStyles.imgCard, {marginRight: index < slots.length - 1 ? 6 : 0}]}>
          <PreviewImage source={slot.image} style={{flex: 1, width: '100%'}}/>
          <Text numberOfLines={1} style={{fontSize: 10, fontWeight: '600', paddingHorizontal: 5, paddingVertical: 4, color: colors.ink}}>{slot.title}</Text>
        </Pressable>)}
      </View>
      <Pressable onPress={() => onStory('local')} accessibilityRole="button" accessibilityLabel="Read stories from the local collection" style={homeStyles.notif}>
        <MaterialIcons name="volume-up" size={16} color="#fff"/>
        <Text numberOfLines={1} style={{flex: 1, marginHorizontal: 8, fontSize: 12, lineHeight: 16, color: '#fff'}}>Stories, finds and a little everyday inspiration</Text>
        <MaterialIcons name="chevron-right" size={16} color="#fff"/>
      </Pressable>
    </View>
  </View>;
}

const useTheme=()=>useCommerceTheme(styles,colors);
const styles = StyleSheet.create({
  feed: {backgroundColor: '#fff', paddingTop: 10, paddingBottom: 20},
  headingRow: {paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 3},
  heading: {fontSize: 17, fontWeight: '600', color: BLACK87},
  subheading: {fontSize: 10, color: colors.muted, marginTop: 4},
  iconButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  cartBadge: {position: 'absolute', right: 1, top: 2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent},
  cartBadgeText: {fontSize: 9, color: '#fff', fontWeight: '600'},
  filterRail: {paddingHorizontal: 12, paddingVertical: 8, gap: 7},
  filterChip: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, borderWidth: 0.5, borderColor: colors.line, backgroundColor: '#fff'},
  filterSelected: {backgroundColor: colors.pink, borderColor: colors.pink},
  filterText: {fontSize: 11, color: colors.muted},
  filterTextSelected: {fontWeight: '600', color: colors.accent},
  sortRow: {paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  sortButton: {minHeight: 44, justifyContent: 'center'},
  sortText: {fontSize: 11, color: colors.muted},
  activeSort: {color: colors.accent, fontWeight: '600'},
  storyLink: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4},
  storyLinkText: {fontSize: 10, color: colors.accent},
  showcase: {paddingHorizontal: 12, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6},
  showcaseText: {fontSize: 11, color: colors.accent, fontWeight: '500'},
  showcaseHint: {flex: 1, fontSize: 9, color: colors.muted, textAlign: 'right'},
  columns: {flexDirection: 'row', gap: 12, paddingHorizontal: 12},
  column: {flex: 1, minWidth: 0},
  endNote: {fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: 'center', padding: 20},
  categoryGrid: {flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingVertical: 12},
  categoryTile: {width: '25%', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 7, gap: 6},
  categoryImage: {width: 56, height: 56, borderRadius: 28},
  categoryLabel: {fontSize: 10, color: BLACK87, textAlign: 'center', minHeight: 26},
  teaserLabel: {flexDirection: 'row', alignItems: 'center'},
  teaserHeading: {fontSize: 11, fontWeight: '600', marginLeft: 4, color: BLACK87},
  teaserPhoto: {flex: 1, marginTop: 6, marginBottom: 4, borderRadius: 8, overflow: 'hidden'},
  teaserCaption: {fontSize: 10, fontWeight: '500', color: BLACK87},
});
