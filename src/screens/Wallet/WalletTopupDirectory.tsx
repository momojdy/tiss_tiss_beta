import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WalletMethodList, type WalletMethodIcon } from '../../components/wallet/WalletMethodList';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useManagedAccountCopy } from '../../lib/useManagedAccountCopy';
import type { RemittanceProvider } from './WalletRemittanceScreen';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

const categories = ['all', 'cards', 'banks', 'wallets', 'remittance'] as const;
const availabilityOptions = ['all', 'available', 'unavailable'] as const;
type Category = typeof categories[number];
type Availability = typeof availabilityOptions[number];
type MethodId = 'card' | 'bank' | 'mobile' | 'digital' | RemittanceProvider;

const categoryByMethod: Record<MethodId, Exclude<Category, 'all'>> = {
  card: 'cards',
  bank: 'banks',
  mobile: 'wallets',
  digital: 'wallets',
  moneygram: 'remittance',
  western_union: 'remittance',
};

export type TopupMethod = {
  id: MethodId;
  title: string;
  icon: WalletMethodIcon;
  availability: Exclude<Availability, 'all'> | 'checking';
  subtitle?: string;
  onPress: () => void;
};

export type TopupFilters = { category: Category; methods: MethodId[]; availability: Availability };
export const defaultTopupFilters: TopupFilters = { category: 'all', methods: [], availability: 'all' };
type Labels = Record<Category, string>;

function useDirectoryCopy() {
  return useManagedAccountCopy('dictionary.account.wallet.wallettopupdirectory');
}

function categoryLabels(copy: ReturnType<typeof useDirectoryCopy>): Labels {
  return {
    all: copy('topup_category_all', 'All'),
    cards: copy('topup_category_cards', 'Cards'),
    banks: copy('topup_category_banks', 'Banks'),
    wallets: copy('topup_category_wallets', 'Mobile & wallets'),
    remittance: copy('topup_category_remittance', 'Remittance'),
  };
}

function inCategory(id: MethodId, category: Category) {
  return category === 'all' || categoryByMethod[id] === category;
}

