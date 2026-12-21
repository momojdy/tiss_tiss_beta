import {generalShoppingText} from '../../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../../lib/wantissLanguage';
import type {WantissLocale} from '../../../../lib/locales';
import {BOTTOM_NAV_CLEARANCE, bottomNavAnchor, bottomNavBackground} from '../../../../shared/ui/bottomNavigation';
import {QUICK_MENU_DOT_SIZES} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import {PreviewChatQuickMenu,type ChatQuickMenuPage} from './PreviewChatQuickMenu';
import type {PreviewChatSession} from './previewSellerChatModel';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, PreviewEmpty, PreviewImage } from './PreviewPrimitives';
import {PreviewReturnTopButton} from './PreviewReturnTopButton';
import { PREVIEW_PRODUCTS, selectPreviewProducts, selectPreviewStoreProducts } from './previewCatalog';
import {previewShopCredibility} from './previewProductEnrichment';
import {PreviewStoreQuickOptions,PreviewStoreUtilitySheet,PreviewStoreState,type StoreUtility,type StoreViewState} from './PreviewStorefrontOverlays';
import { formatShoppingPrice, type PreviewSelection } from './previewTypes';
import {nearShoppingEnd} from '../../../../lib/shoppingScroll';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import { arrivalsOn, buildStoreItems, categoryAtScrollPosition, createCategoryRailController, groupStoreItems, selectArrivalDay, selectStoreItems, storeDays,
  storeMerchandising, storeSearchHints, type StoreFilter, type StoreItem, type StoreSort } from './previewStorefrontModel';

export type CatalogueStoreQuery={query?:string;sort?:'recommended'|'newest'|'priceLow'|'priceHigh';filter?:'all'|'deals'|'new';day?:string};
export type CatalogueStorePage={items:StoreItem[];days:{day:string;count:number}[]|null;count:number};
export type StorefrontResume={pane:Pane;sort:StoreSort;filter:StoreFilter;grid:boolean;query:string;draft:string;selectedDay:string;category:string;collection:string;positions:Record<ScrollingPane,number>};
export function validStorefrontResume(value:unknown):value is StorefrontResume{
 if(!value||typeof value!=='object')return false;
 const x=value as StorefrontResume;
 return ['home','catalog','categories','arrivals'].includes(x.pane)&&['recommended','sales','newest','priceLow','priceHigh'].includes(x.sort)&&FILTERS.some(f=>f.key===x.filter)&&typeof x.grid==='boolean'&&[x.query,x.draft,x.selectedDay,x.category,x.collection].every(v=>typeof v==='string'&&v.length<=120)&&!!x.positions&&['home','catalog','categories'].every(k=>Number.isFinite(x.positions[k as ScrollingPane])&&x.positions[k as ScrollingPane]>=0);
}
type CatalogueStore={
  resume?:StorefrontResume;remember?:(value:StorefrontResume)=>void;
  seller:string;
  preferencesReady:boolean;
  onSaved:()=>void;
  onPrepare:(id:string)=>void;
  cover:(id:string,style:React.ComponentProps<typeof PreviewImage>['style'])=>React.ReactNode;
  load:(query:CatalogueStoreQuery,offset:number)=>Promise<CatalogueStorePage>;
  share:()=>void;
  menu:(close:()=>void)=>React.ReactNode;
};
type StorePageState={items:StoreItem[];offset:number;more:boolean;pending:boolean;error:boolean};
const EMPTY_STORE_PAGE:StorePageState={items:[],offset:0,more:true,pending:false,error:false};
const HOME_QUERY:CatalogueStoreQuery={};

function useCatalogueStorePages(load:CatalogueStore['load']|undefined,query:CatalogueStoreQuery){
 const [pages,setPages]=useState<Record<string,StorePageState>>({});
 const [days,setDays]=useState<NonNullable<CatalogueStorePage['days']>>([]);
 const [count,setCount]=useState(0);
 const requests=useRef(new Set<string>());
 const generation=useRef(0);
 const key=JSON.stringify(query);
 const homeKey=JSON.stringify(HOME_QUERY);
 const read=useCallback((args:CatalogueStoreQuery,page:StorePageState)=>{
  if(!load||!page.more)return;
  const id=JSON.stringify(args);
  if(requests.current.has(id))return;
  requests.current.add(id);
  const version=generation.current;
  setPages(previous=>({...previous,[id]:{...page,pending:true,error:false}}));
  load(args,page.offset).then(result=>{
   if(generation.current!==version)return;
   if(result.days)setDays(result.days);
   setCount(result.count);
   setPages(previous=>({...previous,[id]:{
    items:[...page.items,...result.items.filter(item=>!page.items.some(old=>old.product.id===item.product.id))],
    offset:page.offset+result.items.length,more:result.items.length===30,pending:false,error:false,
   }}));
  }).catch(()=>{if(generation.current===version)setPages(previous=>({...previous,[id]:{...page,pending:false,error:true}}));})
   .finally(()=>{if(generation.current===version)requests.current.delete(id);});
 },[load]);
 useEffect(()=>{
  if(!load)return;
  return()=>{generation.current++;requests.current.clear();};
 },[load]);
 useEffect(()=>{if(load&&!pages[homeKey])read(HOME_QUERY,EMPTY_STORE_PAGE);},[homeKey,load,pages,read]);
 useEffect(()=>{if(load&&!pages[key])read(query,EMPTY_STORE_PAGE);},[key,load,pages,query,read]);
 const home=pages[homeKey]??EMPTY_STORE_PAGE;
 const selected=pages[key]??EMPTY_STORE_PAGE;
 return {home,selected,days,count,next:(homePane=false,retry=false)=>{
  const page=homePane?home:selected;
  if(!page.pending&&(!page.error||retry))read(homePane?HOME_QUERY:query,page);
 }};
}

type Props = {
  sellerId: string; catalogue?:CatalogueStore; initialQuery?:string; initialPane?: 'home' | 'catalog'; favorites: readonly string[]; following: boolean; cartCount: number;
  active?: boolean;
  onBack: () => void; onProduct: (id: string) => void; onToggleFavorite: (id: string) => void;
  onToggleFollow: () => void; onCart: () => void; onMessage: (sellerId: string) => void; onExitHome: () => void;
  onAddToCart: (id: string, selection: PreviewSelection) => void; selectionFor?: (id: string) => PreviewSelection | undefined;
};
type Pane = 'home' | 'catalog' | 'categories' | 'arrivals';
type ScrollingPane = Exclude<Pane, 'arrivals'>;
type IconName = keyof typeof Feather.glyphMap;
const DOCK: readonly { key: 'catalog' | 'message' | 'arrivals'; label: string }[] = [
  {key: 'catalog', label: 'Products'}, {key: 'message', label: 'Message'}, {key: 'arrivals', label: 'New'},
];
const SHOP_HOME_SIZE = 52;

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
  {key: 'popular', label: 'Popular'}, {key:'voucher',label:'Vouchers'}, {key:'edition',label:'Shop editions'}, {key:'local',label:'Local delivery'},
  {key: 'saved', label: 'Saved'}, {key: 'recent', label: 'Recently viewed'},
];
const IDENTITY_HEIGHT = 77;
const TOP_HEIGHT = 44;
const INNER_TABS_HEIGHT = 37;
const CALENDAR_STRIP_HEIGHT = 52;
const dayLabel = (day: string,locale:WantissLocale='en') => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(locale==='ht'?'fr-HT':locale, {month: 'short', day: 'numeric'});
};

