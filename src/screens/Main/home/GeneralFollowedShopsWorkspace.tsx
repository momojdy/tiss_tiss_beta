import {categoryName,readGeneralCategories,type GeneralCategory} from '../../../lib/generalCategories';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {directoryText,directoryAge} from '../../../lib/directoryText';

import {GeneralShoppingLineIcon} from './GeneralShoppingLineIcon';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Image,Keyboard,Modal,Pressable,RefreshControl,ScrollView,StatusBar,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Svg,{Path} from 'react-native-svg';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {changeShopDirectory,readShopDirectory,readShopDirectoryAssets,type ShopDirectoryPage,type ShopDirectoryQuery,type ShopDirectoryRow,type ShopDirectorySort,type ShopDirectoryStatus,type ShopDirectoryTab} from '../../../lib/generalFavs';
import {DIRECTORY_SELECTION_LIMIT as SELECTION_LIMIT,directoryDropdown,floatingShopMenuPosition,selectDirectoryShops,type DirectoryDropdown as Dropdown,type DirectoryMenu as Menu} from '../../../lib/generalFavsDirectoryState';
import {notifyGeneralPreferencesChanged} from '../../../lib/generalShoppingPreferences';
import {colors as baseColors} from './discovery/PreviewPrimitives';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {F_INTER} from './homeConstants';
import {useGeneralCover} from './GeneralCoverMedia';
import {GeneralShopManagementSheet} from './GeneralShopManagementSheet';
import {PaletteQuickMenu} from '../../../shared/featurePalette/PaletteQuickMenu';
import {useFeaturePalette} from '../../../shared/featurePalette/useFeaturePalette';
import {useUnreadSummary} from '../../../shared/inbox/useUnreadSummary';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import {toggleMainAppearance} from '../../../shared/appearance/useAppearance';
import type {QuickMenuAction} from '../../../shared/quickMenu/menuContract';
import {QUICK_MENU_DOT_SIZES} from '../../../shared/quickMenu/FloatingQuickMenuButton';
import {PreviewReturnTopButton} from './discovery/PreviewReturnTopButton';

const tabs:readonly [ShopDirectoryTab,string][]=[['following','Followed'],['recommended','Recommended'],['frequent','Frequent'],['purchased','Purchased'],['delivery','Flash delivery']];
const statuses:readonly [ShopDirectoryStatus,string][]=[['all','All updates'],['new','New products'],['new_today','New in last 24h'],['offers','Offers'],['live','Live now'],['special','Special follows'],['unavailable','Unavailable shops'],['open','Open now'],['closed','Closed'],['temporarily_closed','Temporarily closed'],['not_configured','Hours not set'],['frequent_orders','Frequent orders']];
const sorts:readonly [ShopDirectorySort,string][]=[['recent','Recently followed'],['oldest','Earliest followed'],['activity','Latest activity'],['popular','Most followed']];
const defaults:ShopDirectoryQuery={tab:'following',query:'',category:null,status:'all',sort:'recent',seasonal:false,delivery:false,related:null};
const empty:ShopDirectoryPage={shops:[],total:0,following_count:0,categories:[],has_address:false,status_counts:{}};
export type FavsDirectoryAction=Exclude<QuickMenuAction,'dark'>;
type Assets=Awaited<ReturnType<typeof readShopDirectoryAssets>>;
const noAssets:Assets={products:{}};
type Props={relatedShop?:ShopDirectoryRow;onSimilarShop:(shop:ShopDirectoryRow)=>void;marketId:string;ownerId:string;active:boolean;onBack:()=>void;onShop:(p:GeneralProduct)=>void;onProduct:(p:GeneralProduct)=>void;onSimilar:(p:GeneralProduct)=>void;onQuickAction:(action:FavsDirectoryAction)=>void};

type RowMenu={shop:ShopDirectoryRow;position:ReturnType<typeof floatingShopMenuPosition>};
function ShopRowMenuIcon({name}:{name:'search'|'unfollow'|'follow'}){
 return <Svg accessible={false} width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round">
  {name==='search'?<Path d="M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"/>:<><Path d="M11 20 3.7 12a5 5 0 0 1 7-7l1.3 1.5L13.3 5a5 5 0 0 1 7.7 5.8M14 17h8"/>{name==='follow'?<Path d="M18 13v8"/>:null}</>}
 </Svg>;
}
function useDirectoryText(){
 const {locale}=useWantissLanguage();
 return useCallback((source:string,value?:string|number)=>directoryText(locale,source,value),[locale]);
}
function ShopRowDots({shop,onOpen,color}:{shop:ShopDirectoryRow;onOpen:(shop:ShopDirectoryRow,anchor:View)=>void;color:string}){
 const dt=useDirectoryText();
 const anchor=useRef<View>(null);
 return <View ref={anchor} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel={dt('More options for {value}',shop.name??'')} onPress={()=>{if(anchor.current)onOpen(shop,anchor.current);}} hitSlop={8}><MaterialCommunityIcons name="dots-horizontal" size={24} color={color}/></Pressable></View>;
}

