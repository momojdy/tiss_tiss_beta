import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_CATEGORIES, PREVIEW_PRODUCTS, selectPreviewProducts } from './previewCatalog';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import { colors, PreviewEmpty, PreviewHeader, PreviewProductTile } from './PreviewPrimitives';
import type { PreviewProduct, PreviewSort } from './previewTypes';

type PreviewSearchScreenProps = {
  initialQuery: string;
  catalogue?: boolean;
  history: readonly string[];
  onSearch: (query: string) => void;
  onBack: () => void;
};

const SORT_OPTIONS: readonly { value: PreviewSort; label: string; shortLabel: string }[] = [
  { value: 'recommended', label: 'Recommended', shortLabel: 'Recommended' },
  { value: 'priceLow', label: 'Price: low to high', shortLabel: 'Price: low to high' },
  { value: 'priceHigh', label: 'Price: high to low', shortLabel: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated', shortLabel: 'Highest rated' },
];

const browseCategories = () => ['All', ...PREVIEW_CATEGORIES.filter(category => !/^all(?: finds| categories)?$/i.test(category))];

/** Search history belongs to the host's in-memory preview session. */
export function PreviewSearchScreen({ initialQuery, catalogue=false, history, onSearch, onBack }: PreviewSearchScreenProps) {
 const {styles:s,colors}=useTheme();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState(initialQuery);
  const trimmed = query.trim();
  const suggestions = useMemo(() => {
    if (catalogue||!trimmed) return [];
    const candidates = [
      ...PREVIEW_CATEGORIES,
      ...PREVIEW_PRODUCTS.map(product => product.title),
      ...PREVIEW_PRODUCTS.map(product => product.sellerName),
    ];
    const needle = trimmed.toLocaleLowerCase();
    return [...new Set(candidates)]
      .filter(value => value.toLocaleLowerCase().includes(needle) && value.toLocaleLowerCase() !== needle)
      .slice(0, 6);
  }, [catalogue,trimmed]);
  const matchingCount = useMemo(() => !catalogue&&trimmed ? selectPreviewProducts({ query: trimmed }).length : 0, [catalogue,trimmed]);
  const submit = (value: string) => {
    const nextQuery = value.trim().slice(0, 120);
    if (!nextQuery) {
      input.current?.focus();
      return;
    }
    Keyboard.dismiss();
    onSearch(nextQuery);
  };

  return (
    <View style={s.screen} testID="preview-search-screen">
      <View style={[s.searchHeader, { paddingTop: insets.top + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={s.iconButton}>
          <Feather name="arrow-left" size={22} color={colors.ink} />
        </Pressable>
        <View style={s.searchField}>
          <Feather name="search" size={17} color={colors.muted} />
          <TextInput
            ref={input}
            testID="preview-search-input"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => submit(query)}
            placeholder="Find something you’ll love"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Search products"
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            maxLength={120}
            style={s.searchInput}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              testID="preview-search-clear"
              onPress={() => { setQuery(''); input.current?.focus(); }}
              style={s.clearButton}
            >
              <Feather name="x" size={17} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <Pressable testID="preview-search-submit" accessibilityRole="button" accessibilityLabel="Search" onPress={() => submit(query)} style={s.searchSubmit}>
          <Feather name="arrow-right" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.searchContent, { paddingBottom: Math.max(insets.bottom, 20) }]}
      >
        {trimmed ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => submit(query)} style={s.searchResult}>
              <View style={s.resultIcon}><Feather name="search" size={19} color={colors.accent} /></View>
              <View style={s.flex}>
                <Text style={s.resultTitle} numberOfLines={2}>Search for “{trimmed}”</Text>
                {!catalogue?<Text style={s.resultDetail}>{matchingCount} sample {matchingCount === 1 ? 'find' : 'finds'}</Text>:null}
              </View>
              <Feather name="arrow-up-right" size={18} color={colors.muted} />
            </Pressable>
            {!!suggestions.length && <Text style={s.sectionLabel}>Suggestions</Text>}
            {suggestions.map(value => (
              <Pressable key={value} accessibilityRole="button" onPress={() => submit(value)} style={s.suggestion}>
                <Feather name="search" size={17} color={colors.muted} />
                <Text style={s.suggestionText} numberOfLines={2}>{value}</Text>
                <Feather name="arrow-up-left" size={17} color={colors.muted} />
              </Pressable>
            ))}
            {!catalogue&&!suggestions.length && matchingCount === 0 && (
              <Text style={s.searchHelp}>Try a category such as {PREVIEW_CATEGORIES.find(category => !/^all/i.test(category)) ?? 'Home'}, or use a shorter search.</Text>
            )}
          </>
        ) : (
          <>
            {!!history.length && (
              <View style={s.searchSection}>
                <View style={s.sectionHeading}>
                  <Feather name="clock" size={16} color={colors.muted} />
                  <Text style={s.sectionLabelInline}>Recent searches</Text>
                </View>
                <View style={s.wrappedChips}>
                  {history.slice(0, 8).map(value => (
                    <Pressable key={value} accessibilityRole="button" onPress={() => submit(value)} style={s.historyChip}>
                      <Text style={s.historyText} numberOfLines={1}>{value}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {!catalogue?<View style={s.searchSection}>
              <Text style={s.sectionLabelInline}>A little inspiration</Text>
              <Text style={s.sectionDescription}>Everyday essentials. Unexpected favorites.</Text>
              {PREVIEW_CATEGORIES.filter(category => !/^all(?: finds| categories)?$/i.test(category)).map((category, index) => (
                <Pressable key={category} accessibilityRole="button" onPress={() => submit(category)} style={s.categorySuggestion}>
                  <Text style={s.categoryNumber}>{String(index + 1).padStart(2, '0')}</Text>
                  <Text style={s.categorySuggestionText}>{category}</Text>
                  <Feather name="arrow-up-right" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>:null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

type PreviewCatalogScreenProps = {
  fromCart?:boolean;
  title: string;
  category?: string;
  query?: string;
  sellerId?: string;
  favorites: readonly string[];
  onProduct: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onBack: () => void;
  catalogue?:{
    products:readonly PreviewProduct[];
    cover:NonNullable<React.ComponentProps<typeof PreviewProductTile>['cover']>;
    onMore:()=>void;
    pending:boolean;
    error:boolean;
    more:boolean;
    canSave?:boolean;
    fixedCategory?:boolean;
  };
};

export function PreviewCatalogScreen({ title, category, query, sellerId, favorites, onProduct, onToggleFavorite, onBack, fromCart, catalogue }: PreviewCatalogScreenProps) {
 const {styles:s,colors}=useTheme();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList>(null);
  const [selectedCategory, setSelectedCategory] = useState(category ?? 'All');
  const [sort, setSort] = useState<PreviewSort>('recommended');
  const [sortOpen, setSortOpen] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const products = useMemo(() => {
    if(!catalogue)return selectPreviewProducts({query,category:selectedCategory,sellerId,sort});
    const rows=catalogue.products.filter(product=>catalogue.fixedCategory||selectedCategory==='All'||product.category===selectedCategory);
    if(sort==='priceLow'||sort==='priceHigh')rows.sort((a,b)=>a.currency.localeCompare(b.currency)||(sort==='priceLow'?a.price-b.price:b.price-a.price));
    return rows;
  },[catalogue,query,selectedCategory,sellerId,sort]);
  const categories=catalogue?['All',...new Set(catalogue.products.map(product=>product.category))]:browseCategories();
  const sellerProducts = useMemo(() => sellerId ? selectPreviewProducts({ sellerId }) : [], [sellerId]);
  const selectedSort = SORT_OPTIONS.find(option => option.value === sort) ?? SORT_OPTIONS[0];
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  usePreviewOverlayBack(useCallback(() => {
    if (!sortOpen) return false;
    setSortOpen(false);
    return true;
  }, [sortOpen, setSortOpen]));

  const pickCategory = (value: string) => {
    setSelectedCategory(value);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  return (
    <View style={s.screen} testID="preview-catalog-screen">
      <PreviewHeader title={title} onBack={() => sortOpen ? setSortOpen(false) : onBack()} />
      {sellerId && sellerProducts[0] && (
        <View style={s.storeIntro}>
          <View style={s.storeAvatar}><Text style={s.storeInitial}>{sellerProducts[0].sellerName.slice(0, 1)}</Text></View>
          <View style={s.flex}>
            <Text style={s.storeName}>{sellerProducts[0].sellerName}</Text>
            <Text style={s.resultDetail}>{sellerProducts.length} products</Text>
          </View>
          <Feather name="shopping-bag" size={21} color={colors.accent} />
        </View>
      )}
      {!catalogue?.fixedCategory?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.categoryStrip} contentContainerStyle={s.categoryStripContent}>
        {categories.map(value => (
          <Pressable
            key={value}
            accessibilityRole="button"
            aria-pressed={selectedCategory === value}
            accessibilityState={{ selected: selectedCategory === value }}
            onPress={() => pickCategory(value)}
            style={[s.categoryChip, selectedCategory === value && s.categoryChipActive]}
          >
            <Text style={[s.categoryChipText, selectedCategory === value && s.categoryChipTextActive]}>{value}</Text>
          </Pressable>
        ))}
      </ScrollView>:null}
      <View style={s.catalogToolbar}>
        <Text style={s.resultCount}>{products.length}{catalogue?.more?'+':''} {products.length === 1&&!catalogue?.more ? 'find' : 'finds'}</Text>
        <Pressable
          accessibilityRole="button"
          testID="preview-catalog-sort"
          disabled={!!catalogue?.more}
          accessibilityLabel={`Sort products. ${selectedSort.label}`}
          aria-expanded={sortOpen}
          accessibilityState={{ expanded: sortOpen }}
          onPress={() => setSortOpen(value => !value)}
          style={s.sortTrigger}
        >
          <Text style={s.sortTriggerText}>{selectedSort.shortLabel}</Text>
          <Feather name={sortOpen ? 'chevron-up' : 'sliders'} size={15} color={colors.ink} />
        </Pressable>
      </View>
      {sortOpen && (
        <View style={s.sortOptions} accessibilityRole="radiogroup">
          {SORT_OPTIONS.filter(option=>!catalogue||option.value!=='rating').map(option => (
            <Pressable
              key={option.value}
              testID={`preview-sort-${option.value}`}
              accessibilityRole="radio"
              aria-checked={sort === option.value}
              accessibilityState={{ checked: sort === option.value }}
              onPress={() => { setSort(option.value); setSortOpen(false); list.current?.scrollToOffset({ offset: 0, animated: false }); }}
              style={s.sortOption}
            >
              <Text style={[s.sortOptionText, sort === option.value && s.selectedSortText]}>{option.label}</Text>
              {sort === option.value && <Feather name="check" size={17} color={colors.accent} />}
            </Pressable>
          ))}
        </View>
      )}
      <FlatList
        ref={list}
        onLayout={event => setGridWidth(event.nativeEvent.layout.width)}
        data={products}
        extraData={favorites}
        keyExtractor={product => product.id}
        numColumns={2}
        onEndReached={catalogue&&!catalogue.error?catalogue.onMore:undefined}
        onEndReachedThreshold={0.4}
        ListFooterComponent={catalogue?.error?<PreviewEmpty title="Could not load results" message="Try searching again."
          actionLabel="Retry" onAction={catalogue.onMore}/>:catalogue?.pending?<ActivityIndicator color={colors.accent}/>:null}
        columnWrapperStyle={s.gridRow}
        contentContainerStyle={[s.grid, { paddingBottom: Math.max(insets.bottom, 18) }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={catalogue&&(catalogue.pending||catalogue.error)?null:(
          <PreviewEmpty
            title="No finds here yet"
            message={query ? 'Try another category or go back to change your search.' : 'Try another category to keep exploring.'}
            onAction={selectedCategory !== 'All' ? () => pickCategory('All') : onBack}
            actionLabel={selectedCategory !== 'All' ? 'See all categories' : 'Go back'}
          />
        )}
        renderItem={({ item }) => (
          <View style={[s.gridCell, gridWidth > 0 && { flexGrow: 0, flexShrink: 0, flexBasis: (gridWidth - 34) / 2, width: (gridWidth - 34) / 2, maxWidth: (gridWidth - 34) / 2 }]}>
            <PreviewProductTile
              product={item}
              cover={catalogue?.cover}
              onPress={() => onProduct(item.id)}
              saved={favoriteSet.has(item.id)}
              onSave={catalogue&&!catalogue.canSave?undefined:() => onToggleFavorite(item.id)}
            />
          </View>
        )}
      />
    </View>
  );
}

const useTheme=()=>useCommerceTheme(s,colors);
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  searchHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 8, gap: 6 },
  searchField: { minWidth: 0, flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.soft, borderRadius: 13, paddingLeft: 11, minHeight: 44, gap: 8 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 13, color: colors.ink, paddingVertical: 10, paddingRight: 4 },
  clearButton: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  searchSubmit: { width: 42, height: 44, borderRadius: 13, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center', marginRight: 4 },
  searchContent: { paddingHorizontal: 18, flexGrow: 1 },
  searchSection: { marginBottom: 28 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.ink, marginTop: 25, marginBottom: 7 },
  sectionLabelInline: { fontSize: 15, fontWeight: '600', color: colors.ink },
  sectionDescription: { fontSize: 12, lineHeight: 18, color: colors.muted, marginTop: 6, marginBottom: 13 },
  wrappedChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  historyChip: { paddingHorizontal: 13, paddingVertical: 11, borderRadius: 11, backgroundColor: colors.soft, maxWidth: '100%' },
  historyText: { color: colors.ink, fontSize: 12 },
  searchResult: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  resultIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blush },
  resultTitle: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: colors.ink },
  resultDetail: { fontSize: 11, lineHeight: 17, color: colors.muted, marginTop: 3 },
  suggestion: { flexDirection: 'row', alignItems: 'center', minHeight: 51, gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  suggestionText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.ink },
  searchHelp: { marginTop: 22, fontSize: 13, lineHeight: 21, color: colors.muted },
  categorySuggestion: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  categoryNumber: { color: colors.accent, fontSize: 11, fontWeight: '600', width: 20 },
  categorySuggestionText: { flex: 1, fontSize: 15, color: colors.ink },
  storeIntro: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20 },
  storeAvatar: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center' },
  storeInitial: { fontSize: 21, color: colors.accent, fontWeight: '600' },
  storeName: { fontSize: 15, lineHeight: 20, color: colors.ink, fontWeight: '600' },
  categoryStrip: { flexGrow: 0, flexShrink: 0, maxHeight: 52 },
  categoryStripContent: { paddingHorizontal: 14, paddingVertical: 8, gap: 8, alignItems: 'center' },
  categoryChip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  categoryChipActive: { backgroundColor: colors.ink },
  categoryChipText: { fontSize: 12, color: colors.ink },
  categoryChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  catalogToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 44, gap: 10 },
  resultCount: { fontSize: 12, color: colors.muted },
  sortTrigger: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  sortTriggerText: { color: colors.ink, fontSize: 11, fontWeight: '500' },
  sortOptions: { marginHorizontal: 16, paddingHorizontal: 14, paddingVertical: 3, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 13 },
  sortOption: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sortOptionText: { fontSize: 13, color: colors.ink },
  selectedSortText: { color: colors.accent, fontWeight: '600' },
  grid: { paddingHorizontal: 12, flexGrow: 1 },
  gridRow: { gap: 10, alignItems: 'flex-start' },
  gridCell: { flex: 1, maxWidth: '50%', minWidth: 0, marginBottom: 3 },
});