function ShopIcon({name, label, onPress, testID, tint}: {
  name: IconName; label: string; onPress: () => void; testID?: string; tint?: string;
}) {
 const {styles:s,colors}=useTheme();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({pressed}) => [s.iconButton, pressed && {opacity: .55}]}>
    <Feather name={name} size={19} color={tint??colors.ink}/>
  </Pressable>;
}
function ShopMark({name, compact = false}: {name: string; compact?: boolean}) {
 const {styles:s,colors}=useTheme();
  return <View style={[s.mark, compact && s.smallMark]}><Text style={[s.markText, compact && {fontSize: 11}]}>{name.slice(0, 2).toUpperCase()}</Text></View>;
}
export function useShoppingStorefrontTheme(){return useTheme();}

export function ShoppingArrivalCard({id,title,price,merch,photo,isNew,onOpen,onQuick,quickUnavailable=false,liveDetails,publishedLabel}:{
 id:string;title:string;price:string;merch:string;photo:React.ReactNode;isNew:boolean;onOpen:()=>void;onQuick:()=>void;quickUnavailable?:boolean;liveDetails?:React.ReactNode;publishedLabel?:string;
}){
 const {styles:s,colors}=useTheme();
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 return <View style={[s.product,s.gridProduct]}>
  <Pressable accessibilityRole="button" accessibilityLabel={title+', '+price} testID={'preview-store-product-'+id}
   onPress={onOpen} style={({pressed})=>[s.productMain,s.gridMain,s.arrivalProductMain,pressed&&{opacity:.74}]}>
   <View style={[s.photo,s.gridPhoto]}>
    {photo}
    {isNew?<View style={[s.photoLabel,!!liveDetails&&{backgroundColor:'#29232AB8'}]}><Text style={[s.photoLabelText,!!liveDetails&&{fontWeight:'400'}]}>{publishedLabel??t('NEW')}</Text></View>:null}
   </View>
   <View style={[s.gridCopy,s.arrivalProductCopy]}>
    <Text numberOfLines={liveDetails?2:1} style={[s.productTitle,!!liveDetails&&{fontWeight:'400'}]}>{title}</Text>
    <Text numberOfLines={1} style={s.merch}>{merch}</Text>
    <View style={[s.priceArea,s.arrivalPriceArea]}><View style={s.priceLine}><Text style={[s.price,!!liveDetails&&{fontWeight:'400',fontSize:14}]}>{price}</Text></View></View>
    {liveDetails}
   </View>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={t(quickUnavailable?'View availability for {title}':'Choose options for {title}',{title})}
   hitSlop={5} testID={'preview-store-action-'+id} onPress={onQuick} style={s.productAction}>
   <Feather name="shopping-cart" size={16} color={colors.accent}/>
  </Pressable>
 </View>;
}
function ShopProduct({item, grid = false, arrivals = false, category = false, saved, onOpen, onSave, onQuick, onMeasure, cover}: {
  cover?:CatalogueStore['cover'];
  item: StoreItem; grid?: boolean; arrivals?: boolean; category?: boolean; saved: boolean; onOpen: () => void; onSave: () => void; onQuick?: () => void; onMeasure?: (id:string,y:number)=>void;
}) {
 const {styles:s,colors}=useTheme();
  const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 const p = item.product;
  const photo=cover?cover(p.id,{width:'100%',height:'100%'}):<PreviewImage source={p.images[0]} style={{width:'100%',height:'100%'}} showSkeleton/>;
  if(arrivals&&grid)return <ShoppingArrivalCard id={p.id} title={p.title} price={formatShoppingPrice(p)}
    merch={storeMerchandising(item).slice(0,2).join(' · ')}
    photo={photo}
    isNew={!!p.isNew} onOpen={onOpen} onQuick={onQuick??onOpen}/>;

  return <View style={[s.product, grid && s.gridProduct, category && s.categoryProduct]} onLayout={onMeasure?event=>onMeasure(p.id,event.nativeEvent.layout.y):undefined}>
    <Pressable accessibilityRole="button" accessibilityLabel={p.title + ', ' + formatShoppingPrice(p)}
      testID={'preview-store-product-' + p.id} onPress={onOpen} style={({pressed}) => [s.productMain, grid && s.gridMain, arrivals && s.arrivalProductMain, pressed && {opacity: .74}]}>
      <View style={[s.photo, grid && s.gridPhoto, category && s.categoryPhoto]}>
        {photo}
        {p.isNew ? <View style={s.photoLabel}><Text style={s.photoLabelText}>{t('NEW')}</Text></View> : null}
      </View>
      <View style={[s.productCopy, grid && s.gridCopy, arrivals && s.arrivalProductCopy]}>
        <Text numberOfLines={grid ? 1 : 2} style={s.productTitle}>{p.title}</Text>
        {!arrivals ? <Text numberOfLines={1} style={s.productSub}>{p.subtitle}</Text> : null}
        <Text numberOfLines={1} style={s.merch}>{storeMerchandising(item).slice(0,2).join(' · ')}</Text>
        <View style={[s.priceArea, arrivals && s.arrivalPriceArea]}>
          <View style={s.priceLine}><Text style={s.price}>{formatShoppingPrice(p)}</Text>
            {!arrivals && p.originalPrice ? <Text numberOfLines={1} style={s.strike}>{formatShoppingPrice(p,p.originalPrice)}</Text> : null}
          </View>
          {!arrivals && !cover ? <Text numberOfLines={1} style={s.meta}>{item.sold.toLocaleString('en')} products · {p.rating.toFixed(1)}</Text> : null}
        </View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t(arrivals?'Choose options for {title}':saved?'Unsave {title}':'Save {title}',{title:p.title})}
      accessibilityState={arrivals ? undefined : {selected: saved}} hitSlop={5} testID={'preview-store-action-'+p.id} onPress={arrivals ? (onQuick ?? onOpen) : onSave} style={s.productAction}>
      {arrivals ? <Feather name="shopping-cart" size={16} color={colors.accent}/> :
        <Svg width={16} height={16} viewBox="0 0 24 24" fill={saved ? colors.accent : 'none'}
          stroke={saved ? colors.accent : colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </Svg>}
    </Pressable>
  </View>;
}
function ProductGrid({items, arrivals = false, favorites, onOpen, onSave, onQuick, onMeasure, cover}: {
  cover?:CatalogueStore['cover'];
  items: readonly StoreItem[]; arrivals?: boolean; favorites: readonly string[];
  onOpen: (id: string) => void; onSave: (id: string) => void; onQuick?: (id:string)=>void; onMeasure?: (id:string,y:number)=>void;
}) {
 const {styles:s,colors}=useTheme();
  return <View style={s.grid}>{items.map(item =>
    <ShopProduct key={item.product.id} item={item} cover={cover} grid arrivals={arrivals} saved={favorites.includes(item.product.id)}
      onOpen={() => onOpen(item.product.id)} onSave={() => onSave(item.product.id)} onQuick={onQuick?()=>onQuick(item.product.id):undefined} onMeasure={onMeasure}/>)}</View>;
}

