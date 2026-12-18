import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {Image} from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {validHomeSearchQuery,readHomeSearch,HOME_QUERY_LIMIT} from '../../../lib/homeSearch';
import {goodiesDiscoveryRpc} from '../../../lib/goodiesDiscoveryRpc';
import {supabase} from '../../../lib/supabase';
import {generalMoney,generalOperationId,type GeneralProduct} from '../../../lib/generalCommerce';
import {readSearchDiscovery,searchTerms,SEARCH_BOARD_LIMIT,SEARCH_METRICS,sendSearchFeedback,type SearchDiscovery,type SearchMetric,type SearchPhoto,type SearchRank} from '../../../lib/homeSearchEntry';
import {GeneralCoverMedia,useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA,GOLD,F_INTER,F_INTER_TIGHT} from './homeConstants';

const words={
 en:{placeholder:'Search products and more',search:'Search',photo:'Search with a photo',add:'Add photo',history:'Search history',clear:'Clear history',clearPrompt:'Remove text and photo search history from this device?',cancel:'Cancel',remove:'Remove',expand:'Show more',collapse:'Show less',suggested:'You might search',refresh:'Refresh suggestions',hide:'Hide suggestions',show:'Show suggestions',trending:'Trending searches',board:'Wantiss rankings',all:'All',hideBoard:'Hide rankings',showBoard:'Show rankings',feedback:'Feedback',feedbackTitle:'Search feedback',feedbackPrompt:'Tell us how we can improve search.',send:'Send feedback',sent:'Feedback sent',failed:'Could not load. Try again.',retry:'Retry',empty:'No ranked products yet.',noSuggestions:'No suggestions available yet.',offline:'Connect to the internet to search.',market:'Choose a shopping country.',typed:'Search suggestions',for:'Search for',more:'Load more',invalid:'Enter a search of up to 96 characters and eight distinct words.',close:'Back',feedbackError:'Could not confirm your feedback. Retry.',noMatch:'No matching suggestions.',rank:'Rank',guide:'Shopping guide'},
 fr:{placeholder:'Rechercher des produits',search:'Rechercher',photo:'Rechercher par photo',add:'Ajouter une photo',history:'Historique de recherche',clear:'Effacer l’historique',clearPrompt:'Supprimer les recherches texte et photo de cet appareil ?',cancel:'Annuler',remove:'Supprimer',expand:'Voir plus',collapse:'Voir moins',suggested:'Idées de recherche',refresh:'Actualiser les suggestions',hide:'Masquer les suggestions',show:'Afficher les suggestions',trending:'Recherches populaires',board:'Classements Wantiss',all:'Tout',hideBoard:'Masquer les classements',showBoard:'Afficher les classements',feedback:'Avis',feedbackTitle:'Votre avis sur la recherche',feedbackPrompt:'Dites-nous comment améliorer la recherche.',send:'Envoyer',sent:'Avis envoyé',failed:'Chargement impossible. Réessayez.',retry:'Réessayer',empty:'Aucun produit classé.',noSuggestions:'Aucune suggestion pour le moment.',offline:'Connectez-vous à Internet pour rechercher.',market:'Choisissez un pays d’achat.',typed:'Suggestions',for:'Rechercher',more:'Voir plus',invalid:'Saisissez au plus 96 caractères et huit mots distincts.',close:'Retour',feedbackError:'Impossible de confirmer votre avis. Réessayez.',noMatch:'Aucune suggestion correspondante.',rank:'Rang',guide:'Guide d’achat'},
 ht:{placeholder:'Chèche pwodwi ak plis',search:'Chèche',photo:'Chèche ak yon foto',add:'Ajoute foto',history:'Istorik rechèch',clear:'Efase istorik',clearPrompt:'Efase rechèch tèks ak foto sou aparèy sa a?',cancel:'Anile',remove:'Retire',expand:'Wè plis',collapse:'Wè mwens',suggested:'Ide rechèch',refresh:'Rafrechi sijesyon',hide:'Kache sijesyon',show:'Montre sijesyon',trending:'Rechèch popilè',board:'Klasman Wantiss',all:'Tout',hideBoard:'Kache klasman',showBoard:'Montre klasman',feedback:'Kòmantè',feedbackTitle:'Kòmantè sou rechèch',feedbackPrompt:'Di nou kijan pou nou amelyore rechèch.',send:'Voye kòmantè',sent:'Kòmantè voye',failed:'Li pa t chaje. Eseye ankò.',retry:'Eseye ankò',empty:'Pa gen pwodwi nan klasman an.',noSuggestions:'Pa gen sijesyon kounye a.',offline:'Konekte sou entènèt pou chèche.',market:'Chwazi yon peyi pou achte.',typed:'Sijesyon rechèch',for:'Chèche',more:'Chaje plis',invalid:'Antre jiska 96 karaktè ak uit mo diferan.',close:'Retounen',feedbackError:'Nou pa t kapab konfime kòmantè a. Eseye ankò.',noMatch:'Pa gen sijesyon ki koresponn.',rank:'Klas',guide:'Gid acha'},
};
const metricNames={
 en:{popular:'Popular',best_selling:'Best sellers',most_saved:'Most saved',top_rated:'Top rated',repeat_purchases:'Repeat buys',newest:'Newest listings',top_shops:'Top shops'},
 fr:{popular:'Populaire',best_selling:'Meilleures ventes',most_saved:'Les plus enregistrés',top_rated:'Les mieux notés',repeat_purchases:'Achats répétés',newest:'Nouveautés',top_shops:'Meilleures boutiques'},
 ht:{popular:'Popilè',best_selling:'Pi bon lavant',most_saved:'Pi plis anrejistre',top_rated:'Pi byen note',repeat_purchases:'Acha repete',newest:'Dènye pwodwi',top_shops:'Pi bon boutik'},
};
type Props={owner?:string;marketId?:string;offline:boolean;initialQuery:string;history:readonly string[];photos:readonly SearchPhoto[];
 onBack:()=>void;onSearch:(query:string)=>void;onGuide:(query:string)=>void;onCapture:(source:'options'|'library')=>void;onPhoto:(photo:SearchPhoto)=>void;onProduct:(product:GeneralProduct)=>void;onShop:(product:GeneralProduct)=>void;
 onClearHistory:()=>void;onRemoveText:(query:string)=>void;onRemovePhoto:(id:string)=>void};
