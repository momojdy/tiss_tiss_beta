import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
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
import type {GeneralProduct} from '../../../lib/generalCommerce';
import {DEFAULT_MARKET_FILTERS,MARKET_SEARCH_PAGE,readMarketSearch,readMarketSuggestions,type MarketSearchFilters} from '../../../lib/marketSearch';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {marketSearchCopy,SearchFilterBar,SearchFilterPanel,SearchProductResults} from './MarketSearchPresentation';
import {GeneralCoverMedia} from './GeneralCoverMedia';
import {ShoppingGuide,GuideFeedback,GuideShare,useShoppingGuideCopy} from './HomeShoppingGuide';
import {F_INTER} from './homeConstants';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';

export type SearchResultsPreferences={kind:SearchKind|undefined;filters:MarketSearchFilters;list:boolean};
type Props={preferences?:SearchResultsPreferences;onPreferencesChange?:(preferences:SearchResultsPreferences)=>void;owner?:string;onPhoto?:()=>void;onSearch?:(term:string,guide:boolean)=>void;registerBack?:(callback:(()=>boolean)|undefined)=>void;onGuideChange?:(visible:boolean)=>void;guide?:boolean;embedded?:boolean;onEditSearch?:()=>void;query:string;marketId?:string;scope?:string;offline:boolean;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenStayz?:(id:string)=>void;onOpenGeneral?:(product:GeneralProduct)=>void;onOpenGeneralShop?:(product:GeneralProduct)=>void};
type Result={page:HomeSearchPage;until:number;key:string};
const modes=[['all',undefined],['products','product'],['merchants','merchant']] as const;

