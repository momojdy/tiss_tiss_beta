import { useEffect, useRef, useState } from 'react';
import { WalletTopupGuide, type GuideRect, type TopupGuideStep } from './WalletTopupGuide';
import { AccessibilityInfo, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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

export function WalletTopupDirectory({ methods, filters, query, onQuery, onCategory, onFilter, onReset, guideOpen, onGuideClose, scrollMemory }: {
  methods: TopupMethod[];
  filters: TopupFilters;
  query: string;
  onQuery: (query: string) => void;
  onCategory: (category: Category) => void;
  onFilter: () => void;
  onReset: () => void;
  guideOpen: boolean;
  onGuideClose: () => void;
  scrollMemory: { current: Partial<Record<Category, number>> };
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
  const groups = categories.filter((key): key is Exclude<Category,'all'> => key !== 'all')
    .map(key => ({key, items: results.filter(m => categoryByMethod[m.id] === key)})).filter(g => g.items.length > 0);
  const hasOther = filters.category === 'banks' && !search && results.length > 0;
  const explanations: Record<Exclude<Category,'all'>,TopupGuideStep> = {
    cards:{key:'cards',title:copy('topup_guide_cards_title','Top up with a card'),body:copy('topup_guide_cards_body','Open the card method to check its current availability, minimum and fee. When available, review your total before continuing to secure checkout.')},
    banks:{key:'banks',title:copy('topup_guide_banks_title','Top up through a bank'),body:copy('topup_guide_banks_body','Open Bank transfer to view its current status and terms. Only connected and supported providers can process a transfer.')},
    wallets:{key:'wallets',title:copy('topup_guide_wallets_title','Mobile money and digital wallets'),body:copy('topup_guide_wallets_body','Explore mobile money or digital wallets and check the available funding methods. Provider connections vary by service and region.')},
    remittance:{key:'remittance',title:copy('topup_guide_remittance_title','Remittance partners'),body:copy('topup_guide_remittance_body','Explore the existing MoneyGram and Western Union claim previews. They do not verify references, submit claims or credit your Wallet.')},
  };
  const steps:TopupGuideStep[]=[
    ...(filters.category==='all'||!groups.length?[{key:'controls',title:copy('topup_guide_intro_title','Top up your Wantiss Wallet'),body:copy('topup_guide_intro_body','Choose a funding category, search for a method, or narrow the results with filters. Check availability and the terms before continuing.')}]:[]),
    ...groups.map(g=>explanations[g.key]),
    ...(hasOther?[{key:'other',title:copy('topup_guide_other_title','Other ways to top up'),body:copy('topup_guide_other_body','Return to the full directory to explore cards, mobile money, digital wallets and remittance previews.')}]:[]),
  ];
  const signature=steps.map(v=>v.key).join('|');
  const [index,setIndex]=useState(0),[anchors,setAnchors]=useState<Record<string,GuideRect>>({}),[viewport,setViewport]=useState({width:0,height:0}),[offset,setOffset]=useState(0),[ready,setReady]=useState(false);
  const scroll=useRef<ScrollView>(null),offsetRef=useRef(0),contentHeight=useRef(0);
  const restored=useRef<Category|null>(null);
  const [collapsed,setCollapsed]=useState<string[]>([]);
  const [reduceMotion,setReduceMotion]=useState(false);
  useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(live)setReduceMotion(value)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduceMotion);return()=>{live=false;sub.remove()}},[]);
  const previousGuide=useRef(false);
  const step=steps[Math.min(index,steps.length-1)];
  const anchor=anchors[step?.key];
  const remember=(y:number)=>{offsetRef.current=y;scrollMemory.current[filters.category]=y;if(guideOpen)setOffset(y)};
  const restore=()=>{if(restored.current===filters.category||contentHeight.current===0||viewport.height===0)return;restored.current=filters.category;const y=Math.max(0,Math.min(scrollMemory.current[filters.category]??0,contentHeight.current-viewport.height));scroll.current?.scrollTo({y,animated:false});offsetRef.current=y;setOffset(y)};
  useEffect(()=>{restore()},[filters.category,viewport.height]);
  useEffect(()=>{setIndex(0);setReady(false);if(guideOpen&&!previousGuide.current){Keyboard.dismiss();setCollapsed([])}previousGuide.current=guideOpen},[guideOpen,signature]);
  useEffect(()=>{
    if(!guideOpen)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{onGuideClose();return true});
    return()=>subscription.remove();
  },[guideOpen,onGuideClose]);
  useEffect(()=>{
    if(!guideOpen||!viewport.height)return;
    setReady(false);
    if(!anchor){const timer=setTimeout(()=>setReady(true),600);return()=>clearTimeout(timer)}
    const max=Math.max(0,contentHeight.current-viewport.height);
    // Leave a clear area for a floating bubble; if the section is near the end,
    // the clamped scroll position naturally moves the bubble to its upper side.
    const target=Math.max(0,Math.min(max,anchor.y-Math.min(160,viewport.height*.31)));
    const moving=Math.abs(offsetRef.current-target)>5;
    if(moving)scroll.current?.scrollTo({y:target,animated:!reduceMotion});
    else setOffset(offsetRef.current);
    const timer=setTimeout(()=>{setOffset(offsetRef.current);setReady(true)},moving&&!reduceMotion?480:60);
    return()=>clearTimeout(timer);
  },[guideOpen,index,signature,anchor?.x,anchor?.y,anchor?.width,anchor?.height,viewport.height,reduceMotion]);
  const track=(key:string,rect:GuideRect)=>setAnchors(prev=>{const old=prev[key];return old&&old.x===rect.x&&old.y===rect.y&&old.width===rect.width&&old.height===rect.height?prev:{...prev,[key]:rect}});
  const nextStep=()=>{if(!ready)return;if(index+1>=steps.length){onGuideClose();return}setReady(false);setIndex(i=>i+1)};
  const shownAnchor=anchor?{...anchor,y:anchor.y-offset}:undefined;

  return <View style={styles.grow} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setViewport(v=>v.width===width&&v.height===height?v:{width,height})}}>
    <ScrollView ref={scroll} contentContainerStyle={styles.directoryContent} keyboardShouldPersistTaps="handled"
      scrollEnabled={!guideOpen} scrollEventThrottle={16} onScroll={e=>remember(e.nativeEvent.contentOffset.y)}
      onContentSizeChange={(_,height)=>{contentHeight.current=height;restore()}}
      accessibilityElementsHidden={guideOpen} importantForAccessibility={guideOpen?'no-hide-descendants':'auto'}>
      <View onLayout={e=>track('controls',e.nativeEvent.layout)} style={{gap:10}}>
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.tabs} accessibilityRole="tablist">
        {categories.map(category => (
          <Pressable accessibilityRole="tab" key={category} accessibilityState={{selected:category===filters.category}}
            onPress={() => {if(category!==filters.category){scrollMemory.current[category]=0;onCategory(category)}}} style={[styles.tab, category === filters.category && styles.selectedTab]}>
            <Text style={[styles.tabLabel, category === filters.category && styles.accent]}>{category === 'wallets' ? copy('topup_tab_wallets', 'Wallets') : labels[category]}</Text>
          </Pressable>
        ))}
      </ScrollView>
      </View>
      {groups.map(group=><View key={group.key} onLayout={e=>track(group.key,e.nativeEvent.layout)} style={styles.directoryGroup}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:!collapsed.includes(group.key)||guideOpen}} onPress={()=>setCollapsed(prev=>prev.includes(group.key)?prev.filter(key=>key!==group.key):[...prev,group.key])} style={styles.sectionHeader}>
          <Text style={[styles.heading,styles.grow]}>{group.key==='remittance'?copy('topup_remittance_partners','Remittance partners'):labels[group.key]}</Text>
          <View style={{transform:[{rotate:collapsed.includes(group.key)&&!guideOpen?'90deg':'-90deg'}]}}><WalletNavIcon name="chevron-right" size={16} color={styles.accent.color}/></View>
        </Pressable>
        {(!collapsed.includes(group.key)||guideOpen)&&<WalletMethodList methods={group.items}/>}
      </View>)}
      {!results.length && <View style={styles.empty}>
          <Text accessibilityLiveRegion="polite" style={styles.label}>{copy('topup_no_results', 'No methods match your search or filters.')}</Text>
          <Pressable accessibilityRole="button" onPress={onReset} style={styles.textButton}>
            <Text style={styles.accent}>{copy('topup_results_reset', 'Reset search and filters')}</Text>
          </Pressable>
        </View>}
      {hasOther&&<View onLayout={e=>track('other',e.nativeEvent.layout)}>
        <Pressable accessibilityRole="button" onPress={onReset} style={styles.otherWays}>
          <WalletNavIcon name="wallet" size={20} color={styles.accent.color} />
          <Text style={[styles.label, styles.grow]}>{copy('topup_other_methods', 'Other ways to top up')}</Text>
          <WalletNavIcon name="arrow-right" size={17} color={styles.accent.color} />
        </Pressable>
      </View>}
    </ScrollView>
    {guideOpen&&step?<WalletTopupGuide step={step} index={Math.min(index,steps.length-1)} count={steps.length} anchor={shownAnchor} viewport={viewport} ready={ready} onNext={nextStep} onClose={onGuideClose}/>:null}
  </View>;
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
  directoryContent: { padding: 18, paddingBottom: 32, gap: 14 },
  directoryGroup: { gap: 8 },
  sectionHeader: {flexDirection:'row',alignItems:'center',minHeight:36,gap:8},
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1' },
  input: { flex: 1, minHeight: 48, color: '#1A2517', fontSize: 15 },
  clear: { minWidth: 28, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  filter: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1', alignItems: 'center', justifyContent: 'center' },
  activeFilter: { backgroundColor: '#DCE8D2' },
  dot: { position: 'absolute', top: 8, right: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: '#BF008E' },
  tabs: { flexDirection: 'row', gap: 12 },
  tab: { minHeight: 43, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 7, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  selectedTab: { borderBottomColor: '#3F6B37' },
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