/** Seller-scoped design scene. No source, network, persistence or production commerce calls. */
export function PreviewStorefrontScreen({sellerId,catalogue,initialQuery='', initialPane = 'catalog', active = true, favorites, following, cartCount, onBack, onProduct,
  onToggleFavorite, onToggleFollow, onCart, onMessage, onExitHome, onAddToCart, selectionFor}: Props) {
 const {styles:s,colors}=useTheme();
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
  const insets = useSafeAreaInsets();
  const {fontScale} = useWindowDimensions();
  const calendarStripHeight = CALENDAR_STRIP_HEIGHT + Math.ceil(Math.max(0, fontScale - 1) * 42);
  const dockClearance = BOTTOM_NAV_CLEARANCE + 8;
  const [anchor] = useState(() => new Date());
  const sampleItems = useMemo(() => catalogue?[]:buildStoreItems(selectPreviewStoreProducts(sellerId), sellerId, anchor), [catalogue,sellerId,anchor]);
  const resume=catalogue?.resume;const firstPane=resume?.pane??initialPane;
  const [selectedDay,setSelectedDay]=useState(()=>resume?.selectedDay??(catalogue?'':storeDays(anchor)[0]));
  const originalListings=useMemo(()=>selectPreviewProducts({sellerId}),[sellerId]);
  const credibility=useMemo(()=>previewShopCredibility(sellerId,originalListings,following),[sellerId,originalListings,following]);
  const [pane, setPane] = useState<Pane>(firstPane);
  const activePane = useRef<Pane>(firstPane);
  const [visited, setVisited] = useState<Pane[]>([firstPane]);
  const [sort, setSort] = useState<StoreSort>(resume?.sort??'recommended');
  const [filter, setFilter] = useState<StoreFilter>(resume?.filter??'all');
  const [grid, setGrid] = useState(resume?.grid??false);
  const [draft, setDraft] = useState(resume?.draft??'');
  const [query, setQuery] = useState(resume?.query??'');
  const [menu, setMenu] = useState(false);
  const [utility,setUtility]=useState<StoreUtility|null>(null);
  const [quickId,setQuickId]=useState<string|null>(null);
  const [viewState,setViewState]=useState<StoreViewState>('ready');
  const [unread,setUnread]=useState(catalogue?0:1);
  const [collection,setCollection]=useState(resume?.collection??'');
  const [hintIndex,setHintIndex]=useState(0);
  const [searchFocused,setSearchFocused]=useState(false);
  const blocked=menu||utility!==null||quickId!==null;
  const [notice, setNotice] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [compact, setCompact] = useState(false);
  // Categories is a dedicated, stable two-column viewport. Never render a
  // half-collapsed identity or let its scrolling products resize the chrome.
  const categoryPane = pane === 'categories';
  const showCompact = categoryPane || compact;
  const [category, setCategory] = useState(resume?.category??'');
  const storeQuery=useMemo<CatalogueStoreQuery>(()=>pane==='home'?HOME_QUERY:pane==='arrivals'?
    (selectedDay?{day:selectedDay}:HOME_QUERY):{
      ...(query?{query}:{}),
      ...(sort!=='recommended'&&sort!=='sales'?{sort}:{}),
      ...(filter==='deals'||filter==='new'?{filter}:{}),
    },[pane,selectedDay,query,sort,filter]);
  const live=useCatalogueStorePages(catalogue?.load,storeQuery);
  const items=catalogue?live.home.items:sampleItems;
  const seller=catalogue?.seller??items[0]?.product.sellerName??'Shop';
  const hints=useMemo(()=>{
    const titles=storeSearchHints(items,seller);
    return initialQuery?[...new Set([initialQuery,...titles])]:titles;
  },[initialQuery,items,seller]);
  const days = useMemo(() => catalogue?live.days.map(day=>day.day):storeDays(anchor), [anchor,catalogue,live.days]);
  useEffect(()=>{
    if(catalogue&&!selectedDay&&live.days.length)setSelectedDay(live.days.find(day=>day.count>0)?.day??live.days[0].day);
  },[catalogue,selectedDay,live.days]);
  const countDay=(day:string)=>catalogue?live.days.find(row=>row.day===day)?.count??0:arrivalsOn(items,day).length;
  const catalog = useMemo(() => catalogue?selectStoreItems(live.selected.items,'','recommended',filter==='recent'?'recent':'all',favorites,recent):
   selectStoreItems(items, query, sort, filter, favorites, recent).filter(item=>!collection||item.section===collection), [catalogue,live.selected.items,items, query, sort, filter, favorites, recent, collection]);
  const catalogIds=catalog.map(item=>item.product.id);
  const catalogKey=(grid?'grid:':'list:')+(catalogue?JSON.stringify(storeQuery):catalogIds.join('|'));
  useEffect(()=>{
    if(!active||blocked||searchFocused||draft||hints.length<2)return;
    const timer=setInterval(()=>setHintIndex(index=>(index+1)%hints.length),3500);
    return ()=>clearInterval(timer);
  },[active,blocked,searchFocused,draft,hints]);
  const sections = useMemo(() => groupStoreItems(catalogue?live.selected.items:selectStoreItems(items, query, 'recommended', 'all')), [catalogue,live.selected.items,items, query]);
  const dayProducts = useMemo(() => catalogue?selectedDay?live.selected.items:[]:arrivalsOn(items, selectedDay), [catalogue,live.selected.items,items, selectedDay]);
  const catalogRef = useRef<ScrollView>(null);
  const categoryRef = useRef<ScrollView>(null);
  const homeRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const positions = useRef<Record<ScrollingPane, number>>({...resume?.positions??{home:0,catalog:0,categories:0}});
  const pendingScroll=useRef<Partial<Record<ScrollingPane,number>>>({...resume?.positions});
  const rememberedRef=useRef(catalogue?.remember);rememberedRef.current=catalogue?.remember;
  const latestState=useRef<StorefrontResume>({pane,sort,filter,grid,query,draft,selectedDay,category,collection,positions:positions.current});
  latestState.current={pane,sort,filter,grid,query,draft,selectedDay,category,collection,positions:positions.current};
  const writeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const flushRemember=()=>{if(writeTimer.current)clearTimeout(writeTimer.current);writeTimer.current=undefined;rememberedRef.current?.({...latestState.current,positions:{...positions.current}});};
  const rememberSoon=()=>{if(rememberedRef.current&&!writeTimer.current)writeTimer.current=setTimeout(flushRemember,250);};
  useEffect(()=>{rememberSoon();},[pane,sort,filter,grid,query,draft,selectedDay,category,collection]);
  useEffect(()=>()=>{if(writeTimer.current)flushRemember();},[]);
  const resumeScroll=(key:ScrollingPane,height:number,viewport:number)=>{const desired=pendingScroll.current[key];if(!desired||height<=0||viewport<=0)return;const target=Math.min(desired,Math.max(0,height-viewport));const ref=key==='catalog'?catalogRef:key==='home'?homeRef:categoryRef;ref.current?.scrollTo({y:target,animated:false});if(target>=desired)delete pendingScroll.current[key];};
  const resumeMetrics=useRef<Record<ScrollingPane,{height:number;viewport:number}>>({home:{height:0,viewport:0},catalog:{height:0,viewport:0},categories:{height:0,viewport:0}});
  const scrollMeasurement=(key:ScrollingPane,field:'height'|'viewport',value:number)=>{resumeMetrics.current[key][field]=value;const m=resumeMetrics.current[key];resumeScroll(key,m.height,m.viewport);};
  const collapse = useRef(new Animated.Value(0)).current;
  const chromeOffset = useRef(0);
  const categoryGeometry = useRef({viewport: 0, content: 0});
  const categoryLayoutQuery = useRef(query);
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
    setCompact(next >= IDENTITY_HEIGHT);
  };
  const releaseCategoryTarget = useCallback((actualY = positions.current.categories, stopNative = false) => {
    const y = Math.max(0, actualY);
    positions.current.categories = y;
    categoryRail.interrupt(y, stopNative);
  }, [categoryRail]);
  useEffect(() => {
    if (!active && categoryRail.hasTarget()) releaseCategoryTarget(positions.current.categories, true);
  }, [active, categoryRail, releaseCategoryTarget]);
  const flushCategoryTap = () => {
    if (!active || activePane.current !== 'categories' || categoryLayoutQuery.current !== query || !categoryRef.current) return;
    if (!categoryNames.every(name => Number.isFinite(offsets.current[name]))) return;
    const {viewport, content} = categoryGeometry.current;
    categoryRail.flush(offsets.current, viewport, content, reducedMotion, Platform.OS === 'web');
  };
  const scrollToCategory = (title: string) => {
    if (!active || activePane.current !== 'categories' || !categoryNames.includes(title)) return;
    categoryRail.select(title);
    setCategory(title);
    flushCategoryTap();
  };
  const choosePane = (value: Pane) => {
    if (activePane.current === value) {setNotice(''); return;}
    if (activePane.current === 'categories') releaseCategoryTarget(positions.current.categories, true);
    activePane.current = value;
    setVisited(previous => previous.includes(value) ? previous : [...previous, value]);
    setPane(value);
    if (value === 'categories') {
      // Selection and scroll position belong to the retained category pane.
      // Its compact header is independent of the shared collapsing value.
    } else if (value === 'arrivals') {
      // The reference keeps the shop identity and date strip stationary on New.
      // Short/empty date lists must never drive the shared collapsing header.
      updateChrome(0);
    } else updateChrome(positions.current[value]);
    setNotice('');
  };
  const move = (key: ScrollingPane, event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!active) return;
    if(catalogue&&activePane.current===key&&nearShoppingEnd(event.nativeEvent))live.next(key==='home');
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    if(pendingScroll.current[key])return;
    rememberSoon();
    if (key !== 'categories') {
      positions.current[key] = y;
      if (activePane.current === key) {
        updateChrome(y);
      }
      return;
    }
    if (activePane.current !== key) return;
    positions.current.categories = y;
    if (categoryRail.observe(y, Platform.OS === 'web')) return;
    // Manual scrolling synchronizes the rail only; the header never resizes.
    const {viewport, content} = categoryGeometry.current;
    const selected = categoryAtScrollPosition(categoryNames, offsets.current, y, viewport, content);
    if (selected) setCategory(previous => previous === selected ? previous : selected);
  };
  const beginCategoryDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    // A physical drag takes ownership immediately, even mid-transition.
    if (active && activePane.current === 'categories') releaseCategoryTarget(y);
  };
  const resetCatalog = () => {
    delete pendingScroll.current.catalog;positions.current.catalog = 0;rememberSoon();
    catalogRef.current?.scrollTo({y: 0, animated: false});
    updateChrome(0);
  };
  const chooseSort = (value: StoreSort) => {setSort(value); resetCatalog();};
  const chooseFilter = (value: StoreFilter) => {setCollection(''); setFilter(value); setViewState('ready'); choosePane('catalog'); resetCatalog();};
  const openCollection=(title:string)=>{setCollection(title);setFilter('all');setViewState('ready');choosePane('catalog');resetCatalog();};
  const search = (value: string) => {
    const trimmed = value.trim().slice(0, 120);
    setDraft(value.slice(0, 120)); setQuery(trimmed); setFilter('all'); setCollection(''); setViewState('ready');
    categoryRail.interrupt(0);
    if (trimmed !== query) {
      categoryLayoutQuery.current = trimmed;
      categoryGeometry.current = {viewport: 0, content: 0};
      offsets.current = {};
    }
    setCategory(''); positions.current.categories = 0; categoryRef.current?.scrollTo({y: 0, animated: false});
    choosePane('catalog'); resetCatalog();
  };
  const openProduct = (id: string) => {
    if (!active || ![...items,...(catalogue?live.selected.items:[])].some(item => item.product.id === id)) return;
    if (activePane.current === 'categories' && categoryRail.hasTarget()) releaseCategoryTarget(positions.current.categories, true);
    setRecent(previous => [id, ...previous.filter(value => value !== id)]); onProduct(id);
  };
  const back = useCallback(() => {
    if (quickId) {setQuickId(null);return true;}
    if (utility) {setUtility(null);return true;}
    if (menu) {setMenu(false); return true;}
    return false;
  }, [menu,utility,quickId]);
  usePreviewOverlayBack(back);
  const closeOrBack = () => {if (!back()) onBack();};
  const menuAction = (action: () => void) => {setMenu(false); action();};
  // A changed date mounts a fresh native list at its natural zero offset.
  // Re-selecting the current date leaves its list and scroll position alone.
  const selectDay = (day: string) => setSelectedDay(previous => selectArrivalDay(previous, day, days));
  const renderPane = (key: Pane, child: React.ReactNode) => visited.includes(key) ?
    <View key={key} pointerEvents={pane === key && !blocked && viewState==='ready' ? 'auto' : 'none'} accessibilityElementsHidden={pane !== key || blocked || viewState!=='ready'}
      importantForAccessibility={pane === key && !blocked && viewState==='ready' ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, {opacity: pane === key ? 1 : 0}]}>{child}</View> : null;
  const openMessage = () => {
    if (!catalogue&&!items.length) {setNotice('No conversation yet.'); return;}
    setNotice('');setUnread(0);setUtility(null);
    onMessage(sellerId);
  };
  const follow = <Pressable disabled={!!catalogue&&!catalogue.preferencesReady} accessibilityRole="button" accessibilityState={{selected: following}} accessibilityLabel={following ? 'Unfollow shop' : 'Follow shop'}
    onPress={onToggleFollow} testID="preview-store-follow" style={[s.follow, following && s.following]}><Text style={[s.followText, following && {color: colors.accent}]}>{following ? 'Following' : '+ Follow'}</Text></Pressable>;
  const empty = (title: string, message: string) => <PreviewEmpty title={title} message={message} actionLabel="View all products"
    onAction={() => {search(''); chooseFilter('all');}}/>;
  const tile = (item: StoreItem, inCategory = false) => <ShopProduct key={item.product.id} item={item} cover={catalogue?.cover} category={inCategory}
    saved={favorites.includes(item.product.id)} onOpen={() => openProduct(item.product.id)} onSave={() => onToggleFavorite(item.product.id)}/>;
  const liveStatus=(homePane=false)=>{
    const page=homePane?live.home:live.selected;
    if(!catalogue)return null;
    if(page.error)return <PreviewEmpty title="Could not load products" message="Try loading this shop again." actionLabel="Retry" onAction={()=>live.next(homePane,true)}/>;
    return page.pending?<ActivityIndicator color={colors.accent}/>:null;
  };
  const menuItems: {name: IconName; label: string; action: () => void}[] = catalogue?[
    {name:'home',label:'Wantiss Home',action:onExitHome},
    {name:'share-2',label:'Share',action:catalogue.share},
    {name:'heart',label:'Saved',action:catalogue.onSaved},
    {name:'user-check',label:following?'Unfollow':'Follow',action:onToggleFollow},
    {name:'shopping-cart',label:'Cart',action:onCart},
    {name:'clock',label:'Recent',action:()=>chooseFilter('recent')},
  ]:[
    {name: 'message-circle', label: 'Messages', action: openMessage},
    {name: 'home', label: 'Wantiss Home', action: onExitHome},
    {name: 'share-2', label: 'Share', action: () => setUtility('share')},
    {name:'user',label:'My Wantiss',action:()=>setUtility('account')},
    {name:'package',label:'My orders',action:()=>setUtility('orders')},
    {name: 'heart', label: 'Saved', action: () => chooseFilter('saved')},
    {name: 'shopping-cart', label: 'Cart' + (cartCount ? ' (' + cartCount + ')' : ''), action: onCart},
    {name: 'clock', label: 'Recent', action: () => chooseFilter('recent')},
    {name: 'user-check', label: following ? 'Unfollow' : 'Follow', action: onToggleFollow},
    {name: 'help-circle', label: 'Customer service', action: () => setUtility('support')},
    {name: 'edit-3', label: 'Feedback', action: () => setUtility('feedback')},
    {name: 'flag', label: 'Report', action: () => setUtility('report')},
    {name:'layers',label:'Display options',action:()=>setUtility('states')},
  ];
  return <View style={s.screen} testID="preview-storefront-screen">
    <View pointerEvents="none" testID="preview-store-safe-area" style={{height:catalogue?100-TOP_HEIGHT:insets.top,backgroundColor:s.top.backgroundColor}}/>
    <View style={s.top} testID="preview-store-header" accessibilityElementsHidden={blocked} importantForAccessibility={blocked?'no-hide-descendants':'auto'}>
      <ShopIcon name="chevron-left" label="Back" onPress={closeOrBack} testID="preview-store-back"/>
      {showCompact ? <ShopMark compact name={seller}/> : null}
      <View style={s.search}>
        <TextInput accessibilityLabel="Search this shop" testID="preview-store-search" value={draft} onChangeText={setDraft}
          onSubmitEditing={() => search(draft)} placeholder={hints[hintIndex%hints.length]??seller+' finds'} placeholderTextColor={colors.muted} onFocus={()=>setSearchFocused(true)} onBlur={()=>setSearchFocused(false)}
          returnKeyType="search" maxLength={120} style={s.searchInput}/>
        {draft ? <Pressable accessibilityRole="button" accessibilityLabel="Clear shop search" onPress={() => search('')} style={s.searchControl}><Feather name="x" size={14} color={colors.muted}/></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Submit shop search" onPress={() => search(draft)} style={s.searchControl}><Feather name="search" size={18} color={colors.ink}/></Pressable>
      </View>
      {showCompact ? follow : null}
      <>{catalogue?<Pressable accessibilityRole="button" accessibilityLabel={t("Open Wantiss quick menu")} onPress={()=>setMenu(true)} testID="preview-store-menu" style={s.homeArrivalsMore}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}</Pressable>:<ShopIcon name="more-horizontal" label="Shop menu" onPress={() => setMenu(true)} testID="preview-store-menu"/>}</>
    </View>
    {!categoryPane ? <Animated.View testID="preview-store-expanded-identity" style={[s.identityClip, {height: collapse.interpolate({inputRange: [0, IDENTITY_HEIGHT], outputRange: [IDENTITY_HEIGHT, 0], extrapolate: 'clamp'}),
      opacity: collapse.interpolate({inputRange: [0, IDENTITY_HEIGHT], outputRange: [1, 0], extrapolate: 'clamp'})}]}
      pointerEvents={compact ? 'none' : 'auto'} accessibilityElementsHidden={compact} importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}>
      <View style={s.identity}>
        <ShopMark name={seller}/>
        <View style={s.flex}><View style={s.nameLine}><Text numberOfLines={1} style={s.sellerName}>{seller}</Text><Text style={s.shopBadge}>{t('SHOP')}</Text></View>
          {catalogue?null:<View style={s.ratingLine}><Feather name="star" size={11} color={colors.accent}/><Text style={s.rating}>{items.length ? (items.reduce((sum, item) => sum + item.product.rating, 0) / items.length).toFixed(1) : '—'}</Text><Text numberOfLines={1} style={s.meta}>· {credibility.followers.toLocaleString('en-PH')} followers</Text></View>}
        </View>{catalogue?<ShopIcon name="share-2" label="Share shop" onPress={catalogue.share}/>:null}{!compact ? follow : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.trust} contentContainerStyle={s.trustContent}>
        {(catalogue?[...(live.days.some(day=>day.count>0)?[t('New arrivals')]:[]),t('{count} products',{count:live.count})]:[...credibility.badges, originalListings.reduce((total,item)=>total+item.reviewCount,0).toLocaleString('en-PH')+' reviews', items.length+' products']).map((label, i) =>
          <View key={label} style={s.trustLabel}><Feather name={i === 0 ? 'shield' : i === 1 ? 'shopping-bag' : i === 2 ? 'star' : 'truck'} size={11} color={i === 0 ? colors.gold : colors.accent}/><Text style={s.trustText}>{label}</Text></View>)}
      </ScrollView>
    </Animated.View> : null}
    {(pane === 'catalog' || pane === 'categories') ? <View style={s.innerTabs} testID="preview-store-inner-tabs">
      {([{key: 'catalog', label: 'Products'}, {key: 'categories', label: 'Categories'}] as const).map(tab =>
        <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{selected: pane === tab.key}} testID={'preview-store-tab-' + tab.key}
          onPress={() => choosePane(tab.key)} style={[s.innerTab, pane === tab.key && s.innerTabActive]}><Text style={[s.innerTabText, pane === tab.key && s.selectedText]}>{t(tab.label)}</Text></Pressable>)}
    </View> : null}
    {pane === 'catalog' ? <>
      <View style={s.sortBar}>
        {([{key: 'recommended', label: 'Recommended'}, {key: 'sales', label: 'Sales'}, {key: 'newest', label: 'Newest'}] as const).map(option =>
          <Pressable key={option.key} testID={'preview-store-sort-' + option.key} accessibilityRole="button" disabled={!!catalogue&&option.key==='sales'} accessibilityState={{selected: sort === option.key}}
            onPress={() => chooseSort(option.key)} style={s.sortButton}><Text style={[s.sortText, sort === option.key && s.selectedText]}>{t(option.label)}</Text></Pressable>)}
        <Pressable testID="preview-store-sort-price" accessibilityRole="button" accessibilityLabel={'Price sort, ' + (sort === 'priceLow' ? 'low to high' : sort === 'priceHigh' ? 'high to low' : 'not selected')}
          onPress={() => chooseSort(sort === 'priceLow' ? 'priceHigh' : 'priceLow')} style={s.sortButton}>
          <Text style={[s.sortText, sort.startsWith('price') && s.selectedText]}>{t('Price')}</Text><Feather name={sort === 'priceHigh' ? 'arrow-down' : 'arrow-up'} size={12} color={sort.startsWith('price') ? colors.accent : colors.muted}/>
        </Pressable>
        <View style={s.flex}/><ShopIcon name={grid ? 'list' : 'grid'} label={grid ? 'List layout' : 'Grid layout'} testID="preview-store-layout" onPress={() => {setGrid(value => !value);resetCatalog();}}/>
      </View>
      {!compact || filter !== 'all' || !!collection ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={s.filtersContent}>
        {collection?<Pressable accessibilityRole="button" accessibilityLabel="Clear collection" onPress={()=>chooseFilter('all')} style={[s.filter,s.filterActive]}><Text style={[s.filterText,s.selectedText]}>{collection} ×</Text></Pressable>:null}
        {FILTERS.filter(option=>!catalogue||['all','deals','new','recent'].includes(option.key)).map(option => <Pressable key={option.key} accessibilityRole="button" accessibilityState={{selected: filter === option.key}}
          onPress={() => chooseFilter(option.key)} style={[s.filter, filter === option.key && s.filterActive]}><Text style={[s.filterText, filter === option.key && s.selectedText]}>{t(option.label)}</Text></Pressable>)}
      </ScrollView> : null}
    </> : null}
    {notice ? <View style={s.noticeRow}><Text accessibilityLiveRegion="polite" style={[s.notice, s.flex]}>{notice}</Text><ShopIcon name="x" label="Dismiss notice" onPress={() => setNotice('')}/></View> : null}
    <View style={s.body}>
      {renderPane('catalog', <ScrollView ref={catalogRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        testID="preview-store-catalog" onLayout={e=>scrollMeasurement('catalog','viewport',e.nativeEvent.layout.height)} onContentSizeChange={(_w,h)=>scrollMeasurement('catalog','height',h)} onScrollBeginDrag={()=>{delete pendingScroll.current.catalog;}} onScrollEndDrag={rememberSoon} onMomentumScrollEnd={rememberSoon} onScroll={event => move('catalog', event)} scrollEventThrottle={16} contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]}>
        {catalog.length ? <View key={catalogKey}>{grid ? <ProductGrid items={catalog} cover={catalogue?.cover} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/> : catalog.map(item => tile(item))}</View> :
          !catalogue||(!live.selected.pending&&!live.selected.error)?empty('No matching finds', 'Try another search or clear the shop filter.'):null}
        {liveStatus()}
      </ScrollView>)}
      {renderPane('categories', <View style={s.categoryBody} testID="preview-store-categories">
        <ScrollView style={s.rail} showsVerticalScrollIndicator={false} contentContainerStyle={[s.railContent, {paddingBottom: dockClearance}]}>
          {sections.map(section => {const selected = (category || sections[0]?.title) === section.title; return <Pressable key={section.title}
            testID={'preview-store-category-' + section.title} accessibilityRole="button" aria-pressed={selected} accessibilityState={{selected}}
            onPress={() => scrollToCategory(section.title)}
            style={[s.railItem, selected && s.railActive]}><Text style={[s.railText, selected && s.selectedText]}>{section.title}</Text></Pressable>;})}
          {([{key:'new',label:'New arrivals'},{key:'popular',label:'Bestsellers'},{key:'deals',label:'Special offers'}] as const).filter(option=>!catalogue||option.key!=='popular').map(option=><Pressable key={option.key} testID={'preview-store-collection-'+option.key} accessibilityRole="button" onPress={()=>chooseFilter(option.key)} style={s.railItem}><Text style={s.railText}>{t(option.label)} ↗</Text></Pressable>)}
        </ScrollView>
        <ScrollView key={'store-category-list-' + query} ref={categoryRef} style={s.flex}
          testID="preview-store-category-products"
          showsVerticalScrollIndicator={false} onScroll={event => move('categories', event)} scrollEventThrottle={16}
          onScrollBeginDrag={e=>{delete pendingScroll.current.categories;beginCategoryDrag(e);}} onScrollEndDrag={rememberSoon} onMomentumScrollEnd={rememberSoon} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
          keyboardShouldPersistTaps="handled" removeClippedSubviews={false}
          onLayout={event => {
            if (categoryLayoutQuery.current !== query) return;
            categoryGeometry.current.viewport = event.nativeEvent.layout.height;scrollMeasurement('categories','viewport',event.nativeEvent.layout.height);
            flushCategoryTap();
          }}
          onContentSizeChange={(_width, height) => {
            if (categoryLayoutQuery.current !== query) return;
            categoryGeometry.current.content = height;scrollMeasurement('categories','height',height);
            flushCategoryTap();
          }}
          contentContainerStyle={{paddingHorizontal: 6, paddingBottom: dockClearance}}>
          {sections.length ? <View collapsable={false}>
            {sections.map(section => <View key={section.title} testID={'preview-store-section-' + section.title} collapsable={false} onLayout={event => {
              if (categoryLayoutQuery.current !== query) return;
              offsets.current[section.title] = event.nativeEvent.layout.y;
              flushCategoryTap();
            }}>
              <Pressable style={s.sectionTitle} accessibilityRole="button" accessibilityLabel={'View all '+section.title} onPress={()=>openCollection(section.title)}><Text style={s.sectionText}>{section.title}</Text><Text style={s.meta}>{section.items.length} ›</Text></Pressable>
              {section.items.map(item => tile(item, true))}
            </View>)}
          </View> : empty('No categories found', 'Clear the search to see this shop’s collections.')}
        </ScrollView>
      </View>)}
      {renderPane('arrivals', <View style={s.flex} testID="preview-store-arrivals-pane">
        <View style={s.calendar}>
          <Text style={s.calendarTitle}>{t('New arrivals calendar')}</Text>
          <ScrollView horizontal style={[s.calendarStrip, {height: calendarStripHeight}]}
            testID="preview-store-arrival-calendar" showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled" alwaysBounceHorizontal={false}
            contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
            contentContainerStyle={s.days}>
            {days.map(day => <Pressable key={day} testID={'preview-store-date-' + day} accessibilityRole="button" accessibilityLabel={dayLabel(day,locale)} accessibilityState={{selected: selectedDay === day}}
              onPress={() => selectDay(day)} style={[s.day, selectedDay === day && s.dayActive]}>
              <Text style={[s.daySmall, selectedDay === day && s.selectedText]}>{countDay(day)?t('{count} new',{count:countDay(day)}):'—'}</Text><Text style={[s.dayText, selectedDay === day && s.selectedText]}>{dayLabel(day,locale)}</Text>
            </Pressable>)}
          </ScrollView>
        </View>
        <ScrollView key={'store-arrivals-' + selectedDay} style={s.flex} testID="preview-store-arrivals" onScroll={catalogue?event=>{if(active&&pane==='arrivals'&&nearShoppingEnd(event.nativeEvent))live.next();}:undefined} scrollEventThrottle={16}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false}
          alwaysBounceVertical={false} overScrollMode="never" removeClippedSubviews={false}
          contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]}>
          <Text style={s.arrivalDate}>{selectedDay?dayLabel(selectedDay,locale):null}</Text>
          {dayProducts.length ? <ProductGrid items={dayProducts} cover={catalogue?.cover} arrivals favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite} onQuick={catalogue?catalogue.onPrepare:setQuickId}/> :
            <PreviewEmpty title={t('No new finds on this date')} message={t('Choose another day to explore this shop’s releases.')} actionLabel={t('See latest arrivals')} onAction={days[0]?() => selectDay(days.find(day=>countDay(day)>0)??days[0]):undefined}/>}
          {liveStatus()}
        </ScrollView>
      </View>)}
      {renderPane('home', <ScrollView ref={homeRef} showsVerticalScrollIndicator={false} onLayout={e=>scrollMeasurement('home','viewport',e.nativeEvent.layout.height)} onContentSizeChange={(_w,h)=>scrollMeasurement('home','height',h)} onScrollBeginDrag={()=>{delete pendingScroll.current.home;}} onScrollEndDrag={rememberSoon} onMomentumScrollEnd={rememberSoon} onScroll={event => move('home', event)} scrollEventThrottle={16}
        contentContainerStyle={[s.catalogContent, {paddingBottom: dockClearance}]} testID="preview-store-home">
        {items[0] ? <Pressable accessibilityRole="button" onPress={() => choosePane('catalog')} style={s.homeHero}>
          {catalogue?catalogue.cover(items[0].product.id,s.homeHeroImage):<PreviewImage source={items[0].product.images[0]} style={s.homeHeroImage}/>}<View style={s.homeHeroCopy}>
            <Text style={s.homeTitle}>{seller}</Text><Text style={s.meta}>{t('Explore our collection')}</Text><Text style={s.selectedText}>{t('Shop all')} →</Text></View>
        </Pressable> : null}
        <View style={s.sectionTitle}><Text style={s.calendarTitle}>{t('Shop picks')}</Text><Pressable onPress={() => choosePane('catalog')} accessibilityRole="button"><Text style={s.selectedText}>{t('View all')}</Text></Pressable></View>
        <ProductGrid items={items} cover={catalogue?.cover} favorites={favorites} onOpen={openProduct} onSave={onToggleFavorite}/>
        {liveStatus(true)}
      </ScrollView>)}
      {active && pane==='catalog' && showCompact && catalog.length>0 && viewState==='ready' && !blocked?<PreviewReturnTopButton testID="preview-store-return-top" bottom={dockClearance+49} right={9} onPress={resetCatalog}/>:null}
      {viewState!=='ready'?<PreviewStoreState state={viewState} grid={pane==='arrivals'||grid} onRetry={()=>setViewState('ready')}/>:null}
      {viewState==='ready' && (pane === 'catalog' || pane === 'categories') && showCompact ? <Pressable accessibilityRole="button" accessibilityLabel="Open cart" testID="preview-store-floating-cart"
        onPress={onCart} style={[s.floatingCart, {bottom: dockClearance}]}><Feather name="shopping-cart" color="#fff" size={19}/>{cartCount ? <Text style={s.cartCount}>{Math.min(cartCount, 99)}</Text> : null}</Pressable> : null}
    </View>
    <View pointerEvents="box-none" style={s.dock} accessibilityElementsHidden={blocked}
      importantForAccessibility={blocked ? 'no-hide-descendants' : 'auto'}>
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
              accessibilityLabel={tab.key === 'message' ? t('Message this shop') : t(tab.label)}
              testID={'preview-store-dock-' + tab.key}
              onPress={() => tab.key === 'message' ? openMessage() : choosePane(tab.key)}
              style={({pressed}) => [s.dockItem, pressed && s.dockPressed]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8}
                style={[s.dockText, selected && s.selectedText]}>{t(tab.label)}</Text>
              {tab.key==='message'&&unread>0?<View style={s.unreadDot} accessibilityLabel={unread+' unread message'}/>:null}
            </Pressable>
          </React.Fragment>;
        })}
      </View>
    </View>
    {menu&&catalogue?catalogue.menu(()=>setMenu(false)):menu ? <View style={s.overlay} accessibilityViewIsModal testID="preview-store-menu-sheet">
      <Pressable accessibilityRole="button" accessibilityLabel="Close shop menu" onPress={() => setMenu(false)} style={s.scrim}/>
      <View style={[s.sheet, {paddingBottom: Math.max(insets.bottom, 12)}]}>
        <View style={s.sheetHandle}/>
        <View style={s.menuGrid}>{menuItems.map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => menuAction(item.action)} style={s.menuItem}>
          <View style={s.menuIcon}><Feather name={item.name} size={20} color={colors.ink}/>{item.label==='Messages'&&unread>0?<Text style={s.menuUnread}>{unread}</Text>:null}</View><Text numberOfLines={2} style={s.menuText}>{item.label}</Text>
        </Pressable>)}</View>
        <Pressable accessibilityRole="button" onPress={() => setMenu(false)} style={s.cancel}><Text style={s.cancelText}>{t('Cancel')}</Text></Pressable>
      </View>
    </View> : null}
    {utility&&active?<PreviewStoreUtilitySheet key={utility} utility={utility} seller={seller} bottom={insets.bottom} following={following} cartCount={cartCount}
      savedCount={items.filter(item=>favorites.includes(item.product.id)).length} recentCount={recent.length} onClose={()=>setUtility(null)} onUtility={setUtility}
      onMessage={openMessage} onSaved={()=>{setUtility(null);chooseFilter('saved');}} onRecent={()=>{setUtility(null);chooseFilter('recent');}} onCart={()=>{setUtility(null);onCart();}} onFollow={onToggleFollow}
      onState={value=>{setUtility(null);setViewState(value);}}/>:null}
    {quickId&&active&&items.find(item=>item.product.id===quickId)?<PreviewStoreQuickOptions key={quickId} product={items.find(item=>item.product.id===quickId)!.product} initial={selectionFor?.(quickId)} bottom={insets.bottom} onClose={()=>setQuickId(null)} onAdd={selection=>{onAddToCart(quickId,selection);setQuickId(null);}}/>:null}
  </View>;
}

