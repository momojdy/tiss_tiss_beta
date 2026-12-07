import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, PreviewEmpty, PreviewImage } from './PreviewPrimitives';
import { selectPreviewProducts } from './previewCatalog';
import { formatPreviewPrice } from './previewTypes';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import { arrivalsOn, buildStoreItems, categoryAtOffset, groupStoreItems, selectStoreItems, storeDays,
  type StoreFilter, type StoreItem, type StoreSort } from './previewStorefrontModel';

type Props = {
  sellerId: string; favorites: readonly string[]; following: boolean; cartCount: number;
  onBack: () => void; onProduct: (id: string) => void; onToggleFavorite: (id: string) => void;
  onToggleFollow: () => void; onCart: () => void; onMessage: (id: string) => void; onExitHome: () => void;
};
type Pane = 'home' | 'catalog' | 'categories' | 'arrivals';
type IconName = keyof typeof Feather.glyphMap;
const DOCK: readonly { key: Pane | 'guide'; label: string }[] = [
  {key: 'home', label: 'Home'}, {key: 'catalog', label: 'Products'}, {key: 'guide', label: 'Guide'}, {key: 'arrivals', label: 'New'},
];
const FILTERS: readonly { key: StoreFilter; label: string }[] = [
  {key: 'all', label: 'All finds'}, {key: 'deals', label: 'Special offers'}, {key: 'new', label: 'New arrivals'},
  {key: 'popular', label: 'Popular'}, {key: 'saved', label: 'Saved'}, {key: 'recent', label: 'Recently viewed'},
];
const IDENTITY_HEIGHT = 77;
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
      testID={'preview-store-product-' + p.id} onPress={onOpen} style={({pressed}) => [s.productMain, grid && s.gridMain, pressed && {opacity: .74}]}>
      <View style={[s.photo, grid && s.gridPhoto, category && s.categoryPhoto]}>
        <PreviewImage source={p.images[0]} style={{width: '100%', height: '100%'}}/>
        {p.isNew ? <View style={s.photoLabel}><Text style={s.photoLabelText}>NEW</Text></View> : null}
      </View>
      <View style={[s.productCopy, grid && s.gridCopy]}>
        <Text numberOfLines={grid ? 1 : 2} style={s.productTitle}>{p.title}</Text>
        {!arrivals ? <Text numberOfLines={1} style={s.productSub}>{p.subtitle}</Text> : null}
        <View style={s.priceArea}>
          <View style={s.priceLine}><Text style={s.price}>{formatPreviewPrice(p.price)}</Text>
            {!arrivals && p.originalPrice ? <Text numberOfLines={1} style={s.strike}>{formatPreviewPrice(p.originalPrice)}</Text> : null}
          </View>
          {!arrivals ? <Text numberOfLines={1} style={s.meta}>{item.sold.toLocaleString('en')} sample picks · {p.rating.toFixed(1)}</Text> : null}
        </View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={arrivals ? 'Choose options for ' + p.title : (saved ? 'Unsave ' : 'Save ') + p.title}
      accessibilityState={arrivals ? undefined : {selected: saved}} hitSlop={5} onPress={arrivals ? onOpen : onSave} style={s.productAction}>
      <Feather name={arrivals ? 'shopping-cart' : 'heart'} size={16} color={arrivals || saved ? colors.accent : colors.muted}/>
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

