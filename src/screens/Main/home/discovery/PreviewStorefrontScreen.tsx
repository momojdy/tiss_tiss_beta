import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, PreviewEmpty, PreviewImage } from './PreviewPrimitives';
import { selectPreviewProducts } from './previewCatalog';
import { formatPreviewPrice } from './previewTypes';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import { arrivalsOn, buildStoreItems, categoryAtOffset, categoryScrollStep, createCategoryRailController, groupStoreItems, selectArrivalDay, selectStoreItems, storeDays,
  type CategoryScrollMotion, type StoreFilter, type StoreItem, type StoreSort } from './previewStorefrontModel';

type Props = {
  sellerId: string; initialPane?: 'home' | 'catalog'; favorites: readonly string[]; following: boolean; cartCount: number;
  active?: boolean;
  onBack: () => void; onProduct: (id: string) => void; onToggleFavorite: (id: string) => void;
  onToggleFollow: () => void; onCart: () => void; onMessage: (id: string) => void; onExitHome: () => void;
};
type Pane = 'home' | 'catalog' | 'categories' | 'arrivals';
type ScrollingPane = Exclude<Pane, 'arrivals'>;
type IconName = keyof typeof Feather.glyphMap;
const DOCK: readonly { key: 'catalog' | 'message' | 'arrivals'; label: string }[] = [
  {key: 'catalog', label: 'Products'}, {key: 'message', label: 'Message'}, {key: 'arrivals', label: 'New'},
];
const DOCK_HEIGHT = 52;

/** Same approved thin shop-link glyph as the product detail page. */
function StoreHomeIcon({color}: {color: string}) {
  return <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M3 9l2-5h14l2 5v2c0 1.7-1.3 3-3 3-1.4 0-2.5-.8-3-2-.5 1.2-1.6 2-3 2s-2.5-.8-3-2c-.5 1.2-1.6 2-3 2-1.7 0-3-1.3-3-3V9zm0 0h18M5 14v7h14v-7m-10 7v-5h6v5"/>
  </Svg>;
}
const FILTERS: readonly { key: StoreFilter; label: string }[] = [
  {key: 'all', label: 'All finds'}, {key: 'deals', label: 'Special offers'}, {key: 'new', label: 'New arrivals'},
  {key: 'popular', label: 'Popular'}, {key: 'saved', label: 'Saved'}, {key: 'recent', label: 'Recently viewed'},
];
const IDENTITY_HEIGHT = 77;
const TOP_HEIGHT = 44;
const INNER_TABS_HEIGHT = 37;
const CALENDAR_STRIP_HEIGHT = 52;
const dayLabel = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('en', {month: 'short', day: 'numeric'});
};