export function PreviewHomeArrivalsScreen({favorites,onBack,onProduct,onToggleFavorite,onCart,onAddToCart,selectionFor,active=true,onHome,onSaved,onSeller,session}:Pick<Props,'favorites'|'onBack'|'onProduct'|'onToggleFavorite'|'onCart'|'onAddToCart'|'selectionFor'|'active'>&{onHome:()=>void;onSaved:()=>void;onSeller:(id:string)=>void;session:PreviewChatSession}){
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const {dark}=useTheme();
 const [menu,setMenu]=useState<ChatQuickMenuPage|null>(null);
 const insets=useSafeAreaInsets();
 const [anchor]=useState(()=>new Date());
 const days=useMemo(()=>storeDays(anchor),[anchor]);
 const [selectedDay,setSelectedDay]=useState(days[0]);
 const [quickId,setQuickId]=useState<string|null>(null);
 const items=useMemo(()=>[...new Set(PREVIEW_PRODUCTS.map(p=>p.sellerId))].flatMap(sellerId=>buildStoreItems(PREVIEW_PRODUCTS,sellerId,anchor)).filter(item=>item.product.isNew),[anchor]);
 const dayProducts=useMemo(()=>arrivalsOn(items,selectedDay),[items,selectedDay]);
 const quickProduct=items.find(item=>item.product.id===quickId)?.product;
 const selectDay=(day:string)=>setSelectedDay(previous=>selectArrivalDay(previous,day,days));
 const back=useCallback(()=>{if(menu){setMenu(null);return true;}if(quickId){setQuickId(null);return true;}return false;},[quickId,menu]);
 usePreviewOverlayBack(back);
 return <ShoppingArrivalsLayout days={days} selectedDay={selectedDay} count={day=>arrivalsOn(items,day).length}
  selectDay={selectDay} onBack={()=>{if(!back())onBack();}} onCart={onCart} onMenu={()=>setMenu('menu')}
  content={dayProducts.length?<ProductGrid items={dayProducts} arrivals favorites={favorites} onOpen={onProduct} onSave={onToggleFavorite} onQuick={setQuickId}/>:<PreviewEmpty title={t('No new finds on this date')} message={t("Choose another day to explore new products.")} actionLabel={t('See latest arrivals')} onAction={()=>selectDay(days.find(day=>arrivalsOn(items,day).length>0)??days[0])}/>}
  overlay={<>
  {menu&&active?<PreviewChatQuickMenu page={menu} dark={dark} session={session} sellerId={items[0]?.product.sellerId} reducedMotion={false} testID="preview-home-arrivals-quick-menu" onClose={()=>setMenu(null)} onBack={()=>setMenu('menu')} onSeller={id=>{setMenu(null);onSeller(id);}} onAction={action=>{if(action==='home'){setMenu(null);onHome();}else if(action==='saved'){setMenu(null);onSaved();}else setMenu(action);}}/>:null}
  {quickId&&quickProduct&&active?<PreviewStoreQuickOptions key={quickId} product={quickProduct} initial={selectionFor?.(quickId)} bottom={insets.bottom} onClose={()=>setQuickId(null)} onAdd={selection=>{onAddToCart(quickId,selection);setQuickId(null);}}/>:null}
  </>}/>;
}