function StoreGuide({seller, items, onBack, onProduct}: {
  seller: string; items: readonly StoreItem[]; onBack: () => void; onProduct: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<{question: string; answer: string; ids: string[]}[]>([]);
  const [notice, setNotice] = useState('');
  const scroll = useRef<ScrollView>(null);
  const send = (value: string) => {
    const question = value.trim().slice(0, 180);
    if (!question) return;
    const matches = selectStoreItems(items, question, 'recommended', 'all');
    const affordable = /price|budget|afford|cheap|less|under/i.test(question);
    const results = matches.length ? matches.slice(0, 3) : selectStoreItems(items, '', affordable ? 'priceLow' : 'recommended', 'all').slice(0, 2);
    setMessages(previous => [...previous, {question, ids: results.map(item => item.product.id),
      answer: results.length ? 'Here are a few sample finds from this shop to explore. Open a product to compare its details and options.' : 'This sample shop has no matching products yet.'}]);
    setDraft(''); setNotice('');
  };
  return <KeyboardAvoidingView style={[s.guide, {paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 8)}]}
    behavior={Platform.OS === 'ios' ? 'padding' : undefined} accessibilityViewIsModal testID="preview-store-guide">
    <View style={s.guideHeader}>
      <ShopIcon name="chevron-left" label="Back to shop" onPress={onBack}/>
      <ShopMark name={seller}/>
      <View style={s.flex}><Text style={s.sellerName} numberOfLines={1}>{seller}</Text><Text style={s.guideSub}>Shopping guide · Design preview</Text></View>
      <ShopIcon name="info" label="About this guide" onPress={() => setNotice('Sample responses only. No AI service, messages, or microphone access are connected.')}/>
    </View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" style={s.flex} contentContainerStyle={s.guideContent}
      onContentSizeChange={() => {if (messages.length) scroll.current?.scrollToEnd({animated: true});}}>
      <Text style={s.guideIntro}>Hi! I’m your shopping guide for {seller}. I can help you explore this shop’s sample products, compare prices and find something you like.</Text>
      <Text style={s.meta}>Illustrative responses · No live AI</Text>
      {['What are your popular finds?', 'Show me affordable options', 'Help me compare products'].map(question =>
        <Pressable key={question} accessibilityRole="button" onPress={() => send(question)} style={s.guideSuggestion}>
          <Text style={s.guideSuggestionText}>{question}</Text><Feather name="arrow-right" size={12} color={colors.muted}/>
        </Pressable>)}
      {messages.map((message, index) => <View key={index} style={s.messageGroup}>
        <Text style={s.question}>{message.question}</Text><Text style={s.guideIntro}>{message.answer}</Text>
        {message.ids.map(id => {
          const item = items.find(value => value.product.id === id);
          return item ? <Pressable key={id} accessibilityRole="button" onPress={() => onProduct(id)} style={s.guideItem}>
            <PreviewImage source={item.product.images[0]} style={s.guidePhoto}/>
            <View style={s.flex}><Text numberOfLines={2} style={s.productTitle}>{item.product.title}</Text><Text style={s.price}>{formatPreviewPrice(item.product.price)}</Text></View>
            <Feather name="chevron-right" size={16} color={colors.muted}/>
          </Pressable> : null;
        })}
      </View>)}
    </ScrollView>
    {notice ? <Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text> : null}
    <View style={s.guideShortcuts}>
      <Pressable style={s.guideChip} onPress={() => send('Show products')} accessibilityRole="button"><Feather name="shopping-bag" size={13} color={colors.ink}/><Text style={s.guideChipText}>Shop products</Text></Pressable>
      <Pressable style={s.guideChip} onPress={() => send('Compare products')} accessibilityRole="button"><Feather name="layers" size={13} color={colors.ink}/><Text style={s.guideChipText}>Compare</Text></Pressable>
    </View>
    <View style={s.composer}>
      <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={() => send(draft)} returnKeyType="send" maxLength={180}
        accessibilityLabel="Ask the sample shopping guide" placeholder="Ask about this shop…" placeholderTextColor={colors.muted} style={s.composerInput}/>
      <ShopIcon name="mic" label="Voice input preview" onPress={() => setNotice('Voice input is a design placeholder; type your question to try the guide.')}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Send question" disabled={!draft.trim()} onPress={() => send(draft)}
        style={[s.send, !draft.trim() && {opacity: .45}]}><Feather name="arrow-up" size={20} color="#fff"/></Pressable>
    </View>
  </KeyboardAvoidingView>;
}

