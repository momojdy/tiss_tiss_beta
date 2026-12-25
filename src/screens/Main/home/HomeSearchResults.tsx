import {GeneralShoppingLineIcon} from './GeneralShoppingLineIcon';
import {GeneralSignatureMenu,type GeneralQuickAction} from './GeneralSignatureMenu';
import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StayzDiscoveryCards } from '../../../lib/StayzDiscoveryCards';
import { useStayzDiscovery } from '../../../lib/useStayzDiscovery';
import { GoodiesDiscoveryCards } from '../../../lib/GoodiesDiscoveryCards';
import { goodiesDiscoveryRpc } from '../../../lib/goodiesDiscoveryRpc';
import { makeGoodiesIntent,type GoodiesDiscoveryIntent } from '../../../lib/homeGoodiesDiscovery';
import { validHomeSearchQuery,readHomeSearch,type HomeSearchPage,type SearchKind } from '../../../lib/homeSearch';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {readGeneralPreferences,readGeneralProductCards,type GeneralProduct} from '../../../lib/generalCommerce';
import {DEFAULT_MARKET_FILTERS,MARKET_SEARCH_PAGE,readMarketSearch,readMarketSuggestions,readMarketShopExamples,modeForTab,type MarketSearchFilters,type MarketSearchTab,type ShoppingContent,type SearchMetadata,type ShopSearchPreviews,type MarketFacets,type PriceRange} from '../../../lib/marketSearch';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {marketSearchCopy,SearchFilterBar,SearchFilterPanel,SearchInlineFilter,type FilterSection,SearchProductResults,SearchResultsLoading,SearchEmptyState} from './MarketSearchPresentation';
import {GeneralCoverMedia} from './GeneralCoverMedia';
import {ShoppingGuide,GuideFeedback,GuideShare,SearchSupportForm,useShoppingGuideCopy} from './HomeShoppingGuide';
import {F_INTER} from './homeConstants';
import {readSearchFootprint,rememberSearchProduct,clearSearchFootprint} from '../../../lib/searchFootprint';
import {QUICK_MENU_DOT_SIZES} from '../../../shared/quickMenu/FloatingQuickMenuButton';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';
import {useSearchExposure} from './useSearchExposure';
import {useDiscoveryReturn} from './useDiscoveryReturn';
import type {LiveSearchReadCache} from '../../../lib/liveSearchReadCache';

export type GuideMode='closed'|'preview'|'expanded';
import {rememberArticleFootprint} from '../../../lib/searchFootprint';
export type SearchResultsPreferences={browseFocus?:{category:string;productId:string;at:number};scrollOffset?:number;kind:SearchKind|undefined;tab?:MarketSearchTab;filters:MarketSearchFilters;list:boolean;browseColumns?:2|3;guideMode?:GuideMode;refinement?:string;guideJourney?:boolean;savedOpen?:boolean};
type Props={readCache?:LiveSearchReadCache;onMenuUniversal?:(action:GeneralQuickAction)=>void;onMenuHome?:()=>void;onMenuMessages?:()=>void;onMenuMe?:()=>void;onMenuCart?:()=>void;onMenuOrders?:()=>void;preferences?:SearchResultsPreferences;onPreferencesChange?:(preferences:SearchResultsPreferences)=>void;owner?:string;onPhoto?:()=>void;onSearch?:(term:string,guide:boolean)=>void;registerBack?:(callback:(()=>boolean)|undefined)=>void;onGuideChange?:(visible:boolean)=>void;guide?:boolean;embedded?:boolean;onEditSearch?:()=>void;query:string;marketId?:string;scope?:string;offline:boolean;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenStayz?:(id:string)=>void;onOpenGeneral?:(product:GeneralProduct)=>void;onOpenGeneralShop?:(product:GeneralProduct)=>void};
type Result={page:HomeSearchPage;until:number;key:string};
const defaultList=(mode:MarketSearchTab)=>mode==='content';
const defaultTabFilters=(mode:MarketSearchTab):MarketSearchFilters=>({...DEFAULT_MARKET_FILTERS,recent:mode==='recent',sort:mode==='recent'?'newest':'relevance'});
const modes:MarketSearchTab[]=['all','deals','products','browse','shops','recent','content'];

const toGeneral=(key:string,page:Awaited<ReturnType<typeof readMarketSearch>>)=>({key,rows:page.products,categories:page.categories,colors:page.colors,attributes:page.attributes,priceRanges:page.priceRanges,content:page.content,metadata:page.metadata,sessionId:page.sessionId,nextOffset:page.has_more?MARKET_SEARCH_PAGE:undefined,error:false});