type ArrivalsLayoutProps={
 days:readonly string[];selectedDay:string;count:(day:string)=>number;selectDay:(day:string)=>void;
 onBack:()=>void;onCart:()=>void;onMenu:()=>void;content:React.ReactNode;overlay?:React.ReactNode;
 live?:boolean;onScroll?:React.ComponentProps<typeof ScrollView>['onScroll'];
};

export function ShoppingArrivalsLayout({days,selectedDay,count,selectDay,onBack,onCart,onMenu,content,overlay,live=false,onScroll}:ArrivalsLayoutProps){
 const {styles:s,colors}=useTheme();
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 const insets=useSafeAreaInsets();
 const {fontScale}=useWindowDimensions();
 const calendarStripHeight=CALENDAR_STRIP_HEIGHT+Math.ceil(Math.max(0,fontScale-1)*42);
 return <View testID={live? "general-home-arrivals-screen":"preview-home-arrivals-screen"} style={s.screen}>
  <View pointerEvents="none" testID="preview-home-arrivals-safe-area" style={{height:live?100-TOP_HEIGHT:insets.top,backgroundColor:s.homeArrivalsHeader.backgroundColor}}/>
  <View style={s.homeArrivalsHeader}><ShopIcon name="chevron-left" label={t("Back")} testID="preview-home-arrivals-back" onPress={onBack}/><Text accessibilityRole="header" style={s.homeArrivalsTitle}>{t('New arrivals')}</Text><ShopIcon name="shopping-cart" label={t("Open cart")} onPress={onCart}/><Pressable testID="preview-home-arrivals-more" accessibilityRole="button" accessibilityLabel={t("Open Wantiss quick menu")} onPress={onMenu} style={s.homeArrivalsMore}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}</Pressable></View>
  <View style={s.body}>
   <View style={s.calendar}>
    <Text style={s.calendarTitle}>{t('New arrivals calendar')}</Text>
    <ScrollView horizontal style={[s.calendarStrip,{height:calendarStripHeight}]} testID="preview-home-arrival-calendar" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" alwaysBounceHorizontal={false} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={s.days}>
     {days.map(day=><Pressable key={day} testID={'preview-home-arrival-date-'+day} accessibilityRole="button" accessibilityLabel={dayLabel(day,locale)} accessibilityState={{selected:selectedDay===day}} onPress={()=>selectDay(day)} style={[s.day,selectedDay===day&&s.dayActive]}><Text style={[s.daySmall,selectedDay===day&&s.selectedText]}>{count(day)?t('{count} new',{count:count(day)}):'—'}</Text><Text style={[s.dayText,selectedDay===day&&s.selectedText]}>{dayLabel(day,locale)}</Text></Pressable>)}
    </ScrollView>
   </View>
   <ScrollView key={'home-arrivals-'+selectedDay}
    onScroll={onScroll} scrollEventThrottle={16} testID="preview-home-arrivals-grid" style={s.flex} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} alwaysBounceVertical={false} overScrollMode="never" removeClippedSubviews={false} contentContainerStyle={[s.catalogContent,{paddingBottom:Math.max(insets.bottom,12)+8}]}>
    <Text style={s.arrivalDate}>{selectedDay?dayLabel(selectedDay,locale):null}</Text>
    {content}
   </ScrollView>
  </View>

  {overlay}
 </View>;
}