function searchKey(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

export function WalletTopupDirectory({ methods, filters, query, onQuery, onCategory, onFilter, onReset }: {
  methods: TopupMethod[];
  filters: TopupFilters;
  query: string;
  onQuery: (query: string) => void;
  onCategory: (category: Category) => void;
  onFilter: () => void;
  onReset: () => void;
}) {
  const copy = useDirectoryCopy();
  const labels = categoryLabels(copy);
  const { styles } = useWalletTheme(lightStyles);
  const search = searchKey(query.trim());
  const extraFilters = filters.methods.length > 0 || filters.availability !== 'all';
  const results = methods.filter(method =>
    inCategory(method.id, filters.category)
    && (!filters.methods.length || filters.methods.includes(method.id))
    && (filters.availability === 'all' || method.availability === filters.availability)
    && searchKey(method.title).includes(search),
  );
  const searchLabel = copy('topup_search', 'Search top-up methods');

  return <>
    <View style={styles.controls}>
      <View style={styles.search}>
        <WalletNavIcon name="search" size={18} color={styles.muted.color} />
        <TextInput accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={styles.muted.color}
          value={query} onChangeText={onQuery} returnKeyType="search" autoCorrect={false} style={styles.input} />
        {query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={copy('topup_search_clear', 'Clear search')}
          onPress={() => onQuery('')} hitSlop={4} style={styles.clear}>
          <WalletNavIcon name="x" size={18} color={styles.label.color} />
        </Pressable>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={copy('topup_filters_open', 'Filter top-up methods')}
        onPress={onFilter} style={[styles.filter, extraFilters && styles.activeFilter]}>
        <WalletNavIcon name="sliders" size={22} color={styles.accent.color} />
        {extraFilters && <View style={styles.dot} />}
      </Pressable>
    </View>
    <View accessibilityRole="tablist" style={styles.tabs}>
      {categories.map(category => (
        <Pressable accessibilityRole="tab" key={category} aria-selected={category === filters.category}
          onPress={() => onCategory(category)} style={[styles.tab, category === filters.category && styles.selectedTab]}>
          <Text style={[styles.tabLabel, category === filters.category && styles.accent]}>{category === 'wallets' ? copy('topup_tab_wallets', 'Wallets') : labels[category]}</Text>
        </Pressable>
      ))}
    </View>
    <Text accessibilityRole="header" style={styles.heading}>{filters.category === 'remittance' ? copy('topup_remittance_partners', 'Remittance partners') : copy('topup_list_heading', 'Top-up methods')}</Text>
    {results.length > 0 ? <WalletMethodList methods={results} /> : (
      <View style={styles.empty}>
        <Text accessibilityLiveRegion="polite" style={styles.label}>{copy('topup_no_results', 'No methods match your search or filters.')}</Text>
        <Pressable accessibilityRole="button" onPress={onReset} style={styles.textButton}>
          <Text style={styles.accent}>{copy('topup_results_reset', 'Reset search and filters')}</Text>
        </Pressable>
      </View>
    )}
    {filters.category === 'banks' && !search && results.length > 0 && (
      <Pressable accessibilityRole="button" onPress={onReset} style={styles.otherWays}>
        <WalletNavIcon name="wallet" size={20} color={styles.accent.color} />
        <Text style={[styles.label, styles.grow]}>{copy('topup_other_methods', 'Other ways to top up')}</Text>
        <WalletNavIcon name="arrow-right" size={17} color={styles.accent.color} />
      </Pressable>
    )}
  </>;
}

export function WalletTopupFilterScreen({ methods, filters, onBack, onApply }: {
  methods: TopupMethod[];
  filters: TopupFilters;
  onBack: () => void;
  onApply: (filters: TopupFilters) => void;
}) {
  const copy = useDirectoryCopy();
  const labels = categoryLabels(copy);
  const { styles } = useWalletTheme(lightStyles);
  const { bottom } = useSafeAreaInsets();
  const [draft, setDraft] = useState(filters);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const categoryMethods = methods.filter(method => inCategory(method.id, draft.category));
  const allMethods = !draft.methods.length;
  const statuses = {
    all: copy('topup_availability_all', 'Any availability'),
    available: copy('topup_availability_available', 'Available'),
    unavailable: copy('topup_availability_unavailable', 'Currently unavailable'),
  };

  function toggleMethod(id: MethodId) {
    setDraft(previous => {
      const selected = previous.methods.includes(id)
        ? previous.methods.filter(method => method !== id) : [...previous.methods, id];
      return { ...previous, methods: selected };
    });
  }

  function option(label: string, selected: boolean, onPress: () => void, role: 'radio' | 'checkbox') {
    const icon = role === 'radio' ? (selected ? 'check-circle' : 'circle') : (selected ? 'check-square' : 'square');
    return <Pressable key={label} accessibilityRole={role} aria-checked={selected} onPress={onPress} style={styles.option}>
      <WalletNavIcon name={icon} size={20} color={selected ? styles.accent.color : styles.muted.color} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>;
  }

  return <View style={styles.page}>
    <WalletPageHeader title={copy('topup_filters_title', 'Top-up filters')} onBack={onBack} />
    <ScrollView style={styles.grow} contentContainerStyle={styles.filterContent}>
      <View style={styles.group}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy('topup_filter_category', 'Method category') + ', ' + labels[draft.category]}
          aria-expanded={categoryOpen} onPress={() => setCategoryOpen(value => !value)} style={styles.category}>
          <View style={styles.grow}>
            <Text style={styles.muted}>{copy('topup_filter_category', 'Method category')}</Text>
            <Text style={styles.label}>{labels[draft.category]}</Text>
          </View>
          <View style={{ transform: [{ rotate: categoryOpen ? '-90deg' : '90deg' }] }}>
            <WalletNavIcon name="chevron-right" size={17} color={styles.accent.color} />
          </View>
        </Pressable>
        {categoryOpen && categories.map(category => option(labels[category], draft.category === category, () => {
          setDraft(previous => previous.category === category ? previous : { ...previous, category, methods: [] });
          setCategoryOpen(false);
        }, 'radio'))}
      </View>
      <View style={styles.group}>
        <Text accessibilityRole="header" style={styles.groupTitle}>{copy('topup_filter_methods', 'Payment methods')}</Text>
        {option(copy('topup_filter_all_methods', 'All methods'), allMethods, () => setDraft(previous => ({ ...previous, methods: [] })), 'checkbox')}
        {categoryMethods.map(method => option(method.title, !allMethods && draft.methods.includes(method.id), () => toggleMethod(method.id), 'checkbox'))}
      </View>
      <View style={styles.group}>
        <Text accessibilityRole="header" style={styles.groupTitle}>{copy('topup_filter_availability', 'Availability')}</Text>
        {availabilityOptions.map(value => option(statuses[value], draft.availability === value,
          () => setDraft(previous => ({ ...previous, availability: value })), 'radio'))}
      </View>
    </ScrollView>
    <View style={[styles.footer, { paddingBottom: Math.max(12, bottom) }]}>
      <Pressable accessibilityRole="button" onPress={() => { setDraft(defaultTopupFilters); setCategoryOpen(false); }} style={styles.textButton}>
        <Text style={styles.accent}>{copy('topup_filters_reset', 'Reset')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => onApply(draft)} style={styles.apply}>
        <Text style={styles.applyText}>{copy('topup_filters_apply', 'Apply filters')}</Text>
      </Pressable>
    </View>
  </View>;
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1' },
  input: { flex: 1, minHeight: 48, color: '#1A2517', fontSize: 15 },
  clear: { minWidth: 28, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  filter: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1', alignItems: 'center', justifyContent: 'center' },
  activeFilter: { backgroundColor: '#DCE8D2' },
  dot: { position: 'absolute', top: 8, right: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: '#BF008E' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: { minHeight: 43, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  selectedTab: { backgroundColor: '#DCE8D2' },
  tabLabel: { color: '#5F6B5A', fontSize: 14 },
  heading: { color: '#1A2517', fontSize: 19, fontWeight: '500', marginTop: 3 },
  label: { color: '#1A2517', fontSize: 15, flexShrink: 1 },
  muted: { color: '#5F6B5A', fontSize: 13 },
  accent: { color: '#3F6B37', fontSize: 14, fontWeight: '500' },
  empty: { alignItems: 'center', gap: 8, padding: 16 },
  textButton: { minHeight: 46, minWidth: 58, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  grow: { flex: 1 },
  otherWays: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingHorizontal: 14, backgroundColor: '#E6EDE1', borderRadius: 14 },
  filterContent: { padding: 18, gap: 14 },
  group: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1', overflow: 'hidden' },
  category: { flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 62 },
  groupTitle: { color: '#1A2517', fontSize: 16, fontWeight: '500', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 7 },
  option: { minHeight: 45, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  footer: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 18, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  apply: { flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 13, paddingHorizontal: 12, backgroundColor: '#3F6B37' },
  applyText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
