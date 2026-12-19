import type {LiveSearchReadCache} from '../../../lib/liveSearchReadCache';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Feather as Icon} from '@expo/vector-icons';
import {Image} from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {validHomeSearchQuery,readHomeSearch,HOME_QUERY_LIMIT} from '../../../lib/homeSearch';
import {goodiesDiscoveryRpc} from '../../../lib/goodiesDiscoveryRpc';
import {readMarketSuggestions,highlightedSearchParts} from '../../../lib/marketSearch';
import type {GeneralProduct} from '../../../lib/generalCommerce';
import {readSearchDiscovery,readSearchBoardPage,searchTerms,SEARCH_METRICS,type SearchDepartment,type SearchBoardCursor,type SearchBoardPage,type SearchMetric,type SearchPhoto,type SearchRank} from '../../../lib/homeSearchEntry';
import {GeneralCoverMedia,useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA,F_INTER} from './homeConstants';
import {GUIDE_DEFAULTS} from '../../../lib/shoppingGuideContent';

const words={
 en:{placeholder:'Search products and more',search:'Search',photo:'Search with a photo',history:'Search history',emptyHistory:'No recent searches',recent:'Discover',noRanks:'Recent listings',moreListings:'Recent listings',clear:'Clear history',clearPrompt:'Remove text and photo search history from this device?',cancel:'Cancel',remove:'Remove',expand:'Show more',collapse:'Show less',suggested:'You might search',refresh:'Refresh suggestions',hide:'Hide suggestions',show:'Show suggestions',trending:'Trending searches',board:'Wantiss rankings',all:'All',hideBoard:'Hide rankings',showBoard:'Show rankings',failed:'Could not load. Try again.',retry:'Retry',empty:'No ranked products yet.',noSuggestions:'No suggestions available yet.',offline:'Connect to the internet to search.',market:'Choose a shopping country.',typed:'Search suggestions',for:'Search for',more:'Load more',invalid:'Enter a search of up to 96 characters and eight distinct words.',close:'Back',noMatch:'No matching suggestions.',rank:'Rank',guide:'Shopping guide'},
 fr:{placeholder:'Rechercher des produits',search:'Rechercher',photo:'Rechercher par photo',history:'Historique de recherche',emptyHistory:'Aucune recherche récente',recent:'À découvrir',noRanks:'Articles récents',moreListings:'Articles récents',clear:'Effacer l’historique',clearPrompt:'Supprimer les recherches texte et photo de cet appareil ?',cancel:'Annuler',remove:'Supprimer',expand:'Voir plus',collapse:'Voir moins',suggested:'Idées de recherche',refresh:'Actualiser les suggestions',hide:'Masquer les suggestions',show:'Afficher les suggestions',trending:'Recherches populaires',board:'Classements Wantiss',all:'Tout',hideBoard:'Masquer les classements',showBoard:'Afficher les classements',failed:'Chargement impossible. Réessayez.',retry:'Réessayer',empty:'Aucun produit classé.',noSuggestions:'Aucune suggestion pour le moment.',offline:'Connectez-vous à Internet pour rechercher.',market:'Choisissez un pays d’achat.',typed:'Suggestions',for:'Rechercher',more:'Voir plus',invalid:'Saisissez au plus 96 caractères et huit mots distincts.',close:'Retour',noMatch:'Aucune suggestion correspondante.',rank:'Rang',guide:'Guide d’achat'},
 ht:{placeholder:'Chèche pwodwi ak plis',search:'Chèche',photo:'Chèche ak yon foto',history:'Istorik rechèch',emptyHistory:'Pa gen rechèch resan',recent:'Dekouvri',noRanks:'Atik resan',moreListings:'Atik resan',clear:'Efase istorik',clearPrompt:'Efase rechèch tèks ak foto sou aparèy sa a?',cancel:'Anile',remove:'Retire',expand:'Wè plis',collapse:'Wè mwens',suggested:'Ide rechèch',refresh:'Rafrechi sijesyon',hide:'Kache sijesyon',show:'Montre sijesyon',trending:'Rechèch popilè',board:'Klasman Wantiss',all:'Tout',hideBoard:'Kache klasman',showBoard:'Montre klasman',failed:'Li pa t chaje. Eseye ankò.',retry:'Eseye ankò',empty:'Pa gen pwodwi nan klasman an.',noSuggestions:'Pa gen sijesyon kounye a.',offline:'Konekte sou entènèt pou chèche.',market:'Chwazi yon peyi pou achte.',typed:'Sijesyon rechèch',for:'Chèche',more:'Chaje plis',invalid:'Antre jiska 96 karaktè ak uit mo diferan.',close:'Retounen',noMatch:'Pa gen sijesyon ki koresponn.',rank:'Klas',guide:'Gid acha'},
 es:{placeholder:'Buscar productos y más',search:'Buscar',photo:'Buscar con una foto',history:'Historial de búsqueda',emptyHistory:'Sin búsquedas recientes',recent:'Descubrir',noRanks:'Artículos recientes',moreListings:'Artículos recientes',clear:'Borrar historial',clearPrompt:'¿Borrar el historial de texto y fotos de este dispositivo?',cancel:'Cancelar',remove:'Eliminar',expand:'Ver más',collapse:'Ver menos',suggested:'Quizá quieras buscar',refresh:'Actualizar sugerencias',hide:'Ocultar sugerencias',show:'Mostrar sugerencias',trending:'Búsquedas populares',board:'Clasificaciones Wantiss',all:'Todo',hideBoard:'Ocultar clasificaciones',showBoard:'Mostrar clasificaciones',failed:'No se pudo cargar. Inténtalo de nuevo.',retry:'Reintentar',empty:'Aún no hay productos clasificados.',noSuggestions:'Aún no hay sugerencias.',offline:'Conéctate a Internet para buscar.',market:'Elige un país de compra.',typed:'Sugerencias de búsqueda',for:'Buscar',more:'Cargar más',invalid:'Introduce hasta 96 caracteres y ocho palabras distintas.',close:'Atrás',noMatch:'No hay sugerencias coincidentes.',rank:'Puesto',guide:'Guía de compras'},
 'zh-Hans':{placeholder:'搜索商品及更多内容',search:'搜索',photo:'图片搜索',history:'搜索历史',emptyHistory:'暂无搜索记录',recent:'发现',noRanks:'近期上架',moreListings:'近期上架',clear:'清除历史',clearPrompt:'删除此设备上的文字和图片搜索历史？',cancel:'取消',remove:'移除',expand:'展开',collapse:'收起',suggested:'你可能想搜',refresh:'刷新建议',hide:'隐藏建议',show:'显示建议',trending:'热门搜索',board:'Wantiss 排行榜',all:'全部',hideBoard:'隐藏榜单',showBoard:'显示榜单',failed:'加载失败，请重试。',retry:'重试',empty:'暂无上榜商品。',noSuggestions:'暂无搜索建议。',offline:'联网后即可搜索。',market:'请选择购物国家。',typed:'搜索建议',for:'搜索',more:'加载更多',invalid:'请输入不超过 96 个字符且最多八个不同词语。',close:'返回',noMatch:'暂无匹配的建议。',rank:'排名',guide:'购物指南'},
};
const metricNames={
 en:{popular:'Popular',best_selling:'Best sellers',most_saved:'Most saved',top_rated:'Top rated',repeat_purchases:'Repeat buys',newest:'Newest listings',top_shops:'Top shops'},
 fr:{popular:'Populaire',best_selling:'Meilleures ventes',most_saved:'Les plus enregistrés',top_rated:'Les mieux notés',repeat_purchases:'Achats répétés',newest:'Nouveautés',top_shops:'Meilleures boutiques'},
 ht:{popular:'Popilè',best_selling:'Pi bon lavant',most_saved:'Pi plis anrejistre',top_rated:'Pi byen note',repeat_purchases:'Acha repete',newest:'Dènye pwodwi',top_shops:'Pi bon boutik'},
 es:{popular:'Popular',best_selling:'Más vendidos',most_saved:'Más guardados',top_rated:'Mejor valorados',repeat_purchases:'Compras repetidas',newest:'Novedades',top_shops:'Mejores tiendas'},
 'zh-Hans':{popular:'热门',best_selling:'热销',most_saved:'最多收藏',top_rated:'好评',repeat_purchases:'回购',newest:'新品',top_shops:'热门店铺'},
};
type Props={readCache?:LiveSearchReadCache;owner?:string;marketId?:string;offline:boolean;initialQuery:string;history:readonly string[];photos:readonly SearchPhoto[];
 onBack:()=>void;onSearch:(query:string)=>void;onGuide:(query:string)=>void;onCapture:()=>void;onPhoto:(photo:SearchPhoto)=>void;onProduct:(product:GeneralProduct)=>void;onShop:(product:GeneralProduct)=>void;
 onClearHistory:()=>void;onRemoveText:(query:string)=>void;onRemovePhoto:(id:string)=>void};