export function HomeSearchResults({readCache,onMenuUniversal,onMenuHome,onMenuMessages,onMenuMe,onMenuCart,onMenuOrders,preferences,onPreferencesChange,owner,onPhoto,onSearch,registerBack,onGuideChange,guide=false,embedded=false,onEditSearch,query,marketId,scope,offline,onClose,onOpen,onOpenStayz,onOpenGeneral,onOpenGeneralShop}:Props){
  const {copy}=useHome();
  const g=useShoppingGuideCopy();
  const [guideMode,setGuideMode]=useState<GuideMode>(preferences?.guideMode??(guide?'preview':'closed'));
  const guideVisible=guideMode!=='closed';
  const {height}=useWindowDimensions();
  const [browseFocus,setBrowseFocus]=useState(()=>preferences?.browseFocus&&Number.isFinite(preferences.browseFocus.at)&&Date.now()-preferences.browseFocus.at>=0&&Date.now()-preferences.browseFocus.at<15*60_000?preferences.browseFocus:undefined);
  const departing=useRef(false);
  const [refinement,setRefinement]=useState<string|undefined>(preferences?.refinement);
  const effectiveQuery=refinement??query;
  const guideJourney=preferences?.guideJourney??(guide||!!preferences?.refinement);
  const scroll=useRef<ScrollView>(null),sticky=useRef<View>(null);
  const guideHeight=useRef(0);
  const position=useRef(Math.max(0,preferences?.scrollOffset??0)),restoreOffset=useRef(position.current),viewport=useRef(0),contentHeight=useRef(0);
  useEffect(()=>{if(guideMode==='expanded'&&owner&&marketId)void rememberArticleFootprint(owner,marketId,query);},[guideMode,owner,marketId,query]);
  const [panel,setPanel]=useState<'results'|'feedback'|'share'|'menu'|'saved'|'support'|'report'|'footprint'>(preferences?.savedOpen?'saved':'results');
  const [helpful,setHelpful]=useState<boolean|undefined>();
  const [feedbackSession,setFeedbackSession]=useState<string|undefined>();
  const {locale}=useWantissLanguage(),words=marketSearchCopy(locale);
  const [filters,setFilters]=useState<MarketSearchFilters>(preferences?.filters??DEFAULT_MARKET_FILTERS);
  const [list,setList]=useState(preferences?.tab==='browse'?false:preferences?.list??defaultList(preferences?.tab??'all')),[filterPanel,setFilterPanel]=useState<FilterSection>();
  const [browseColumns,setBrowseColumns]=useState<2|3>(preferences?.browseColumns===2?2:3);
  const [savedRevision,setSavedRevision]=useState(0);
  const savedKey=JSON.stringify([owner,marketId,savedRevision,panel]);
  const [saved,setSaved]=useState<{key:string;rows:GeneralProduct[];error?:boolean}>();
  useEffect(()=>{if((panel!=='saved'&&panel!=='footprint')||!owner||!marketId||offline)return;let active=true;const timer=setTimeout(()=>{if(active){active=false;setSaved({key:savedKey,rows:[],error:true});}},rpcMode==='browse'?18000:8500);void (panel==='footprint'?readSearchFootprint(owner,marketId):readGeneralPreferences(marketId).then(value=>value.saved)).then(ids=>readGeneralProductCards(marketId,ids)).then(rows=>{if(active)setSaved({key:savedKey,rows});}).catch(()=>{if(active)setSaved({key:savedKey,rows:[],error:true});}).finally(()=>clearTimeout(timer));return()=>{active=false;clearTimeout(timer);};},[panel,owner,marketId,offline,savedKey]);

  const openProduct=(p:GeneralProduct,next:Partial<SearchResultsPreferences>={})=>{savePreferences({scrollOffset:position.current,...next});departing.current=true;if(owner&&marketId&&onOpenGeneral)void rememberSearchProduct(owner,marketId,p.id);onOpenGeneral?.(p);};
  const filtered=filters.sort!=='relevance'||!!filters.color||!!filters.category||filters.stock||filters.recent||!!filters.deals||!!filters.currency||Object.keys(filters.attributes??{}).length>0;
  const {dark}=useMainAppearance();
  const tint=dark?MAIN_DARK.accent:MAGENTA;
  const [kind,setKind]=useState<SearchKind|undefined>(preferences?preferences.kind:guide?'product':undefined);
  const layouts=useRef<Partial<Record<MarketSearchTab,boolean>>>({});
  const [tab,setTab]=useState<MarketSearchTab>(preferences?.tab??(preferences?.kind==='merchant'?'shops':preferences?.filters.recent?'recent':preferences?.kind==='product'||guide?'products':'all'));
  useEffect(()=>{registerBack?.(()=>{if(filterPanel){setFilterPanel(undefined);return true;}if(panel==='results')return false;if(panel==='saved')onPreferencesChange?.({kind,tab,filters,list,browseColumns,guideMode,refinement,guideJourney,browseFocus,savedOpen:false});setPanel('results');return true;});return()=>registerBack?.(undefined);},[panel,filterPanel,registerBack,kind,tab,filters,list,browseColumns,guideMode,refinement,guideJourney,browseFocus,onPreferencesChange]);
  const rpcMode=modeForTab(tab);
  // Browse is a discovery lane, not an exact search-results list. A detail visit
  // is a new explicit contextual intent; never change the other tabs or filters.
  const focus=tab==='browse'&&filters.sort==='relevance'&&!filters.category&&browseFocus&&
    typeof browseFocus.category==='string'&&validHomeSearchQuery(browseFocus.category)&&
    Number.isFinite(browseFocus.at)?browseFocus:undefined;
  const requestQuery=focus?.category??effectiveQuery;
  const requestFilters=React.useMemo(()=>focus?{...filters,category:focus.category}:filters,[filters,focus?.category]);

  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<Result>();
  const [state,setState]=useState<'loading'|'ready'|'error'|'unavailable'|'invalid'>('loading');
  const [paging,setPaging]=useState(false);
  const [elapsed,setElapsed]=useState(false);
  const [general,setGeneral]=useState<{key:string;rows:GeneralProduct[];categories:string[];colors:string[];attributes?:MarketFacets;priceRanges?:PriceRange[];content?:ShoppingContent;metadata?:SearchMetadata;sessionId?:string;nextOffset?:number;error?:boolean}>();
  const [generalPaging,setGeneralPaging]=useState<string>();
  const facetScope=JSON.stringify([owner,marketId,requestQuery]);
  const [lastFacets,setLastFacets]=useState<{scope:string;colors:string[];categories:string[];facets:MarketFacets;priceRanges:PriceRange[]}>();
  const [guideTerms,setGuideTerms]=useState<{key:string;terms:string[]}>();
  const generalRequest=useRef<AbortController|undefined>(undefined);
  const pending=useRef<AbortController|null>(null);
  const submitted=useRef(false);
  const key=JSON.stringify([owner,requestQuery,marketId,kind,tab,revision,requestFilters,focus?.at]);
  const dataKey=JSON.stringify([owner,marketId,requestQuery,rpcMode,requestFilters,...(focus?[focus.at]:[])]);
  const cachedPage=owner&&!offline?readCache?.results.get(dataKey):undefined;
  const generalEnabled=!!marketId&&!offline&&(kind==='merchant'?!!onOpenGeneralShop:!!onOpenGeneral);
  useDiscoveryReturn(generalEnabled&&tab==='browse'&&filters.sort==='relevance'&&panel==='results',()=>{readCache?.results.delete(dataKey);restoreOffset.current=0;scroll.current?.scrollTo({y:0,animated:false});setRevision(value=>value+1);});
  const serviceEnabled=!filtered&&!offline&&!!marketId&&!refinement&&(tab==='all'||tab==='products');
  useEffect(()=>{
    if(!generalEnabled||!marketId)return;
    setGeneralPaging(undefined);
    const warm=owner?readCache?.results.get(dataKey):undefined;
    if(warm){setGeneral(toGeneral(key,warm));setLastFacets({scope:facetScope,colors:warm.colors,categories:warm.categories,facets:warm.attributes,priceRanges:warm.priceRanges});return()=>{generalRequest.current?.abort();generalRequest.current=undefined;};}
    let active=true;const controller=new AbortController();
    const timer=setTimeout(()=>{controller.abort();if(active)setGeneral({key,rows:[],categories:[],colors:[],error:true});},rpcMode==='browse'?18000:8500);
    readMarketSearch(marketId,requestQuery,controller.signal,rpcMode,requestFilters,0,owner?{}:undefined).then(page=>{
      if(active&&!controller.signal.aborted){
        if(owner)readCache?.results.set(dataKey,page);
        setGeneral(toGeneral(key,page));
        setLastFacets({scope:facetScope,colors:page.colors,categories:page.categories,facets:page.attributes,priceRanges:page.priceRanges});
      }
    }).catch(()=>{if(active&&!controller.signal.aborted)setGeneral({key,rows:[],categories:[],colors:[],error:true});}).finally(()=>clearTimeout(timer));
    return()=>{active=false;controller.abort();clearTimeout(timer);generalRequest.current?.abort();generalRequest.current=undefined;};
  },[generalEnabled,key,marketId,requestQuery,rpcMode,requestFilters,facetScope,dataKey,owner,readCache]);
  const generalResult=generalEnabled?(general?.key===key?general:cachedPage?toGeneral(key,cachedPage):undefined):undefined;
  const showGeneral=!!generalResult?.rows.length;
  const exposure=useSearchExposure(marketId,generalResult?.sessionId,panel==='results'&&!filterPanel&&!offline,scroll,sticky);
  const openResultProduct=(p:GeneralProduct)=>{
    exposure.click(p.id);
    const category=p.category?.trim();
    if(tab==='browse'&&filters.sort==='relevance'&&!filters.category&&category&&validHomeSearchQuery(category)){
      openProduct(p,{browseFocus:{category,productId:p.id,at:Date.now()},scrollOffset:0});
    }else openProduct(p);
  };
  const openResultShop=onOpenGeneralShop?(p:GeneralProduct)=>{exposure.click(p.id);savePreferences({scrollOffset:position.current});onOpenGeneralShop(p);}:undefined;
  const [shopExamples,setShopExamples]=useState<{key:string;rows:ShopSearchPreviews}>();
  useEffect(()=>{
   if(kind!=='merchant'||!marketId||!generalResult?.rows.length||offline)return;
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
   void readMarketShopExamples(marketId,effectiveQuery,generalResult.rows,controller.signal,filters,rows=>{if(!controller.signal.aborted)setShopExamples({key,rows});}).then(rows=>{
    if(!controller.signal.aborted)setShopExamples({key,rows});
   }).finally(()=>clearTimeout(timer));
   return()=>{controller.abort();clearTimeout(timer);};
  },[kind,marketId,generalResult?.rows,key,effectiveQuery,filters,offline]);
  const relatedKey=JSON.stringify([owner,marketId,query]);
  useEffect(()=>{
    if(!(guideJourney||guideVisible||refinement)||!marketId||offline||!validHomeSearchQuery(query))return;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7500);
    const update=(terms:string[])=>{if(!controller.signal.aborted)setGuideTerms({key:relatedKey,terms});};
    void readMarketSuggestions(marketId,query,controller.signal,update).then(update).catch(()=>{}).finally(()=>clearTimeout(timer));
    return()=>{controller.abort();clearTimeout(timer);};
  },[guideJourney,guideVisible,refinement,marketId,offline,query,relatedKey]);
  const [baseCatalogueState,setBaseCatalogue]=useState<{key:string;rows:GeneralProduct[];categories:string[]}>();
  const baseCatalogue=baseCatalogueState?.key===relatedKey?baseCatalogueState:undefined;
  useEffect(()=>{if(generalResult&&!refinement&&(tab==='all'||tab==='products')&&!filtered&&!generalResult.error)setBaseCatalogue({key:relatedKey,rows:generalResult.rows,categories:generalResult.categories});},[generalResult,refinement,tab,filtered,relatedKey]);
  const merchantNames=new Set((generalResult?.rows??[]).map(row=>row.merchant_name.trim().toLocaleLowerCase()));
  const seen=new Set<string>([query.trim().toLocaleLowerCase(),...merchantNames]);
  const related=[...(guideTerms?.key===relatedKey?guideTerms.terms:[]),...(baseCatalogue?.categories??generalResult?.categories??[])].filter(term=>{
    const value=term.trim().toLocaleLowerCase();if(seen.has(value)||!validHomeSearchQuery(term))return false;seen.add(value);return true;
  }).slice(0,6);
  const openFeedback=(value?:boolean)=>{if(!owner||offline)return;readCache?.results.clear();setHelpful(value);setFeedbackSession(generalResult?.sessionId);setPanel('feedback');};
  const loadMoreGeneral=()=>{
    const offset=generalResult?.nextOffset;
    if(!marketId||offset===undefined||generalRequest.current)return;
    const operation=new AbortController();generalRequest.current=operation;setGeneralPaging(key);
    const timer=setTimeout(()=>{if(generalRequest.current===operation){operation.abort();generalRequest.current=undefined;setGeneralPaging(undefined);setGeneral(previous=>previous?.key===key?{...previous,error:true}:previous);}},8500);
    readMarketSearch(marketId,requestQuery,operation.signal,rpcMode,requestFilters,offset,generalResult?.sessionId?{sessionId:generalResult.sessionId}:undefined).then(page=>{
      if(generalRequest.current!==operation||operation.signal.aborted)return;
      setGeneral(previous=>previous?.key===key?{...previous,rows:[...previous.rows,...page.products.filter(row=>!previous.rows.some(item=>item.id===row.id))],content:{...previous.content,...page.content},metadata:{...previous.metadata,...page.metadata},nextOffset:page.has_more?offset+MARKET_SEARCH_PAGE:undefined,error:false}:previous);
    }).catch(error=>{if(generalRequest.current===operation){if(String(error?.message??'').includes('SEARCH_SESSION_UNAVAILABLE')){readCache?.results.delete(dataKey);setRevision(v=>v+1);}else setGeneral(previous=>previous?.key===key?{...previous,error:true}:previous);}})
      .finally(()=>{clearTimeout(timer);if(generalRequest.current===operation){generalRequest.current=undefined;setGeneralPaging(undefined);}});
  };
  const current=result?.key===key?result:undefined;
  const active=!!current&&!elapsed&&performance.now()<current.until;
  const load=(cursor?:string)=>{
    if(!marketId||offline||pending.current)return;
    const controller=new AbortController();
    pending.current=controller;
    if(cursor)setPaging(true);
    else {setState('loading');setElapsed(false);setResult(undefined);}
    const start=performance.now();
    const timer=setTimeout(()=>{
      if(pending.current!==controller)return;
      pending.current=null;controller.abort();setPaging(false);setState('error');
    },8000);
    const countSubmission=!cursor&&!kind&&!submitted.current;
    if(countSubmission)submitted.current=true;
    void readHomeSearch(goodiesDiscoveryRpc,marketId,effectiveQuery,controller.signal,{kind,cursor,submitted:countSubmission}).then(page=>{
      if(controller.signal.aborted||pending.current!==controller)return;
      const fresh=start+Date.parse(page.validUntil)-Date.parse(page.serverTime);
      if(fresh<=performance.now()){setElapsed(true);setState('ready');return;}
      const older=cursor&&current;
      if(older&&older.page.contextRevision!==page.contextRevision){setElapsed(true);return;}
      const entries=older?[...older.page.entries,...page.entries.filter(e=>!older.page.entries.some(prior=>prior.entryId===e.entryId))]:page.entries;
      setElapsed(false);
      setResult({page:{...page,entries},until:older?Math.min(fresh,older.until):fresh,key});
      setState('ready');
    }).catch((error:unknown)=>{
      if(!controller.signal.aborted&&pending.current===controller){
        const code=(error as {code?:string})?.code;
        setState(code==='UNAVAILABLE'||code==='AUTH_REQUIRED'||code==='FORBIDDEN'?'unavailable':code==='INVALID_REQUEST'?'invalid':'error');
      }
    }).finally(()=>{
      clearTimeout(timer);
      if(pending.current===controller){pending.current=null;setPaging(false);}
    });
  };
  useEffect(()=>{
    setPaging(false);
    if(serviceEnabled)load();
    return()=>{pending.current?.abort();pending.current=null;};
  },[key,serviceEnabled]);
  useEffect(()=>{
    if(!current)return;
    const timer=setTimeout(()=>setElapsed(true),Math.max(1,current.until-performance.now()));
    return()=>clearTimeout(timer);
  },[current]);

  const stays=useStayzDiscovery({
    marketId, scope, query:effectiveQuery, enabled: serviceEnabled&&!kind&&!!onOpenStayz,
    onOpen: id=>{onClose();onOpenStayz?.(id);},
  });
  const showStays=!kind&&serviceEnabled&&(!!stays.page?.entries.length||!!stays.page?.next||stays.hasPrevious||(!generalEnabled&&stays.routeError));
  const retry=()=>{readCache?.results.delete(dataKey);setRevision(v=>v+1);};
  const showServices=serviceEnabled&&active&&!!current?.page.entries.length;
  const generalLoading=generalEnabled&&!generalResult;
  const serviceLoading=serviceEnabled&&state==='loading';
  const noMatches=!generalLoading&&!serviceLoading&&!showGeneral&&!showServices&&!showStays;
  const [alternatives,setAlternatives]=useState<{key:string;rows:GeneralProduct[];metadata:SearchMetadata}>();
  const hasChangedFilters=filters.sort!==defaultTabFilters(tab).sort||!!filters.color||!!filters.category||!!filters.stock||!!filters.deals||!!filters.currency||filters.minPrice!==undefined||filters.maxPrice!==undefined||Object.keys(filters.attributes??{}).length>0||(filters.recent&&tab!=='recent');
  const emptyCatalogue=noMatches&&!!generalResult&&!generalResult.error&&!offline&&!!marketId;
  useEffect(()=>{
    if(focus||!emptyCatalogue||!hasChangedFilters||!marketId||tab==='shops'||tab==='content')return;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
    readMarketSearch(marketId,effectiveQuery,controller.signal,'products',DEFAULT_MARKET_FILTERS).then(page=>{if(!controller.signal.aborted)setAlternatives({key,rows:page.products,metadata:page.metadata});}).catch(()=>{}).finally(()=>clearTimeout(timer));
    return()=>{controller.abort();clearTimeout(timer);};
  },[emptyCatalogue,hasChangedFilters,key,marketId,effectiveQuery,tab,focus]);
  const message=offline?g.offline:!marketId?g.market:noMatches?(generalResult?.error?words.unavailable:generalEnabled?g.noResults:state==='error'||state==='unavailable'?g.unavailable:g.noResults):'';
  const savePreferences=(next:Partial<SearchResultsPreferences>)=>{if(departing.current)return;onPreferencesChange?.({kind,tab,filters,list,browseColumns,guideMode,refinement,guideJourney,browseFocus,savedOpen:panel==='saved',scrollOffset:position.current,...next});};
  const changeGuide=(mode:GuideMode)=>{
    position.current=0;restoreOffset.current=0;setGuideMode(mode);scroll.current?.scrollTo({y:0,animated:false});onGuideChange?.(mode!=='closed');savePreferences({guideMode:mode,guideJourney});
  };
  const refine=(value:string|undefined)=>{
    setBrowseFocus(undefined);
    setRefinement(value);setKind('product');setTab('products');setList(false);setFilters(DEFAULT_MARKET_FILTERS);
    savePreferences({browseFocus:undefined,refinement:value,kind:'product',tab:'products',filters:DEFAULT_MARKET_FILTERS,list:false,guideMode,guideJourney:true});
    scroll.current?.scrollTo({y:guideHeight.current,animated:true});
  };
  const updateFilters=(value:MarketSearchFilters)=>{setBrowseFocus(undefined);position.current=guideHeight.current;restoreOffset.current=0;setFilterPanel(undefined);const next=tab==='recent'?{...value,recent:true}:value;setFilters(next);savePreferences({filters:next,browseFocus:undefined});scroll.current?.scrollTo({y:guideHeight.current,animated:false});};
  const chooseMode=(nextTab:MarketSearchTab)=>{
    if(nextTab===tab)return;
    setBrowseFocus(undefined);
    const value=nextTab==='all'?undefined:nextTab==='shops'?'merchant':'product';
    const next=defaultTabFilters(nextTab);
    layouts.current[tab]=list;
    const nextList=nextTab==='browse'?false:layouts.current[nextTab]??defaultList(nextTab);
    position.current=0;restoreOffset.current=0;setFilterPanel(undefined);setTab(nextTab);setKind(value);setFilters(next);setList(nextList);savePreferences({kind:value,tab:nextTab,filters:next,list:nextList,browseFocus:undefined});
    scroll.current?.scrollTo({y:0,animated:false});
  };
  // Only advertise the New Arrivals route when the current real catalogue page
  // contains new inventory; no fictional weekly counts or marketing promises.
  const hasNewArrivals=tab==='all'&&!guideJourney&&!refinement&&generalResult?.rows.some(row=>generalResult.metadata?.[row.id]?.recent===true||row.is_new===true);
  const facetProps=lastFacets?.scope===facetScope?lastFacets:{colors:[],categories:[],facets:{},priceRanges:[]};
  const toggleSection=(section:FilterSection)=>setFilterPanel(old=>old===section?undefined:section);
  const resultsControls=<View ref={sticky} collapsable={false} style={{backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      {hasNewArrivals?<Pressable testID="search-new-arrival-shortcut" accessibilityRole="button" accessibilityLabel={words.newArrival+' · '+words.results} onPress={()=>chooseMode('recent')} style={{flexDirection:'row',alignItems:'center',gap:5,marginHorizontal:8,marginTop:4,paddingHorizontal:9,paddingVertical:5,borderRadius:6,backgroundColor:dark?MAIN_DARK.raised:'#F5F0F4'}}><MaterialCommunityIcons name="clock-outline" size={14} color={tint}/><Text style={{fontFamily:F_INTER,fontSize:11.5,color:dark?MAIN_DARK.ink:'#29232A',flex:1}}>{words.newArrival}</Text><MaterialCommunityIcons name="chevron-right" size={15} color={tint}/></Pressable>:null}
      {guideJourney||refinement||guideVisible?<ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{alignItems:'center',paddingHorizontal:9,gap:5}} style={{flexGrow:0}}>
       {[undefined,...related].map(term=><Pressable key={term??'all'} accessibilityRole="button" accessibilityLabel={term??g.all} accessibilityState={{selected:refinement===term}} onPress={()=>refine(term)} style={{paddingVertical:8,paddingHorizontal:6}}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:refinement===term?tint:dark?MAIN_DARK.muted:'#645D68'}}>{term??g.all}</Text></Pressable>)}

      </ScrollView>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{flexGrow:1,justifyContent:'space-around',paddingHorizontal:7}}>
       {modes.map(label=>{const selected=tab===label;return <Pressable key={label} accessibilityRole="button" accessibilityState={{selected}} onPress={()=>chooseMode(label)} style={{alignItems:'center',paddingHorizontal:10,paddingTop:9,paddingBottom:7,gap:5}}>
        <Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:selected?tint:dark?MAIN_DARK.ink:'#281A22'}}>{label==='products'?g.products:label==='recent'?g.recent:words[label]}</Text>
        <View style={{height:1.5,width:16,borderRadius:2,backgroundColor:selected?tint:'transparent'}}/>
       </Pressable>})}
      </ScrollView>}
      {generalEnabled?<SearchFilterBar {...{filters,dark,words,list,browseColumns}} onBrowseColumns={columns=>{setFilterPanel(undefined);setBrowseColumns(columns);savePreferences({browseColumns:columns,list:false});}} allowLayout={!guideJourney&&tab!=='shops'&&tab!=='content'} tab={tab} guide={guideJourney} setFilters={updateFilters} onLayout={()=>{setFilterPanel(undefined);setList(!list);layouts.current[tab]=!list;savePreferences({list:!list});}} facets={facetProps.facets} colors={facetProps.colors} categories={facetProps.categories} open={filterPanel} onSection={toggleSection} onFilter={()=>setFilterPanel('all')}/>:null}
      {focus?<Pressable accessibilityRole="button" accessibilityLabel={words.clear+' '+focus.category} onPress={()=>{setBrowseFocus(undefined);savePreferences({browseFocus:undefined,scrollOffset:0});scroll.current?.scrollTo({y:0,animated:false});}} style={{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',marginHorizontal:9,marginBottom:4,paddingHorizontal:9,paddingVertical:5,gap:5,borderRadius:10,backgroundColor:dark?MAIN_DARK.raised:'#F5F0F4'}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:tint}}>{focus.category}</Text><MaterialCommunityIcons name="close" size={14} color={tint}/></Pressable>:null}
      {filterPanel&&filterPanel!=='all'?<SearchInlineFilter {...facetProps} {...{filters,dark,words}} section={filterPanel} onApply={updateFilters}/>:null}
  </View>;
  const body=<SafeAreaView style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      {panel==='feedback'?<GuideFeedback copy={g} dark={dark} owner={owner} helpful={helpful} marketId={marketId} sessionId={feedbackSession} onPersonalizationChange={()=>{readCache?.results.clear();setFeedbackSession(undefined);setRevision(v=>v+1);}} onBack={()=>setPanel('results')}/>:(panel==='support'||panel==='report')&&owner?<SearchSupportForm copy={g} dark={dark} owner={owner} query={effectiveQuery} kind={panel} title={words[panel]} onBack={()=>setPanel('results')}/>:(panel==='saved'||panel==='footprint')?<>
       <View style={{flexDirection:'row',alignItems:'center',padding:12,gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={g.back} onPress={()=>{setPanel('results');savePreferences({savedOpen:false});}}><MaterialCommunityIcons name="arrow-left" size={22} color={tint}/></Pressable><Text style={{fontFamily:F_INTER,fontSize:14,color:dark?MAIN_DARK.ink:'#29232A'}}>{panel==='footprint'?words.footprint:words.saved}</Text>{panel==='footprint'&&owner&&marketId?<Pressable accessibilityRole="button" onPress={()=>void clearSearchFootprint(owner,marketId).then(()=>setSavedRevision(v=>v+1)).catch(()=>setSaved({key:savedKey,rows:[],error:true}))}><Text style={{fontSize:11.5,color:tint}}>{words.clear}</Text></Pressable>:null}</View>
       <ScrollView contentContainerStyle={{paddingHorizontal:8,paddingBottom:20}}>
        {offline?<Text style={{padding:8,color:dark?MAIN_DARK.muted:'#786F79'}}>{g.offline}</Text>:saved?.key!==savedKey?<ActivityIndicator color={tint}/>:saved.error?<Pressable accessibilityRole="button" onPress={()=>setSavedRevision(v=>v+1)}><Text style={{padding:8,color:tint}}>{words.retry}</Text></Pressable>:marketId&&saved.rows.length?<SearchProductResults products={saved.rows} marketId={marketId} dark={dark} words={words} list={false} shops={false} onProduct={openProduct} onShop={onOpenGeneralShop}/>:<Text style={{padding:8,color:dark?MAIN_DARK.muted:'#786F79'}}>{panel==='footprint'?words.emptyFootprint:words.emptySaved}</Text>}
       </ScrollView>
      </>:<>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:10,minHeight:47,gap:7,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
        <Pressable accessibilityRole="button" accessibilityLabel={g.back} onPress={onClose} hitSlop={6} style={{width:28,alignItems:'center'}}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={dark?MAIN_DARK.ink:'#29232A'}/>
        </Pressable>
        <View style={{flex:1,flexDirection:'row',alignItems:'center',minWidth:0,backgroundColor:dark?MAIN_DARK.raised:'#F5F2F4',borderRadius:9,minHeight:35,paddingRight:7}}>
         {onEditSearch?<Pressable accessibilityRole="button" accessibilityLabel={g.edit} onPress={onEditSearch} style={{flex:1,minWidth:0,paddingHorizontal:9,paddingVertical:8}}><Text numberOfLines={1} style={{fontFamily:F_INTER,color:dark?MAIN_DARK.ink:'#29232A',fontSize:12,fontWeight:'400'}}>{query}</Text></Pressable>:<Text accessibilityRole="header" numberOfLines={1} style={{flex:1,paddingHorizontal:9,fontFamily:F_INTER,color:dark?MAIN_DARK.ink:'#29232A',fontSize:12,fontWeight:'400'}}>{query}</Text>}
         {onPhoto?<Pressable accessibilityRole="button" accessibilityLabel={g.photo} onPress={onPhoto} hitSlop={5} style={{padding:3}}><MaterialCommunityIcons name="image-outline" size={19} color={dark?MAIN_DARK.ink:'#29232A'}/></Pressable>:null}
        </View>
        <Pressable testID="wantiss-search-quick-menu" accessibilityRole="button" accessibilityLabel={words.menu} onPress={()=>setPanel('menu')} hitSlop={5} style={{width:42,height:36,flexDirection:'row',gap:3,justifyContent:'center',alignItems:'center'}}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:dark?MAIN_DARK.ink:'#29232A'}}/>)}</Pressable>
      </View>
      <ScrollView ref={scroll} testID="home-search-results-scroll" contentContainerStyle={{paddingBottom:55}} stickyHeaderIndices={[1]} scrollEventThrottle={16} onLayout={event=>{viewport.current=event.nativeEvent.layout.height;if(restoreOffset.current>0&&contentHeight.current>0){const y=Math.min(restoreOffset.current,Math.max(0,contentHeight.current-viewport.current));scroll.current?.scrollTo({y,animated:false});}}} onContentSizeChange={(_w,h)=>{contentHeight.current=h;if(restoreOffset.current>0&&viewport.current>0){const y=Math.min(restoreOffset.current,Math.max(0,h-viewport.current));scroll.current?.scrollTo({y,animated:false});if(y>=restoreOffset.current)restoreOffset.current=0;else loadMoreGeneral();}}} onScrollBeginDrag={()=>{restoreOffset.current=0;}} onScrollEndDrag={event=>{position.current=event.nativeEvent.contentOffset.y;savePreferences({scrollOffset:position.current});}} onMomentumScrollEnd={event=>{position.current=event.nativeEvent.contentOffset.y;savePreferences({scrollOffset:position.current});}} onScroll={event=>{const n=event.nativeEvent;if(!restoreOffset.current)position.current=Math.max(0,n.contentOffset.y);exposure.schedule(n.contentOffset.y/Math.max(1,n.contentSize.height-n.layoutMeasurement.height));if(!generalResult?.error&&nearShoppingEnd(n))loadMoreGeneral();}}>
        <View onLayout={event=>{guideHeight.current=event.nativeEvent.layout.height;}}>
      {guideVisible?<View style={{backgroundColor:dark?MAIN_DARK.background:'#F4F2F4',paddingHorizontal:9,paddingVertical:7,maxHeight:guideMode==='expanded'?height*.73:height*.48}}>
        <ScrollView key={guideMode} nestedScrollEnabled showsVerticalScrollIndicator={guideMode==='expanded'} style={{flexGrow:0,flexShrink:1}} keyboardShouldPersistTaps="handled">
          <ShoppingGuide copy={g} query={query} dark={dark} marketId={marketId} products={baseCatalogue?.rows??generalResult?.rows??[]} onProduct={onOpenGeneral?openProduct:undefined} related={related} hideFooter={guideMode==='expanded'} onSearch={onSearch?term=>onSearch(term,true):undefined} onRefine={refine} expanded={guideMode==='expanded'} onToggle={()=>changeGuide(guideMode==='expanded'?'preview':'expanded')} onClose={()=>changeGuide('closed')} onShare={()=>setPanel('share')} onFeedback={openFeedback}/>
        </ScrollView>
        {guideMode==='expanded'?<View style={{flexDirection:'row',alignItems:'center',backgroundColor:dark?MAIN_DARK.surface:'#FFF',borderBottomLeftRadius:9,borderBottomRightRadius:9}}><View style={{width:34}}/><Pressable accessibilityRole="button" accessibilityLabel={g.collapse} onPress={()=>changeGuide('preview')} style={{flex:1,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:4,minHeight:34}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:dark?MAIN_DARK.muted:'#645D68'}}>{g.collapse}</Text><MaterialCommunityIcons name="chevron-up" size={15} color={dark?MAIN_DARK.muted:'#645D68'}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={g.close} onPress={()=>changeGuide('closed')} style={{width:34,minHeight:34,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="close" size={18} color={dark?MAIN_DARK.muted:'#645D68'}/></Pressable></View>:null}
      </View>:null}
        </View>
        {resultsControls}
        <View style={{paddingHorizontal:7,paddingTop:6}}>

        {generalLoading&&marketId&&!offline?<SearchResultsLoading dark={dark} label={g.loading} tab={tab} list={list} browseColumns={browseColumns}/>:!showGeneral&&serviceLoading&&marketId&&!offline?<ActivityIndicator color={tint} size="small" style={{padding:12}}/>:null}
        {emptyCatalogue?<SearchEmptyState {...{dark,words,tab,height}} filtered={hasChangedFilters} onRetry={hasChangedFilters?()=>updateFilters(defaultTabFilters(tab)):retry}/>:message?<Text accessibilityLiveRegion="polite" style={{color:dark?MAIN_DARK.muted:'#605567',padding:8}}>{message}</Text>:null}
        {marketId&&emptyCatalogue&&hasChangedFilters&&alternatives?.key===key&&alternatives.rows.length?<View style={{gap:8}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:dark?MAIN_DARK.muted:'#786F79',textAlign:'center'}}>{words.alternatives}</Text><SearchProductResults products={alternatives.rows} metadata={alternatives.metadata} marketId={marketId} dark={dark} words={words} list={list} shops={false} onProduct={openProduct} onShop={onOpenGeneralShop}/></View>:null}
        {marketId&&showGeneral?<SearchProductResults products={generalResult.rows} marketId={marketId} dark={dark} words={words} locale={locale} list={list} browseColumns={browseColumns} tab={tab} content={generalResult.content} metadata={generalResult.metadata} shops={kind==='merchant'} shopExamples={shopExamples?.key===key?shopExamples.rows:undefined} onProduct={openResultProduct} onShop={openResultShop} onExposureRef={generalResult.sessionId?exposure.register:undefined} onExposureLayout={generalResult.sessionId?()=>exposure.schedule():undefined}/>:null}
        {generalPaging===key?<ActivityIndicator color={tint}/>:null}
        {generalResult?.nextOffset!==undefined&&generalPaging!==key?<Pressable accessibilityRole="button"
          onPress={loadMoreGeneral} style={{padding:12,alignItems:'center'}}>
          <Text style={{color:tint,fontSize:12}}>{generalResult.error?g.retry:words.more}</Text>
        </Pressable>:null}
        {serviceEnabled&&active&&current?<GoodiesDiscoveryCards dark={dark} entries={current.page.entries} copy={copy} busy={paging}
          onMore={current.page.hasMore&&current.page.nextCursor?()=>load(current.page.nextCursor!):undefined}
          onOpen={onOpen?entry=>{
            if(performance.now()>=current.until)return;
            const intent=makeGoodiesIntent(entry,marketId!,current.page.contextRevision);
            if(intent){onClose();onOpen({...intent,surface:'search'});}
          }:undefined}/>:null}
        {showStays?<StayzDiscoveryCards dark={dark} results={stays} copy={copy}/>:null}
        {marketId&&!offline&&(generalResult?.error&&generalResult.nextOffset===undefined||(!generalEnabled&&!showStays&&(state==='error'||state==='unavailable'||elapsed)))?<Pressable accessibilityRole="button"
          style={{padding:12}} onPress={retry}><Text style={{color:tint}}>{g.retry}</Text></Pressable>:null}
        {focus?<Pressable accessibilityRole="button" accessibilityLabel={words.clear+' '+focus.category} onPress={()=>{setBrowseFocus(undefined);savePreferences({browseFocus:undefined,scrollOffset:0});scroll.current?.scrollTo({y:0,animated:false});}} style={{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',marginHorizontal:9,marginBottom:4,paddingHorizontal:9,paddingVertical:5,gap:5,borderRadius:10,backgroundColor:dark?MAIN_DARK.raised:'#F5F0F4'}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:tint}}>{focus.category}</Text><MaterialCommunityIcons name="close" size={14} color={tint}/></Pressable>:null}
      {filterPanel&&filterPanel!=='all'?<Pressable accessibilityRole="button" accessibilityLabel={g.close} onPress={()=>setFilterPanel(undefined)} style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0005'}}/>:null}
        </View>
      </ScrollView>
      {owner&&!offline?<Pressable accessibilityRole="button" accessibilityLabel={g.feedback} onPress={()=>openFeedback()} style={{position:'absolute',right:10,bottom:20,backgroundColor:dark?MAIN_DARK.raised:'#FFF',borderRadius:21,width:40,height:40,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:dark?MAIN_DARK.line:'#EEE8ED',shadowColor:'#000',shadowOpacity:0.06,shadowRadius:4,elevation:2}}><GeneralShoppingLineIcon name="feedback" size={20} color={tint}/></Pressable>:null}
      </>}
      {filterPanel==='all'?<SearchFilterPanel initial={filters} dark={dark} words={words} {...facetProps} recentLabel={g.recent} closeLabel={g.close} onClose={()=>setFilterPanel(undefined)} onApply={value=>{updateFilters(value);setFilterPanel(undefined);}}/>:null}
      {panel==='menu'&&generalEnabled&&onMenuUniversal?<GeneralSignatureMenu close={()=>setPanel('results')} testPrefix="general-search" onAction={action=>{
        if(action==='home'&&onMenuHome)onMenuHome();
        else if(action==='messages'&&onMenuMessages)onMenuMessages();
        else if(action==='orders'&&onMenuOrders)onMenuOrders();
        else if(action==='saved'){setSavedRevision(v=>v+1);setPanel('saved');savePreferences({savedOpen:true});}
        else onMenuUniversal(action);
      }}/>:panel==='menu'?<View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0006',justifyContent:'flex-end'}}>
       <Pressable accessibilityRole="button" accessibilityLabel={g.close} onPress={()=>setPanel('results')} style={{flex:1}}/>
       <View style={{backgroundColor:dark?MAIN_DARK.surface:'#F6F3F5',borderTopLeftRadius:18,borderTopRightRadius:18,paddingHorizontal:12,paddingTop:14,paddingBottom:20,gap:12}}>
        <View style={{width:30,height:4,backgroundColor:dark?MAIN_DARK.muted:'#C9C2C9',borderRadius:3,alignSelf:'center'}}/>
        {([[[words.menuMessages,'message-outline',onMenuMessages],[words.menuHome,'home-outline',onMenuHome],[g.share,'share-variant-outline',()=>setPanel('share')],[words.menuMe,'account-outline',onMenuMe],[words.menuCart,'cart-outline',onMenuCart],[words.orders,'receipt-text-outline',onMenuOrders]],[[words.footprint,'eye-outline',owner&&marketId&&!offline?()=>{setSavedRevision(v=>v+1);setPanel('footprint');}:undefined],[words.saved,'heart-outline',owner&&marketId&&!offline&&onOpenGeneral?()=>{setSavedRevision(v=>v+1);setPanel('saved');savePreferences({savedOpen:true});}:undefined],[words.support,'headset',owner&&!offline?()=>setPanel('support'):undefined],[g.feedback,'message-text-outline',owner&&!offline?()=>openFeedback():undefined],[words.report,'flag-outline',owner&&!offline?()=>setPanel('report'):undefined]]] as const).map((row,i)=><ScrollView key={i} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:5}}>{row.filter(item=>!!item[2]).map(([label,icon,action])=><Pressable key={icon} accessibilityRole="button" accessibilityLabel={label} onPress={()=>{setPanel('results');action?.();}} style={{width:66,alignItems:'center',gap:5,paddingVertical:5}}><View style={{height:40,width:40,borderRadius:20,backgroundColor:dark?MAIN_DARK.raised:'#FFF',justifyContent:'center',alignItems:'center'}}><MaterialCommunityIcons name={icon} size={21} color={dark?MAIN_DARK.ink:'#29232A'}/></View><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:10.5,color:dark?MAIN_DARK.muted:'#645D68',textAlign:'center'}}>{label}</Text></Pressable>)}
        </ScrollView>)}
        <Pressable accessibilityRole="button" onPress={()=>setPanel('results')} style={{backgroundColor:dark?MAIN_DARK.raised:'#FFF',alignItems:'center',padding:10,borderRadius:16}}><Text style={{fontFamily:F_INTER,fontSize:12,color:dark?MAIN_DARK.ink:'#29232A'}}>{g.close}</Text></Pressable>
       </View></View>:null}
      {panel==='share'?<View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0006',justifyContent:'flex-end'}}><View style={{height:'83%',backgroundColor:dark?MAIN_DARK.background:'#FFF',borderTopLeftRadius:22,borderTopRightRadius:22,overflow:'hidden',paddingBottom:12}}><View style={{width:32,height:4,borderRadius:3,backgroundColor:'#B7AEB5',alignSelf:'center',marginTop:8}}/><GuideShare copy={g} query={query} dark={dark} owner={owner} onBack={()=>setPanel('results')}/></View></View>:null}
    </SafeAreaView>;
  const content=marketId&&owner?<GeneralCoverMedia marketId={marketId} ownerId={owner}>{body}</GeneralCoverMedia>:body;
  return embedded?content:<Modal visible onRequestClose={filterPanel?()=>setFilterPanel(undefined):panel==='results'?onClose:()=>{if(panel==='saved')savePreferences({savedOpen:false});setPanel('results');}} animationType="slide">{content}</Modal>;
}