function ProductStripTile({p,marketId,onPress,onSimilar,priceOnly=false}:{p:GeneralProduct;marketId:string;onPress:()=>void;onSimilar:()=>void;priceOnly?:boolean}){
 const dt=useDirectoryText();
 const {locale}=useWantissLanguage();
 const {styles:s}=useCommerceTheme(styles,baseColors);
 const cover=useGeneralCover(marketId,p.id)?.url;
 return <View style={s.product}><Pressable accessibilityRole="button" accessibilityLabel={p.title} accessibilityActions={[{name:'longpress',label:dt('Find similar')}]} onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='longpress')onSimilar();}} onLongPress={onSimilar} onPress={onPress}>
  {cover?<Image source={{uri:cover}} style={s.photo} resizeMode="cover"/>:<View style={[s.photo,s.noPhoto]}><Text style={s.note}>{dt('Image unavailable')}</Text></View>}
  <Text numberOfLines={1} style={s.productPrice}>{generalMoney(p.price_minor,p.currency)}</Text>
  {!priceOnly&&p.is_new?<Text numberOfLines={1} style={s.newCount}>{directoryAge(locale,p.published_at)} · {dt('New')}</Text>:null}
  {!priceOnly&&p.compare_at_minor&&p.compare_at_minor>p.price_minor?<Text style={s.previous}>{generalMoney(p.compare_at_minor,p.currency)}</Text>:null}
 </Pressable></View>;
}
export function GeneralFollowedShopsWorkspace({marketId,ownerId,active,onBack,onShop,onProduct,onSimilar,onSimilarShop,onQuickAction,relatedShop}:Props){
 const dt=useDirectoryText();
 const {locale}=useWantissLanguage();
 const {styles:s,colors:c,dark}=useCommerceTheme(styles,baseColors);
 const palette=useFeaturePalette('marketplace',dark),inbox=useUnreadSummary(dark),reducedMotion=useReducedMotion();
 const insets=useSafeAreaInsets(),workspace=useRef<View>(null),hostSize=useRef({width:0,height:0});
 const [q,setQ]=useState<ShopDirectoryQuery>(()=>relatedShop?{...defaults,tab:'recommended',sort:'activity',related:relatedShop.business_id}:defaults),[input,setInput]=useState(''),[page,setPage]=useState(empty),[assets,setAssets]=useState(noAssets);
 const [menu,setMenu]=useState<Menu>(null),[rowMenu,setRowMenu]=useState<RowMenu|null>(null),[expanded,setExpanded]=useState(true),[manage,setManage]=useState(false),[selected,setSelected]=useState<string[]>([]);
 const [recommendations,setRecommendations]=useState<ShopDirectoryRow[]>([]),[recommendationAssets,setRecommendationAssets]=useState<Assets>(noAssets),[recommendationState,setRecommendationState]=useState<'idle'|'loading'|'ready'|'error'>('idle'),[deep,setDeep]=useState(false);
 const recommendationAbort=useRef<AbortController|null>(null);const [recommendationRevision,bumpRecommendations]=useState(0);
 const [searchMode,setSearchMode]=useState(false),[draftFilters,setDraftFilters]=useState<ShopDirectoryQuery>(defaults),[filterBottom,setFilterBottom]=useState(137);
 type Snapshot={query:ShopDirectoryQuery;input:string;expanded:boolean;manage:boolean;selected:string[];scroll:number;page:ShopDirectoryPage;assets:Assets;offset:number};
 const shopWriting=useRef(false);
 const previousDirectory=useRef<Snapshot|null>(null),resumeDirectory=useRef<Snapshot|null>(null);
 const [previousDropdown,setPreviousDropdown]=useState<Dropdown|null>(null);const cleanupQuery=useRef<ShopDirectoryQuery|null>(null);
 const [layoutToast,setLayoutToast]=useState(''),layoutTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [selectingAll,setSelectingAll]=useState(false),selectAbort=useRef<AbortController|null>(null);
 const searchInput=useRef<TextInput>(null),queryMore=useRef(0);
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[paging,setPaging]=useState(false),[failure,setFailure]=useState(false),[moreFailure,setMoreFailure]=useState(false),[busy,setBusy]=useState(false);
 const readAbort=useRef<AbortController|null>(null),cache=useRef(new Map<string,{page:ShopDirectoryPage;assets:Assets;offset:number;time:number}>());
 const scrollY=useRef(0),restoreY=useRef<number|null>(null);
 const list=useRef<FlatList<ShopDirectoryRow>>(null),sequence=useRef(0),offset=useRef(0),pending=useRef(false),alive=useRef(true),mutation=useRef(false),activeRef=useRef(active);
 useEffect(()=>{activeRef.current=active;},[active]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;sequence.current++;readAbort.current?.abort();recommendationAbort.current?.abort();selectAbort.current?.abort();if(layoutTimer.current)clearTimeout(layoutTimer.current);cache.current.clear();};},[]);
 useEffect(()=>{const timer=setTimeout(()=>setQ(old=>old.query===input.trim()?old:{...old,query:input.trim()}),300);return()=>clearTimeout(timer);},[input]);
 const load=useCallback(async(reset:boolean,refresh=false,retain=false,silent=false)=>{
  if(!activeRef.current||(!reset&&pending.current))return;
  if(reset)readAbort.current?.abort();
  const controller=new AbortController();readAbort.current=controller;
  const ticket=reset?++sequence.current:sequence.current;
  const current=()=>alive.current&&ticket===sequence.current&&!controller.signal.aborted;
  const start=reset?0:offset.current, target=retain?Math.max(20,offset.current):20;
  const searching=searchMode&&!!q.query;
  const read=async(at:number)=>{
   if(!searching){const result=await readShopDirectory(marketId,q,at,controller.signal);if(current())queryMore.current=result.total;return result;}
   const [followed,other]=await Promise.all([readShopDirectory(marketId,{...q,tab:'following'},at,controller.signal),readShopDirectory(marketId,{...q,tab:'recommended'},at,controller.signal)]);
   if(current())queryMore.current=Math.max(followed.total,other.total);
   return {...followed,shops:[...followed.shops,...other.shops],cards:followed.cards&&other.cards?[...followed.cards,...other.cards]:undefined,total:followed.total+other.total};
  };
  const key=JSON.stringify(q);
  pending.current=true;setMoreFailure(false);
  if(reset){setFailure(false);if(refresh){if(!silent)setRefreshing(true);}else setLoading(true);}else setPaging(true);
  try{
   let next=await read(start);
   if(!current())return;
   if(reset&&retain&&(searching?target>20:next.shops.length<target)){
    // Refresh already-loaded pages concurrently, keeping the user's scroll in place.
    const offsets=Array.from({length:Math.max(0,Math.ceil(Math.min(target,searching?queryMore.current:next.total)/20)-1)},(_,i)=>(i+1)*20);
    for(let from=0;from<offsets.length;from+=(searching?2:3)){
     const extras=await Promise.all(offsets.slice(from,from+(searching?2:3)).map(at=>read(at)));
     if(!current())return;
     for(const extra of extras)next={...next,shops:[...next.shops,...extra.shops],cards:next.cards&&extra.cards?[...next.cards,...extra.cards]:undefined};
    }
   }
   const data=await readShopDirectoryAssets(marketId,next.shops,next.cards,controller.signal);
   if(!current())return;
   offset.current=searching?(reset&&retain?Math.max(20,Math.min(target,Math.ceil(queryMore.current/20)*20)):start+20):start+next.shops.length;
   setPage(old=>reset?next:{...next,shops:[...new Map([...old.shops,...next.shops].map(row=>[row.business_id,row])).values()]});
   setAssets(old=>reset?data:{products:{...old.products,...data.products}});
   if(reset&&!searching){cache.current.set(key,{page:next,assets:data,offset:next.shops.length,time:Date.now()});if(cache.current.size>8)cache.current.delete(cache.current.keys().next().value!);}
  }catch{if(current()){if(reset&&!refresh)setFailure(true);else if(reset&&!silent)Alert.alert(dt('Could not refresh shops'),dt('Your currently loaded shops are still available. Pull to retry.'));else if(!reset)setMoreFailure(true);}}
  finally{if(current()){pending.current=false;setLoading(false);setRefreshing(false);setPaging(false);}}
 },[marketId,q,searchMode,dt]);
 const latestLoad=useRef(load);
 useEffect(()=>{latestLoad.current=load;},[load]);
 const loadRecommendations=useCallback(async()=>{
  recommendationAbort.current?.abort();const controller=new AbortController();recommendationAbort.current=controller;setRecommendationState('loading');
  try{const next=await readShopDirectory(marketId,{...defaults,tab:'recommended'},0,controller.signal);const recommended=next.shops.filter(row=>!row.followed_at).slice(0,4);const data=await readShopDirectoryAssets(marketId,recommended,next.cards,controller.signal);
   if(alive.current&&!controller.signal.aborted){setRecommendations(recommended);setRecommendationAssets(data);setRecommendationState('ready');}
  }catch{if(alive.current&&!controller.signal.aborted)setRecommendationState('error');}
 },[marketId]);
 const canRecommend=!relatedShop&&!searchMode&&q.tab==='following'&&!q.query&&!q.category&&q.status==='all'&&!q.seasonal&&!q.delivery&&!manage&&!loading&&!failure&&page.shops.length>=page.total;
 useEffect(()=>{if(!active){recommendationAbort.current?.abort();return;}if(!canRecommend){recommendationAbort.current?.abort();setRecommendationState('idle');setRecommendations([]);setRecommendationAssets(noAssets);return;}void loadRecommendations();return()=>recommendationAbort.current?.abort();},[active,canRecommend,loadRecommendations,recommendationRevision]);
 const previousQuery=useRef<ShopDirectoryQuery|null>(null);
 useEffect(()=>{
  if(!active){selectAbort.current?.abort();readAbort.current?.abort();sequence.current++;pending.current=false;setRefreshing(false);setPaging(false);return;}
  const same=previousQuery.current===q;previousQuery.current=q;
  selectAbort.current?.abort();setSelectingAll(false);
  if(resumeDirectory.current?.query===q){
   const saved=resumeDirectory.current;resumeDirectory.current=null;
   setPage(saved.page);setAssets(saved.assets);setSelected(saved.selected);setFailure(false);setLoading(false);
   offset.current=saved.offset;restoreY.current=saved.scroll;scrollY.current=saved.scroll;setDeep(saved.scroll>400);
   void load(true,true,true,true);return;
  }
  if(!same){
   restoreY.current=null;offset.current=0;list.current?.scrollToOffset({offset:0,animated:false});setSelected([]);setDeep(false);
   const cached=cache.current.get(JSON.stringify(q));
   if(!searchMode&&cached&&Date.now()-cached.time<30000){setPage(cached.page);setAssets(cached.assets);setLoading(false);setFailure(false);offset.current=cached.offset;queryMore.current=cached.page.total;return;}
  }
  const cached=cache.current.get(JSON.stringify(q));
  if(same&&!searchMode&&!failure&&!loading&&cached&&Date.now()-cached.time<30000)return;
  const retainCurrent=same&&!loading&&!failure;
  void load(true,retainCurrent,retainCurrent,retainCurrent);
 },[active,q,load,searchMode]);
 const closeFilters=()=>{setMenu(previousDropdown);setPreviousDropdown(null);};
 const openFilters=()=>{setPreviousDropdown(directoryDropdown(menu));setDraftFilters(q);setMenu('filters');};
 const toggleLayout=()=>{setExpanded(old=>!old);setLayoutToast(expanded?dt('Switched to compact view'):dt('Switched to expanded view'));if(layoutTimer.current)clearTimeout(layoutTimer.current);layoutTimer.current=setTimeout(()=>setLayoutToast(''),1800);};
 const endManage=()=>{setManage(false);setSelected([]);selectAbort.current?.abort();setSelectingAll(false);const prior=cleanupQuery.current;cleanupQuery.current=null;if(prior)setQ(prior);};
 useEffect(()=>{
  if(loading||restoreY.current===null)return;
  const frame=requestAnimationFrame(()=>{if(restoreY.current!==null&&list.current){const y=restoreY.current;restoreY.current=null;list.current.scrollToOffset({offset:y,animated:false});}});
  return()=>cancelAnimationFrame(frame);
 },[q,searchMode,loading,page]);
 const beginSearch=()=>{previousDirectory.current={query:q,input,expanded,manage,selected,scroll:scrollY.current,page,assets,offset:offset.current};restoreY.current=null;readAbort.current?.abort();sequence.current++;setMenu(null);setRowMenu(null);setSearchMode(true);setManage(false);setExpanded(true);setInput('');setQ({...defaults,tab:'frequent'});};
 const exitSearch=()=>{Keyboard.dismiss();readAbort.current?.abort();sequence.current++;const saved=previousDirectory.current;previousDirectory.current=null;resumeDirectory.current=saved;
  if(saved){setPage(saved.page);setAssets(saved.assets);offset.current=saved.offset;setSelected(saved.selected);setLoading(false);setFailure(false);setPaging(false);setRefreshing(false);}
  setSearchMode(false);setInput(saved?.input??'');setExpanded(saved?.expanded??true);setManage(saved?.manage??false);setQ(saved?.query??defaults);
 };
 const dismiss=()=>{if(shopWriting.current)return true;if(rowMenu){setRowMenu(null);return true;}if(menu==='filters'){closeFilters();return true;}if(menu){setMenu(null);return true;}if(searchMode){exitSearch();return true;}if(manage){endManage();return true;}return false;};
 usePreviewOverlayBack(()=>{if((searchMode||rowMenu||menu==='group')&&Keyboard.isVisible()){Keyboard.dismiss();return true;}return dismiss();});
 const change=(patch:Partial<ShopDirectoryQuery>)=>{setMenu(null);setRowMenu(null);setQ(old=>({...old,...patch}));};
 const switchTab=(tab:ShopDirectoryTab)=>{cleanupQuery.current=null;setManage(false);setSelected([]);change({tab,category:null,status:'all',sort:'recent',seasonal:false,delivery:false,related:null});};
 const toggleSelect=(id:string)=>{if(!selectingAll&&!busy)setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id].slice(0,SELECTION_LIMIT));};
 const selectTarget=Math.min(SELECTION_LIMIT,page.total);
 const allSelected=selectTarget>0&&selected.length===selectTarget;
 const selectAll=async()=>{
  if(selectingAll||busy||loading||!selectTarget)return;
  if(allSelected){setSelected([]);return;}
  const controller=new AbortController();selectAbort.current?.abort();selectAbort.current=controller;setSelectingAll(true);
  const ticket=sequence.current;
  const current=()=>alive.current&&!controller.signal.aborted&&ticket===sequence.current&&activeRef.current;
  try{
   const ids=await selectDirectoryShops(page.shops,page.total,SELECTION_LIMIT,async at=>(await readShopDirectory(marketId,q,at,controller.signal)).shops,current);
   if(ids&&current())setSelected(ids);
  }catch{if(current())Alert.alert(dt('Could not select shops'),dt('Please try again.'));}
  finally{if(selectAbort.current===controller){selectAbort.current=null;if(alive.current)setSelectingAll(false);}}
 };
 const act=async(ids:string[],action:'follow'|'unfollow'|'special'|'unspecial')=>{
  if(mutation.current||!ids.length)return;mutation.current=true;setBusy(true);setRowMenu(null);
  try{await changeShopDirectory(marketId,ids,action);cache.current.clear();
   const saved=previousDirectory.current;if(saved){saved.selected=saved.selected.filter(id=>!ids.includes(id));if(action==='unfollow'&&saved.query.tab==='following'){const removed=saved.page.shops.filter(row=>ids.includes(row.business_id)).length;saved.page={...saved.page,shops:saved.page.shops.filter(row=>!ids.includes(row.business_id)),total:Math.max(0,saved.page.total-removed),following_count:Math.max(0,saved.page.following_count-removed)};saved.offset=Math.max(0,saved.offset-removed);}}
   bumpRecommendations(v=>v+1);setRecommendations(old=>old.filter(r=>!ids.includes(r.business_id)));notifyGeneralPreferencesChanged(ownerId,marketId);if(alive.current){setSelected([]);void latestLoad.current(true,true,true,true);}}
  catch{if(alive.current)Alert.alert(dt('Shop preferences'),dt('Could not save your changes. Please try again.'));}
  finally{mutation.current=false;if(alive.current)setBusy(false);}
 };
 const confirmUnfollow=(ids:string[])=>Alert.alert(ids.length===1?dt('Unfollow shop?'):dt('Unfollow {value} shops?',ids.length),dt('You can follow them again from their shop.'),[{text:dt('Cancel'),style:'cancel'},{text:dt('Unfollow'),style:'destructive',onPress:()=>void act(ids,'unfollow')}]);
 const chip=(label:string,fn:()=>void,selectedChip=false,icon?:React.ComponentProps<typeof MaterialCommunityIcons>['name'])=>
  <Pressable accessibilityRole="button" accessibilityState={{selected:selectedChip}} onPress={fn} style={[s.chip,selectedChip&&{backgroundColor:c.blush,borderColor:c.accent}]}><Text numberOfLines={1} style={[s.chipText,selectedChip&&{color:c.accent}]}>{label}</Text>{icon?<MaterialCommunityIcons name={icon} size={15} color={selectedChip?c.accent:c.muted}/>:null}</Pressable>;
 const gridChoice=(label:string,checked:boolean,fn:()=>void,key=label,columns=3)=><Pressable key={key} accessibilityRole="button" accessibilityState={{selected:checked}} onPress={fn} style={[s.gridChoice,{width:columns===2?'48%':'31.5%'},checked&&{backgroundColor:c.blush,borderColor:c.accent}]}><Text style={[s.gridText,checked&&{color:c.accent}]}>{label}</Text></Pressable>;
 const findSimilarShop=(shop:ShopDirectoryRow)=>{Keyboard.dismiss();setRowMenu(null);onSimilarShop(shop);};
 const openRowMenu=(shop:ShopDirectoryRow,anchor:View)=>{
  Keyboard.dismiss();setMenu(null);
  anchor.measureInWindow((x,y,width,height)=>workspace.current?.measureInWindow((hostX,hostY,hostWidth,hostHeight)=>{
   if(activeRef.current&&hostWidth>0&&hostHeight>0)setRowMenu({shop,position:floatingShopMenuPosition({x,y,width,height},{x:hostX,y:hostY,width:hostWidth,height:hostHeight},shop.available?undefined:50)});
  }));
 };
 const renderRow=({item:r}:{item:ShopDirectoryRow},recommended=false)=>{
  const store=recommended?recommendationAssets:assets;
  const products=(r.product_ids??[]).flatMap(id=>store.products[id]?[store.products[id]]:[]),representative=products[0];
  const visit=()=>{if(representative&&r.available)onShop(representative);};
  const name=r.name||dt('Unavailable shop');
  const metadata=relatedShop?(r.followers>0?dt(r.followers===1?'{value} follower':'{value} followers',r.followers.toLocaleString(locale)):''):[!r.available?dt('Unavailable in this market'):null,r.followed_at?dt('Followed {value}',new Date(r.followed_at).toLocaleDateString(locale)):null,!r.followed_at&&r.followers>0&&(recommended||q.tab==='recommended'||searchMode&&!!q.query)?dt(r.followers===1?'{value} follower':'{value} followers',r.followers.toLocaleString(locale)):null,q.tab==='purchased'||q.tab==='delivery'&&r.purchases>0?dt(r.purchases===1?'{value} completed purchase':'{value} completed purchases',r.purchases):null,q.tab==='frequent'&&r.visits>0?dt('{value} visit days',r.visits):null,q.tab==='delivery'&&r.service_status==='open'?dt('Open now'):q.tab==='delivery'&&r.service_status==='closed'?dt('Closed'):q.tab==='delivery'&&r.service_status==='temporarily_closed'?dt('Temporarily closed'):null].filter(Boolean).join(' · ');
  return <View style={[s.shop,!expanded&&s.compactShop,relatedShop&&s.similarShop]} testID={'general-followed-shop-'+r.business_id}>
   <View style={s.shopHead}>
    {manage?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:selected.includes(r.business_id)}} onPress={()=>toggleSelect(r.business_id)} style={s.check}><MaterialCommunityIcons name={selected.includes(r.business_id)?'checkbox-marked-circle-outline':'checkbox-blank-circle-outline'} size={23} color={c.accent}/></Pressable>:null}
    <Pressable accessibilityRole="button" accessibilityLabel={dt('Visit {value}',name)} disabled={!manage&&(!r.available||!representative)} onPress={manage?()=>toggleSelect(r.business_id):visit} style={s.shopIdentity}>
     {<View style={[s.avatarWrap,!relatedShop&&r.new_count>0&&{borderColor:c.accent}]}>{r.logo_url?<Image source={{uri:r.logo_url}} style={s.avatar}/>:<View style={s.initials}><Text style={s.logoText}>{name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</Text></View>}{!relatedShop&&r.new_count>0?<View style={[s.newBadge,{backgroundColor:c.accent}]}><Text style={s.newBadgeText}>{dt('New')}</Text></View>:null}</View>}
     <View style={{flex:1}}><Text numberOfLines={2} style={s.shopName}>{name}{r.special?'  ★':''}</Text>
      {!relatedShop&&r.new_count>0?<Text numberOfLines={1} style={s.newCount}>{dt('{value} new',r.new_count>99?'99+':r.new_count)}</Text>:null}
      {metadata?<Text numberOfLines={2} style={s.note}>{metadata}</Text>:null}
      {!relatedShop&&(r.group_name||r.shop_note)?<Text numberOfLines={2} style={s.note}>{[r.group_name,r.shop_note].filter(Boolean).join(' · ')}</Text>:null}
     </View>
    </Pressable>
    {<View style={s.actions}><Pressable accessibilityRole="button" disabled={busy||!r.available||!!r.followed_at&&!representative} onPress={r.followed_at?visit:()=>void act([r.business_id],'follow')} style={[s.actionButton,(!r.available||!!r.followed_at&&!representative)&&{opacity:.5},!r.followed_at&&{backgroundColor:c.accent,borderColor:c.accent}]}><Text style={[s.actionLabel,{color:r.followed_at?c.accent:'#fff'}]}>{r.followed_at?(r.available&&representative?dt('Visit shop'):dt('Unavailable')):relatedShop?dt('Follow'):'+ '+dt('Follow')}</Text></Pressable>{!manage&&!relatedShop?<ShopRowDots shop={r} onOpen={openRowMenu} color={c.muted}/>:null}</View>}
   </View>
   {!relatedShop&&(r.offer||r.live||r.seasonal||r.deliverable||r.fast_verified)&&<View style={s.tags}>{r.offer?<Text style={s.tag}>{dt('Offers')}</Text>:null}{r.live?<Text style={s.tag}>{dt('Live now')}</Text>:null}{r.seasonal?<Text style={s.tag}>{dt('Seasonal')}</Text>:null}{q.tab==='delivery'?(r.fast_delivery_minutes!=null&&r.service_status==='open'?<Text style={s.tag}>{dt('Verified within {value} min in your area',r.fast_delivery_minutes)}</Text>:<Text style={s.note}>{r.service_status==='closed'||r.service_status==='temporarily_closed'?dt('Currently closed'):r.fast_delivery_minutes==null?dt('Fast delivery not verified for your address'):dt('Delivery speed unavailable')}</Text>):r.deliverable?<Text style={s.tag}>{dt('Delivery available')}</Text>:null}</View>}
   {(expanded||recommended)&&!manage&&products.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={relatedShop?s.similarProducts:undefined} contentContainerStyle={s.products}>{products.map(p=><ProductStripTile key={p.id} p={p} marketId={marketId} onPress={()=>onProduct(p)} onSimilar={()=>onSimilar(p)} priceOnly={!!relatedShop}/>)}</ScrollView>:null}
  </View>;
 };
 const emptyMessage=relatedShop?dt('No similar shops are available in your market.'):searchMode&&q.query?dt('No shops match your search.'):q.tab==='delivery'&&q.delivery&&!page.has_address?dt('Add a saved address in Me to find shops delivering to your area.'):q.query||q.category||q.status!=='all'||q.seasonal||q.delivery?dt('No shops match these filters.'):q.tab==='following'?dt('Follow a shop to see its updates here.'):q.tab==='frequent'?dt('No frequently visited shops.'):q.tab==='purchased'?dt('No shops with completed purchases.'):q.tab==='delivery'?dt('No verified fast delivery shops.'):dt('No matching shops available.');
 // The filter RPC expects the original category. Resolve display text separately.
 const [taxonomy,setTaxonomy]=useState<{market:string;owner:string;rows:GeneralCategory[]}>();
 const needsLabels=locale!=='en'&&(menu==='filters'||menu==='category'||!!q.category);
 const labelsReady=taxonomy?.market===marketId&&taxonomy.owner===ownerId;
 useEffect(()=>{
  if(!active||!needsLabels||labelsReady)return;
  const controller=new AbortController();
  void readGeneralCategories(marketId,controller.signal).then(rows=>{
   if(!controller.signal.aborted)setTaxonomy({market:marketId,owner:ownerId,rows});
  }).catch(()=>{ /* The filter still works with its original label when offline. */ });
  return ()=>controller.abort();
 },[active,needsLabels,labelsReady,marketId,ownerId]);
 const categoryLabels=React.useMemo(()=>{
  const labels=new Map<string,string>();
  if(labelsReady&&taxonomy)for(const node of taxonomy.rows){
   const key=node.name_en.trim().toLowerCase();
   if(!labels.has(key)||node.product_count>0)labels.set(key,categoryName(node,locale));
  }
  return labels;
 },[labelsReady,taxonomy,locale]);
 const displayCategory=(name:string)=>locale==='en'?name:categoryLabels.get(name.trim().toLowerCase())??(['Clothing','Shoes','Tote Bags'].includes(name)?dt(name):name);
 const statusLabel=statuses.find(([id])=>id===q.status)?.[1]??dt('Status');
 const statusOptions=(value:ShopDirectoryQuery,apply:(patch:Partial<ShopDirectoryQuery>)=>void)=>statuses.filter(([id])=>id!=='frequent_orders'||q.tab==='delivery').map(([id,label])=>gridChoice(dt(label)+(page.status_counts?.[id]!==undefined?' '+page.status_counts[id]:''),value.status===id,()=>apply({status:id}),id));
 const categoryOptions=(value:ShopDirectoryQuery,apply:(patch:Partial<ShopDirectoryQuery>)=>void)=>[gridChoice(dt('All'),!value.category,()=>apply({category:null}),'all'),...page.categories.map(cat=>gridChoice(displayCategory(cat)+(page.category_counts?.[cat]!==undefined?' '+page.category_counts[cat]:''),value.category===cat,()=>apply({category:cat}),cat))];
 const sortOptions=(value:ShopDirectoryQuery,apply:(patch:Partial<ShopDirectoryQuery>)=>void)=>sorts.map(([id,label])=>gridChoice(dt(label),value.sort===id,()=>apply({sort:id}),id,2));
 const dots=(onPress:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={dt('Wantiss quick menu')} onPress={onPress} style={s.dots}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} style={{width:size,height:size,borderRadius:size/2,backgroundColor:c.ink}}/>)}</Pressable>;
 const searchBox=searchMode?<View style={[s.search,s.inlineSearch]}><MaterialCommunityIcons name="magnify" size={22} color={c.accent}/><TextInput ref={searchInput} autoFocus value={input} onChangeText={setInput} onSubmitEditing={()=>{change({query:input.trim()});Keyboard.dismiss();}} maxLength={120} returnKeyType="search" placeholder={dt('Search shops or products')} placeholderTextColor={c.muted} style={s.input}/>{input?<Pressable accessibilityRole="button" accessibilityLabel={dt('Clear search')} onPress={()=>setInput('')}><MaterialCommunityIcons name="close-circle" color={c.muted} size={19}/></Pressable>:null}</View>:<Pressable testID="favs-directory-search-entry" accessibilityRole="button" accessibilityLabel={dt('Search shops or products')} onPress={beginSearch} style={s.search}><Text numberOfLines={1} style={[s.input,{color:c.muted}]}>{dt('Search shops or products')}</Text><MaterialCommunityIcons name="magnify" size={24} color={c.ink}/></Pressable>;
 return <SafeAreaView edges={relatedShop?['bottom']:['top','bottom']} style={s.screen} testID={relatedShop?'general-similar-shops-workspace':'general-followed-shops-workspace'}>
  {relatedShop&&active?<StatusBar barStyle="light-content"/>:null}
  <View ref={workspace} collapsable={false} onLayout={event=>{const {width,height}=event.nativeEvent.layout;if(hostSize.current.width!==width||height<hostSize.current.height)setRowMenu(null);hostSize.current={width,height};}} style={s.body}>
  {relatedShop?<View style={[styles.sourceHeader,{paddingTop:insets.top+12}]}>
   <View style={s.sourceIdentity}>
    {relatedShop.logo_url?<Image source={{uri:relatedShop.logo_url}} style={s.sourceLogo}/>:<View style={[s.sourceLogo,s.initials]}><Text style={s.logoText}>{(relatedShop.name||dt('Shop')).split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</Text></View>}
    <View style={{flex:1}}><Text numberOfLines={2} style={styles.sourceName}>{relatedShop.name}</Text>{(relatedShop.new_count>0||relatedShop.followed_at)?<Text style={styles.sourceDetail}>{[relatedShop.new_count>0?dt('{value} new',relatedShop.new_count>99?'99+':relatedShop.new_count):null,relatedShop.followed_at?dt('Followed {value}',new Date(relatedShop.followed_at).toLocaleDateString(locale)):null].filter(Boolean).join(' · ')}</Text>:null}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={dt('Close similar shops')} onPress={onBack} style={s.sourceClose}><MaterialCommunityIcons name="close" color="#fff" size={25}/></Pressable>
   </View>
  </View>:<View style={s.header}>
   <Pressable accessibilityRole="button" accessibilityLabel={dt('Back')} onPress={()=>{if(!dismiss())onBack();}} style={s.back}><MaterialCommunityIcons name="chevron-left" size={29} color={c.ink}/></Pressable>
   {searchMode?<>{searchBox}{dots(()=>{Keyboard.dismiss();setMenu('more');})}</>:manage?<><Text numberOfLines={1} style={[s.title,{flex:1}]}>{dt('Followed')} <Text style={s.count}>({page.following_count})</Text></Text><Pressable accessibilityRole="button" onPress={()=>{if(!cleanupQuery.current)cleanupQuery.current=q;setSelected([]);change({status:'unavailable'});}} style={s.manageAction}><Text style={s.manageText}>{dt('Batch cleanup')}</Text></Pressable><Pressable accessibilityRole="button" onPress={endManage} style={s.manageAction}><Text style={s.manageText}>{dt('Done')}</Text></Pressable></>:<>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={s.tabs}>{tabs.map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:q.tab===id}} onPress={()=>switchTab(id)} style={[s.tab,q.tab===id&&{borderBottomColor:c.accent}]}><Text style={[s.tabText,q.tab===id&&s.activeTab]}>{dt(label)}{id==='following'&&!loading?<Text style={s.count}> ({page.following_count})</Text>:null}</Text></Pressable>)}</ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel={dt('Manage followed shops')} onPress={()=>{if(q.tab!=='following')switchTab('following');setManage(true);setExpanded(false);}} style={s.manageAction}><Text style={s.manageText}>{dt('Manage')}</Text></Pressable>{dots(()=>setMenu('more'))}
   </>}
  </View>}
  {!relatedShop?(!searchMode?<>{searchBox}<View style={s.filters} onLayout={event=>{const {y,height}=event.nativeEvent.layout;setFilterBottom(y+height);}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
   {q.tab==='delivery'?chip(dt('Delivers to me'),()=>change({delivery:!q.delivery}),q.delivery):null}
   {q.tab==='delivery'?chip(dt('Frequent orders'),()=>change({status:q.status==='frequent_orders'?'all':'frequent_orders'}),q.status==='frequent_orders'):chip(dt('Seasonal'),()=>change({seasonal:!q.seasonal}),q.seasonal)}
   {chip(q.status==='all'?dt('Status'):dt(statusLabel),()=>setMenu(menu==='status'?null:'status'),q.status!=='all'||menu==='status',menu==='status'?'chevron-up':'chevron-down')}
   {chip(q.category?displayCategory(q.category):dt('Category'),()=>setMenu(menu==='category'?null:'category'),!!q.category||menu==='category',menu==='category'?'chevron-up':'chevron-down')}
   {chip(q.sort==='recent'?dt('Sort'):dt(sorts.find(([id])=>id===q.sort)![1]),()=>setMenu(menu==='sort'?null:'sort'),q.sort!=='recent'||menu==='sort',menu==='sort'?'chevron-up':'chevron-down')}
  </ScrollView><View pointerEvents="none" style={s.filterDivider}/><Pressable accessibilityRole="button" accessibilityLabel={dt('Advanced shop filters')} onPress={openFilters} style={s.filterIcon}><GeneralShoppingLineIcon name="filter" size={21} color={q.delivery?c.accent:c.ink}/></Pressable>{!manage?<Pressable accessibilityRole="button" accessibilityLabel={expanded?dt('Compact shop list'):dt('Expanded shop list')} onPress={toggleLayout} style={s.filterIcon}><GeneralShoppingLineIcon name={expanded?'compact':'expanded'} size={23} color={c.accent}/></Pressable>:null}</View></>:<Text style={s.searchTitle}>{q.query?dt('Search results') :dt('Shops you visit often')}</Text>):null}
  {loading?<View style={s.center}><ActivityIndicator color={c.accent}/></View>:failure?<View style={s.center}><Text style={s.text}>{dt('Could not load shops.')}</Text>{chip(dt('Try again'),()=>void load(true))}</View>:<FlatList ref={list} data={page.shops} initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5} keyExtractor={r=>r.business_id} renderItem={item=>renderRow(item)} onScroll={event=>{scrollY.current=event.nativeEvent.contentOffset.y;setDeep(scrollY.current>400);}} onContentSizeChange={()=>{if(restoreY.current!==null&&!loading){const y=restoreY.current;restoreY.current=null;list.current?.scrollToOffset({offset:y,animated:false});}}} scrollEventThrottle={64} extraData={[expanded,manage,selected,rowMenu,busy]} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:manage?25:15,flexGrow:1}} refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.accent} onRefresh={()=>void load(true,true,true)}/>} onEndReachedThreshold={0.4} onEndReached={()=>{if(!moreFailure&&offset.current<(searchMode&&q.query?queryMore.current:page.total)&&!pending.current)void load(false);}} ListEmptyComponent={<View style={s.center}><GeneralShoppingLineIcon name="shop" color={c.muted} size={36}/><Text style={[s.note,{fontSize:12.5,lineHeight:18,textAlign:'center'}]}>{emptyMessage}</Text>{q.tab==='following'?chip(dt('Discover shops'),()=>switchTab('recommended')):null}</View>} ListFooterComponent={canRecommend?<View>{recommendationState==='loading'&&!recommendations.length?<ActivityIndicator color={c.accent} style={{margin:12}}/>:recommendationState==='error'&&!recommendations.length?<View style={s.center}>{chip(dt('Retry recommendations'),()=>void loadRecommendations())}</View>:recommendations.length?<><Text style={[s.shopName,{margin:16}]}>{dt('Recommended for you')}</Text>{recommendations.map(row=><View key={row.business_id}>{renderRow({item:row},true)}</View>)}<View style={s.center}>{chip(dt('See more'),()=>switchTab('recommended'))}</View></>:null}</View>:paging?<ActivityIndicator color={c.accent} style={{margin:12}}/>:moreFailure?<View style={s.center}>{chip(dt('Retry loading more'),()=>void load(false))}</View>:null}/>}
  {manage?<View style={s.manageFooter}><Text style={s.limit}>{dt('Select up to {value} shops at a time',SELECTION_LIMIT)}</Text><Text style={s.manageCount}>{dt('{value} selected',selected.length)}</Text><View style={s.bottom}><Pressable accessibilityRole="checkbox" accessibilityState={{checked:allSelected?true:selected.length?'mixed':false,disabled:selectingAll||busy||loading||!selectTarget}} disabled={selectingAll||busy||loading||!selectTarget} onPress={()=>void selectAll()} style={s.selectAll}><MaterialCommunityIcons name={allSelected?'checkbox-marked-circle-outline':selected.length?'minus-circle-outline':'checkbox-blank-circle-outline'} color={c.accent} size={21}/><Text style={s.manageText}>{selectingAll?dt('Selecting…'):dt('Select all')}</Text></Pressable><Pressable accessibilityRole="button" disabled={!selected.length||busy||selectingAll} style={[s.chip,{opacity:!selected.length||busy||selectingAll?0.45:1}]} onPress={()=>setMenu('group')}><Text style={s.chipText}>{dt('Set group')}</Text></Pressable><Pressable accessibilityRole="button" disabled={!selected.length||busy||selectingAll} style={[s.bulk,{opacity:!selected.length||busy||selectingAll?0.45:1}]} onPress={()=>confirmUnfollow(selected)}><Text style={s.bulkText}>{dt('Unfollow')}</Text></Pressable></View></View>:null}
  {deep&&!manage?<PreviewReturnTopButton testID="general-followed-shops-return-top" bottom={16} right={10} onPress={()=>list.current?.scrollToOffset({offset:0,animated:true})}/>:null}
  {layoutToast?<View pointerEvents="none" accessibilityLiveRegion="polite" style={s.layoutToast}><Text style={s.layoutToastText}>{layoutToast}</Text></View>:null}
  {busy?<ActivityIndicator color={c.accent} style={{position:'absolute',top:8,right:8}}/>:null}
  {(directoryDropdown(menu)||menu==='filters'&&previousDropdown)?<View style={[s.dropdownLayer,{top:filterBottom}]}><Pressable accessibilityLabel={dt('Close filter menu')} onPress={()=>setMenu(null)} style={s.shade}/><View style={s.dropdown}><ScrollView style={{maxHeight:290}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.grid}>{(menu==='filters'?previousDropdown:menu)==='status'?statusOptions(q,change):(menu==='filters'?previousDropdown:menu)==='category'?categoryOptions(q,change):sortOptions(q,change)}</ScrollView></View></View>:null}
  {menu==='filters'?<Modal transparent animationType="slide" visible onRequestClose={closeFilters}><View style={s.fullFilterLayer}><Pressable accessibilityLabel={dt('Close filters')} onPress={closeFilters} style={StyleSheet.absoluteFill}/><SafeAreaView edges={['bottom']} style={s.fullFilter}><View style={s.filterHeading}><Text accessibilityRole="header" style={s.title}>{dt('All filters')}</Text><Pressable accessibilityRole="button" accessibilityLabel={dt('Close filters')} onPress={closeFilters}><MaterialCommunityIcons name="close" size={25} color={c.ink}/></Pressable></View><ScrollView contentContainerStyle={s.filterContent}>{gridChoice(dt('Seasonal'),draftFilters.seasonal,()=>setDraftFilters(old=>({...old,seasonal:!old.seasonal})))}
   <Text style={s.sectionTitle}>{dt('Status')}</Text><View style={s.grid}>{statusOptions(draftFilters,patch=>setDraftFilters(old=>({...old,...patch})))}</View>
   <Text style={s.sectionTitle}>{dt('Category')}</Text><View style={s.grid}>{categoryOptions(draftFilters,patch=>setDraftFilters(old=>({...old,...patch})))}</View>
   <Text style={s.sectionTitle}>{dt('Sort')}</Text><View style={s.grid}>{sortOptions(draftFilters,patch=>setDraftFilters(old=>({...old,...patch})))}</View>
   <Text style={s.sectionTitle}>{dt('Delivery')}</Text><View style={s.grid}>{gridChoice(dt('Delivers to me'),draftFilters.delivery,()=>setDraftFilters(old=>({...old,delivery:!old.delivery})),'delivery',2)}</View>
   </ScrollView><View style={s.filterFooter}><Pressable accessibilityRole="button" onPress={()=>setDraftFilters(old=>({...old,category:null,status:'all',seasonal:false,delivery:false,sort:'recent',related:null}))} style={s.reset}><Text style={s.manageText}>{dt('Reset')}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>{setQ(draftFilters);setMenu(null);setPreviousDropdown(null);}} style={s.bulk}><Text style={s.bulkText}>{dt('Confirm')}</Text></Pressable></View></SafeAreaView></View></Modal>:null}
  {rowMenu?<View accessibilityViewIsModal style={s.rowMenuLayer} testID="favs-shop-dropdown">
   <Pressable accessibilityRole="button" accessibilityLabel={dt('Dismiss shop actions')} style={StyleSheet.absoluteFill} onPress={()=>setRowMenu(null)}/>
   <View style={[styles.rowMenuBox,rowMenu.position]}>
    {rowMenu.shop.available?<Pressable testID="favs-shop-action-similar" accessibilityRole="button" onPress={()=>findSimilarShop(rowMenu.shop)} style={s.rowMenuItem}><ShopRowMenuIcon name="search"/><Text style={styles.rowMenuLabel}>{dt('Find similar shops')}</Text></Pressable>:null}
    <Pressable testID={rowMenu.shop.followed_at?'favs-shop-action-unfollow':'favs-shop-action-follow'} accessibilityRole="button" disabled={busy||(!rowMenu.shop.available&&!rowMenu.shop.followed_at)} onPress={()=>{const shop=rowMenu.shop;setRowMenu(null);if(shop.followed_at)confirmUnfollow([shop.business_id]);else void act([shop.business_id],'follow');}} style={[s.rowMenuItem,rowMenu.shop.available&&styles.rowMenuDivider]}><ShopRowMenuIcon name={rowMenu.shop.followed_at?'unfollow':'follow'}/><Text style={styles.rowMenuLabel}>{rowMenu.shop.followed_at?dt('Unfollow'):dt('Follow shop')}</Text></Pressable>
   </View>
  </View>:null}
  {menu==='group'?<GeneralShopManagementSheet key="batch" marketId={marketId} ids={selected} onClose={()=>setMenu(null)} onWritingChange={writing=>{shopWriting.current=writing;}} onOrganized={close=>{cache.current.clear();if(close){setMenu(null);setSelected([]);}void latestLoad.current(true,true,true,true);}}/>:null}
  <PaletteQuickMenu inline visible={menu==='more'} close={()=>setMenu(null)} onAction={action=>{if(action==='dark'){void toggleMainAppearance().then(ok=>{if(!ok)Alert.alert(dt('Appearance'),dt('Could not change appearance. Please try again.'));});}else onQuickAction(action);}} p={{paper:c.surface,ink:c.ink,teal:c.accent,line:c.line,muted:c.muted,plaque:c.soft,fontFamily:F_INTER}} palette={palette} dark={dark} reducedMotion={reducedMotion} inbox={inbox} testPrefix="favs-directory" regularTypography compact/>

  </View>
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:baseColors.bg},body:{flex:1},
 sourceHeader:{backgroundColor:'#292630',paddingHorizontal:13,paddingBottom:16},sourceIdentity:{flexDirection:'row',alignItems:'center',gap:11},sourceLogo:{width:49,height:49,borderRadius:8,backgroundColor:'#fff'},sourceName:{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:'#fff'},sourceDetail:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:'#fff',marginTop:4},sourceClose:{width:44,height:44,alignSelf:'flex-start',alignItems:'center',justifyContent:'center'},
 rowMenuLayer:{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:60,elevation:12},rowMenuBox:{position:'absolute',backgroundColor:'#292630',borderRadius:8,paddingVertical:4,shadowColor:'#000',shadowOpacity:.12,shadowRadius:7,shadowOffset:{width:0,height:3},elevation:5},rowMenuItem:{height:42,flexDirection:'row',alignItems:'center',paddingHorizontal:13,gap:11},rowMenuLabel:{fontFamily:F_INTER,color:'#fff',fontSize:13,lineHeight:18,fontWeight:'400',flex:1},rowMenuDivider:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,.14)'},
 header:{flexDirection:'row',alignItems:'center',paddingHorizontal:8,minHeight:49,gap:4},
 back:{padding:5,alignItems:'center',justifyContent:'center'},dots:{width:35,height:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3},
 title:{fontFamily:F_INTER,fontSize:20,fontWeight:'500',color:baseColors.ink},
 count:{fontFamily:F_INTER,fontSize:11,fontWeight:'400',color:baseColors.muted},manageAction:{paddingHorizontal:5,paddingVertical:12},manageText:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:baseColors.ink},
 note:{fontFamily:F_INTER,fontSize:11,lineHeight:15,fontWeight:'400',color:baseColors.muted},text:{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:baseColors.ink},
 search:{flexDirection:'row',alignItems:'center',marginHorizontal:13,marginVertical:5,borderColor:baseColors.gold,borderWidth:1,borderRadius:12,paddingHorizontal:11,gap:7,minHeight:40,backgroundColor:baseColors.surface},inlineSearch:{flex:1,marginHorizontal:0,marginVertical:3},
 input:{flex:1,color:baseColors.ink,fontFamily:F_INTER,fontSize:14,fontWeight:'400',paddingVertical:8},
 tabs:{gap:13,alignItems:'center',paddingRight:4},tab:{paddingVertical:11,borderBottomWidth:1,borderBottomColor:'transparent'},tabText:{fontFamily:F_INTER,fontSize:13.5,fontWeight:'400',color:baseColors.muted},activeTab:{fontWeight:'400',color:baseColors.accent},
 filters:{flexDirection:'row',alignItems:'center',paddingVertical:4,paddingRight:8,minHeight:43},filterRow:{paddingHorizontal:13,gap:5,alignItems:'center'},filterDivider:{width:0.3,height:24,backgroundColor:'#B8B5B8',marginRight:3},filterIcon:{padding:5,alignItems:'center',justifyContent:'center'},
 chip:{maxWidth:150,borderRadius:7,minHeight:32,paddingVertical:7,paddingHorizontal:9,flexDirection:'row',alignItems:'center',gap:3,borderWidth:0,backgroundColor:baseColors.soft},chipText:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:baseColors.ink},
 dropdownLayer:{position:'absolute',left:0,right:0,bottom:0,zIndex:20,elevation:20},shade:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(20,15,20,.43)'},dropdown:{backgroundColor:baseColors.surface,borderBottomLeftRadius:14,borderBottomRightRadius:14,padding:13},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:7,justifyContent:'flex-start'},gridChoice:{minHeight:34,borderRadius:7,alignItems:'center',justifyContent:'center',backgroundColor:baseColors.soft,borderWidth:1,borderColor:'transparent',padding:6},gridText:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',textAlign:'center',color:baseColors.ink},
 fullFilterLayer:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(20,15,20,.43)'},fullFilter:{height:'90%',backgroundColor:baseColors.surface,borderTopLeftRadius:22,borderTopRightRadius:22},
 filterHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:17},filterContent:{paddingHorizontal:15,paddingBottom:20,gap:12},sectionTitle:{fontFamily:F_INTER,fontSize:16,fontWeight:'500',color:baseColors.ink,marginTop:14},
 filterFooter:{flexDirection:'row',gap:10,padding:14},reset:{flex:1,backgroundColor:baseColors.soft,padding:13,borderRadius:10,alignItems:'center'},
 searchTitle:{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:baseColors.ink,paddingHorizontal:15,paddingVertical:12},
 shop:{paddingHorizontal:13,paddingVertical:16,borderBottomWidth:.5,borderBottomColor:baseColors.line},compactShop:{paddingVertical:10,borderBottomWidth:0},similarShop:{paddingVertical:12},similarProducts:{marginRight:-13},shopHead:{flexDirection:'row',alignItems:'center',gap:6},shopIdentity:{flex:1,flexDirection:'row',alignItems:'center',gap:10},
 avatarWrap:{width:49,height:49,borderRadius:12,borderWidth:0.5,borderColor:'transparent',alignItems:'center',justifyContent:'center'},avatar:{width:46,height:46,borderRadius:10,backgroundColor:baseColors.soft},initials:{width:46,height:46,borderRadius:10,backgroundColor:baseColors.blush,alignItems:'center',justifyContent:'center'},
 logoText:{fontFamily:F_INTER,fontSize:18,fontWeight:'400',color:baseColors.accent},newBadge:{position:'absolute',right:-4,bottom:-4,borderRadius:4,paddingHorizontal:3,paddingVertical:1},newBadgeText:{fontFamily:F_INTER,fontSize:9,fontWeight:'400',color:'#fff'},
 shopName:{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:baseColors.ink,marginBottom:2},newCount:{fontFamily:F_INTER,fontWeight:'400',fontSize:11,color:baseColors.green},check:{padding:3},
 actions:{flexDirection:'row',alignItems:'center',gap:6},actionButton:{borderRadius:8,backgroundColor:baseColors.blush,paddingVertical:9,paddingHorizontal:9},actionLabel:{fontFamily:F_INTER,fontSize:12,fontWeight:'400'},
 tags:{flexDirection:'row',flexWrap:'wrap',gap:4,marginTop:5,marginLeft:59},tag:{fontFamily:F_INTER,fontSize:11,fontWeight:'400',color:baseColors.accent,backgroundColor:baseColors.blush,paddingHorizontal:5,paddingVertical:3,borderRadius:4},
 products:{gap:5,paddingTop:9,paddingLeft:59},product:{width:82},photo:{width:82,height:82,borderRadius:6,backgroundColor:baseColors.soft},noPhoto:{justifyContent:'center',alignItems:'center'},
 productPrice:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:baseColors.accent},previous:{fontFamily:F_INTER,fontSize:10,color:baseColors.muted,textDecorationLine:'line-through'},
 layoutToast:{position:'absolute',top:'48%',alignSelf:'center',backgroundColor:'rgba(36,27,34,.86)',borderRadius:9,paddingHorizontal:17,paddingVertical:11,zIndex:25},layoutToastText:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:'#fff'},
 center:{flex:1,minHeight:120,justifyContent:'center',alignItems:'center',padding:20,gap:12},manageFooter:{borderTopWidth:1,borderTopColor:baseColors.line,backgroundColor:baseColors.surface,paddingHorizontal:12,paddingTop:6},limit:{fontFamily:F_INTER,fontSize:12,color:baseColors.muted,backgroundColor:baseColors.blush,padding:9,borderRadius:7,fontWeight:'400'},manageCount:{fontFamily:F_INTER,fontSize:14,fontWeight:'500',color:baseColors.ink,paddingTop:10},bottom:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:11},selectAll:{flexDirection:'row',alignItems:'center',gap:5},bulk:{backgroundColor:baseColors.accent,borderRadius:10,padding:12,flex:1,alignItems:'center'},bulkText:{fontFamily:F_INTER,color:'#fff',fontSize:14,fontWeight:'400'},

});
