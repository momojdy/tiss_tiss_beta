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
import {discoverGeneralProducts,type GeneralProduct} from '../../../lib/generalCommerce';
import {GeneralProductGrid} from './GeneralShopping';
import {GeneralCoverMedia} from './GeneralCoverMedia';
import {ShoppingGuide,GuideFeedback,GuideShare,useShoppingGuideCopy} from './HomeShoppingGuide';
import {F_INTER} from './homeConstants';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';

type Props={owner?:string;onPhoto?:()=>void;onSearch?:(term:string,guide:boolean)=>void;registerBack?:(callback:(()=>boolean)|undefined)=>void;onGuideChange?:(visible:boolean)=>void;guide?:boolean;embedded?:boolean;onEditSearch?:()=>void;query:string;marketId?:string;scope?:string;offline:boolean;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenStayz?:(id:string)=>void;onOpenGeneral?:(product:GeneralProduct)=>void};
type Result={page:HomeSearchPage;until:number;key:string};
const modes=[['all',undefined],['products','product'],['merchants','merchant']] as const;

export function HomeSearchResults({owner,onPhoto,onSearch,registerBack,onGuideChange,guide=false,embedded=false,onEditSearch,query,marketId,scope,offline,onClose,onOpen,onOpenStayz,onOpenGeneral}:Props){
  const {copy}=useHome();
  const g=useShoppingGuideCopy();
  const [guideVisible,setGuideVisible]=useState(guide),[guideExpanded,setGuideExpanded]=useState(guide);
  const [panel,setPanel]=useState<'results'|'feedback'|'share'>('results');
  useEffect(()=>{registerBack?.(()=>{if(panel==='results')return false;setPanel('results');return true;});return()=>registerBack?.(undefined);},[panel,registerBack]);
  const [helpful,setHelpful]=useState<boolean|undefined>();
  const [recent,setRecent]=useState(false);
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
  const key=JSON.stringify([query,marketId,kind,revision,recent]);
  const generalEnabled=!!marketId&&!offline&&kind!=='merchant'&&!!onOpenGeneral;
  useEffect(()=>{
    if(!generalEnabled||!marketId)return;
    let active=true;
    discoverGeneralProducts(marketId,{query,recent}).then(rows=>{if(active)setGeneral({key,rows,nextOffset:rows.length===30?30:undefined});})
      .catch(()=>{if(active)setGeneral({key,rows:[],error:true});});
    return()=>{active=false;generalRequest.current=undefined;};
  },[generalEnabled,key,marketId,query,recent]);
  const generalResult=generalEnabled&&general?.key===key?general:undefined;
  const showGeneral=!!generalResult?.rows.length;
  const related=[...new Set((generalResult?.rows??[]).flatMap(row=>[row.category,row.merchant_name]).filter(term=>typeof term==='string'&&term.trim()&&term.trim().toLowerCase()!==query.trim().toLowerCase()&&validHomeSearchQuery(term)))].slice(0,8);
  const openFeedback=(value?:boolean)=>{if(!owner||offline)return;setHelpful(value);setPanel('feedback');};

  const loadMoreGeneral=()=>{
    const offset=generalResult?.nextOffset;
    if(!marketId||offset===undefined||generalRequest.current)return;
    const operation=Symbol();
    generalRequest.current=operation;
    setGeneralPaging(key);
    discoverGeneralProducts(marketId,{query,offset,recent}).then(rows=>{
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
  const message=offline?g.offline:!marketId?g.market:recent&&generalResult?(generalResult.error?g.unavailable:generalResult.rows.length?'':g.noResults):
    elapsed?g.expired:state==='unavailable'?g.unavailable:
    state==='error'?g.unavailable:state==='invalid'?g.invalid:
    state==='ready'&&!current?.page.entries.length&&!current?.page.hasMore?g.noResults:'';
  const body=<SafeAreaView style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#FFF'}}>
      {panel==='feedback'?<GuideFeedback copy={g} dark={dark} owner={owner} helpful={helpful} onBack={()=>setPanel('results')}/>:<>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,minHeight:48,gap:9}}>
        <Pressable accessibilityRole="button" accessibilityLabel={g.back} onPress={onClose} hitSlop={6}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={tint}/>
        </Pressable>
        {onEditSearch?<Pressable accessibilityRole="button" accessibilityLabel={g.edit} onPress={onEditSearch} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,backgroundColor:dark?MAIN_DARK.raised:'#F7F3F6',borderRadius:12,padding:10}}><MaterialCommunityIcons name="magnify" size={18} color={tint}/><Text numberOfLines={1} style={{flex:1,color:dark?MAIN_DARK.ink:'#281A22',fontSize:15}}>{query}</Text></Pressable>:<Text accessibilityRole="header" numberOfLines={1} style={{flex:1,color:dark?MAIN_DARK.ink:'#281A22',fontSize:17,fontWeight:'600'}}>{query}</Text>}
        {onPhoto?<Pressable accessibilityRole="button" accessibilityLabel={g.photo} onPress={onPhoto} hitSlop={7}><MaterialCommunityIcons name="image-outline" size={23} color={tint}/></Pressable>:null}
        <Pressable accessibilityRole="button" accessibilityLabel={g.title} onPress={()=>{setGuideVisible(true);setGuideExpanded(true);onGuideChange?.(true);}} style={{alignItems:'center',gap:2,padding:3}}><MaterialCommunityIcons name="book-open-variant" size={22} color={tint}/><Text numberOfLines={1} style={{fontSize:9.5,color:tint,maxWidth:80}}>{g.title}</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={{flexDirection:'row',gap:7,paddingHorizontal:10,paddingVertical:9}}>
        {modes.map(([label,value])=><Pressable key={label} accessibilityRole="button"
          accessibilityState={{selected:kind===value}} onPress={()=>{setKind(value);setRecent(false);}}
          style={{backgroundColor:kind===value?(dark?MAIN_DARK.raised:'#F9E7F2'):(dark?MAIN_DARK.surface:'#F6F3F5'),borderRadius:8,paddingHorizontal:11,paddingVertical:7}}>
          <Text style={{fontFamily:F_INTER,fontSize:11.5,color:kind===value?tint:(dark?MAIN_DARK.ink:'#281A22')}}>{g[label]}</Text>
        </Pressable>)}
        {generalEnabled?<Pressable accessibilityRole="button" accessibilityState={{selected:recent}} onPress={()=>{setRecent(v=>!v);setKind('product');}} style={{backgroundColor:recent?(dark?MAIN_DARK.raised:'#F9E7F2'):(dark?MAIN_DARK.surface:'#F6F3F5'),padding:7,borderRadius:8}}><Text style={{fontSize:11.5,color:recent?tint:dark?MAIN_DARK.ink:'#281A22'}}>{g.recent}</Text></Pressable>:null}
      </ScrollView>
      <ScrollView contentContainerStyle={{paddingHorizontal:10,paddingBottom:64}} scrollEventThrottle={16} onScroll={event=>{if(!generalResult?.error&&nearShoppingEnd(event.nativeEvent))loadMoreGeneral();}}>
        {guideVisible?<ShoppingGuide copy={g} query={query} dark={dark} marketId={marketId} products={generalResult?.rows??[]} onProduct={onOpenGeneral} related={related} onSearch={onSearch?term=>onSearch(term,true):undefined} expanded={guideExpanded} onToggle={()=>setGuideExpanded(v=>!v)} onClose={()=>{setGuideVisible(false);onGuideChange?.(false);}} onShare={()=>setPanel('share')} onFeedback={openFeedback}/>:null}
        {related.length>0&&onSearch?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,marginBottom:10}} contentContainerStyle={{gap:6}}>{related.map(term=><Pressable accessibilityRole="button" key={term} onPress={()=>onSearch(term,guideVisible)} style={{backgroundColor:dark?MAIN_DARK.surface:'#F6F3F5',borderRadius:8,paddingHorizontal:9,paddingVertical:7}}><Text numberOfLines={1} style={{fontSize:11.5,color:dark?MAIN_DARK.muted:'#605567'}}>{term}</Text></Pressable>)}</ScrollView>:null}
        {(state==='loading'||(generalEnabled&&!generalResult))&&marketId&&!offline?<ActivityIndicator color={tint}/>:null}
        {message&&(recent||!showStays)&&!showGeneral&&(!generalEnabled||generalResult)?<Text accessibilityLiveRegion="polite" style={{color:dark?MAIN_DARK.muted:'#605567',padding:8}}>{generalResult?.error&&state==='ready'?g.unavailable:message}</Text>:null}
        {marketId&&showGeneral&&onOpenGeneral?<GeneralProductGrid products={generalResult.rows} marketId={marketId} onProduct={onOpenGeneral}/>:null}
        {generalPaging===key?<ActivityIndicator color={tint}/>:null}
        {generalResult?.nextOffset!==undefined&&generalResult.error?<Pressable accessibilityRole="button"
          onPress={loadMoreGeneral} style={{padding:12,alignItems:'center'}}>
          <Text style={{color:tint}}>{g.retry}</Text>
        </Pressable>:null}
        {!recent&&!offline&&active&&current?<GoodiesDiscoveryCards dark={dark} entries={current.page.entries} copy={copy} busy={paging}
          onMore={current.page.hasMore&&current.page.nextCursor?()=>load(current.page.nextCursor!):undefined}
          onOpen={onOpen?entry=>{
            if(performance.now()>=current.until)return;
            const intent=makeGoodiesIntent(entry,marketId!,current.page.contextRevision);
            if(intent){onClose();onOpen({...intent,surface:'search'});}
          }:undefined}/>:null}
        {!recent&&showStays?<StayzDiscoveryCards dark={dark} results={stays} copy={copy}/>:null}
        {marketId&&!offline&&!showStays&&((!recent&&(state==='error'||state==='unavailable'||elapsed))||generalResult?.error)?<Pressable accessibilityRole="button"
          style={{padding:12}} onPress={retry}><Text style={{color:tint}}>{g.retry}</Text></Pressable>:null}
      </ScrollView>
      {owner&&!offline?<Pressable accessibilityRole="button" accessibilityLabel={g.feedback} onPress={()=>openFeedback()} style={{position:'absolute',right:12,bottom:24,backgroundColor:dark?MAIN_DARK.raised:'#FFF',borderRadius:20,padding:11,flexDirection:'row',alignItems:'center',gap:5,shadowColor:'#000',shadowOpacity:0.12,shadowRadius:7,elevation:3}}><MaterialCommunityIcons name="message-text-outline" size={19} color={tint}/><Text style={{fontSize:11.5,color:tint}}>{g.feedback}</Text></Pressable>:null}
      </>}
      {panel==='share'?<View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0006',justifyContent:'flex-end'}}><View style={{height:'83%',backgroundColor:dark?MAIN_DARK.background:'#FFF',borderTopLeftRadius:22,borderTopRightRadius:22,overflow:'hidden',paddingBottom:12}}><View style={{width:32,height:4,borderRadius:3,backgroundColor:'#B7AEB5',alignSelf:'center',marginTop:8}}/><GuideShare copy={g} query={query} dark={dark} owner={owner} onBack={()=>setPanel('results')}/></View></View>:null}
    </SafeAreaView>;
  const content=marketId&&owner?<GeneralCoverMedia marketId={marketId} ownerId={owner}>{body}</GeneralCoverMedia>:body;
  return embedded?content:<Modal visible onRequestClose={panel==='results'?onClose:()=>setPanel('results')} animationType="slide">{content}</Modal>;
}
