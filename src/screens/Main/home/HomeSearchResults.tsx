import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StayzDiscoveryCards } from '../../../lib/StayzDiscoveryCards';
import { useStayzDiscovery } from '../../../lib/useStayzDiscovery';
import { GoodiesDiscoveryCards } from '../../../lib/GoodiesDiscoveryCards';
import { goodiesDiscoveryRpc } from '../../../lib/goodiesDiscoveryRpc';
import { makeGoodiesIntent,type GoodiesDiscoveryIntent } from '../../../lib/homeGoodiesDiscovery';
import { readHomeSearch,type HomeSearchPage,type SearchKind } from '../../../lib/homeSearch';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {discoverGeneralProducts,generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {GeneralProductGrid} from './GeneralShopping';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';

type Props={guide?:boolean;embedded?:boolean;onEditSearch?:()=>void;query:string;marketId?:string;scope?:string;offline:boolean;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenStayz?:(id:string)=>void;onOpenGeneral?:(product:GeneralProduct)=>void};
type Result={page:HomeSearchPage;until:number;key:string};
const modes=[['All',undefined],['Products','product'],['Merchants','merchant']] as const;

export function HomeSearchResults({guide=false,embedded=false,onEditSearch,query,marketId,scope,offline,onClose,onOpen,onOpenStayz,onOpenGeneral}:Props){
  const {copy}=useHome();
  const {dark}=useMainAppearance();
  const tint=dark?MAIN_DARK.accent:MAGENTA;
  const [kind,setKind]=useState<SearchKind|undefined>(guide?'product':undefined);
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<Result>();
  const [state,setState]=useState<'loading'|'ready'|'error'|'unavailable'|'invalid'>('loading');
  const [paging,setPaging]=useState(false);
  const [elapsed,setElapsed]=useState(false);
  const [general,setGeneral]=useState<{key:string;rows:GeneralProduct[];nextOffset?:number;error?:boolean}>();
  const [generalPaging,setGeneralPaging]=useState<string>();
  const generalRequest=useRef<symbol|undefined>(undefined);
  const pending=useRef<AbortController|null>(null);
  const submitted=useRef(false);
  const key=JSON.stringify([query,marketId,kind,revision]);
  const generalEnabled=!!marketId&&!offline&&kind!=='merchant'&&!!onOpenGeneral;
  useEffect(()=>{
    if(!generalEnabled||!marketId)return;
    let active=true;
    discoverGeneralProducts(marketId,{query}).then(rows=>{if(active)setGeneral({key,rows,nextOffset:rows.length===30?30:undefined});})
      .catch(()=>{if(active)setGeneral({key,rows:[],error:true});});
    return()=>{active=false;generalRequest.current=undefined;};
  },[generalEnabled,key,marketId,query]);
  const generalResult=generalEnabled&&general?.key===key?general:undefined;
  const showGeneral=!!generalResult?.rows.length;
  const guideAvailable=generalResult?.rows.filter(row=>row.skus.some(sku=>sku.available))??[];
  const guidePrices=Array.from(new Map(guideAvailable.map(row=>[row.currency,Math.min(...guideAvailable.filter(other=>other.currency===row.currency).flatMap(other=>other.skus.filter(sku=>sku.available).map(sku=>sku.price_minor)))])).entries());

  const loadMoreGeneral=()=>{
    const offset=generalResult?.nextOffset;
    if(!marketId||offset===undefined||generalRequest.current)return;
    const operation=Symbol();
    generalRequest.current=operation;
    setGeneralPaging(key);
    discoverGeneralProducts(marketId,{query,offset}).then(rows=>{
      if(generalRequest.current!==operation)return;
      setGeneral(previous=>previous?.key===key?{
        key,rows:[...previous.rows,...rows.filter(row=>!previous.rows.some(item=>item.id===row.id))],
        nextOffset:rows.length===30?offset+30:undefined,
      }:previous);
    }).catch(()=>{
      if(generalRequest.current===operation)setGeneral(previous=>previous?.key===key?{...previous,error:true}:previous);
    }).finally(()=>{
      if(generalRequest.current===operation){generalRequest.current=undefined;setGeneralPaging(undefined);}
    });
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
    if(marketId&&!offline)load();
    return()=>{pending.current?.abort();pending.current=null;};
  },[key,offline]);
  useEffect(()=>{
    if(!current)return;
    const timer=setTimeout(()=>setElapsed(true),Math.max(1,current.until-performance.now()));
    return()=>clearTimeout(timer);
  },[current]);

  const stays=useStayzDiscovery({
    marketId, scope, query, enabled: !offline&&!kind&&!!onOpenStayz,
    onOpen: id=>{onClose();onOpenStayz?.(id);},
  });
  const showStays=!kind&&!offline&&(!!stays.page?.entries.length||!!stays.page?.next||stays.hasPrevious||stays.routeError);
  const retry=()=>setRevision(v=>v+1);
  const message=offline?'Reconnect to search.':!marketId?'Choose a shopping country to search.':
    elapsed?'These results expired. Refresh to continue.':state==='unavailable'?copy.search_unavailable:
    state==='error'?'Search could not load. Try again.':state==='invalid'?'Try a shorter search.':
    state==='ready'&&!current?.page.entries.length&&!current?.page.hasMore?'No eligible results found.':'';
  const body=<SafeAreaView style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,minHeight:48,gap:10}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onClose} hitSlop={6}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={tint}/>
        </Pressable>
        {onEditSearch?<Pressable accessibilityRole="button" accessibilityLabel="Edit search" onPress={onEditSearch} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,backgroundColor:dark?MAIN_DARK.raised:'#F7F3F6',borderRadius:12,padding:10}}><MaterialCommunityIcons name="magnify" size={18} color={tint}/><Text numberOfLines={1} style={{flex:1,color:dark?MAIN_DARK.ink:'#281A22',fontSize:15}}>{query}</Text></Pressable>:<Text accessibilityRole="header" numberOfLines={1} style={{flex:1,color:dark?MAIN_DARK.ink:'#281A22',fontSize:17,fontWeight:'600'}}>{query}</Text>}
      </View>
      <View style={{flexDirection:'row',gap:10,padding:12}}>
        {modes.map(([label,value])=><Pressable key={label} accessibilityRole="button"
          accessibilityState={{selected:kind===value}} onPress={()=>setKind(value)}
          style={{borderColor:dark?MAIN_DARK.line:'#E4DDE1',borderWidth:1,borderRadius:12,padding:8}}>
          <Text style={{color:kind===value?tint:(dark?MAIN_DARK.ink:'#281A22')}}>{label}</Text>
        </Pressable>)}
      </View>
      <ScrollView contentContainerStyle={{padding:12}} scrollEventThrottle={16} onScroll={event=>{if(!generalResult?.error&&nearShoppingEnd(event.nativeEvent))loadMoreGeneral();}}>
        {state==='loading'&&marketId&&!offline?<ActivityIndicator color={tint}/>:null}
        {message&&!showStays&&!showGeneral&&(!generalEnabled||generalResult)?<Text accessibilityLiveRegion="polite" style={{color:dark?MAIN_DARK.muted:'#605567',padding:8}}>{generalResult?.error&&state==='ready'?'General products could not load.':message}</Text>:null}
        {guide&&showGeneral?<View style={{backgroundColor:dark?MAIN_DARK.surface:'#F7F3F6',borderRadius:12,padding:14,marginBottom:12,gap:6}}>
          <Text style={{fontSize:16,fontWeight:'600',color:dark?MAIN_DARK.ink:'#281A22'}}>Shopping guide · {query}</Text>
          <Text style={{fontSize:13,color:dark?MAIN_DARK.muted:'#605567'}}>{guideAvailable.length} of {generalResult!.rows.length} displayed listings are in stock.</Text>
          {guidePrices.map(([currency,price])=><Text key={currency} style={{color:tint,fontSize:13,fontWeight:'500'}}>Lowest displayed in-stock price: {generalMoney(price,currency)}</Text>)}
        </View>:null}
        {marketId&&showGeneral&&onOpenGeneral?<GeneralProductGrid products={generalResult.rows} marketId={marketId} onProduct={onOpenGeneral}/>:null}
        {generalPaging===key?<ActivityIndicator color={tint}/>:null}
        {generalResult?.nextOffset!==undefined&&generalResult.error?<Pressable accessibilityRole="button"
          onPress={loadMoreGeneral} style={{padding:12,alignItems:'center'}}>
          <Text style={{color:tint}}>Retry loading products</Text>
        </Pressable>:null}
        {!offline&&active&&current?<GoodiesDiscoveryCards dark={dark} entries={current.page.entries} copy={copy} busy={paging}
          onMore={current.page.hasMore&&current.page.nextCursor?()=>load(current.page.nextCursor!):undefined}
          onOpen={onOpen?entry=>{
            if(performance.now()>=current.until)return;
            const intent=makeGoodiesIntent(entry,marketId!,current.page.contextRevision);
            if(intent){onClose();onOpen({...intent,surface:'search'});}
          }:undefined}/>:null}
        {showStays?<StayzDiscoveryCards dark={dark} results={stays} copy={copy}/>:null}
        {marketId&&!offline&&!showStays&&(state==='error'||state==='unavailable'||elapsed||generalResult?.error)?<Pressable accessibilityRole="button"
          style={{padding:12}} onPress={retry}><Text style={{color:tint}}>Retry</Text></Pressable>:null}
      </ScrollView>
    </SafeAreaView>;
  return embedded?body:<Modal visible onRequestClose={onClose} animationType="slide">{body}</Modal>;
}