const useTheme=()=>useCommerceTheme(s,colors);
const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background}, flex: {flex: 1, minWidth: 0},
  homeArrivalsHeader:{height:TOP_HEIGHT,flexDirection:'row',alignItems:'center',paddingHorizontal:3,backgroundColor:colors.surface},
  homeArrivalsMore:{width:42,height:36,borderRadius:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3},
  homeArrivalsTitle:{flex:1,textAlign:'center',fontSize:15,fontWeight:'500',color:colors.ink},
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
  merch:{fontSize:9,lineHeight:12,color:colors.accent,marginTop:2},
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
  arrivalProductCopy: {flexGrow: 0, flexShrink: 0, flexBasis: 'auto'},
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
  dayActive: {borderBottomColor: colors.accent}, daySmall: {fontSize: 9, color: colors.muted}, dayText: {fontSize: 11, color: colors.ink, marginTop: 3},
  arrivalDate: {fontSize: 12, fontWeight: '600', color: colors.ink, paddingVertical: 7},
  homeHero: {flexDirection: 'row', alignItems: 'center', backgroundColor: colors.blush, borderRadius: 8, overflow: 'hidden', marginBottom: 7},
  homeHeroImage: {width: '48%', aspectRatio: 1.15}, homeHeroCopy: {flex: 1, padding: 12, gap: 7},
  homeTitle: {fontSize: 18, fontWeight: '600', color: colors.ink},
  floatingCart: {position: 'absolute', right: 9, bottom: 10, width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  unreadDot:{position:'absolute',top:10,right:9,width:6,height:6,borderRadius:3,backgroundColor:colors.accent},
  menuUnread:{position:'absolute',top:0,right:0,fontSize:9,color:'#fff',backgroundColor:colors.accent,borderRadius:8,paddingHorizontal:4},
  cartCount: {position: 'absolute', top: 1, right: 1, fontSize: 8, color: colors.accent, backgroundColor: '#fff', borderRadius: 6, paddingHorizontal: 3},
  dock: {...bottomNavAnchor, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 2},
  dockSurface: {height: SHOP_HOME_SIZE, borderRadius: SHOP_HOME_SIZE / 2, backgroundColor: bottomNavBackground(),
    borderWidth: .5, borderColor: '#E8CFE0', elevation: 2, shadowColor: '#000', shadowOpacity: .10,
    shadowRadius: 5, shadowOffset: {width: 0, height: 2}},
  dockHome: {width: SHOP_HOME_SIZE, height: SHOP_HOME_SIZE, borderRadius: SHOP_HOME_SIZE / 2, alignItems: 'center', justifyContent: 'center'},
  dockHomeSelected: {borderColor: colors.accent, backgroundColor: bottomNavBackground('#FFF8FC')},
  dockGroup: {flex: 1, minWidth: 0, borderRadius: 999, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5},
  dockItem: {flex: 1, minWidth: 0, height: SHOP_HOME_SIZE - 2, paddingHorizontal: 2, justifyContent: 'center', alignItems: 'center'},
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