type Palette={background:string;surface:string;soft:string;ink:string;muted:string;line:string;accent:string;rank:string;rankWash:string;board:string};
const palette=(dark:boolean):Palette=>dark?{background:MAIN_DARK.background,surface:MAIN_DARK.surface,soft:MAIN_DARK.raised,ink:MAIN_DARK.ink,muted:MAIN_DARK.muted,line:MAIN_DARK.line,accent:MAIN_DARK.accent,rank:'#E9BF82',rankWash:'#403329',board:'#1D1821'}:{background:'#fff',surface:'#fff',soft:'#F2F1F3',ink:'#26212A',muted:'#76727B',line:'#E7E4E8',accent:MAGENTA,rank:'#79572D',rankWash:'#F5E9D6',board:'#F8F7F9'};
type IconName=React.ComponentProps<typeof Icon>['name'];
function ButtonIcon({name,label,color,onPress,disabled=false,size=18}:{name:IconName;label:string;color:string;onPress:()=>void;disabled?:boolean;size?:number}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={5} style={[s.iconButton,{opacity:disabled?0.4:1}]}><Icon name={name} color={color} size={size}/></Pressable>;
}
function RankTile({entry,marketId,onPress,c,rankLabel,recentLabel,shop}:{entry:SearchRank;marketId:string;onPress:()=>void;c:Palette;rankLabel:string;recentLabel:string;shop:boolean}){
 const cover=useGeneralCover(marketId,entry.product.id)?.url;
 const title=shop?entry.product.merchant_name:entry.product.title,ranked=entry.rank!==null;
 return <Pressable testID="home-search-rank-tile" accessibilityRole="button" accessibilityLabel={(ranked?rankLabel+' '+entry.rank:recentLabel)+' · '+title} onPress={onPress} style={[s.tile,{backgroundColor:c.surface}]}>
  <View style={[s.tilePhoto,{backgroundColor:c.soft}]}>{cover?<Image source={{uri:cover}} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={entry.product.id}/>:<Icon name="image" color={c.muted} size={20}/>}
   {ranked?<View style={[s.rankChip,{backgroundColor:c.rankWash}]}><Text numberOfLines={1} style={[s.rankText,{color:c.rank}]}>#{entry.rank}</Text></View>:null}
  </View>
  <Text numberOfLines={1} ellipsizeMode="tail" style={[s.productTitle,{color:c.ink}]}>{title}</Text>
  {!ranked?<Text style={[s.discoveryLabel,{color:c.muted}]}>{recentLabel}</Text>:null}
 </Pressable>;
}
export function HomeSearchEntry(props:Props){
 const {owner,marketId,offline,readCache}=props,{dark}=useMainAppearance(),{locale}=useWantissLanguage(),lang=locale;
 const voiceCopy={en:['Voice search','Use the microphone on your keyboard to dictate a search.'],fr:['Recherche vocale','Utilisez le microphone de votre clavier pour dicter votre recherche.'],ht:['Rechèch vokal','Sèvi ak mikwofòn klavye a pou dikte rechèch ou.'],es:['Búsqueda por voz','Usa el micrófono del teclado para dictar tu búsqueda.'],'zh-Hans':['语音搜索','使用键盘上的麦克风输入搜索词。']}[locale];
 const t={...words[lang],guide:GUIDE_DEFAULTS[locale].title},metrics=metricNames[lang],c=palette(dark);
 const [query,setQuery]=useState(props.initialQuery),[expanded,setExpanded]=useState(false),[preferences,setPreferences]=useState({suggestions:true,board:true});
 const [department,setDepartment]=useState<string|null>(null),[metric,setMetric]=useState<SearchMetric>('popular');
 const [offset,setOffset]=useState<SearchBoardCursor|null>(null),[rankAttempt,setRankAttempt]=useState(0),[suggestionOffset,setSuggestionOffset]=useState(0),[suggestionAttempt,setSuggestionAttempt]=useState(0);
 const [board,setBoard]=useState<{key:string;scope:string;page:SearchBoardPage;rows:SearchRank[]}>();
 const [rankStatus,setRankStatus]=useState<'loading'|'ready'|'error'>('loading'),[suggestions,setSuggestions]=useState<{terms:string[];more:boolean;tabs:SearchDepartment[];scope:string}>(),[suggestionStatus,setSuggestionStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [trendingPage,setTrending]=useState<{scope:string;terms:string[]}>();
 const [matches,setMatches]=useState<{key:string;terms:string[];pending:number;success:boolean}>(),[matchAttempt,setMatchAttempt]=useState(0);
 const [notice,setNotice]=useState('');
 const [metricOpen,setMetricOpen]=useState(false);
 const input=useRef<TextInput>(null),paging=useRef(false);
 const boardRef=useRef(board);
 const prefsKey=owner?'@wantiss/search-entry-visibility/v1/'+owner:null;
 const enabled=!!owner&&!!marketId&&!offline;
 const boardScope=JSON.stringify([owner,marketId]),key=JSON.stringify([owner,marketId,department,metric]),trimmed=query.trim();
 const typedKey=JSON.stringify([owner,marketId,trimmed,matchAttempt]);
 const suggestionKey=JSON.stringify([boardScope,suggestionOffset]);
 const suggestionRequested=useRef({offset:suggestionOffset,attempt:suggestionAttempt});
 suggestionRequested.current={offset:suggestionOffset,attempt:suggestionAttempt};
 const sharedDiscovery=preferences.board&&suggestionOffset===0&&suggestionAttempt===0&&rankStatus!=='error';
 useEffect(()=>{
  if(!prefsKey)return;let alive=true;
  AsyncStorage.getItem(prefsKey).then(raw=>{
   if(!alive||!raw)return;try{const value=JSON.parse(raw);setPreferences({suggestions:value.suggestions!==false,board:value.board!==false});}catch{}
  }).catch(()=>{});return()=>{alive=false;};
 },[prefsKey]);
 const toggle=(part:'suggestions'|'board')=>{
  const next={...preferences,[part]:!preferences[part]};setPreferences(next);
  if(part==='board'&&next.board){setOffset(null);setRankAttempt(v=>v+1);}
  if(prefsKey)void AsyncStorage.setItem(prefsKey,JSON.stringify(next)).catch(()=>{});
 };
 useEffect(()=>{
  if(!enabled||!marketId||!preferences.board||trimmed)return;
  const warm=!offset&&!rankAttempt?readCache?.boards.get(key):undefined;
  if(warm){const nextBoard={key,scope:boardScope,page:warm,rows:warm.entries};boardRef.current=nextBoard;setBoard(nextBoard);setRankStatus('ready');if(!offset&&suggestionRequested.current.offset===0&&suggestionRequested.current.attempt===0){setSuggestions({terms:warm.suggestions,more:warm.has_more_suggestions,tabs:warm.tabs,scope:boardScope});setSuggestionStatus('ready');}return;}
  let alive=true;const controller=new AbortController();setRankStatus('loading');
  const timer=setTimeout(()=>{controller.abort();if(alive){setRankStatus('error');paging.current=false;}},20000);
  const previous=offset&&boardRef.current?.key===key?boardRef.current.rows:[];
  const publish=(page:SearchBoardPage)=>{
   if(!alive||controller.signal.aborted)return;
   const old=boardRef.current;
   const nextBoard={key,scope:boardScope,page,rows:offset&&old?.key===key?[...old.rows,...page.entries.filter(x=>!old.rows.some(row=>row.product.id===x.product.id))]:page.entries};
   boardRef.current=nextBoard;setBoard(nextBoard);
   if(!offset&&suggestionRequested.current.offset===0&&suggestionRequested.current.attempt===0){setSuggestions({terms:page.suggestions,more:page.has_more_suggestions,tabs:page.tabs,scope:boardScope});setSuggestionStatus('ready');readCache?.suggestions.set(JSON.stringify([boardScope,0]),page);}
  };
  readSearchBoardPage(marketId,department,metric,offset,controller.signal,previous.map(row=>row.product.id),offset?undefined:publish).then(page=>{
   if(!alive||controller.signal.aborted)return;publish(page);if(!offset)readCache?.boards.set(key,page);setRankStatus('ready');
  }).catch(()=>{if(alive&&!controller.signal.aborted)setRankStatus('error');}).finally(()=>{clearTimeout(timer);if(alive)paging.current=false;});
  return()=>{alive=false;controller.abort();clearTimeout(timer);paging.current=false;};
 },[enabled,marketId,department,metric,offset,rankAttempt,preferences.board,key,boardScope,!!trimmed,readCache]);
 useEffect(()=>{
  if(!enabled||!marketId||!preferences.suggestions||trimmed||sharedDiscovery)return;
  const warm=!suggestionAttempt?readCache?.suggestions.get(suggestionKey):undefined;
  if(warm){setSuggestions({terms:warm.suggestions,more:warm.has_more_suggestions,tabs:warm.tabs,scope:boardScope});setSuggestionStatus('ready');return;}
  let alive=true;const controller=new AbortController();setSuggestionStatus('loading');
  const timer=setTimeout(()=>{controller.abort();if(alive)setSuggestionStatus('error');},8000);
  readSearchDiscovery(marketId,null,'newest',0,suggestionOffset,controller.signal,1).then(page=>{
   if(!alive||controller.signal.aborted)return;
   readCache?.suggestions.set(suggestionKey,page);setSuggestions({terms:page.suggestions,more:page.has_more_suggestions,tabs:page.tabs,scope:boardScope});setSuggestionStatus('ready');
  }).catch(()=>{if(alive&&!controller.signal.aborted)setSuggestionStatus('error');}).finally(()=>clearTimeout(timer));
  return()=>{alive=false;controller.abort();clearTimeout(timer);};
 },[enabled,marketId,suggestionOffset,suggestionAttempt,preferences.suggestions,boardScope,!!trimmed,sharedDiscovery,suggestionKey,readCache]);
 useEffect(()=>{
  if(!enabled||!marketId||trimmed)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
  void goodiesDiscoveryRpc('wantiss_search_trending_v1',{p_market:marketId},controller.signal).then(({data})=>{
   if(!controller.signal.aborted&&Array.isArray(data))setTrending({scope:boardScope,terms:searchTerms(data).slice(0,5)});
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{controller.abort();clearTimeout(timer);};
 },[enabled,marketId,suggestionAttempt,boardScope,!!trimmed]);
 useEffect(()=>{
  if(!enabled||!marketId||!validHomeSearchQuery(trimmed))return;
  const controller=new AbortController();let active=true;
  const titleTerms=props.history.filter(term=>term.toLowerCase().includes(trimmed.toLowerCase())&&term.toLowerCase()!==trimmed.toLowerCase());
  setMatches({key:typedKey,terms:titleTerms,pending:2,success:false});
  const finish=(terms:string[]|undefined)=>{
   if(!active||controller.signal.aborted)return;
   setMatches(previous=>previous?.key===typedKey?{key:typedKey,terms:searchTerms([...previous.terms,...(terms??[])]).filter(value=>value.toLowerCase()!==trimmed.toLowerCase()).slice(0,10),pending:Math.max(0,previous.pending-1),success:previous.success||terms!==undefined}:previous);
  };
  const deadline=setTimeout(()=>{controller.abort();if(active)setMatches(previous=>previous?.key===typedKey?{...previous,pending:0}:previous);},7500);
  const timer=setTimeout(()=>{
   // Publish the first successful source immediately. Goodies can be disabled
   // independently of the General market and must not block its suggestions.
   void readMarketSuggestions(marketId,trimmed,controller.signal,terms=>{if(active&&!controller.signal.aborted)setMatches(previous=>previous?.key===typedKey?{...previous,success:true,terms:searchTerms([...previous.terms,...terms]).slice(0,10)}:previous);}).then(terms=>finish(terms),()=>finish(undefined));
   void readHomeSearch(goodiesDiscoveryRpc,marketId,trimmed,controller.signal,{limit:5}).then(page=>finish(page.entries.map(x=>x.listing.title)),()=>finish(undefined));
  },220);
  return()=>{active=false;controller.abort();clearTimeout(deadline);clearTimeout(timer);};
 },[enabled,marketId,trimmed,typedKey,props.history]);
 const cachedBoard=enabled&&!trimmed&&!offset&&!rankAttempt?readCache?.boards.get(key):undefined;
 const current=board?.key===key?board:cachedBoard?{key,scope:boardScope,page:cachedBoard,rows:cachedBoard.entries}:undefined;
 const cachedSuggestions=enabled&&!suggestionAttempt?readCache?.suggestions.get(suggestionKey)??(suggestionOffset===0?cachedBoard:undefined):undefined;
 const scopedSuggestions=suggestions?.scope===boardScope?suggestions:cachedSuggestions?{terms:cachedSuggestions.suggestions,more:cachedSuggestions.has_more_suggestions,tabs:cachedSuggestions.tabs,scope:boardScope}:undefined;
 const trending=trendingPage?.scope===boardScope?trendingPage.terms:[];
 const tabs=board?.scope===boardScope?board.page.tabs:scopedSuggestions?.tabs??[];
 const suggestionsVisible=searchTerms([...(suggestionOffset===0?trending:[]),...(scopedSuggestions?.terms??[])]).slice(0,10);
 const placeholder=historyPlaceholder(props.history,suggestionsVisible,t.placeholder);
 const submit=(value:string)=>{
  const next=value.trim();if(!validHomeSearchQuery(next)){setNotice(t.invalid);return;}
  if(!enabled){setNotice(offline?t.offline:t.market);return;}
  Keyboard.dismiss();setNotice('');props.onSearch(next);
 };
 const submitInput=()=>trimmed?submit(trimmed):placeholder!==t.placeholder?submit(placeholder):input.current?.focus();
 const resetBoard=(newDepartment:string|null,newMetric:SearchMetric)=>{paging.current=false;setDepartment(newDepartment);setMetric(newMetric);setMetricOpen(false);setOffset(null);setRankAttempt(v=>v+1);};
 const loadMore=()=>{
  if(!enabled||!preferences.board||rankStatus!=='ready'||paging.current||!current?.page.next)return;
  paging.current=true;setOffset(current.page.next);
 };
 const refreshSuggestions=()=>{setSuggestionOffset(v=>scopedSuggestions?.more?v+10:0);setSuggestionAttempt(v=>v+1);};
 const clearHistory=()=>Alert.alert(t.clear,t.clearPrompt,[{text:t.cancel,style:'cancel'},{text:t.clear,style:'destructive',onPress:()=>{props.onClearHistory();setExpanded(false);}}]);
 const deleteText=(text:string)=>Alert.alert(t.remove,text,[{text:t.cancel,style:'cancel'},{text:t.remove,style:'destructive',onPress:()=>props.onRemoveText(text)}]);
 const deletePhoto=(photo:SearchPhoto)=>Alert.alert(t.remove,t.photo,[{text:t.cancel,style:'cancel'},{text:t.remove,style:'destructive',onPress:()=>props.onRemovePhoto(photo.id)}]);
 const header=<View style={[s.header,{backgroundColor:c.background}]}>
  <View style={s.headerRow}>
   <ButtonIcon name="arrow-left" label={t.close} color={c.ink} size={24} onPress={()=>{Keyboard.dismiss();props.onBack();}}/>
   <View style={[s.field,{backgroundColor:c.soft}]}>
    <TextInput ref={input} testID="home-search-entry-input" accessibilityLabel={t.placeholder} value={query} onChangeText={value=>{setQuery(value);setNotice('');}} placeholder={placeholder} placeholderTextColor={c.muted} autoCorrect={false} returnKeyType="search" autoFocus={Platform.OS!=='web'||!!props.initialQuery} maxLength={HOME_QUERY_LIMIT} onSubmitEditing={event=>event.nativeEvent.text.trim()?submit(event.nativeEvent.text):submitInput()} style={[s.input,{color:c.ink}]}/>
    {!!query?<ButtonIcon name="x" label={t.remove} color={c.muted} size={16} onPress={()=>{setQuery('');input.current?.focus();}}/>:null}
    {!trimmed?<ButtonIcon name="image" label={t.photo} color={c.ink} size={19} disabled={!enabled} onPress={()=>{Keyboard.dismiss();props.onCapture();}}/>:null}
    <Pressable accessibilityRole="button" testID="home-search-entry-submit" onPress={submitInput} style={[s.submit,{backgroundColor:c.accent,borderRadius:8}]}><Text style={[s.submitText,{color:c.background}]}>{t.search}</Text></Pressable>
   </View>
  </View>
  {notice?<Text accessibilityRole="alert" style={[s.notice,{color:c.accent}]}>{notice}</Text>:null}
 </View>;
 const hasHistory=props.history.length>0||props.photos.length>0;
 const sections=<View>
  <View style={s.discovery}>
   <View style={s.historySection}>
    <View style={s.sectionHead}><Text style={[s.heading,{color:c.ink}]}>{t.history}</Text><ButtonIcon name="trash-2" label={t.clear} onPress={clearHistory} color={c.muted} disabled={!hasHistory} size={17}/></View>
    {hasHistory?<View style={s.chips}>
     {props.history.slice(0,expanded?10:5).map(term=><Pressable key={term} accessibilityRole="button" accessibilityLabel={term} onPress={()=>submit(term)} onLongPress={()=>deleteText(term)} style={[s.chip,{backgroundColor:c.soft}]}><Text numberOfLines={1} ellipsizeMode="tail" style={[s.chipText,{color:c.ink}]}>{term}</Text></Pressable>)}
     {props.photos.slice(0,expanded?15:4).map(photo=><Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={t.photo} onPress={()=>{if(enabled){Keyboard.dismiss();props.onPhoto(photo);}else setNotice(offline?t.offline:t.market);}} onLongPress={()=>deletePhoto(photo)} style={[s.historyPhoto,{backgroundColor:c.soft}]}><Image source={{uri:'data:image/jpeg;base64,'+photo.jpeg}} contentFit="cover" style={StyleSheet.absoluteFill}/></Pressable>)}
     {props.history.length>5||props.photos.length>4?<Pressable accessibilityRole="button" accessibilityLabel={expanded?t.collapse:t.expand} onPress={()=>setExpanded(v=>!v)} style={[s.expandChip,{backgroundColor:c.soft}]}><Icon name={expanded?'chevron-up':'chevron-down'} size={16} color={c.muted}/></Pressable>:null}
    </View>:<Text style={[s.secondary,{color:c.muted}]}>{t.emptyHistory}</Text>}
   </View>
   <View style={s.suggestionsSection}>
    <View style={s.sectionHead}><Text style={[s.heading,{color:c.ink}]}>{t.suggested}</Text>{preferences.suggestions?<ButtonIcon name="refresh-cw" label={t.refresh} color={c.muted} disabled={!enabled||suggestionStatus==='loading'} onPress={refreshSuggestions} size={15}/>:null}<ButtonIcon name={preferences.suggestions?'eye':'eye-off'} label={preferences.suggestions?t.hide:t.show} color={c.muted} onPress={()=>toggle('suggestions')} size={17}/></View>
    {preferences.suggestions?enabled?<>{suggestionStatus==='loading'&&!scopedSuggestions?<ActivityIndicator color={c.accent} size="small"/>:null}
     {suggestionsVisible.length?<View style={s.suggestionGrid}>{suggestionsVisible.map((term,index)=><View key={term} style={s.suggestionCell}>
      <Pressable accessibilityRole="button" accessibilityLabel={term} onPress={()=>submit(term)} style={s.termRow}><Text style={[s.termText,{color:c.ink}]} numberOfLines={1} ellipsizeMode="tail">{term}</Text>{trending.includes(term)?<Icon name="trending-up" size={12} color={c.accent}/>:null}</Pressable>
      {index===0?<Pressable testID="home-search-entry-guide" accessibilityRole="button" accessibilityLabel={t.guide+' '+term} onPress={()=>{if(!enabled)return;Keyboard.dismiss();props.onGuide(term);}} style={s.guideRow}><Icon name="book-open" size={12} color={c.rank}/><Text style={[s.guideText,{color:c.muted}]}>{t.guide}</Text></Pressable>:null}
     </View>)}</View>:suggestionStatus==='ready'?<Text style={[s.secondary,{color:c.muted}]}>{t.noSuggestions}</Text>:null}
     {suggestionStatus==='error'?<Pressable accessibilityRole="button" onPress={()=>setSuggestionAttempt(v=>v+1)}><Text style={[s.secondary,{color:c.accent}]}>{t.failed} {t.retry}</Text></Pressable>:null}
    </>:<Text style={[s.secondary,{color:c.muted}]}>{offline?t.offline:t.market}</Text>:null}
   </View>
  </View>
  {preferences.board?<View style={[s.boardHeader,{backgroundColor:c.board}]}>
   <View style={s.boardTitleRow}><Icon name="trending-up" size={15} color={c.rank}/><Text accessibilityRole="header" style={[s.boardHeading,{color:c.ink}]}>{t.board}</Text>
    <Pressable testID="home-search-metric-toggle" accessibilityRole="button" accessibilityLabel={metrics[metric]} accessibilityState={{expanded:metricOpen}} onPress={()=>setMetricOpen(v=>!v)} style={s.metricToggle}>
     <Text numberOfLines={1} style={[s.metricText,{color:c.accent}]}>{metrics[metric]}</Text><Icon name={metricOpen?'chevron-up':'chevron-down'} color={c.accent} size={14}/>
    </Pressable>
   </View>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.departmentScroll} contentContainerStyle={s.departmentRow}>
    {[{id:null,name_en:t.all,name_fr:null,name_ht:null},...tabs].map(tab=><Pressable key={tab.id??'all'} accessibilityRole="button" accessibilityState={{selected:department===tab.id}} onPress={()=>resetBoard(tab.id,metric)} style={s.departmentTab}>
     <Text numberOfLines={1} style={[s.departmentText,{color:department===tab.id?c.accent:c.muted}]}>{(lang==='fr'?tab.name_fr:lang==='ht'?tab.name_ht:null)||tab.name_en}</Text>
     {department===tab.id?<View style={[s.tabIndicator,{backgroundColor:c.accent}]}/>:null}
    </Pressable>)}
   </ScrollView>
   {metricOpen?<View testID="home-search-metric-options" style={s.metricRow}>
    {SEARCH_METRICS.map(m=><Pressable key={m} accessibilityRole="button" accessibilityState={{selected:metric===m}} onPress={()=>resetBoard(department,m)} style={[s.metricTab,metric===m&&{backgroundColor:c.surface}]}>
     <Text numberOfLines={1} style={[s.metricText,{color:metric===m?c.accent:c.ink}]}>{metrics[m]}</Text>
    </Pressable>)}
   </View>:null}
   {!!current?.rows.length&&(metric==='popular'||current.rows.every(row=>row.rank===null))?<Text style={[s.basisText,{color:c.muted}]}>{current.rows.some(row=>row.rank!==null)?metrics[current.page.basis]:t.noRanks}</Text>:null}
  </View>:null}
 </View>;
 const footer=preferences.board&&enabled?<View style={[s.boardFooter,{backgroundColor:c.board}]}>
  {rankStatus==='loading'&&!current?<ActivityIndicator color={c.accent} size="small"/>:rankStatus==='error'?<Pressable accessibilityRole="button" onPress={()=>setRankAttempt(v=>v+1)}><Text style={[s.secondary,{color:c.accent}]}>{t.failed} {t.retry}</Text></Pressable>:current?.page.has_more?<Pressable accessibilityRole="button" onPress={loadMore}><Text style={[s.secondary,{color:c.accent}]}>{t.more}</Text></Pressable>:!current?.rows.length?<Text style={[s.secondary,{color:c.muted}]}>{t.empty}</Text>:null}
 </View>:null;
 const typed=trimmed.length>0;
 return <SafeAreaView style={{flex:1,backgroundColor:c.background}} testID="home-search-entry">
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
   {header}
   {typed?<ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="none" contentContainerStyle={{paddingBottom:Platform.OS==='web'?16:64}}>
    {matches?.key===typedKey?matches.terms.map(term=><View key={term} style={[s.match,{borderColor:c.line}]}>
     <Pressable testID="home-search-autocomplete-row" accessibilityRole="button" accessibilityLabel={term} onPress={()=>submit(term)} style={[s.row,{flex:1,minHeight:44}]}><Icon name="search" color={c.muted} size={18}/><Text numberOfLines={1} style={{flex:1,fontSize:12,fontWeight:'400',fontFamily:F_INTER,color:c.ink}}>{highlightedSearchParts(term,trimmed).map((part,index)=><Text key={index} style={{color:part.match?c.accent:c.ink}}>{part.text}</Text>)}</Text></Pressable>
    </View>):null}
    {(!matches||matches.key!==typedKey||!matches.terms.length)?<Pressable testID="home-search-exact-query" accessibilityRole="button" accessibilityLabel={t.for+' '+trimmed} style={[s.match,{borderColor:c.line}]} onPress={()=>submit(trimmed)}><Icon name="search" size={18} color={c.muted}/><Text style={{flex:1,color:c.ink,fontSize:12,fontFamily:F_INTER}}><Text style={{color:c.accent}}>{trimmed}</Text></Text></Pressable>:null}
    {enabled&&validHomeSearchQuery(trimmed)?matches?.key!==typedKey||(matches.pending>0&&!matches.terms.length)?<ActivityIndicator color={c.accent} size="small" style={{margin:10}}/>:!matches.success?<Pressable accessibilityRole="button" onPress={()=>setMatchAttempt(v=>v+1)} style={{paddingVertical:12,paddingHorizontal:13}}><Text style={{color:c.muted,fontSize:11.5}}>{t.retry} · {t.typed}</Text></Pressable>:null:<Text style={{color:c.muted,paddingVertical:12,paddingHorizontal:13,fontSize:11.5}}>{enabled?t.invalid:offline?t.offline:t.market}</Text>}
   </ScrollView>:<GeneralCoverMedia marketId={marketId??''} ownerId={owner??''}>
    <FlatList data={enabled&&preferences.board?(current?.rows??[]):[]} numColumns={3} keyExtractor={x=>x.product.id} ListHeaderComponent={sections} ListFooterComponent={footer} onEndReached={loadMore} onEndReachedThreshold={0.35}
      keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={s.scrollContent} columnWrapperStyle={[s.columns,{backgroundColor:c.board}]}
      renderItem={({item})=><RankTile entry={item} marketId={marketId!} c={c} rankLabel={t.rank} recentLabel={t.recent} shop={item.rank!==null&&current?.page.basis==='top_shops'} onPress={()=>item.rank!==null&&current?.page.basis==='top_shops'?props.onShop(item.product):props.onProduct(item.product)}/>}/>
   </GeneralCoverMedia>}
   {Platform.OS!=='web'?<Pressable accessibilityRole="button" accessibilityLabel={voiceCopy[0]} onPress={()=>{input.current?.focus();setNotice(voiceCopy[1]);}} style={{position:'absolute',bottom:8,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:17,paddingVertical:9,borderRadius:20,backgroundColor:c.accent}}><Icon name="mic" color="#FFF" size={17}/><Text style={{fontFamily:F_INTER,color:'#FFF',fontSize:12,fontWeight:'400'}}>{voiceCopy[0]}</Text></Pressable>:null}
   {!typed?<Pressable testID="home-search-floating-rankings" accessibilityRole="button" accessibilityLabel={preferences.board?t.hideBoard:t.showBoard} accessibilityState={{expanded:preferences.board}} onPress={()=>toggle('board')} style={[s.floatingRankings,{backgroundColor:c.surface,borderColor:c.line},Platform.OS!=='web'&&{bottom:55}]}>
    <Icon name={preferences.board?'eye-off':'eye'} size={15} color={c.muted}/><Text style={[s.floatingText,{color:c.ink}]}>{preferences.board?t.hideBoard:t.showBoard}</Text>
   </Pressable>:null}
  </KeyboardAvoidingView>
 </SafeAreaView>;
}
function historyPlaceholder(history:readonly string[],suggestions:readonly string[],fallback:string){return history[0]??suggestions[0]??fallback;}
const s=StyleSheet.create({
 header:{paddingHorizontal:10,paddingTop:3,paddingBottom:5,gap:2},
 headerRow:{flexDirection:'row',alignItems:'center',gap:4},
 row:{flexDirection:'row',alignItems:'center',gap:8},
 iconButton:{width:32,minHeight:32,justifyContent:'center',alignItems:'center'},
 field:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',borderRadius:10,minHeight:38,paddingLeft:11,paddingRight:3},
 input:{flex:1,minWidth:0,fontFamily:F_INTER,fontWeight:'400',fontSize:12.5,paddingVertical:7},
 searchDivider:{height:16,width:StyleSheet.hairlineWidth,marginHorizontal:2},
 submit:{minHeight:34,paddingHorizontal:9,alignItems:'center',justifyContent:'center'},
 submitText:{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400'},
 notice:{fontFamily:F_INTER,fontSize:11,paddingHorizontal:4},
 discovery:{paddingHorizontal:13,paddingTop:8,paddingBottom:11,gap:12},
 sectionHead:{flexDirection:'row',alignItems:'center',gap:5,minHeight:31},
 heading:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',flex:1},
 historySection:{gap:3},suggestionsSection:{gap:4},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:5,alignItems:'center'},
 chip:{paddingHorizontal:9,minHeight:30,borderRadius:7,maxWidth:'50%',justifyContent:'center'},
 chipText:{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400'},
 historyPhoto:{width:30,height:30,borderRadius:8,overflow:'hidden'},
 expandChip:{width:32,height:30,borderRadius:6,alignItems:'center',justifyContent:'center'},
 suggestionGrid:{flexDirection:'row',flexWrap:'wrap',rowGap:3},
 suggestionCell:{width:'50%',paddingRight:10,minWidth:0,minHeight:29,paddingBottom:2},
 termRow:{flexDirection:'row',minHeight:25,alignItems:'center',gap:4},
 termText:{fontFamily:F_INTER,fontWeight:'400',fontSize:11.5,lineHeight:19,flex:1,minWidth:0},
 guideRow:{flexDirection:'row',gap:4,alignItems:'center',minHeight:19},
 guideText:{fontFamily:F_INTER,fontSize:11,fontWeight:'400'},
 secondary:{fontFamily:F_INTER,fontSize:12,fontWeight:'400'},
 boardHeader:{paddingTop:7,paddingBottom:5,marginHorizontal:9,borderTopLeftRadius:12,borderTopRightRadius:12},
 boardTitleRow:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,minHeight:29},
 boardHeading:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',flex:1},
 departmentScroll:{flexGrow:0,minWidth:0,marginHorizontal:8},
 departmentRow:{paddingRight:9,gap:13,alignItems:'center'},
 departmentTab:{minHeight:29,justifyContent:'center',position:'relative',paddingBottom:3},
 departmentText:{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400'},
 tabIndicator:{height:1.5,width:15,borderRadius:2,position:'absolute',bottom:1,left:0},
 metricToggle:{flexDirection:'row',alignItems:'center',gap:3,maxWidth:'46%',minHeight:30},
 metricRow:{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:9,gap:4,paddingTop:3,alignItems:'center'},
 metricTab:{paddingHorizontal:8,minHeight:26,borderRadius:6,justifyContent:'center'},
 metricText:{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400'},
 basisText:{fontFamily:F_INTER,fontSize:11,fontWeight:'400',paddingHorizontal:13,paddingTop:5},
 scrollContent:{paddingBottom:56},
 columns:{marginHorizontal:9,paddingHorizontal:7,gap:6},
 tile:{flex:1,maxWidth:'32%',minWidth:0,gap:5,marginBottom:7,borderRadius:9,overflow:'hidden',padding:4},
 tilePhoto:{width:'100%',aspectRatio:1,borderRadius:7,overflow:'hidden',alignItems:'center',justifyContent:'center'},
 rankChip:{position:'absolute',alignSelf:'center',bottom:4,maxWidth:'94%',borderRadius:5,paddingVertical:3,paddingHorizontal:6},
 rankText:{fontSize:11,fontFamily:F_INTER,fontWeight:'400'},
 discoveryLabel:{fontSize:10.5,fontFamily:F_INTER,fontWeight:'400',paddingHorizontal:2},
 productTitle:{fontSize:11,lineHeight:15,fontFamily:F_INTER,fontWeight:'400',paddingHorizontal:2,paddingBottom:3},
 boardFooter:{marginHorizontal:9,paddingVertical:9,alignItems:'center',borderBottomLeftRadius:12,borderBottomRightRadius:12},
 match:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:13,minHeight:43,borderBottomWidth:StyleSheet.hairlineWidth},
 floatingRankings:{position:'absolute',bottom:7,left:12,flexDirection:'row',alignItems:'center',gap:6,borderWidth:StyleSheet.hairlineWidth,borderRadius:20,paddingHorizontal:10,minHeight:34,shadowColor:'#000',shadowOpacity:0.06,shadowRadius:5,shadowOffset:{width:0,height:2},elevation:1},
 floatingText:{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400'},
});