type Palette={background:string;surface:string;soft:string;ink:string;muted:string;line:string;accent:string;rank:string};
const palette=(dark:boolean):Palette=>dark?{background:MAIN_DARK.background,surface:MAIN_DARK.surface,soft:MAIN_DARK.raised,ink:MAIN_DARK.ink,muted:MAIN_DARK.muted,line:MAIN_DARK.line,accent:MAIN_DARK.accent,rank:'#E9BF82'}:{background:'#fff',surface:'#fff',soft:'#F7F3F6',ink:'#28202A',muted:'#766D79',line:'#EEE6EC',accent:MAGENTA,rank:'#916328'};
type IconName=React.ComponentProps<typeof Icon>['name'];
function ButtonIcon({name,label,color,onPress,disabled=false,size=22}:{name:IconName;label:string;color:string;onPress:()=>void;disabled?:boolean;size?:number}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={5} style={{minWidth:36,minHeight:36,justifyContent:'center',alignItems:'center',opacity:disabled?0.4:1}}><Icon name={name} color={color} size={size}/></Pressable>;
}
function RankTile({entry,marketId,onPress,c,basis,rankLabel,shop}:{entry:SearchRank;marketId:string;onPress:()=>void;c:Palette;basis:string;rankLabel:string;shop:boolean}){
 const cover=useGeneralCover(marketId,entry.product.id)?.url;
 return <Pressable accessibilityRole="button" accessibilityLabel={rankLabel+' '+entry.rank+' · '+(shop?entry.product.merchant_name:entry.product.title)} onPress={onPress} style={[s.tile,{backgroundColor:c.surface,borderColor:c.line}]}>
  <View style={[s.tilePhoto,{backgroundColor:c.soft}]}>{cover?<Image source={{uri:cover}} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={entry.product.id}/>:<Icon name="image-outline" color={c.muted} size={25}/>}
   <View style={[s.rankChip,{backgroundColor:c.surface,borderColor:GOLD}]}><Text style={{fontFamily:F_INTER_TIGHT,color:c.rank,fontWeight:'700',fontSize:12}}>#{entry.rank}</Text></View>
  </View>
  <Text numberOfLines={2} style={[s.productTitle,{color:c.ink}]}>{shop?entry.product.merchant_name:entry.product.title}</Text>
  {!shop&&Number.isFinite(entry.product.price_minor)?<Text numberOfLines={1} style={[s.productPrice,{color:c.accent}]}>{generalMoney(entry.product.price_minor,entry.product.currency)}</Text>:null}
  <Text numberOfLines={1} style={{fontSize:10,color:c.muted,fontFamily:F_INTER}}>{basis}</Text>
 </Pressable>;
}
export function HomeSearchEntry(props:Props){
 const {owner,marketId,offline}=props,{dark}=useMainAppearance(),{locale}=useWantissLanguage(),lang=locale==='fr'?'fr':locale==='ht'?'ht':'en';
 const t=words[lang],metrics=metricNames[lang],c=palette(dark);
 const [query,setQuery]=useState(props.initialQuery),[expanded,setExpanded]=useState(false),[preferences,setPreferences]=useState({suggestions:true,board:true});
 const [department,setDepartment]=useState<string|null>(null),[metric,setMetric]=useState<SearchMetric>('popular');
 const [offset,setOffset]=useState(0),[rankAttempt,setRankAttempt]=useState(0),[suggestionOffset,setSuggestionOffset]=useState(0),[suggestionAttempt,setSuggestionAttempt]=useState(0);
 const [board,setBoard]=useState<{key:string;scope:string;page:SearchDiscovery;rows:SearchRank[]}>();
 const [rankStatus,setRankStatus]=useState<'loading'|'ready'|'error'>('loading'),[suggestions,setSuggestions]=useState<{terms:string[];more:boolean}>(),[suggestionStatus,setSuggestionStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [trending,setTrending]=useState<string[]>([]);
 const [matches,setMatches]=useState<{key:string;terms:string[];failed:boolean}>(),[matchAttempt,setMatchAttempt]=useState(0);
 const [feedback,setFeedback]=useState(false),[feedbackText,setFeedbackText]=useState(''),[feedbackError,setFeedbackError]=useState(''),[feedbackBusy,setFeedbackBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const input=useRef<TextInput>(null),list=useRef<FlatList<SearchRank>>(null),paging=useRef(false),feedbackLock=useRef(false),feedbackOperation=useRef<string|null>(null);
 const prefsKey=owner?'@wantiss/search-entry-visibility/v1/'+owner:null;
 const enabled=!!owner&&!!marketId&&!offline;
 const boardScope=JSON.stringify([owner,marketId]),key=JSON.stringify([owner,marketId,department,metric]),trimmed=query.trim();
 const typedKey=JSON.stringify([owner,marketId,trimmed,matchAttempt]);
 useEffect(()=>{
  if(!prefsKey)return;let alive=true;
  AsyncStorage.getItem(prefsKey).then(raw=>{
   if(!alive||!raw)return;try{const value=JSON.parse(raw);setPreferences({suggestions:value.suggestions!==false,board:value.board!==false});}catch{}
  }).catch(()=>{});return()=>{alive=false;};
 },[prefsKey]);
 const toggle=(part:'suggestions'|'board')=>{
  const next={...preferences,[part]:!preferences[part]};setPreferences(next);
  if(prefsKey)void AsyncStorage.setItem(prefsKey,JSON.stringify(next)).catch(()=>{});
 };
 useEffect(()=>{
  if(!enabled||!marketId||!preferences.board)return;
  let alive=true;const controller=new AbortController();setRankStatus('loading');
  const timer=setTimeout(()=>{controller.abort();if(alive){setRankStatus('error');paging.current=false;}},8000);
  readSearchDiscovery(marketId,department,metric,offset,0,controller.signal).then(page=>{
   if(!alive||controller.signal.aborted)return;
   setBoard(old=>({key,scope:boardScope,page,rows:offset&&old?.key===key?[...old.rows,...page.entries.filter(x=>!old.rows.some(row=>row.product.id===x.product.id))]:page.entries}));
   setRankStatus('ready');
  }).catch(()=>{if(alive&&!controller.signal.aborted)setRankStatus('error');}).finally(()=>{clearTimeout(timer);if(alive)paging.current=false;});
  return()=>{alive=false;controller.abort();clearTimeout(timer);paging.current=false;};
 },[enabled,marketId,department,metric,offset,rankAttempt,preferences.board,key,boardScope]);
 useEffect(()=>{
  if(!enabled||!marketId||!preferences.suggestions)return;
  let alive=true;const controller=new AbortController();setSuggestionStatus('loading');
  const timer=setTimeout(()=>{controller.abort();if(alive)setSuggestionStatus('error');},8000);
  readSearchDiscovery(marketId,null,'newest',0,suggestionOffset,controller.signal,1).then(page=>{
   if(!alive||controller.signal.aborted)return;
   setSuggestions({terms:page.suggestions,more:page.has_more_suggestions});setSuggestionStatus('ready');
  }).catch(()=>{if(alive&&!controller.signal.aborted)setSuggestionStatus('error');}).finally(()=>clearTimeout(timer));
  return()=>{alive=false;controller.abort();clearTimeout(timer);};
 },[enabled,marketId,suggestionOffset,suggestionAttempt,preferences.suggestions]);
 useEffect(()=>{
  if(!enabled||!marketId)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
  void goodiesDiscoveryRpc('wantiss_search_trending_v1',{p_market:marketId},controller.signal).then(({data})=>{
   if(!controller.signal.aborted&&Array.isArray(data))setTrending(searchTerms(data).slice(0,5));
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{controller.abort();clearTimeout(timer);};
 },[enabled,marketId,suggestionAttempt]);
 useEffect(()=>{
  if(!enabled||!marketId||trimmed.length<2||!validHomeSearchQuery(trimmed))return;
  const controller=new AbortController();let active=true;
  const deadline=setTimeout(()=>{controller.abort();if(active)setMatches({key:typedKey,terms:[],failed:true});},6500);
  const timer=setTimeout(async()=>{
   const results=await Promise.allSettled([
    supabase.rpc('wantiss_general_discover',{p_market_id:marketId,p_query:trimmed,p_recent:false,p_offset:0,p_limit:8}).abortSignal(controller.signal).then(({data,error})=>{if(error||!Array.isArray(data))throw error??Error('GENERAL_SEARCH');return data.flatMap((p:GeneralProduct)=>[p.title,p.category]);}),
    readHomeSearch(goodiesDiscoveryRpc,marketId,trimmed,controller.signal,{limit:5}).then(page=>page.entries.map(x=>x.listing.title))
   ]);
   if(!active||controller.signal.aborted)return;
   const terms=searchTerms(results.flatMap(r=>r.status==='fulfilled'?r.value:[])).filter(value=>value.toLowerCase()!==trimmed.toLowerCase()).slice(0,8);
   setMatches({key:typedKey,terms,failed:results.every(r=>r.status==='rejected')});clearTimeout(deadline);
  },300);
  return()=>{active=false;controller.abort();clearTimeout(deadline);clearTimeout(timer);};
 },[enabled,marketId,trimmed,typedKey]);
 const current=board?.key===key?board:undefined;
 const tabs=board?.scope===boardScope?board.page.tabs:[];
 const suggestionsVisible=searchTerms([...(suggestionOffset===0?trending:[]),...(suggestions?.terms??[])]).slice(0,10);
 const placeholder=historyPlaceholder(props.history,suggestionsVisible,t.placeholder);
 const submit=(value:string)=>{
  const next=value.trim();if(!validHomeSearchQuery(next)){setNotice(t.invalid);return;}
  if(!enabled){setNotice(offline?t.offline:t.market);return;}
  Keyboard.dismiss();setNotice('');props.onSearch(next);
 };
 const submitInput=()=>trimmed?submit(trimmed):placeholder!==t.placeholder?submit(placeholder):input.current?.focus();
 const resetBoard=(newDepartment:string|null,newMetric:SearchMetric)=>{paging.current=false;setDepartment(newDepartment);setMetric(newMetric);setOffset(0);setRankAttempt(v=>v+1);};
 const loadMore=()=>{
  if(!enabled||!preferences.board||rankStatus!=='ready'||paging.current||!current?.page.has_more)return;
  paging.current=true;setOffset(v=>v+SEARCH_BOARD_LIMIT);
 };
 const refreshSuggestions=()=>{setSuggestionOffset(v=>suggestions?.more?v+10:0);setSuggestionAttempt(v=>v+1);};
 const clearHistory=()=>Alert.alert(t.clear,t.clearPrompt,[{text:t.cancel,style:'cancel'},{text:t.clear,style:'destructive',onPress:()=>{props.onClearHistory();setExpanded(false);}}]);
 const deleteText=(text:string)=>Alert.alert(t.remove,text,[{text:t.cancel,style:'cancel'},{text:t.remove,style:'destructive',onPress:()=>props.onRemoveText(text)}]);
 const deletePhoto=(photo:SearchPhoto)=>Alert.alert(t.remove,t.photo,[{text:t.cancel,style:'cancel'},{text:t.remove,style:'destructive',onPress:()=>props.onRemovePhoto(photo.id)}]);
 const openFeedback=()=>{Keyboard.dismiss();setFeedback(true);setFeedbackError('');};
 const send=async()=>{
  if(!owner||offline||feedbackLock.current||feedbackText.trim().length<3)return;
  feedbackLock.current=true;setFeedbackBusy(true);setFeedbackError('');feedbackOperation.current??=generalOperationId();
  try{const ticket=await sendSearchFeedback(owner,feedbackOperation.current,'Search discovery',feedbackText);feedbackOperation.current=null;setFeedbackText('');setFeedback(false);Alert.alert(t.sent,ticket);}
  catch{setFeedbackError(t.feedbackError);}finally{feedbackLock.current=false;setFeedbackBusy(false);}
 };
 const header=<View style={{backgroundColor:c.background,paddingHorizontal:12,paddingTop:8,paddingBottom:8,gap:8}}>
  <View style={s.row}>
   <ButtonIcon name="arrow-left" label={t.close} color={c.ink} onPress={()=>{Keyboard.dismiss();props.onBack();}}/>
   <View style={[s.field,{backgroundColor:c.soft,borderColor:c.line}]}>
    <TextInput ref={input} testID="home-search-entry-input" accessibilityLabel={t.placeholder} value={query} onChangeText={value=>{setQuery(value);setNotice('');}} placeholder={placeholder} placeholderTextColor={c.muted} autoCorrect={false} returnKeyType="search" maxLength={HOME_QUERY_LIMIT} onSubmitEditing={submitInput} style={[s.input,{color:c.ink}]}/>
    {!!query?<ButtonIcon name="close-circle" label={t.remove} color={c.muted} size={19} onPress={()=>{setQuery('');input.current?.focus();}}/>:null}
    <ButtonIcon name="camera-outline" label={t.photo} color={c.accent} disabled={!enabled} onPress={()=>{Keyboard.dismiss();props.onCapture('options');}}/>
   </View>
   <Pressable accessibilityRole="button" testID="home-search-entry-submit" onPress={submitInput} style={[s.submit,{backgroundColor:MAGENTA}]}><Text style={{fontSize:13,fontFamily:F_INTER_TIGHT,color:'#fff',fontWeight:'600'}}>{t.search}</Text></Pressable>
  </View>
  <Pressable accessibilityRole="button" testID="home-search-entry-add-photo" disabled={!enabled} onPress={()=>{Keyboard.dismiss();props.onCapture('library');}} style={{flexDirection:'row',alignItems:'center',gap:7,alignSelf:'flex-start',marginLeft:39,opacity:enabled?1:0.45,paddingVertical:4}}>
   <Icon name="image-plus" size={20} color={c.accent}/><Text style={{color:c.ink,fontSize:14,fontFamily:F_INTER}}>{t.add}</Text>
  </Pressable>
  {notice?<Text accessibilityRole="alert" style={{color:c.accent,fontSize:12}}>{notice}</Text>:null}
 </View>;
 const hasHistory=props.history.length>0||props.photos.length>0;
 const sections=<View style={{paddingHorizontal:14,paddingBottom:10,gap:20}}>
  {hasHistory?<View style={{gap:10}}>
   <View style={s.sectionHead}><Text style={[s.heading,{color:c.ink}]}>{t.history}</Text><ButtonIcon name="trash-can-outline" label={t.clear} onPress={clearHistory} color={c.muted}/></View>
   <View style={s.chips}>
    {props.history.slice(0,expanded?10:5).map(term=><Pressable key={term} accessibilityRole="button" onPress={()=>submit(term)} onLongPress={()=>deleteText(term)} style={[s.chip,{backgroundColor:c.soft}]}><Text numberOfLines={1} style={{fontSize:13,color:c.ink,fontFamily:F_INTER}}>{term}</Text></Pressable>)}
    {props.photos.slice(0,expanded?5:4).map(photo=><Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={t.photo} onPress={()=>{if(enabled){Keyboard.dismiss();props.onPhoto(photo);}else setNotice(offline?t.offline:t.market);}} onLongPress={()=>deletePhoto(photo)} style={[s.historyPhoto,{backgroundColor:c.soft}]}><Image source={{uri:'data:image/jpeg;base64,'+photo.jpeg}} contentFit="cover" style={StyleSheet.absoluteFill}/></Pressable>)}
    {props.history.length>5||props.photos.length>4?<Pressable accessibilityRole="button" accessibilityLabel={expanded?t.collapse:t.expand} onPress={()=>setExpanded(v=>!v)} style={[s.chip,{backgroundColor:c.soft,paddingHorizontal:12}]}><Icon name={expanded?'chevron-up':'chevron-down'} size={20} color={c.muted}/></Pressable>:null}
   </View>
  </View>:null}
  <View style={{gap:8}}>
   <View style={s.sectionHead}><Text style={[s.heading,{color:c.ink}]}>{t.suggested}</Text>{preferences.suggestions?<ButtonIcon name="refresh" label={t.refresh} color={c.muted} disabled={!enabled||suggestionStatus==='loading'} onPress={refreshSuggestions}/>:null}<ButtonIcon name={preferences.suggestions?'eye-outline':'eye-off-outline'} label={preferences.suggestions?t.hide:t.show} color={c.muted} onPress={()=>toggle('suggestions')}/></View>
   {preferences.suggestions?enabled?<>{suggestionStatus==='loading'&&!suggestions?<ActivityIndicator color={c.accent}/>:null}
    {suggestionsVisible.length?<View style={s.suggestionGrid}>{suggestionsVisible.map((term,index)=><View key={term} style={s.suggestionCell}>
     <Pressable accessibilityRole="button" onPress={()=>submit(term)} style={{flexDirection:'row',alignItems:'center',gap:4}}><Text style={{fontSize:14,lineHeight:21,color:c.ink,fontFamily:F_INTER,flexShrink:1}} numberOfLines={2}>{term}</Text>{trending.includes(term)?<Icon name="trending-up" size={14} color={c.accent}/>:null}</Pressable>
     {index<2?<Pressable accessibilityRole="button" accessibilityLabel={t.guide+' '+term} onPress={()=>{Keyboard.dismiss();props.onGuide(term);}} style={{flexDirection:'row',gap:4,alignItems:'center',paddingVertical:3}}><Icon name="book-open-variant" size={15} color={c.accent}/><Text style={{color:c.accent,fontSize:11}}>{t.guide}</Text></Pressable>:null}
    </View>)}</View>:suggestionStatus==='ready'?<Text style={{color:c.muted,fontSize:13}}>{t.noSuggestions}</Text>:null}
    {suggestionStatus==='error'?<Pressable accessibilityRole="button" onPress={()=>setSuggestionAttempt(v=>v+1)}><Text style={{color:c.accent,fontSize:13}}>{t.failed} {t.retry}</Text></Pressable>:null}
   </>:<Text style={{fontSize:13,color:c.muted}}>{offline?t.offline:t.market}</Text>:null}
  </View>
  {preferences.board?<View style={{gap:9}}>
   <View style={s.sectionHead}><Icon name="chart-bar" size={21} color={c.accent}/><Text style={[s.heading,{color:c.ink}]}>{t.board}</Text></View>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:7}}>
    {[{id:null,name_en:t.all,name_fr:null,name_ht:null},...tabs].map(tab=><Pressable key={tab.id??'all'} accessibilityRole="button" accessibilityState={{selected:department===tab.id}} onPress={()=>resetBoard(tab.id,metric)} style={[s.tab,{borderColor:department===tab.id?c.accent:c.line,backgroundColor:department===tab.id?c.soft:c.surface}]}><Text numberOfLines={1} style={{color:department===tab.id?c.accent:c.muted,fontSize:13,fontWeight:department===tab.id?'600':'400'}}>{(lang==='fr'?tab.name_fr:lang==='ht'?tab.name_ht:null)||tab.name_en}</Text></Pressable>)}
   </ScrollView>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14}}>
    {SEARCH_METRICS.map(m=><Pressable key={m} accessibilityRole="button" accessibilityState={{selected:metric===m}} onPress={()=>resetBoard(department,m)} style={{paddingBottom:5,borderBottomWidth:metric===m?2:0,borderColor:c.accent}}><Text style={{color:metric===m?c.accent:c.muted,fontSize:12,fontWeight:metric===m?'600':'400'}}>{metrics[m]}</Text></Pressable>)}
   </ScrollView>
   {current?<Text style={{color:c.muted,fontSize:11}}>{metrics[current.page.basis]}</Text>:null}
  </View>:null}
 </View>;
 const footer=preferences.board&&enabled?<View style={{padding:14,alignItems:'center'}}>
  {rankStatus==='loading'?<ActivityIndicator color={c.accent}/>:rankStatus==='error'?<Pressable accessibilityRole="button" onPress={()=>setRankAttempt(v=>v+1)}><Text style={{color:c.accent}}>{t.failed} {t.retry}</Text></Pressable>:current?.page.has_more?<Pressable accessibilityRole="button" onPress={loadMore}><Text style={{color:c.accent}}>{t.more}</Text></Pressable>:!current?.rows.length?<Text style={{color:c.muted}}>{t.empty}</Text>:null}
 </View>:null;
 const typed=trimmed.length>0;
 return <SafeAreaView style={{flex:1,backgroundColor:c.background}} testID="home-search-entry">
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
   {header}
   {typed?<ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingHorizontal:14}}>
    <Pressable accessibilityRole="button" style={[s.match,{borderColor:c.line}]} onPress={()=>submit(trimmed)}><Icon name="magnify" size={21} color={c.accent}/><Text style={{flex:1,color:c.ink,fontSize:15}}>{t.for} “{trimmed}”</Text><Icon name="arrow-right" size={19} color={c.muted}/></Pressable>
    {enabled&&trimmed.length>=2&&validHomeSearchQuery(trimmed)?matches?.key!==typedKey?<ActivityIndicator color={c.accent} style={{margin:16}}/>:matches.failed?<Pressable accessibilityRole="button" onPress={()=>setMatchAttempt(v=>v+1)}><Text style={{color:c.accent,paddingVertical:12}}>{t.failed} {t.retry}</Text></Pressable>:matches.terms.length?matches.terms.map(term=><View key={term} style={[s.match,{borderColor:c.line}]}>
     <Pressable accessibilityRole="button" onPress={()=>submit(term)} style={[s.row,{flex:1}]}><Icon name="magnify" color={c.muted} size={19}/><Text numberOfLines={2} style={{flex:1,fontSize:14,color:c.ink}}>{term}</Text></Pressable><ButtonIcon name="arrow-top-left" label={term} color={c.muted} onPress={()=>{setQuery(term);input.current?.focus();}}/>
    </View>):<Text style={{color:c.muted,padding:12,fontSize:13}}>{t.noMatch}</Text>:null}
   </ScrollView>:<GeneralCoverMedia marketId={marketId??''} ownerId={owner??''}>
    <FlatList ref={list} data={enabled&&preferences.board?(current?.rows??[]):[]} numColumns={3} keyExtractor={x=>x.product.id} ListHeaderComponent={sections} ListFooterComponent={footer} onEndReached={loadMore} onEndReachedThreshold={0.35}
      keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingTop:5,paddingBottom:10}} columnWrapperStyle={{paddingHorizontal:10,gap:7}}
      renderItem={({item})=><RankTile entry={item} marketId={marketId!} c={c} rankLabel={t.rank} basis={metrics[current?.page.basis??'newest']} shop={current?.page.basis==='top_shops'} onPress={()=>current?.page.basis==='top_shops'?props.onShop(item.product):props.onProduct(item.product)}/>}/>
   </GeneralCoverMedia>}
   {!typed?<View style={[s.bottom,{borderColor:c.line,backgroundColor:c.surface}]}>
    <Pressable accessibilityRole="button" onPress={()=>toggle('board')} style={s.bottomAction}><Icon name={preferences.board?'eye-off-outline':'eye-outline'} size={19} color={c.muted}/><Text style={{color:c.ink,fontSize:12,fontFamily:F_INTER}}>{preferences.board?t.hideBoard:t.showBoard}</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={!owner||offline} onPress={openFeedback} style={[s.bottomAction,{opacity:owner&&!offline?1:0.5}]}><Icon name="message-text-outline" size={19} color={c.accent}/><Text style={{color:c.ink,fontSize:12,fontFamily:F_INTER}}>{t.feedback}</Text></Pressable>
   </View>:null}
   {feedback?<View style={[s.overlay,{backgroundColor:'rgba(0,0,0,.4)'}]}><Pressable accessibilityRole="button" accessibilityLabel={t.cancel} style={StyleSheet.absoluteFill} onPress={()=>{if(!feedbackBusy)setFeedback(false);}}/>
    <View style={[s.feedback,{backgroundColor:c.surface}]}><View style={s.sectionHead}><Text style={[s.heading,{color:c.ink}]}>{t.feedbackTitle}</Text><ButtonIcon name="close" label={t.cancel} color={c.muted} disabled={feedbackBusy} onPress={()=>setFeedback(false)}/></View>
     <TextInput accessibilityLabel={t.feedbackPrompt} multiline maxLength={1000} value={feedbackText} editable={!feedbackBusy} onChangeText={value=>{setFeedbackText(value);setFeedbackError('');feedbackOperation.current=null;}} placeholder={t.feedbackPrompt} placeholderTextColor={c.muted} style={{backgroundColor:c.soft,color:c.ink,minHeight:100,padding:12,borderRadius:12,textAlignVertical:'top',fontSize:14}}/>
     {!!feedbackError?<Text style={{color:c.accent,fontSize:13}}>{feedbackError}</Text>:null}
     <Pressable accessibilityRole="button" disabled={feedbackBusy||feedbackText.trim().length<3} onPress={()=>void send()} style={[s.submit,{backgroundColor:MAGENTA,opacity:feedbackBusy||feedbackText.trim().length<3?0.5:1}]}>{feedbackBusy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontWeight:'600'}}>{t.send}</Text>}</Pressable>
    </View>
   </View>:null}
  </KeyboardAvoidingView>
 </SafeAreaView>;
}
function historyPlaceholder(history:readonly string[],suggestions:readonly string[],fallback:string){return history[0]??suggestions[0]??fallback;}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:6},field:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:13,minHeight:44,paddingLeft:12},
 input:{flex:1,minWidth:0,fontFamily:F_INTER,fontSize:15,paddingVertical:8},submit:{minHeight:42,borderRadius:11,paddingHorizontal:14,alignItems:'center',justifyContent:'center'},
 heading:{fontSize:16,fontFamily:F_INTER_TIGHT,fontWeight:'600',flex:1},sectionHead:{flexDirection:'row',alignItems:'center',gap:5},chips:{flexDirection:'row',flexWrap:'wrap',gap:7},
 chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:16,maxWidth:'55%',justifyContent:'center'},historyPhoto:{width:38,height:38,borderRadius:9,overflow:'hidden'},
 suggestionGrid:{flexDirection:'row',flexWrap:'wrap',rowGap:12},suggestionCell:{width:'50%',paddingRight:10,minHeight:24},
 tab:{borderWidth:1,paddingHorizontal:11,paddingVertical:7,borderRadius:20},tile:{flex:1,maxWidth:'33%',minWidth:0,borderWidth:StyleSheet.hairlineWidth,borderRadius:11,padding:6,gap:5,marginBottom:8},
 tilePhoto:{width:'100%',aspectRatio:1,borderRadius:7,overflow:'hidden',alignItems:'center',justifyContent:'center'},rankChip:{position:'absolute',left:5,top:5,borderWidth:1,borderRadius:12,paddingVertical:2,paddingHorizontal:7},
 productTitle:{fontSize:12,lineHeight:16,fontFamily:F_INTER,minHeight:32},productPrice:{fontSize:12,fontFamily:F_INTER_TIGHT,fontWeight:'600'},match:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:9,borderBottomWidth:StyleSheet.hairlineWidth},
 bottom:{flexDirection:'row',justifyContent:'space-between',borderTopWidth:StyleSheet.hairlineWidth,paddingHorizontal:14,paddingVertical:9},bottomAction:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:8,paddingVertical:8},
 overlay:{position:'absolute',left:0,right:0,top:0,bottom:0,justifyContent:'flex-end'},feedback:{borderTopLeftRadius:18,borderTopRightRadius:18,padding:16,gap:12,paddingBottom:20}
});