/** Seller-scoped design scene. No source, network, persistence or production commerce calls. */
export function PreviewStorefrontScreen({sellerId, favorites, following, cartCount, onBack, onProduct,
  onToggleFavorite, onToggleFollow, onCart, onMessage, onExitHome}: Props) {
  const insets = useSafeAreaInsets();
  const [anchor] = useState(() => new Date());
  const items = useMemo(() => buildStoreItems(selectPreviewProducts({sellerId}), sellerId, anchor), [sellerId, anchor]);
  const seller = items[0]?.product.sellerName ?? 'Shop';
  const [pane, setPane] = useState<Pane>('catalog');
  const [visited, setVisited] = useState<Pane[]>(['catalog']);
  const [sort, setSort] = useState<StoreSort>('recommended');
  const [filter, setFilter] = useState<StoreFilter>('all');
  const [grid, setGrid] = useState(false);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [guide, setGuide] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [compact, setCompact] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => storeDays(anchor)[0]);
  const [category, setCategory] = useState('');
  const [categoryViewport, setCategoryViewport] = useState(0);
  const [lastSectionHeight, setLastSectionHeight] = useState(0);
  const days = useMemo(() => storeDays(anchor), [anchor]);
  const catalog = useMemo(() => selectStoreItems(items, query, sort, filter, favorites, recent), [items, query, sort, filter, favorites, recent]);
  const sections = useMemo(() => groupStoreItems(selectStoreItems(items, query, 'recommended', 'all')), [items, query]);
  const dayProducts = useMemo(() => arrivalsOn(items, selectedDay), [items, selectedDay]);
  const catalogRef = useRef<ScrollView>(null);
  const categoryRef = useRef<ScrollView>(null);
  const arrivalRef = useRef<ScrollView>(null);
  const homeRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const positions = useRef<Record<Pane, number>>({home: 0, catalog: 0, categories: 0, arrivals: 0});
  const collapse = useRef(new Animated.Value(0)).current;
  const updateChrome = (y: number) => {
    collapse.setValue(Math.min(IDENTITY_HEIGHT, Math.max(0, y)));
    setCompact(y >= 42);
  };
  const choosePane = (value: Pane) => {
    setVisited(previous => previous.includes(value) ? previous : [...previous, value]);
    setPane(value); updateChrome(positions.current[value]); setNotice('');
  };
  const move = (key: Pane, event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    positions.current[key] = y;
    if (pane !== key) return;
    updateChrome(y);
    if (key === 'categories') setCategory(categoryAtOffset(sections.map(section => section.title), offsets.current, y));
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
    offsets.current = {}; setCategory(''); positions.current.categories = 0; categoryRef.current?.scrollTo({y: 0, animated: false});
    choosePane('catalog'); resetCatalog();
  };
  const openProduct = (id: string) => {
    if (!items.some(item => item.product.id === id)) return;
    setRecent(previous => [id, ...previous.filter(value => value !== id)]); onProduct(id);
  };
  const back = useCallback(() => {
    if (menu) {setMenu(false); return true;}
    if (guide) {setGuide(false); return true;}
    return false;
  }, [menu, guide]);
  usePreviewOverlayBack(back);
  const closeOrBack = () => {if (!back()) onBack();};
  const menuAction = (action: () => void) => {setMenu(false); action();};
  const showNotice = (value: string) => setNotice(value);
  const selectDay = (day: string) => {setSelectedDay(day); positions.current.arrivals = 0; arrivalRef.current?.scrollTo({y: 0, animated: false}); updateChrome(0);};
  const renderPane = (key: Pane, child: React.ReactNode) => visited.includes(key) ?
    <View key={key} pointerEvents={pane === key ? 'auto' : 'none'} accessibilityElementsHidden={pane !== key || guide || menu}
      importantForAccessibility={pane === key && !guide && !menu ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, {opacity: pane === key ? 1 : 0}]}>{child}</View> : null;
  const openGuide = () => {setNotice(''); setGuide(true);};
  const follow = <Pressable accessibilityRole="button" accessibilityState={{selected: following}} accessibilityLabel={following ? 'Unfollow shop' : 'Follow shop'}
    onPress={onToggleFollow} testID="preview-store-follow" style={[s.follow, following && s.following]}><Text style={[s.followText, following && {color: colors.accent}]}>{following ? 'Following' : '+ Follow'}</Text></Pressable>;
  const empty = (title: string, message: string) => <PreviewEmpty title={title} message={message} actionLabel="View all products"
    onAction={() => {search(''); chooseFilter('all');}}/>;
  const tile = (item: StoreItem, inCategory = false) => <ShopProduct key={item.product.id} item={item} category={inCategory}
    saved={favorites.includes(item.product.id)} onOpen={() => openProduct(item.product.id)} onSave={() => onToggleFavorite(item.product.id)}/>;
  const menuItems: {name: IconName; label: string; action: () => void}[] = [
    {name: 'message-circle', label: 'Messages', action: () => items[0] ? onMessage(items[0].product.id) : showNotice('No sample seller conversation available.')},
    {name: 'home', label: 'Wantiss Home', action: onExitHome},
    {name: 'share-2', label: 'Share', action: () => showNotice('Share preview: ' + seller + '. No public shop link is generated.')},
    {name: 'heart', label: 'Saved', action: () => chooseFilter('saved')},
    {name: 'shopping-cart', label: 'Cart' + (cartCount ? ' (' + cartCount + ')' : ''), action: onCart},
    {name: 'clock', label: 'Recent', action: () => chooseFilter('recent')},
    {name: 'user-check', label: following ? 'Unfollow' : 'Follow', action: onToggleFollow},
    {name: 'help-circle', label: 'Help', action: () => showNotice('This is a sample storefront. Use Guide or Messages to explore shopping assistance.')},
    {name: 'edit-3', label: 'Feedback', action: () => showNotice('Feedback is a design placeholder. Nothing is submitted.')},
    {name: 'flag', label: 'Report', action: () => showNotice('Report is a design placeholder. Nothing is submitted.')},
  ];
  return <View style={[s.screen, {paddingTop: insets.top}]} testID="preview-storefront-screen">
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
    {pane === 'arrivals' ? <View style={s.calendar}>
      <Text style={s.calendarTitle}>New arrivals calendar</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
        {days.map(day => <Pressable key={day} testID={'preview-store-date-' + day} accessibilityRole="button" accessibilityLabel={dayLabel(day)} accessibilityState={{selected: selectedDay === day}}
          onPress={() => selectDay(day)} style={[s.day, selectedDay === day && s.dayActive]}>
          <Text style={[s.daySmall, selectedDay === day && s.selectedText]}>{arrivalsOn(items, day).length ? 'New' : '—'}</Text><Text style={[s.dayText, selectedDay === day && s.selectedText]}>{dayLabel(day)}</Text>
        </Pressable>)}
      </ScrollView>
    </View> : null}
    {notice ? <View style={s.noticeRow}><Text accessibilityLiveRegion="polite" style={[s.notice, s.flex]}>{notice}</Text><ShopIcon name="x" label="Dismiss notice" onPress={() => setNotice('')}/></View> : null}
    <View style={s.body}>
      {renderPane('catalog', <ScrollView ref={catalogRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        testID="preview-store-catalog" onScroll={event => move('catalog', event)} scrollEventThrottle={16} contentContainerStyle={s.catalogContent}>
        {catalog.length ? grid ? <ProductGrid items={catalog} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/> : catalog.map(item => tile(item)) :
          empty('No matching finds', 'Try another search or clear the shop filter.')}
      </ScrollView>)}
      {renderPane('categories', <View style={s.categoryBody} testID="preview-store-categories">
        <ScrollView style={s.rail} showsVerticalScrollIndicator={false} contentContainerStyle={s.railContent}>
          {sections.map(section => {const selected = (category || sections[0]?.title) === section.title; return <Pressable key={section.title}
            testID={'preview-store-category-' + section.title} accessibilityRole="button" accessibilityState={{selected}}
            onPress={() => {setCategory(section.title); const y = offsets.current[section.title]; if (y !== undefined) categoryRef.current?.scrollTo({y, animated: true});}}
            style={[s.railItem, selected && s.railActive]}><Text style={[s.railText, selected && s.selectedText]}>{section.title}</Text></Pressable>;})}
        </ScrollView>
        <ScrollView ref={categoryRef} style={s.flex} onLayout={event => setCategoryViewport(event.nativeEvent.layout.height)}
          showsVerticalScrollIndicator={false} onScroll={event => move('categories', event)} scrollEventThrottle={16}
          contentContainerStyle={{paddingHorizontal: 6, paddingBottom: Math.max(12, categoryViewport - lastSectionHeight)}}>
          {sections.length ? sections.map((section, index) => <View key={section.title} onLayout={event => {
            offsets.current[section.title] = event.nativeEvent.layout.y;
            if (index === sections.length - 1) setLastSectionHeight(event.nativeEvent.layout.height);
          }}>
            <View style={s.sectionTitle}><Text style={s.sectionText}>{section.title}</Text><Text style={s.meta}>{section.items.length}</Text></View>
            {section.items.map(item => tile(item, true))}
          </View>) : empty('No categories found', 'Clear the search to see this shop’s collections.')}
        </ScrollView>
      </View>)}
      {renderPane('arrivals', <ScrollView ref={arrivalRef} testID="preview-store-arrivals" showsVerticalScrollIndicator={false}
        onScroll={event => move('arrivals', event)} scrollEventThrottle={16} contentContainerStyle={s.catalogContent}>
        <Text style={s.arrivalDate}>{dayLabel(selectedDay)}</Text>
        {dayProducts.length ? <ProductGrid items={dayProducts} arrivals favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/> :
          <PreviewEmpty title="No new finds on this date" message="Choose another day to explore this sample shop’s releases." actionLabel="See latest arrivals" onAction={() => selectDay(days[0])}/>}
      </ScrollView>)}
      {renderPane('home', <ScrollView ref={homeRef} showsVerticalScrollIndicator={false} onScroll={event => move('home', event)} scrollEventThrottle={16}
        contentContainerStyle={s.catalogContent} testID="preview-store-home">
        {items[0] ? <Pressable accessibilityRole="button" onPress={() => choosePane('catalog')} style={s.homeHero}>
          <PreviewImage source={items[0].product.images[0]} style={s.homeHeroImage}/><View style={s.homeHeroCopy}>
            <Text style={s.homeTitle}>{seller}</Text><Text style={s.meta}>Explore our sample collection</Text><Text style={s.selectedText}>Shop all →</Text></View>
        </Pressable> : null}
        <View style={s.sectionTitle}><Text style={s.calendarTitle}>Shop picks</Text><Pressable onPress={() => choosePane('catalog')} accessibilityRole="button"><Text style={s.selectedText}>View all</Text></Pressable></View>
        <ProductGrid items={items} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/>
      </ScrollView>)}
      {(pane === 'catalog' || pane === 'categories') && compact ? <Pressable accessibilityRole="button" accessibilityLabel="Open preview cart" testID="preview-store-floating-cart"
        onPress={onCart} style={s.floatingCart}><Feather name="shopping-cart" color="#fff" size={19}/>{cartCount ? <Text style={s.cartCount}>{Math.min(cartCount, 99)}</Text> : null}</Pressable> : null}
    </View>
    <View style={[s.dock, {paddingBottom: Math.max(insets.bottom, 8)}]}>
      {DOCK.map(tab => {const selected = tab.key === 'catalog' ? pane === 'catalog' || pane === 'categories' : tab.key === pane;
        return <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{selected}} testID={'preview-store-dock-' + tab.key}
          onPress={() => tab.key === 'guide' ? openGuide() : choosePane(tab.key)} style={s.dockItem}>
          <Text style={[s.dockText, selected && s.selectedText]}>{tab.label}</Text>
        </Pressable>;})}
    </View>
    {guide ? <StoreGuide seller={seller} items={items} onBack={() => setGuide(false)} onProduct={openProduct}/> : null}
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
  top: {height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3, gap: 3, backgroundColor: '#FFF8FC'},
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
  innerTabs: {flexDirection: 'row', height: 37, borderBottomWidth: .5, borderColor: colors.line, backgroundColor: colors.surface},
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
  categoryBody: {flex: 1, flexDirection: 'row'},
  rail: {width: '23%', flexGrow: 0, flexShrink: 0, backgroundColor: colors.soft}, railContent: {paddingBottom: 10},
  railItem: {minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', borderLeftWidth: 2, borderLeftColor: 'transparent'},
  railActive: {backgroundColor: colors.surface, borderLeftColor: colors.accent}, railText: {fontSize: 11, color: colors.muted, lineHeight: 15},
  sectionTitle: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, gap: 6},
  sectionText: {color: colors.ink, fontWeight: '500', fontSize: 12},
  categoryProduct: {marginBottom: 6}, categoryPhoto: {width: '43%'},
  calendar: {paddingHorizontal: 9, paddingTop: 7, borderBottomWidth: .5, borderColor: colors.line},
  calendarTitle: {fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: '600'},
  days: {gap: 5, paddingVertical: 5}, day: {minWidth: 48, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent'},
  dayActive: {borderBottomColor: colors.ink}, daySmall: {fontSize: 9, color: colors.muted}, dayText: {fontSize: 11, color: colors.ink, marginTop: 3},
  arrivalDate: {fontSize: 12, fontWeight: '600', color: colors.ink, paddingVertical: 7},
  homeHero: {flexDirection: 'row', alignItems: 'center', backgroundColor: colors.blush, borderRadius: 8, overflow: 'hidden', marginBottom: 7},
  homeHeroImage: {width: '48%', aspectRatio: 1.15}, homeHeroCopy: {flex: 1, padding: 12, gap: 7},
  homeTitle: {fontSize: 18, fontWeight: '600', color: colors.ink},
  floatingCart: {position: 'absolute', right: 9, bottom: 10, width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  cartCount: {position: 'absolute', top: 1, right: 1, fontSize: 8, color: colors.accent, backgroundColor: '#fff', borderRadius: 6, paddingHorizontal: 3},
  dock: {flexDirection: 'row', backgroundColor: '#FFFFFFE0', borderTopWidth: .5, borderColor: colors.line, paddingTop: 3},
  dockItem: {flex: 1, minHeight: 43, justifyContent: 'center', alignItems: 'center'}, dockText: {fontSize: 13, color: colors.ink, fontWeight: '500'},
  guide: {...StyleSheet.absoluteFillObject, backgroundColor: colors.surface, zIndex: 3},
  guideHeader: {height: 50, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6, borderBottomWidth: .5, borderColor: colors.line},
  guideSub: {fontSize: 10, color: colors.accent, marginTop: 2}, guideContent: {padding: 12, gap: 7},
  guideIntro: {fontSize: 13, lineHeight: 21, color: colors.ink},
  guideSuggestion: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.soft, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 5},
  guideSuggestionText: {fontSize: 11, color: colors.ink},
  guideShortcuts: {flexDirection: 'row', gap: 5, paddingHorizontal: 10, paddingVertical: 6},
  guideChip: {flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: .5, borderColor: colors.line, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 6},
  guideChipText: {fontSize: 11, color: colors.ink},
  composer: {flexDirection: 'row', alignItems: 'center', marginHorizontal: 9, backgroundColor: colors.soft, borderRadius: 15, paddingLeft: 10, paddingRight: 4, gap: 1},
  composerInput: {minHeight: 44, flex: 1, minWidth: 0, color: colors.ink, fontSize: 13, paddingVertical: 8},
  send: {width: 33, height: 33, borderRadius: 11, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  messageGroup: {gap: 7, marginTop: 10}, question: {alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.blush, color: colors.ink, borderRadius: 9, padding: 10, fontSize: 13},
  guideItem: {flexDirection: 'row', gap: 9, alignItems: 'center', paddingVertical: 5}, guidePhoto: {width: 58, height: 58, borderRadius: 5},
  noticeRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: colors.blush, paddingLeft: 10},
  notice: {fontSize: 11, lineHeight: 16, color: colors.muted, padding: 8},
  overlay: {...StyleSheet.absoluteFillObject, zIndex: 5, justifyContent: 'flex-end'}, scrim: {...StyleSheet.absoluteFillObject, backgroundColor: '#00000066'},
  sheet: {borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: '#F7F1F5', paddingHorizontal: 10, paddingTop: 9},
  sheetHandle: {width: 32, height: 3, borderRadius: 2, backgroundColor: '#D4C8D2', alignSelf: 'center', marginBottom: 10},
  menuGrid: {flexDirection: 'row', flexWrap: 'wrap'}, menuItem: {width: '20%', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 2},
  menuIcon: {width: 39, height: 39, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center'},
  menuText: {fontSize: 10, color: colors.muted, textAlign: 'center', minHeight: 26},
  cancel: {borderRadius: 20, minHeight: 40, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginTop: 5},
  cancelText: {fontSize: 13, color: colors.ink, fontWeight: '600'},
});