export function HomeSearchResults({preferences,onPreferencesChange,owner,onPhoto,onSearch,registerBack,onGuideChange,guide=false,embedded=false,onEditSearch,query,marketId,scope,offline,onClose,onOpen,onOpenStayz,onOpenGeneral,onOpenGeneralShop}:Props){
  const {copy}=useHome();
  const g=useShoppingGuideCopy();
  const [guideVisible,setGuideVisible]=useState(guide);
  const scroll=useRef<ScrollView>(null);
  const [panel,setPanel]=useState<'results'|'feedback'|'share'>('results');
  const [helpful,setHelpful]=useState<boolean|undefined>();
  const {locale}=useWantissLanguage(),words=marketSearchCopy(locale);
  const [filters,setFilters]=useState<MarketSearchFilters>(preferences?.filters??DEFAULT_MARKET_FILTERS);
  const [list,setList]=useState(preferences?.list??false),[filterPanel,setFilterPanel]=useState<'all'|'color'|'category'|'sort'>();
  useEffect(()=>{registerBack?.(()=>{if(filterPanel){setFilterPanel(undefined);return true;}if(panel==='results')return false;setPanel('results');return true;});return()=>registerBack?.(undefined);},[panel,filterPanel,registerBack]);
  const filtered=filters.sort!=='relevance'||!!filters.color||!!filters.category||filters.stock||filters.recent;
  const {dark}=useMainAppearance();
  const tint=dark?MAIN_DARK.accent:MAGENTA;
  const [kind,setKind]=useState<SearchKind|undefined>(preferences?preferences.kind:guide?'product':undefined);
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<Result>();
  const [state,setState]=useState<'loading'|'ready'|'error'|'unavailable'|'invalid'>('loading');
  const [paging,setPaging]=useState(false);
  const [elapsed,setElapsed]=useState(false);
  const [general,setGeneral]=useState<{key:string;rows:GeneralProduct[];categories:string[];colors:string[];nextOffset?:number;error?:boolean}>();
  const [generalPaging,setGeneralPaging]=useState<string>();
  const [guideTerms,setGuideTerms]=useState<{key:string;terms:string[]}>();
  const generalRequest=useRef<AbortController|undefined>(undefined);
  const pending=useRef<AbortController|null>(null);
  const submitted=useRef(false);
  const key=JSON.stringify([owner,query,marketId,kind,revision,filters]);
  const generalEnabled=!!marketId&&!offline&&(kind==='merchant'?!!onOpenGeneralShop:!!onOpenGeneral);
  const serviceEnabled=!filtered&&!offline&&!!marketId;
  useEffect(()=>{
    if(!generalEnabled||!marketId)return;
    setGeneralPaging(undefined);let active=true;const controller=new AbortController();
    const timer=setTimeout(()=>{controller.abort();if(active)setGeneral({key,rows:[],categories:[],colors:[],error:true});},8500);
    readMarketSearch(marketId,query,controller.signal,kind==='merchant'?'shops':'products',filters).then(page=>{
      if(active&&!controller.signal.aborted)setGeneral({key,rows:page.products,categories:page.categories,colors:page.colors,nextOffset:page.has_more?MARKET_SEARCH_PAGE:undefined});
    }).catch(()=>{if(active&&!controller.signal.aborted)setGeneral({key,rows:[],categories:[],colors:[],error:true});}).finally(()=>clearTimeout(timer));
    return()=>{active=false;controller.abort();clearTimeout(timer);generalRequest.current?.abort();generalRequest.current=undefined;};
  },[generalEnabled,key,marketId,query,kind,filters]);
  const generalResult=generalEnabled&&general?.key===key?general:undefined;
  const showGeneral=!!generalResult?.rows.length;
  const relatedKey=JSON.stringify([owner,marketId,query]);
  useEffect(()=>{
    if(!guideVisible||!marketId||offline||!validHomeSearchQuery(query))return;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7500);
    const update=(terms:string[])=>{if(!controller.signal.aborted)setGuideTerms({key:relatedKey,terms});};
    void readMarketSuggestions(marketId,query,controller.signal,update).then(update).catch(()=>{}).finally(()=>clearTimeout(timer));
    return()=>{controller.abort();clearTimeout(timer);};
  },[guideVisible,marketId,offline,query,relatedKey]);
  const merchantNames=new Set((generalResult?.rows??[]).map(row=>row.merchant_name.trim().toLocaleLowerCase()));
  const seen=new Set<string>([query.trim().toLocaleLowerCase(),...merchantNames]);
  const related=[...(guideTerms?.key===relatedKey?guideTerms.terms:[]),...(generalResult?.categories??[])].filter(term=>{
    const value=term.trim().toLocaleLowerCase();if(seen.has(value)||!validHomeSearchQuery(term))return false;seen.add(value);return true;
  }).slice(0,6);
  const openFeedback=(value?:boolean)=>{if(!owner||offline)return;setHelpful(value);setPanel('feedback');};
  const loadMoreGeneral=()=>{
    const offset=generalResult?.nextOffset;
    if(!marketId||offset===undefined||generalRequest.current)return;
    const operation=new AbortController();generalRequest.current=operation;setGeneralPaging(key);
    const timer=setTimeout(()=>{if(generalRequest.current===operation){operation.abort();generalRequest.current=undefined;setGeneralPaging(undefined);setGeneral(previous=>previous?.key===key?{...previous,error:true}:previous);}},8500);
    readMarketSearch(marketId,query,operation.signal,kind==='merchant'?'shops':'products',filters,offset).then(page=>{
      if(generalRequest.current!==operation||operation.signal.aborted)return;
      setGeneral(previous=>previous?.key===key?{...previous,rows:[...previous.rows,...page.products.filter(row=>!previous.rows.some(item=>item.id===row.id))],nextOffset:page.has_more?offset+MARKET_SEARCH_PAGE:undefined,error:false}:previous);
    }).catch(()=>{if(generalRequest.current===operation)setGeneral(previous=>previous?.key===key?{...previous,error:true}:previous);})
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
    void readHomeSearch(goodiesDiscoveryRpc,marketId,query,controller.signal,{kind,cursor,submitted:countSubmission}).then(page=>{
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
    marketId, scope, query, enabled: serviceEnabled&&!kind&&!!onOpenStayz,
    onOpen: id=>{onClose();onOpenStayz?.(id);},
  });
  const showStays=!kind&&serviceEnabled&&(!!stays.page?.entries.length||!!stays.page?.next||stays.hasPrevious||(!generalEnabled&&stays.routeError));
  const retry=()=>setRevision(v=>v+1);
  const showServices=serviceEnabled&&active&&!!current?.page.entries.length;
  const generalLoading=generalEnabled&&!generalResult;
  const serviceLoading=serviceEnabled&&state==='loading';
  const noMatches=!generalLoading&&!serviceLoading&&!showGeneral&&!showServices&&!showStays;
  const message=offline?g.offline:!marketId?g.market:noMatches?(generalResult?.error?words.unavailable:generalEnabled?g.noResults:state==='error'||state==='unavailable'?g.unavailable:g.noResults):'';
  const changeGuide=(visible:boolean)=>{
    setGuideVisible(visible);onGuideChange?.(visible);scroll.current?.scrollTo({y:0,animated:false});
    if(visible&&kind==='merchant'){setKind('product');onPreferencesChange?.({kind:'product',filters,list});}
  };
  const updateFilters=(value:MarketSearchFilters)=>{const next=kind==='merchant'?'merchant':'product';setFilters(value);setKind(next);onPreferencesChange?.({kind:next,filters:value,list});};
  const resultsControls=<View style={{backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      <View style={{flexDirection:'row',justifyContent:'space-around',paddingHorizontal:10}}>
       {modes.map(([label,value])=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected:kind===value}} onPress={()=>{setKind(value);setFilters(DEFAULT_MARKET_FILTERS);onPreferencesChange?.({kind:value,filters:DEFAULT_MARKET_FILTERS,list});}} style={{alignItems:'center',paddingHorizontal:14,paddingTop:8,paddingBottom:6,gap:4}}>
        <Text style={{fontFamily:F_INTER,fontSize:12.5,fontWeight:'400',color:kind===value?tint:dark?MAIN_DARK.ink:'#281A22'}}>{label==='merchants'?words.shops:g[label]}</Text>
        <View style={{height:1.5,width:16,borderRadius:2,backgroundColor:kind===value?tint:'transparent'}}/>
       </Pressable>)}
      </View>
      {generalEnabled?<SearchFilterBar {...{filters,dark,words,list}} setFilters={updateFilters} onLayout={()=>{setList(!list);onPreferencesChange?.({kind,filters,list:!list});}} onSort={()=>setFilterPanel('sort')} onFilter={()=>setFilterPanel('all')} onColor={()=>setFilterPanel('color')} onCategory={()=>setFilterPanel('category')}/>:null}
  </View>;
  const body=<SafeAreaView style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      {panel==='feedback'?<GuideFeedback copy={g} dark={dark} owner={owner} helpful={helpful} onBack={()=>setPanel('results')}/>:<>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:10,minHeight:44,gap:7,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
        <Pressable accessibilityRole="button" accessibilityLabel={g.back} onPress={onClose} hitSlop={6} style={{width:28,alignItems:'center'}}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={dark?MAIN_DARK.ink:'#29232A'}/>
        </Pressable>
        <View style={{flex:1,flexDirection:'row',alignItems:'center',minWidth:0,backgroundColor:dark?MAIN_DARK.raised:'#F5F2F4',borderRadius:9,minHeight:35,paddingRight:7}}>
         {onEditSearch?<Pressable accessibilityRole="button" accessibilityLabel={g.edit} onPress={onEditSearch} style={{flex:1,minWidth:0,paddingHorizontal:9,paddingVertical:8}}><Text numberOfLines={1} style={{fontFamily:F_INTER,color:dark?MAIN_DARK.ink:'#29232A',fontSize:12.5,fontWeight:'400'}}>{query}</Text></Pressable>:<Text accessibilityRole="header" numberOfLines={1} style={{flex:1,paddingHorizontal:9,fontFamily:F_INTER,color:dark?MAIN_DARK.ink:'#29232A',fontSize:12.5,fontWeight:'400'}}>{query}</Text>}
         {onPhoto?<Pressable accessibilityRole="button" accessibilityLabel={g.photo} onPress={onPhoto} hitSlop={5} style={{padding:3}}><MaterialCommunityIcons name="image-outline" size={19} color={dark?MAIN_DARK.ink:'#29232A'}/></Pressable>:null}
        </View>
        <Pressable testID="shopping-guide-toggle" accessibilityRole="button" accessibilityLabel={g.title} accessibilityState={{expanded:guideVisible}} onPress={()=>changeGuide(!guideVisible)} style={{alignItems:'center',justifyContent:'center',gap:1,minHeight:39,maxWidth:75,paddingHorizontal:3}}><MaterialCommunityIcons name="book-open-outline" size={20} color={tint}/><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:9.5,fontWeight:'400',color:guideVisible?tint:dark?MAIN_DARK.muted:'#645D68'}}>{g.title}</Text></Pressable>
      </View>
      {!guideVisible?resultsControls:null}
      <ScrollView ref={scroll} testID="home-search-results-scroll" contentContainerStyle={{paddingBottom:55}} scrollEventThrottle={16} onScroll={event=>{if(!generalResult?.error&&nearShoppingEnd(event.nativeEvent))loadMoreGeneral();}}>
        {guideVisible?<><View style={{backgroundColor:dark?MAIN_DARK.background:'#F4F2F4',paddingHorizontal:7,paddingVertical:7}}><ShoppingGuide copy={g} query={query} dark={dark} marketId={marketId} products={generalResult?.rows??[]} onProduct={onOpenGeneral} related={related} onSearch={onSearch?term=>onSearch(term,true):undefined} expanded onToggle={()=>changeGuide(false)} onClose={()=>changeGuide(false)} onShare={()=>setPanel('share')} onFeedback={openFeedback}/></View>{resultsControls}</>:null}
        <View style={{paddingHorizontal:7,paddingTop:6}}>
        {(generalLoading||(!showGeneral&&serviceLoading))&&marketId&&!offline?<ActivityIndicator color={tint} size="small" style={{padding:12}}/>:null}
        {message?<Text accessibilityLiveRegion="polite" style={{color:dark?MAIN_DARK.muted:'#605567',padding:8}}>{message}</Text>:null}
        {marketId&&showGeneral?<SearchProductResults products={generalResult.rows} marketId={marketId} dark={dark} words={words} list={list} shops={kind==='merchant'} onProduct={onOpenGeneral??(()=>{})} onShop={onOpenGeneralShop}/>:null}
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
        </View>
      </ScrollView>
      {owner&&!offline&&!guideVisible?<Pressable accessibilityRole="button" accessibilityLabel={g.feedback} onPress={()=>openFeedback()} style={{position:'absolute',right:10,bottom:20,backgroundColor:dark?MAIN_DARK.raised:'#FFF',borderRadius:21,width:40,height:40,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:dark?MAIN_DARK.line:'#EEE8ED',shadowColor:'#000',shadowOpacity:0.06,shadowRadius:4,elevation:2}}><MaterialCommunityIcons name="message-text-outline" size={19} color={tint}/></Pressable>:null}
      </>}
      {filterPanel?<SearchFilterPanel initial={filters} dark={dark} words={words} section={filterPanel} colors={generalResult?.colors??[]} categories={generalResult?.categories??[]} recentLabel={g.recent} closeLabel={g.close} onClose={()=>setFilterPanel(undefined)} onApply={value=>{updateFilters(value);setFilterPanel(undefined);}}/>:null}
      {panel==='share'?<View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0006',justifyContent:'flex-end'}}><View style={{height:'83%',backgroundColor:dark?MAIN_DARK.background:'#FFF',borderTopLeftRadius:22,borderTopRightRadius:22,overflow:'hidden',paddingBottom:12}}><View style={{width:32,height:4,borderRadius:3,backgroundColor:'#B7AEB5',alignSelf:'center',marginTop:8}}/><GuideShare copy={g} query={query} dark={dark} owner={owner} onBack={()=>setPanel('results')}/></View></View>:null}
    </SafeAreaView>;
  const content=marketId&&owner?<GeneralCoverMedia marketId={marketId} ownerId={owner}>{body}</GeneralCoverMedia>:body;
  return embedded?content:<Modal visible onRequestClose={filterPanel?()=>setFilterPanel(undefined):panel==='results'?onClose:()=>setPanel('results')} animationType="slide">{content}</Modal>;
}