function ShopIcon({name, label, onPress, testID, tint = colors.ink}: {
  name: IconName; label: string; onPress: () => void; testID?: string; tint?: string;
}) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({pressed}) => [s.iconButton, pressed && {opacity: .55}]}>
    <Feather name={name} size={19} color={tint}/>
  </Pressable>;
}
function ShopMark({name, compact = false}: {name: string; compact?: boolean}) {
  return <View style={[s.mark, compact && s.smallMark]}><Text style={[s.markText, compact && {fontSize: 11}]}>{name.slice(0, 2).toUpperCase()}</Text></View>;
}
function ShopProduct({item, grid = false, arrivals = false, category = false, saved, onOpen, onSave}: {
  item: StoreItem; grid?: boolean; arrivals?: boolean; category?: boolean; saved: boolean; onOpen: () => void; onSave: () => void;
}) {
  const p = item.product;
  return <View style={[s.product, grid && s.gridProduct, category && s.categoryProduct]}>
    <Pressable accessibilityRole="button" accessibilityLabel={p.title + ', ' + formatPreviewPrice(p.price)}
      testID={'preview-store-product-' + p.id} onPress={onOpen} style={({pressed}) => [s.productMain, grid && s.gridMain, arrivals && s.arrivalProductMain, pressed && {opacity: .74}]}>
      <View style={[s.photo, grid && s.gridPhoto, category && s.categoryPhoto]}>
        <PreviewImage source={p.images[0]} style={{width: '100%', height: '100%'}}/>
        {p.isNew ? <View style={s.photoLabel}><Text style={s.photoLabelText}>NEW</Text></View> : null}
      </View>
      <View style={[s.productCopy, grid && s.gridCopy, arrivals && s.arrivalProductCopy]}>
        <Text numberOfLines={grid ? 1 : 2} style={s.productTitle}>{p.title}</Text>
        {!arrivals ? <Text numberOfLines={1} style={s.productSub}>{p.subtitle}</Text> : null}
        <View style={[s.priceArea, arrivals && s.arrivalPriceArea]}>
          <View style={s.priceLine}><Text style={s.price}>{formatPreviewPrice(p.price)}</Text>
            {!arrivals && p.originalPrice ? <Text numberOfLines={1} style={s.strike}>{formatPreviewPrice(p.originalPrice)}</Text> : null}
          </View>
          {!arrivals ? <Text numberOfLines={1} style={s.meta}>{item.sold.toLocaleString('en')} sample picks · {p.rating.toFixed(1)}</Text> : null}
        </View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={arrivals ? 'Choose options for ' + p.title : (saved ? 'Unsave ' : 'Save ') + p.title}
      accessibilityState={arrivals ? undefined : {selected: saved}} hitSlop={5} onPress={arrivals ? onOpen : onSave} style={s.productAction}>
      {arrivals ? <Feather name="shopping-cart" size={16} color={colors.accent}/> :
        <Svg width={16} height={16} viewBox="0 0 24 24" fill={saved ? colors.accent : 'none'}
          stroke={saved ? colors.accent : colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </Svg>}
    </Pressable>
  </View>;
}
function ProductGrid({items, arrivals = false, favorites, onOpen, onSave}: {
  items: readonly StoreItem[]; arrivals?: boolean; favorites: readonly string[];
  onOpen: (id: string) => void; onSave: (id: string) => void;
}) {
  return <View style={s.grid}>{items.map(item =>
    <ShopProduct key={item.product.id} item={item} grid arrivals={arrivals} saved={favorites.includes(item.product.id)}
      onOpen={() => onOpen(item.product.id)} onSave={() => onSave(item.product.id)}/>)}</View>;
}

/** Seller-scoped design scene. No source, network, persistence or production commerce calls. */
export function PreviewStorefrontScreen({sellerId, initialPane = 'catalog', active = true, favorites, following, cartCount, onBack, onProduct,
  onToggleFavorite, onToggleFollow, onCart, onMessage, onExitHome}: Props) {
  const insets = useSafeAreaInsets();
  const {fontScale} = useWindowDimensions();
  const calendarStripHeight = CALENDAR_STRIP_HEIGHT + Math.ceil(Math.max(0, fontScale - 1) * 42);
  const dockBottom = Math.max(insets.bottom, 8) + 6;
  const dockClearance = DOCK_HEIGHT + dockBottom + 8;
  const [anchor] = useState(() => new Date());
  const items = useMemo(() => buildStoreItems(selectPreviewProducts({sellerId}), sellerId, anchor), [sellerId, anchor]);
  const seller = items[0]?.product.sellerName ?? 'Shop';
  const [pane, setPane] = useState<Pane>(initialPane);
  const activePane = useRef<Pane>(initialPane);
  const [visited, setVisited] = useState<Pane[]>([initialPane]);
  const [sort, setSort] = useState<StoreSort>('recommended');
  const [filter, setFilter] = useState<StoreFilter>('all');
  const [grid, setGrid] = useState(false);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [compact, setCompact] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => storeDays(anchor)[0]);
  const [category, setCategory] = useState('');
  const [storeHeight, setStoreHeight] = useState(0);
  // Max viewport, independent of the animated identity height. Never resize
  // the last-section spacer during a category scroll.
  const categoryViewport = Math.max(0, storeHeight - insets.top - TOP_HEIGHT - INNER_TABS_HEIGHT);
  const [lastSectionHeight, setLastSectionHeight] = useState(0);
  const days = useMemo(() => storeDays(anchor), [anchor]);
  const catalog = useMemo(() => selectStoreItems(items, query, sort, filter, favorites, recent), [items, query, sort, filter, favorites, recent]);
  const sections = useMemo(() => groupStoreItems(selectStoreItems(items, query, 'recommended', 'all')), [items, query]);
  const dayProducts = useMemo(() => arrivalsOn(items, selectedDay), [items, selectedDay]);
  const catalogRef = useRef<ScrollView>(null);
  const categoryRef = useRef<ScrollView>(null);
  const homeRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const positions = useRef<Record<ScrollingPane, number>>({home: 0, catalog: 0, categories: 0});
  const collapse = useRef(new Animated.Value(0)).current;
  const chromeOffset = useRef(0);
  const categoryMotion = useRef<CategoryScrollMotion>({y: 0, chrome: 0, selected: ''});
  const categoryGeometry = useRef({viewport: 0, content: 0});
  const categoryLayoutQuery = useRef('');
  const categoryRail = useMemo(() => createCategoryRailController((y, animated) => {
    categoryRef.current?.scrollTo({y, animated});
  }), []);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {if (alive) setReducedMotion(value);}).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => {alive = false; subscription.remove(); categoryRail.interrupt();};
  }, [categoryRail]);
  const categoryNames = useMemo(() => sections.map(section => section.title), [sections]);
  const updateChrome = (y: number) => {
    const next = Math.min(IDENTITY_HEIGHT, Math.max(0, y));
    if (next === chromeOffset.current) return;
    chromeOffset.current = next;
    collapse.setValue(next);
    setCompact(next >= 42);
  };
  const releaseCategoryTarget = useCallback((actualY = categoryMotion.current.y, stopNative = false) => {
    categoryRail.interrupt(actualY, stopNative);
    const y = Math.max(0, actualY);
    const selected = categoryAtOffset(categoryNames, offsets.current, y);
    categoryMotion.current = {...categoryMotion.current, y, selected};
    positions.current.categories = y;
    setCategory(selected);
  }, [categoryNames, categoryRail]);
  useEffect(() => {
    if (!active && categoryRail.hasTarget()) releaseCategoryTarget(categoryMotion.current.y, true);
  }, [active, categoryRail, releaseCategoryTarget]);
  const flushCategoryTap = () => {
    if (!active || activePane.current !== 'categories' || categoryLayoutQuery.current !== query || !categoryRef.current) return;
    const {viewport, content} = categoryGeometry.current;
    categoryRail.flush(offsets.current, viewport, content, reducedMotion, Platform.OS === 'web');
  };
  const scrollToCategory = (title: string) => {
    if (!active || activePane.current !== 'categories' || !categoryNames.includes(title)) return;
    categoryRail.select(title);
    setCategory(title);
    categoryMotion.current = {...categoryMotion.current, selected: title};
    flushCategoryTap();
  };
  const choosePane = (value: Pane) => {
    if (activePane.current === value) {setNotice(''); return;}
    if (activePane.current === 'categories') releaseCategoryTarget(categoryMotion.current.y, true);
    activePane.current = value;
    setVisited(previous => previous.includes(value) ? previous : [...previous, value]);
    setPane(value);
    if (value === 'categories') {
      const y = positions.current.categories;
      const selected = categoryAtOffset(categoryNames, offsets.current, y);
      categoryMotion.current = {...categoryMotion.current, y, selected};
      setCategory(selected);
      updateChrome(categoryMotion.current.chrome);
    } else if (value === 'arrivals') {
      // The reference keeps the shop identity and date strip stationary on New.
      // Short/empty date lists must never drive the shared collapsing header.
      updateChrome(0);
    } else updateChrome(positions.current[value]);
    setNotice('');
  };
  const move = (key: ScrollingPane, event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!active) return;
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    if (key !== 'categories') {
      positions.current[key] = y;
      if (activePane.current === key) updateChrome(y);
      return;
    }
    if (activePane.current !== key) return;
    if (categoryRail.observe(y, Platform.OS === 'web')) {
      // Keep chrome and selection fixed while native scroll owns the motion.
      categoryMotion.current = {...categoryMotion.current, y};
      positions.current.categories = y;
      return;
    }
    positions.current.categories = y;
    const previous = categoryMotion.current;
    const next = categoryScrollStep(previous, y, categoryNames, offsets.current, null, IDENTITY_HEIGHT);
    categoryMotion.current = next;
    if (next.selected !== previous.selected) setCategory(next.selected);
    updateChrome(next.chrome);
  };
  const beginCategoryDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    // A physical drag takes ownership immediately, even mid-transition.
    if (active && activePane.current === 'categories') releaseCategoryTarget(y);
  };
  const resetCatalog = () => {
    positions.current.catalog = 0;
    catalogRef.current?.scrollTo({y: 0, animated: false});
    updateChrome(0);
  };
  const chooseSort = (value: StoreSort) => {setSort(value); resetCatalog();};
  const chooseFilter = (value: StoreFilter) => {setFilter(value); choosePane('catalog'); resetCatalog();};
  const search = (value: string) => {
    const trimmed = value.trim().slice(0, 120);
    setDraft(value.slice(0, 120)); setQuery(trimmed); setFilter('all');
    categoryRail.interrupt(0);
    if (trimmed !== query) {
      categoryLayoutQuery.current = trimmed;
      categoryGeometry.current = {viewport: 0, content: 0};
      offsets.current = {}; setLastSectionHeight(0);
    }
    categoryMotion.current = {y: 0, chrome: 0, selected: ''};
    setCategory(''); positions.current.categories = 0; categoryRef.current?.scrollTo({y: 0, animated: false});
    choosePane('catalog'); resetCatalog();
  };
  const openProduct = (id: string) => {
    if (!items.some(item => item.product.id === id)) return;
    setRecent(previous => [id, ...previous.filter(value => value !== id)]); onProduct(id);
  };
  const back = useCallback(() => {
    if (menu) {setMenu(false); return true;}
    return false;
  }, [menu]);
  usePreviewOverlayBack(back);
  const closeOrBack = () => {if (!back()) onBack();};
  const menuAction = (action: () => void) => {setMenu(false); action();};
  const showNotice = (value: string) => setNotice(value);
  // A changed date mounts a fresh native list at its natural zero offset.
  // Re-selecting the current date leaves its list and scroll position alone.
  const selectDay = (day: string) => setSelectedDay(previous => selectArrivalDay(previous, day, days));
  const renderPane = (key: Pane, child: React.ReactNode) => visited.includes(key) ?
    <View key={key} pointerEvents={pane === key ? 'auto' : 'none'} accessibilityElementsHidden={pane !== key || menu}
      importantForAccessibility={pane === key && !menu ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, {opacity: pane === key ? 1 : 0}]}>{child}</View> : null;
  const openMessage = () => {
    const item = items.find(value => value.product.id === recent[0]) ?? items[0];
    if (!item) {setNotice('No sample seller conversation available.'); return;}
    setNotice('');
    onMessage(item.product.id);
  };
  const follow = <Pressable accessibilityRole="button" accessibilityState={{selected: following}} accessibilityLabel={following ? 'Unfollow shop' : 'Follow shop'}
    onPress={onToggleFollow} testID="preview-store-follow" style={[s.follow, following && s.following]}><Text style={[s.followText, following && {color: colors.accent}]}>{following ? 'Following' : '+ Follow'}</Text></Pressable>;
  const empty = (title: string, message: string) => <PreviewEmpty title={title} message={message} actionLabel="View all products"
    onAction={() => {search(''); chooseFilter('all');}}/>;
  const tile = (item: StoreItem, inCategory = false) => <ShopProduct key={item.product.id} item={item} category={inCategory}
    saved={favorites.includes(item.product.id)} onOpen={() => openProduct(item.product.id)} onSave={() => onToggleFavorite(item.product.id)}/>;
  const menuItems: {name: IconName; label: string; action: () => void}[] = [
    {name: 'message-circle', label: 'Messages', action: openMessage},
    {name: 'home', label: 'Wantiss Home', action: onExitHome},
    {name: 'share-2', label: 'Share', action: () => showNotice('Share preview: ' + seller + '. No public shop link is generated.')},
    {name: 'heart', label: 'Saved', action: () => chooseFilter('saved')},
    {name: 'shopping-cart', label: 'Cart' + (cartCount ? ' (' + cartCount + ')' : ''), action: onCart},
    {name: 'clock', label: 'Recent', action: () => chooseFilter('recent')},
    {name: 'user-check', label: following ? 'Unfollow' : 'Follow', action: onToggleFollow},
    {name: 'help-circle', label: 'Help', action: () => showNotice('This is a sample storefront. Use Message to contact this shop in the design preview.')},
    {name: 'edit-3', label: 'Feedback', action: () => showNotice('Feedback is a design placeholder. Nothing is submitted.')},
    {name: 'flag', label: 'Report', action: () => showNotice('Report is a design placeholder. Nothing is submitted.')},
  ];
  return <View style={[s.screen, {paddingTop: insets.top}]} testID="preview-storefront-screen"
    onLayout={event => setStoreHeight(event.nativeEvent.layout.height)}>
    <View style={s.top}>
      <ShopIcon name="chevron-left" label="Back" onPress={closeOrBack} testID="preview-store-back"/>
      {compact ? <ShopMark compact name={seller}/> : null}
      <View style={s.search}>
        <TextInput accessibilityLabel="Search this shop" testID="preview-store-search" value={draft} onChangeText={setDraft}
          onSubmitEditing={() => search(draft)} placeholder={seller + ' finds'} placeholderTextColor={colors.muted}
          returnKeyType="search" maxLength={120} style={s.searchInput}/>
        {draft ? <Pressable accessibilityRole="button" accessibilityLabel="Clear shop search" onPress={() => search('')} style={s.searchControl}><Feather name="x" size={14} color={colors.muted}/></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Submit shop search" onPress={() => search(draft)} style={s.searchControl}><Feather name="search" size={18} color={colors.ink}/></Pressable>
      </View>
      {compact ? follow : null}
      <ShopIcon name="more-horizontal" label="Shop menu" onPress={() => setMenu(true)} testID="preview-store-menu"/>
    </View>
    <Animated.View style={[s.identityClip, {height: collapse.interpolate({inputRange: [0, IDENTITY_HEIGHT], outputRange: [IDENTITY_HEIGHT, 0], extrapolate: 'clamp'}),
      opacity: collapse.interpolate({inputRange: [0, IDENTITY_HEIGHT], outputRange: [1, 0], extrapolate: 'clamp'})}]}
      pointerEvents={compact ? 'none' : 'auto'} accessibilityElementsHidden={compact} importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}>
      <View style={s.identity}>
        <ShopMark name={seller}/>
        <View style={s.flex}><View style={s.nameLine}><Text numberOfLines={1} style={s.sellerName}>{seller}</Text><Text style={s.shopBadge}>SHOP</Text></View>
          <View style={s.ratingLine}><Feather name="star" size={11} color={colors.accent}/><Text style={s.rating}>{items.length ? (items.reduce((sum, item) => sum + item.product.rating, 0) / items.length).toFixed(1) : '—'}</Text><Text style={s.meta}>Sample shop · Design preview</Text></View>
        </View>{!compact ? follow : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.trust} contentContainerStyle={s.trustContent}>
        {['Sample merchant', items.length + ' sample finds', 'Shop recommendations', 'Delivery preview'].map((label, i) =>
          <View key={label} style={s.trustLabel}><Feather name={i === 0 ? 'shield' : i === 1 ? 'shopping-bag' : i === 2 ? 'star' : 'truck'} size={11} color={i === 0 ? colors.gold : colors.accent}/><Text style={s.trustText}>{label}</Text></View>)}
      </ScrollView>
    </Animated.View>
    {(pane === 'catalog' || pane === 'categories') ? <View style={s.innerTabs}>
      {([{key: 'catalog', label: 'Products'}, {key: 'categories', label: 'Categories'}] as const).map(tab =>
        <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{selected: pane === tab.key}} testID={'preview-store-tab-' + tab.key}
          onPress={() => choosePane(tab.key)} style={[s.innerTab, pane === tab.key && s.innerTabActive]}><Text style={[s.innerTabText, pane === tab.key && s.selectedText]}>{tab.label}</Text></Pressable>)}
    </View> : null}
    {pane === 'catalog' ? <>
      <View style={s.sortBar}>
        {([{key: 'recommended', label: 'Recommended'}, {key: 'sales', label: 'Sales'}, {key: 'newest', label: 'Newest'}] as const).map(option =>
          <Pressable key={option.key} testID={'preview-store-sort-' + option.key} accessibilityRole="button" accessibilityState={{selected: sort === option.key}}
            onPress={() => chooseSort(option.key)} style={s.sortButton}><Text style={[s.sortText, sort === option.key && s.selectedText]}>{option.label}</Text></Pressable>)}
        <Pressable testID="preview-store-sort-price" accessibilityRole="button" accessibilityLabel={'Price sort, ' + (sort === 'priceLow' ? 'low to high' : sort === 'priceHigh' ? 'high to low' : 'not selected')}
          onPress={() => chooseSort(sort === 'priceLow' ? 'priceHigh' : 'priceLow')} style={s.sortButton}>
          <Text style={[s.sortText, sort.startsWith('price') && s.selectedText]}>Price</Text><Feather name={sort === 'priceHigh' ? 'arrow-down' : 'arrow-up'} size={12} color={sort.startsWith('price') ? colors.accent : colors.muted}/>
        </Pressable>
        <View style={s.flex}/><ShopIcon name={grid ? 'list' : 'grid'} label={grid ? 'List layout' : 'Grid layout'} testID="preview-store-layout" onPress={() => setGrid(value => !value)}/>
      </View>
      {!compact || filter !== 'all' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={s.filtersContent}>
        {FILTERS.map(option => <Pressable key={option.key} accessibilityRole="button" accessibilityState={{selected: filter === option.key}}
          onPress={() => chooseFilter(option.key)} style={[s.filter, filter === option.key && s.filterActive]}><Text style={[s.filterText, filter === option.key && s.selectedText]}>{option.label}</Text></Pressable>)}
      </ScrollView> : null}
    </> : null}
    {notice ? <View style={s.noticeRow}><Text accessibilityLiveRegion="polite" style={[s.notice, s.flex]}>{notice}</Text><ShopIcon name="x" label="Dismiss notice" onPress={() => setNotice('')}/></View> : null}
    <View style={s.body}>
      {renderPane('catalog', <ScrollView ref={catalogRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        testID="preview-store-catalog" onScroll={event => move('catalog', event)} scrollEventThrottle={16} contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]}>
        {catalog.length ? grid ? <ProductGrid items={catalog} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/> : catalog.map(item => tile(item)) :
          empty('No matching finds', 'Try another search or clear the shop filter.')}
      </ScrollView>)}
      {renderPane('categories', <View style={s.categoryBody} testID="preview-store-categories">
        <ScrollView style={s.rail} showsVerticalScrollIndicator={false} contentContainerStyle={[s.railContent, {paddingBottom: dockClearance}]}>
          {sections.map(section => {const selected = (category || sections[0]?.title) === section.title; return <Pressable key={section.title}
            testID={'preview-store-category-' + section.title} accessibilityRole="button" accessibilityState={{selected}}
            onPress={() => scrollToCategory(section.title)}
            style={[s.railItem, selected && s.railActive]}><Text style={[s.railText, selected && s.selectedText]}>{section.title}</Text></Pressable>;})}
        </ScrollView>
        <ScrollView key={'store-category-list-' + query} ref={categoryRef} style={s.flex}
          testID="preview-store-category-products"
          showsVerticalScrollIndicator={false} onScroll={event => move('categories', event)} scrollEventThrottle={16}
          onScrollBeginDrag={beginCategoryDrag} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
          keyboardShouldPersistTaps="handled" removeClippedSubviews={false}
          onLayout={event => {
            if (categoryLayoutQuery.current !== query) return;
            categoryGeometry.current.viewport = event.nativeEvent.layout.height;
            flushCategoryTap();
          }}
          onContentSizeChange={(_width, height) => {
            if (categoryLayoutQuery.current !== query) return;
            categoryGeometry.current.content = height;
            flushCategoryTap();
          }}
          contentContainerStyle={{paddingHorizontal: 6, paddingBottom: Math.max(dockClearance, categoryViewport - lastSectionHeight)}}>
          {sections.length ? <View collapsable={false}>
            {sections.map((section, index) => <View key={section.title} collapsable={false} onLayout={event => {
              if (categoryLayoutQuery.current !== query) return;
              offsets.current[section.title] = event.nativeEvent.layout.y;
              if (index === sections.length - 1) setLastSectionHeight(event.nativeEvent.layout.height);
              flushCategoryTap();
            }}>
              <View style={s.sectionTitle}><Text style={s.sectionText}>{section.title}</Text><Text style={s.meta}>{section.items.length}</Text></View>
              {section.items.map(item => tile(item, true))}
            </View>)}
          </View> : empty('No categories found', 'Clear the search to see this shop’s collections.')}
        </ScrollView>
      </View>)}
      {renderPane('arrivals', <View style={s.flex} testID="preview-store-arrivals-pane">
        <View style={s.calendar}>
          <Text style={s.calendarTitle}>New arrivals calendar</Text>
          <ScrollView horizontal style={[s.calendarStrip, {height: calendarStripHeight}]}
            testID="preview-store-arrival-calendar" showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled" alwaysBounceHorizontal={false}
            contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
            contentContainerStyle={s.days}>
            {days.map(day => <Pressable key={day} testID={'preview-store-date-' + day} accessibilityRole="button" accessibilityLabel={dayLabel(day)} accessibilityState={{selected: selectedDay === day}}
              onPress={() => selectDay(day)} style={[s.day, selectedDay === day && s.dayActive]}>
              <Text style={[s.daySmall, selectedDay === day && s.selectedText]}>{arrivalsOn(items, day).length ? 'New' : '—'}</Text><Text style={[s.dayText, selectedDay === day && s.selectedText]}>{dayLabel(day)}</Text>
            </Pressable>)}
          </ScrollView>
        </View>
        <ScrollView key={'store-arrivals-' + selectedDay} style={s.flex} testID="preview-store-arrivals"
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
          alwaysBounceVertical={false} overScrollMode="never" removeClippedSubviews={false}
          contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]}>
          <Text style={s.arrivalDate}>{dayLabel(selectedDay)}</Text>
          {dayProducts.length ? <ProductGrid items={dayProducts} arrivals favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/> :
            <PreviewEmpty title="No new finds on this date" message="Choose another day to explore this sample shop’s releases." actionLabel="See latest arrivals" onAction={() => selectDay(days[0])}/>}
        </ScrollView>
      </View>)}
      {renderPane('home', <ScrollView ref={homeRef} showsVerticalScrollIndicator={false} onScroll={event => move('home', event)} scrollEventThrottle={16}
        contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]} testID="preview-store-home">
        {items[0] ? <Pressable accessibilityRole="button" onPress={() => choosePane('catalog')} style={s.homeHero}>
          <PreviewImage source={items[0].product.images[0]} style={s.homeHeroImage}/><View style={s.homeHeroCopy}>
            <Text style={s.homeTitle}>{seller}</Text><Text style={s.meta}>Explore our sample collection</Text><Text style={s.selectedText}>Shop all →</Text></View>
        </Pressable> : null}
        <View style={s.sectionTitle}><Text style={s.calendarTitle}>Shop picks</Text><Pressable onPress={() => choosePane('catalog')} accessibilityRole="button"><Text style={s.selectedText}>View all</Text></Pressable></View>
        <ProductGrid items={items} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/>
      </ScrollView>)}
      {(pane === 'catalog' || pane === 'categories') && compact ? <Pressable accessibilityRole="button" accessibilityLabel="Open preview cart" testID="preview-store-floating-cart"
        onPress={onCart} style={[s.floatingCart, {bottom: dockClearance}]}><Feather name="shopping-cart" color="#fff" size={19}/>{cartCount ? <Text style={s.cartCount}>{Math.min(cartCount, 99)}</Text> : null}</Pressable> : null}
    </View>
    <View pointerEvents="box-none" style={[s.dock, {bottom: dockBottom}]} accessibilityElementsHidden={menu}
      importantForAccessibility={menu ? 'no-hide-descendants' : 'auto'}>
      <Pressable accessibilityRole="tab" accessibilityLabel="Shop home" accessibilityState={{selected: pane === 'home'}}
        testID="preview-store-dock-home" onPress={() => choosePane('home')}
        style={({pressed}) => [s.dockSurface, s.dockHome, pane === 'home' && s.dockHomeSelected, pressed && s.dockPressed]}>
        <StoreHomeIcon color={pane === 'home' ? colors.accent : colors.ink}/>
      </Pressable>
      <View style={[s.dockSurface, s.dockGroup]} testID="preview-store-dock-group">
        {DOCK.map((tab, index) => {
          const selected = tab.key === 'catalog' ? pane === 'catalog' || pane === 'categories' : tab.key === pane;
          return <React.Fragment key={tab.key}>
            {index > 0 ? <View pointerEvents="none" style={s.dockDivider}/> : null}
            <Pressable accessibilityRole={tab.key === 'message' ? 'button' : 'tab'}
              accessibilityState={tab.key === 'message' ? undefined : {selected}}
              accessibilityLabel={tab.key === 'message' ? 'Message this shop' : tab.label}
              testID={'preview-store-dock-' + tab.key}
              onPress={() => tab.key === 'message' ? openMessage() : choosePane(tab.key)}
              style={({pressed}) => [s.dockItem, pressed && s.dockPressed]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8}
                style={[s.dockText, selected && s.selectedText]}>{tab.label}</Text>
            </Pressable>
          </React.Fragment>;
        })}
      </View>
    </View>
    {menu ? <View style={s.overlay} accessibilityViewIsModal testID="preview-store-menu-sheet">
      <Pressable accessibilityRole="button" accessibilityLabel="Close shop menu" onPress={() => setMenu(false)} style={s.scrim}/>
      <View style={[s.sheet, {paddingBottom: Math.max(insets.bottom, 12)}]}>
        <View style={s.sheetHandle}/>
        <View style={s.menuGrid}>{menuItems.map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => menuAction(item.action)} style={s.menuItem}>
          <View style={s.menuIcon}><Feather name={item.name} size={20} color={colors.ink}/></View><Text numberOfLines={2} style={s.menuText}>{item.label}</Text>
        </Pressable>)}</View>
        <Pressable accessibilityRole="button" onPress={() => setMenu(false)} style={s.cancel}><Text style={s.cancelText}>Cancel</Text></Pressable>
      </View>
    </View> : null}
  </View>;
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background}, flex: {flex: 1, minWidth: 0},
  top: {height: TOP_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3, gap: 3, backgroundColor: '#FFF8FC'},
  iconButton: {width: 36, minHeight: 40, alignItems: 'center', justifyContent: 'center'},
  search: {flex: 1, minWidth: 0, height: 32, borderRadius: 18, backgroundColor: colors.soft, flexDirection: 'row', alignItems: 'center', paddingLeft: 11},
  searchInput: {flex: 1, minWidth: 0, padding: 0, color: colors.ink, fontSize: 12, height: 32},
  searchControl: {width: 31, height: 32, alignItems: 'center', justifyContent: 'center'},
  mark: {height: 39, width: 39, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  smallMark: {height: 25, width: 25, borderRadius: 5},
  markText: {color: '#fff', fontSize: 14, fontWeight: '600'},
  identityClip: {overflow: 'hidden', backgroundColor: '#FFF8FC'},
  identity: {height: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10},
  nameLine: {flexDirection: 'row', alignItems: 'center', gap: 4},
  sellerName: {fontSize: 14, fontWeight: '600', color: colors.ink, flexShrink: 1},
  shopBadge: {fontSize: 8, fontWeight: '600', color: colors.accent, backgroundColor: colors.blush, paddingHorizontal: 3, paddingVertical: 2, borderRadius: 3},
  ratingLine: {flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2},
  rating: {fontSize: 11, color: colors.accent, fontWeight: '500'},
  follow: {minHeight: 27, paddingHorizontal: 10, borderRadius: 4, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center'},
  following: {backgroundColor: colors.blush, borderWidth: .5, borderColor: colors.accent},
  followText: {fontSize: 11, fontWeight: '600', color: '#fff'},
  trust: {height: 29, flexGrow: 0}, trustContent: {paddingHorizontal: 10, alignItems: 'center', gap: 6},
  trustLabel: {flexDirection: 'row', gap: 3, alignItems: 'center', backgroundColor: colors.soft, paddingHorizontal: 5, paddingVertical: 4, borderRadius: 3},
  trustText: {fontSize: 9, color: colors.muted},
  innerTabs: {flexDirection: 'row', height: INNER_TABS_HEIGHT, borderBottomWidth: .5, borderColor: colors.line, backgroundColor: colors.surface},
  innerTab: {flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginHorizontal: 8},
  innerTabActive: {borderBottomColor: colors.ink}, innerTabText: {fontSize: 13, color: colors.ink, fontWeight: '500'},
  selectedText: {color: colors.accent, fontWeight: '600'},
  sortBar: {height: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 1, backgroundColor: colors.surface},
  sortButton: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 36, paddingHorizontal: 7, gap: 2},
  sortText: {color: colors.muted, fontSize: 11, fontWeight: '500'},
  filters: {maxHeight: 30, flexGrow: 0, backgroundColor: colors.surface},
  filtersContent: {paddingHorizontal: 9, alignItems: 'center', gap: 6},
  filter: {height: 25, borderRadius: 4, backgroundColor: colors.soft, justifyContent: 'center', paddingHorizontal: 11},
  filterActive: {backgroundColor: colors.blush}, filterText: {fontSize: 10, color: colors.muted},
  body: {flex: 1, overflow: 'hidden', backgroundColor: colors.surface},
  catalogContent: {paddingHorizontal: 9, paddingBottom: 12, paddingTop: 5},
  product: {position: 'relative', marginBottom: 7, minWidth: 0},
  productMain: {flexDirection: 'row', gap: 8, minHeight: 126},
  photo: {width: '39%', aspectRatio: 1, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.soft},
  photoLabel: {position: 'absolute', left: 4, top: 4, borderRadius: 3, backgroundColor: colors.accent, paddingHorizontal: 4, paddingVertical: 2},
  photoLabelText: {color: '#fff', fontSize: 8, fontWeight: '600'},
  productCopy: {flex: 1, minWidth: 0, paddingTop: 3, paddingBottom: 7},
  productTitle: {fontSize: 12, lineHeight: 16, color: colors.ink, fontWeight: '500'},
  productSub: {fontSize: 10, color: colors.muted, lineHeight: 14, marginTop: 4},
  priceArea: {marginTop: 'auto', paddingRight: 23, gap: 2},
  priceLine: {flexDirection: 'row', alignItems: 'baseline', gap: 4},
  price: {fontSize: 17, lineHeight: 22, fontWeight: '600', color: colors.accent},
  strike: {fontSize: 9, color: colors.muted, textDecorationLine: 'line-through', flexShrink: 1},
  meta: {fontSize: 10, color: colors.muted, flexShrink: 1},
  productAction: {position: 'absolute', right: 1, bottom: 4, width: 27, height: 30, alignItems: 'center', justifyContent: 'center'},
  grid: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  gridProduct: {width: '49%', marginBottom: 8}, gridMain: {flexDirection: 'column', gap: 3},
  gridPhoto: {width: '100%'}, gridCopy: {paddingTop: 2, paddingBottom: 5, gap: 4},
  arrivalProductMain: {minHeight: 0},
  arrivalProductCopy: {flex: 0, flexGrow: 0, flexShrink: 0},
  arrivalPriceArea: {marginTop: 0},
  categoryBody: {flex: 1, flexDirection: 'row'},
  rail: {width: '23%', flexGrow: 0, flexShrink: 0, backgroundColor: colors.soft}, railContent: {paddingBottom: 10},
  railItem: {minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', borderLeftWidth: 2, borderLeftColor: 'transparent'},
  railActive: {backgroundColor: colors.surface, borderLeftColor: colors.accent}, railText: {fontSize: 11, color: colors.muted, lineHeight: 15},
  sectionTitle: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, gap: 6},
  sectionText: {color: colors.ink, fontWeight: '500', fontSize: 12},
  categoryProduct: {marginBottom: 6}, categoryPhoto: {width: '43%'},
  calendar: {flexShrink: 0, paddingHorizontal: 9, paddingTop: 7, borderBottomWidth: .5, borderColor: colors.line},
  calendarStrip: {flexGrow: 0, flexShrink: 0},
  calendarTitle: {fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: '600'},
  days: {gap: 5, paddingVertical: 5}, day: {minWidth: 48, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent'},
  dayActive: {borderBottomColor: colors.ink}, daySmall: {fontSize: 9, color: colors.muted}, dayText: {fontSize: 11, color: colors.ink, marginTop: 3},
  arrivalDate: {fontSize: 12, fontWeight: '600', color: colors.ink, paddingVertical: 7},
  homeHero: {flexDirection: 'row', alignItems: 'center', backgroundColor: colors.blush, borderRadius: 8, overflow: 'hidden', marginBottom: 7},
  homeHeroImage: {width: '48%', aspectRatio: 1.15}, homeHeroCopy: {flex: 1, padding: 12, gap: 7},
  homeTitle: {fontSize: 18, fontWeight: '600', color: colors.ink},
  floatingCart: {position: 'absolute', right: 9, bottom: 10, width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  cartCount: {position: 'absolute', top: 1, right: 1, fontSize: 8, color: colors.accent, backgroundColor: '#fff', borderRadius: 6, paddingHorizontal: 3},
  dock: {position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 2},
  dockSurface: {height: DOCK_HEIGHT, backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: DOCK_HEIGHT / 2,
    borderWidth: .5, borderColor: '#E8CFE0', elevation: 2, shadowColor: '#000', shadowOpacity: .10,
    shadowRadius: 5, shadowOffset: {width: 0, height: 2}},
  dockHome: {width: DOCK_HEIGHT, alignItems: 'center', justifyContent: 'center'},
  dockHomeSelected: {borderColor: colors.accent, backgroundColor: 'rgba(255,248,252,0.88)'},
  dockGroup: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5},
  dockItem: {flex: 1, minWidth: 0, height: DOCK_HEIGHT - 2, paddingHorizontal: 2, justifyContent: 'center', alignItems: 'center'},
  dockDivider: {width: .5, height: 19, backgroundColor: '#E8CFE0'},
  dockText: {fontSize: 13, color: colors.ink, fontWeight: '500'},
  dockPressed: {opacity: .65},
  noticeRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: colors.blush, paddingLeft: 10},
  notice: {fontSize: 11, lineHeight: 16, color: colors.muted, padding: 8},
  overlay: {...StyleSheet.absoluteFill, zIndex: 5, justifyContent: 'flex-end'}, scrim: {...StyleSheet.absoluteFill, backgroundColor: '#00000066'},
  sheet: {borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: '#F7F1F5', paddingHorizontal: 10, paddingTop: 9},
  sheetHandle: {width: 32, height: 3, borderRadius: 2, backgroundColor: '#D4C8D2', alignSelf: 'center', marginBottom: 10},
  menuGrid: {flexDirection: 'row', flexWrap: 'wrap'}, menuItem: {width: '20%', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 2},
  menuIcon: {width: 39, height: 39, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center'},
  menuText: {fontSize: 10, color: colors.muted, textAlign: 'center', minHeight: 26},
  cancel: {borderRadius: 20, minHeight: 40, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginTop: 5},
  cancelText: {fontSize: 13, color: colors.ink, fontWeight: '600'},
});
