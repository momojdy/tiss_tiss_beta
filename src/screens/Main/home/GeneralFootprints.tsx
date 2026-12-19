import {footprintText} from '../../../lib/footprintText';
import {continuityKey,useContinuityValue,loadContinuity,storeContinuity} from '../../../lib/shopperContinuity';
import {readVideoFootprintLabels,openVideoFootprint} from '../profilePreview/contactMoments';
import {MomentVideoModal} from '../profilePreview/MomentVideo';
import {useShoppingGuideCopy} from './HomeShoppingGuide';
import {guideShareText} from '../../../lib/shoppingGuideContent';
import {rememberArticleFootprint} from '../../../lib/searchFootprint';
import React,{useCallback,useEffect,useMemo,useRef,useLayoutEffect,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Linking,Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Circle,Path,Rect} from 'react-native-svg';
import {Image} from 'expo-image';
import {readFootprints,readChannelFootprints,removeFootprints,rememberLiveFootprint} from '../../../lib/searchFootprint';
import {loadShopFootprints} from '../../../lib/shopFootprintLoader';
import {FOOTPRINT_KINDS,footprintDay,groupFootprints,type Footprint,type FootprintKind} from '../../../lib/footprintModel';
import {browseGeneralStorefront,generalMoney,readGeneralProductCards,type GeneralProduct} from '../../../lib/generalCommerce';
import {isFavsStreamUrl,readShopDirectory,watchFavsStream,type ShopDirectoryRow} from '../../../lib/generalFavs';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {F_INTER,MAGENTA} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {useGeneralCover} from './GeneralCoverMedia';
import {GeneralSignatureMenu,type GeneralQuickAction} from './GeneralSignatureMenu';
import {featureLabel,directorySections,directoryCopy} from '../../../lib/homeDirectoryModel';
import {footprintFeature,type FootprintFeature} from '../../../lib/footprintChannelModel';
import {useHomeDirectoryRegistry} from '../../../lib/useHomeDirectoryRegistry';
import {useHomeFeatureEntry} from '../../../lib/useHomeFeatureEntry';
import {useGoodiesShortcut} from '../../../lib/useGoodiesShortcut';
import {shortcutByLabel} from '../../../lib/homeFeatureShortcuts';
import {HomeCategoryIcon} from '../../../lib/HomeCategoryIcon';
import {CATEGORY_BRANDS} from '../../../lib/homeCarouselContract';
import {homeCategorySlug} from '../../../lib/wantissHomeContent';
import {useHome} from './HomeContentContext';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';

type Channel='categories'|'favShops'|'saved';
type Entry={entry:Footprint;products:GeneralProduct[];label:string};
type Row={key:string;day?:string;heading?:boolean;items:Entry[]};
export type FootprintFeatureChannels={scope:string;offline:boolean;available:readonly FootprintFeature[];onLaunch:(feature:FootprintFeature)=>void};
type Props={initialTab?:'channels';featureChannels?:FootprintFeatureChannels;ownerId:string;marketId:string;dark:boolean;active:boolean;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;onShop:(product:GeneralProduct)=>void;onChannel:(channel:Channel)=>void;onSimilar:(product:GeneralProduct)=>void;onSave?: (ids:readonly string[])=>Promise<unknown>;onQuickAction:(action:GeneralQuickAction)=>void};
const channelNames:Record<Channel,string>={categories:'Categories',favShops:'Followed shops',saved:'Saved products'};
const tabNames={en:['Products','Shops','Channels','Live','Articles','Videos'],fr:['Produits','Boutiques','Rubriques','Direct','Articles','Vidéos'],ht:['Pwodwi','Boutik','Seksyon','An dirèk','Atik','Videyo'],es:['Productos','Tiendas','Secciones','En vivo','Artículos','Videos'],'zh-Hans':['商品','店铺','频道','直播','图文','视频']};
const localDate=(day:string)=>new Date(day+'T12:00:00');
const dateKey=(date:Date)=>footprintDay(date.getTime());
const monthStart=(date:Date)=>new Date(date.getFullYear(),date.getMonth(),1);
const isChannel=(id:string):id is Channel=>Object.prototype.hasOwnProperty.call(channelNames,id);
// Compact, thin-stroke controls matching the existing Wantiss line-icon family.
type FootIconName='back'|'search'|'more'|'down'|'up'|'previous'|'next'|'close'|'similar'|'history'|'image'|'shop'|'grid'|'saved'|'play';
function FootIcon({name,color,size=19}:{name:FootIconName;color:string;size?:number}){
 return <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">
  {name==='back'?<Path d="M19 12H5m6-6-6 6 6 6"/>:
   name==='search'?<><Circle cx="10.5" cy="10.5" r="6.8"/><Path d="m16 16 4.5 4.5"/></>:
   name==='more'?<>{[5,12,19].map(cx=><Circle key={cx} cx={cx} cy="12" r="1.25" fill={color} stroke="none"/>)}</>:
   name==='down'?<Path d="m7 10 5 5 5-5"/>:name==='up'?<Path d="m7 14 5-5 5 5"/>:
   name==='previous'?<Path d="m14 6-6 6 6 6"/>:name==='next'?<Path d="m10 6 6 6-6 6"/>:
   name==='close'?<Path d="m6 6 12 12M18 6 6 18"/>:
   name==='similar'?<><Path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/><Circle cx="11" cy="11" r="4"/><Path d="m14 14 3 3"/></>:
   name==='history'?<><Path d="M3 11a9 9 0 1 1 3 8M3 5v6h6m3-5v6l4 2"/></>:
   name==='image'?<><Rect x="3" y="4" width="18" height="16" rx="2"/><Circle cx="9" cy="9" r="1.8"/><Path d="m3 17 5-5 4 4 3-3 6 6"/></>:
   name==='shop'?<><Path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 2.5 4.5 3 4.5 0 0 2.5 4.5 3 4.5 0 0 2.5 4.5 3 4.5 0 0 2.5 4.5 3 4.5 0M9 20v-6h6v6"/></>:
   name==='grid'?<><Rect x="3.5" y="3.5" width="7" height="7" rx="1.3"/><Rect x="13.5" y="3.5" width="7" height="7" rx="1.3"/><Rect x="3.5" y="13.5" width="7" height="7" rx="1.3"/><Rect x="13.5" y="13.5" width="7" height="7" rx="1.3"/></>:
   name==='saved'?<Path d="M20.5 5.5a5 5 0 0 0-7 0L12 7l-1.5-1.5a5 5 0 0 0-7 7L12 21l8.5-8.5a5 5 0 0 0 0-7Z"/>:
   <><Circle cx="12" cy="12" r="9"/><Path d="m10 7.5 6 4.5-6 4.5z"/></>}
 </Svg>;
}
function FeatureChannelIcon({feature,dark}:{feature:FootprintFeature;dark:boolean}){
 const {images}=useHome(),name=featureLabel(feature),brand=CATEGORY_BRANDS.find(item=>item.label===name),slug=homeCategorySlug(name);
 return <View style={{width:36,height:36,alignItems:'center',justifyContent:'center'}}>{brand?<View style={{width:52,height:52,transform:[{scale:36/52}]}}><HomeCategoryIcon item={brand} override={images['cat_'+slug+'_asset_key']} darkOverride={images['cat_'+slug+'_dark_asset_key']} dark={dark}/></View>:null}</View>;
}
const channelIcons:Record<Channel,FootIconName>={categories:'grid',favShops:'shop',saved:'saved'};
const priceReduction=(product:GeneralProduct)=>product.compare_at_minor&&product.compare_at_minor>product.price_minor?Math.round(100*(product.compare_at_minor-product.price_minor)/product.compare_at_minor):0;
function Cover({product,marketId,background,muted}:{product:GeneralProduct;marketId:string;background:string;muted:string}){
 const url=useGeneralCover(marketId,product.id)?.url;
 return <View style={{width:'100%',aspectRatio:1,backgroundColor:background,borderRadius:6,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
  {url?<Image source={{uri:url}} style={{width:'100%',height:'100%'}} contentFit="cover" recyclingKey={product.id}/>:<FootIcon name="image" size={19} color={muted}/>}
 </View>;
}
export function GeneralFootprints(props:Props){
 const {ownerId,marketId,dark,active,onBack,onProduct,onShop,onChannel,onSimilar,onSave,onQuickAction}=props;
 const {locale}=useWantissLanguage(),insets=useSafeAreaInsets(),{width,fontScale}=useWindowDimensions();
 const tabPreference=useContinuityValue<FootprintKind>(props.initialTab?undefined:continuityKey(ownerId,marketId,'footprints-tab'),props.initialTab??'products',(value):value is FootprintKind=>FOOTPRINT_KINDS.includes(value as FootprintKind));
 const kind=tabPreference.value,setKind=tabPreference.set;
 const [entries,setEntries]=useState<Partial<Record<FootprintKind,Entry[]>>>({}),[history,setHistory]=useState<Footprint[]>([]),[error,setError]=useState(false),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 const [managing,setManaging]=useState(false),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[searching,setSearching]=useState(false),[query,setQuery]=useState(''),[calendar,setCalendar]=useState(false),[day,setDay]=useState<string>(),[month,setMonth]=useState(()=>monthStart(new Date())),[menu,setMenu]=useState(false);
 const ft=useCallback((source:string,value?:string|number)=>footprintText(locale,source,value),[locale]);
 const guideCopy=useShoppingGuideCopy();const [openedGuide,setOpenedGuide]=useState<string>();const [playing,setPlaying]=useState<Awaited<ReturnType<typeof openVideoFootprint>>>();
 const list=useRef<FlatList<Row>>(null),scrollKey=continuityKey(ownerId,marketId,'footprints-offset-'+kind),restoreScroll=useRef(0),listHeight=useRef(0);
 useEffect(()=>{let alive=true;restoreScroll.current=0;void loadContinuity<number>(scrollKey).then(y=>{if(alive&&typeof y==='number'&&Number.isFinite(y)&&y>=0){restoreScroll.current=y;if(listHeight.current>0)list.current?.scrollToOffset({offset:y,animated:false});}});return()=>{alive=false;};},[scrollKey]);
 const featureChannels=props.featureChannels;
 const channelActive=active&&kind==='channels'&&!!featureChannels;
 const channelScope=channelActive?featureChannels?.scope:undefined;
 const channelRegistry=useHomeDirectoryRegistry(ownerId,channelScope??'',channelActive,featureChannels?.offline??false);
 const allowedFeatures=new Set(directorySections(channelRegistry.registry,featureChannels?.available??[]).flatMap(group=>group.features));
 const pendingFeature=useRef<FootprintFeature|null>(null);
 useLayoutEffect(()=>()=>{pendingFeature.current=null;},[channelScope,featureChannels?.offline]);
 const featureGate=useHomeFeatureEntry(ownerId,channelScope,featureChannels?.offline??false,false,()=>{pendingFeature.current=null;Alert.alert(ft('Channels'),ft('This channel is unavailable. Please try again.'));});
 const goodiesGate=useGoodiesShortcut(ownerId,channelScope,featureChannels?.offline??false,featureChannels?()=>{if(pendingFeature.current==='goodies')featureChannels.onLaunch('goodies');}:undefined);
 useEffect(()=>{
  if(channelActive&&(goodiesGate.state==='restricted'||goodiesGate.state==='error')){
   pendingFeature.current=null;Alert.alert('Goodies',goodiesGate.state==='restricted'?ft('Goodies is not available for this account.'):ft('Could not open Goodies. Please try again.'));
   goodiesGate.close();
  }
 },[channelActive,goodiesGate.state,ft]);
 const featureLaunching=!!featureGate.entry||goodiesGate.state==='loading';
 const [shopMeta,setShopMeta]=useState<{owner:string;market:string;rows:Record<string,ShopDirectoryRow>}>();
 const ink=dark?MAIN_DARK.ink:'#242124',bg=dark?MAIN_DARK.background:'#fff',muted=dark?MAIN_DARK.muted:'#716C73',line=dark?MAIN_DARK.line:'#EEE9ED',soft=dark?MAIN_DARK.pink:'#FBE8EF',neutral=dark?MAIN_DARK.raised:'#F5F3F5',accent=dark?MAIN_DARK.accent:MAGENTA;
 const ts={fontFamily:F_INTER,color:ink,fontWeight:'400' as const},label={...ts,fontSize:12},retry=()=>setAttempt(n=>n+1);
 useEffect(()=>{setEntries({});setHistory([]);setSelected([]);setDay(undefined);setShopMeta(undefined);},[ownerId,marketId]);
 useEffect(()=>{
  if(!active)return;
  const controller=new AbortController();let alive=true;
  setLoading(true);setError(false);
  const timer=setTimeout(()=>{if(alive){alive=false;controller.abort();setLoading(false);setError(true);setEntries(previous=>({...previous,[kind]:undefined}));}},18000);
  void (async()=>{
   const records=await (kind==='channels'?readChannelFootprints(ownerId,marketId):readFootprints(ownerId,marketId)),filtered=records.filter(row=>row.kind===kind);
   if(!alive)return;
   let found:Entry[]=[];
   if(kind==='products'){
    const ids=filtered.map(x=>x.id),products=await readGeneralProductCards(marketId,ids,controller.signal),byId=new Map(products.map(p=>[p.id,p]));
    found=filtered.flatMap(entry=>{const product=byId.get(entry.id);return product?[{entry,products:[product],label:product.title}]:[];});
   }else if(kind==='shops'){
    clearTimeout(timer);
    // Supplemental identity from the same account/market directory, never an
    // unverified badge or rating. Storefront history stays usable if this fails.
    void readShopDirectory(marketId,{tab:'frequent',query:'',category:null,status:'all',sort:'recent',seasonal:false,delivery:false,related:null},0,controller.signal).then(page=>{
     if(alive)setShopMeta({owner:ownerId,market:marketId,rows:Object.fromEntries(page.shops.filter(shop=>shop.available).map(shop=>[shop.business_id,shop]))});
    }).catch(()=>{});
    const result=await loadShopFootprints(filtered,entry=>browseGeneralStorefront(marketId,entry.id,0,3,controller.signal),controller.signal,(rows,failed)=>{
     if(alive){setHistory(records);setEntries(previous=>({...previous,[kind]:rows}));if(failed)setError(true);}
    });
    found=result.rows;
   }else if(kind==='channels'){
    found=filtered.flatMap(entry=>{
     const feature=footprintFeature(entry.id);
     return isChannel(entry.id)?[{entry,products:[],label:ft(channelNames[entry.id])}]:feature?[{entry,products:[],label:featureLabel(feature)}]:[];
    });
   }else if(kind==='articles'){
    found=filtered.filter(entry=>entry.id.startsWith('guide:')).map(entry=>({entry,products:[],label:entry.id.slice(6)}));
   }else if(kind==='videos'){
    const videos=filtered.filter(entry=>entry.id.startsWith('moment:'));const labels=await readVideoFootprintLabels(videos.map(entry=>entry.id.slice(7)));
    found=videos.flatMap(entry=>{const label=labels.get(entry.id.slice(7));return label?[{entry,products:[],label}]:[];});
   }else if(kind==='live'){
    // Do not persist a signed stream URL or display an unvalidated seller identity.
    found=filtered.map(entry=>({entry,products:[],label:ft('Previously watched broadcast')}));
   }
   if(alive){setHistory(records);setEntries(previous=>({...previous,[kind]:found}));setSelected(previous=>previous.filter(id=>found.some(x=>x.entry.id===id)));}
  })().catch(()=>{if(alive){setError(true);setEntries(previous=>({...previous,[kind]:undefined}));}}).finally(()=>{clearTimeout(timer);if(alive)setLoading(false);});
  return()=>{alive=false;controller.abort();clearTimeout(timer);};
 },[ownerId,marketId,kind,active,attempt,ft]);
 const closeLayer=useCallback(()=>{
  if(openedGuide){setOpenedGuide(undefined);return true;}if(playing){setPlaying(undefined);return true;}
  if(menu){setMenu(false);return true;}if(calendar){setCalendar(false);return true;}if(searching){setSearching(false);setQuery('');return true;}if(managing){if(!busy){setManaging(false);setSelected([]);}return true;}return false;
 },[menu,calendar,searching,managing,busy,openedGuide,playing]);
 usePreviewOverlayBack(closeLayer);
 const switchTab=(next:FootprintKind)=>{if(busy||next===kind)return;if(kind==='channels'){pendingFeature.current=null;featureGate.close();goodiesGate.close();}setKind(next);setSelected([]);setManaging(false);setQuery('');setSearching(false);setCalendar(false);setDay(undefined);setError(false);setLoading(true);};
 const dates=useMemo(()=>new Set(history.filter(x=>x.kind===kind&&x.viewedAt!==null).map(x=>footprintDay(x.viewedAt))),[history,kind]);
 const eligibleKey=[...allowedFeatures].sort().join(',');
 const visible=useMemo(()=>(entries[kind]??[]).filter(row=>(kind!=='channels'||isChannel(row.entry.id)||eligibleKey.split(',').includes(footprintFeature(row.entry.id)??''))&&(!day||footprintDay(row.entry.viewedAt)===day)&&(!query.trim()||(row.label+' '+row.products.map(p=>p.merchant_name+' '+p.category).join(' ')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),[entries,kind,day,query,eligibleKey]);
 const rows=useMemo(()=>{
  const result:Row[]=[];
  if(kind==='channels'){
   if(visible.length)result.push({key:'channel-heading',heading:true,items:[]});
   for(let i=0;i<visible.length;i+=5){const items=visible.slice(i,i+5);result.push({key:'channels:'+items.map(x=>x.entry.id).join(':'),items});}
   return result;
  }
  for(const group of groupFootprints(visible)){
   result.push({key:'day:'+group.day,day:group.day,items:group.items});
   const width=kind==='products'?3:1;
   for(let i=0;i<group.items.length;i+=width){const items=group.items.slice(i,i+width);result.push({key:'items:'+items.map(x=>x.entry.id).join(':'),items});}
  }return result;
 },[visible,kind]);
 const selection=new Set(selected),visibleIds=visible.map(x=>x.entry.id),all=visibleIds.length>0&&visibleIds.every(id=>selection.has(id));
 const toggle=(ids:string[])=>{if(busy||loading)return;setSelected(previous=>{const next=new Set(previous),remove=ids.every(id=>next.has(id));ids.forEach(id=>remove?next.delete(id):next.add(id));return [...next];});};
 const deleteSelected=(ids?:readonly string[])=>Alert.alert(ids?ft('Remove selected footprints?'):ft('Clear this history?'),ft('This removes browsing history from your account when synchronized.'),[{text:ft('Cancel'),style:'cancel'},{text:ft('Remove'),style:'destructive',onPress:()=>{
  setBusy(true);void removeFootprints(ownerId,marketId,kind,ids).then(()=>{setSelected([]);setEntries(prev=>({...prev,[kind]:(prev[kind]??[]).filter(x=>ids&&!ids.includes(x.entry.id))}));setHistory(prev=>prev.filter(x=>x.kind!==kind||(ids&&!ids.includes(x.id))));retry();}).catch(()=>Alert.alert(ft('Footprints'),ft('Could not remove history. Try again.'))).finally(()=>setBusy(false));
 }}]);
 const open=(item:Entry)=>{
  if(busy||(loading&&(kind!=='shops'||managing)))return;
  if(managing){toggle([item.entry.id]);return;}
  if(item.entry.kind==='products'&&item.products[0])onProduct(item.products[0]);
  else if(item.entry.kind==='shops'&&item.products[0])onShop(item.products[0]);
  else if(item.entry.kind==='channels'&&isChannel(item.entry.id))onChannel(item.entry.id);
  else if(item.entry.kind==='channels'){
   const feature=footprintFeature(item.entry.id);
   if(!feature||!featureChannels||!allowedFeatures.has(feature)||featureLaunching||pendingFeature.current)return;
   if(feature==='goodies'){pendingFeature.current=feature;void goodiesGate.press();return;}
   const entry=shortcutByLabel(featureLabel(feature));
   if(entry&&entry.feature===feature){pendingFeature.current=feature;void featureGate.press(entry,()=>{if(pendingFeature.current===feature)featureChannels.onLaunch(feature);});}
  }
  else if(item.entry.kind==='articles'){setOpenedGuide(item.label);void rememberArticleFootprint(ownerId,marketId,item.label);}
  else if(item.entry.kind==='videos'){setBusy(true);void openVideoFootprint(item.entry.id.slice(7)).then(setPlaying).catch(()=>Alert.alert(ft('Video unavailable'),ft('The video may have been removed or its visibility changed.'))).finally(()=>setBusy(false));}
  else if(item.entry.kind==='live'&&!busy){
   setBusy(true);void watchFavsStream(marketId,item.entry.id).then(url=>{if(!isFavsStreamUrl(url))throw Error('Invalid stream');return Linking.openURL(url);}).then(()=>rememberLiveFootprint(ownerId,marketId,item.entry.id)).then(retry).catch(()=>Alert.alert(ft('Broadcast unavailable'),ft('This broadcast may have ended.'))).finally(()=>setBusy(false));
  }
 };
 const save=()=>{if(!onSave||!selected.length||busy||loading)return;setBusy(true);void onSave(selected).then(()=>{setSelected([]);setManaging(false);Alert.alert(ft('Saved'),ft('Selected products were saved.'));}).catch(()=>Alert.alert(ft('Footprints'),ft('Could not save selected products.'))).finally(()=>setBusy(false));};
 const icon=(name:FootIconName,accessibilityLabel:string,onPress:()=>void,size=19)=> <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} hitSlop={5} style={{width:34,height:42,alignItems:'center',justifyContent:'center'}}><FootIcon name={name} size={size} color={ink}/></Pressable>;
 const tick=(checked:boolean,onPhoto=false)=><View style={{width:18,height:18,borderRadius:9,borderWidth:1.05,borderColor:checked?accent:onPhoto?'#fff':dark?'#857984':'#C5BEC5',backgroundColor:checked?accent:onPhoto?'rgba(40,26,35,0.13)':'transparent',alignItems:'center',justifyContent:'center'}}>{checked&&<Svg accessible={false} width={12} height={12} viewBox="0 0 12 12" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round"><Path d="m2 6 2.5 2.5L10 3"/></Svg>}</View>;
 const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
 const dateLabel=(key:string)=>key==='earlier'?ft('Earlier'):key===dateKey(new Date())?ft('Today'):key===dateKey(yesterday)?ft('Yesterday'):localDate(key).toLocaleDateString(locale,{month:'short',day:'numeric',...(localDate(key).getFullYear()===new Date().getFullYear()?{}:{year:'numeric' as const})});
 const renderItem=({item}: {item:Row})=>{
  if(item.heading)return <Text style={{...ts,fontSize:13,paddingHorizontal:16,paddingTop:12,paddingBottom:8}}>{ft('Recently visited')}</Text>;
  if(item.day){
   const ids=item.items.map(x=>x.entry.id),checked=ids.every(id=>selection.has(id));
   return <View style={{paddingHorizontal:16,paddingTop:kind==='products'?10:14,paddingBottom:8,flexDirection:'row',alignItems:'center',gap:7}}>
    {managing&&<Pressable accessibilityRole="checkbox" accessibilityLabel={ft('Select {value}',dateLabel(item.day))} accessibilityState={{checked}} onPress={()=>toggle(ids)} hitSlop={8}>{tick(checked)}</Pressable>}
    <Text style={{...ts,fontSize:14}}>{dateLabel(item.day)}</Text>
   </View>;
  }
  if(kind==='products'){
   const withDiscount=item.items.some(row=>priceReduction(row.products[0])>0);
   return <View style={{flexDirection:'row',paddingHorizontal:9,gap:7,paddingBottom:12}}>{item.items.map(row=>{
    const product=row.products[0],checked=selection.has(row.entry.id),discount=priceReduction(product);
    const productLabel=product.title+', '+generalMoney(product.price_minor,product.currency);
    return <View key={row.entry.id} style={{flex:1,minWidth:0}}>
     <View style={{position:'relative'}}>
      <Pressable accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked}:undefined} accessibilityLabel={productLabel} onPress={()=>open(row)}>
       <Cover product={product} marketId={marketId} background={neutral} muted={muted}/>
       {managing&&<View pointerEvents="none" style={{position:'absolute',top:6,right:6}}>{tick(checked,true)}</View>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={ft('Find similar {value}',product.title)} disabled={busy||loading} onPress={()=>onSimilar(product)} hitSlop={5} style={{position:'absolute',right:5,bottom:5,width:26,height:26,borderRadius:6,backgroundColor:'rgba(40,30,37,0.48)',alignItems:'center',justifyContent:'center'}}><FootIcon name="similar" size={19} color="#fff"/></Pressable>
     </View>
     <Pressable accessible={false} onPress={()=>open(row)} style={{paddingHorizontal:3,paddingTop:5,minHeight:withDiscount?35:21}}>
      <Text numberOfLines={1} style={{...ts,fontSize:14,color:accent,fontVariant:['tabular-nums']}}>{generalMoney(product.price_minor,product.currency)}</Text>
      {discount>0&&<Text numberOfLines={1} style={{...ts,fontSize:11,color:accent,marginTop:2}}>{ft('Save {value}%',discount)}</Text>}
     </Pressable>
    </View>;
   })}{Array.from({length:3-item.items.length},(_,i)=><View key={'spacer'+i} style={{flex:1}}/>)}</View>;
  }
  if(kind==='shops'){
   const row=item.items[0],checked=selection.has(row.entry.id),metadata=shopMeta?.owner===ownerId&&shopMeta.market===marketId?shopMeta.rows[row.entry.id]:undefined,initials=row.label.trim().split(/\s+/).slice(0,2).map(word=>word.slice(0,1).toUpperCase()).join('');
   return <View style={{paddingHorizontal:16,paddingTop:8,paddingBottom:20}}>
    <View style={{flexDirection:'row',alignItems:'flex-start',gap:9}}>
     <Pressable accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked}:undefined} accessibilityLabel={row.label} onPress={()=>open(row)} style={{width:46,height:46,alignItems:'center',justifyContent:'center'}}>
      {managing?tick(checked):<View style={{width:44,height:44,borderRadius:22,backgroundColor:soft,alignItems:'center',justifyContent:'center',overflow:'hidden'}}><Text style={{...ts,fontSize:15,color:accent}}>{initials||'W'}</Text>{metadata?.logo_url&&<Image accessible={false} source={{uri:metadata.logo_url}} recyclingKey={row.entry.id} contentFit="cover" style={{position:'absolute',top:0,left:0,width:44,height:44}}/>}</View>}
     </Pressable>
     <View style={{flex:1,minWidth:0}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:42}}>
       <Pressable accessibilityRole="button" accessibilityLabel={ft('Open {value}',row.label)} onPress={()=>open(row)} style={{flex:1,minHeight:38,justifyContent:'center'}}><Text numberOfLines={2} style={{...ts,fontSize:14}}>{row.label}</Text>{metadata&&typeof metadata.followers==='number'&&Number.isFinite(metadata.followers)&&<Text numberOfLines={1} style={{...ts,color:muted,fontSize:11,marginTop:3}}>{ft(metadata.followers===1?'{value} follower':'{value} followers',metadata.followers.toLocaleString(locale))}</Text>}</Pressable>
       {!managing&&<Pressable accessibilityRole="button" accessibilityLabel={ft('Visit {value}',row.label)} onPress={()=>open(row)} hitSlop={5} style={{paddingHorizontal:12,minHeight:29,borderRadius:6,backgroundColor:soft,alignItems:'center',justifyContent:'center'}}><Text style={{...ts,fontSize:12,color:accent}}>{ft('Visit')}</Text></Pressable>}
      </View>
      <View style={{flexDirection:'row',gap:7,marginTop:3}}>{row.products.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.title+', '+generalMoney(p.price_minor,p.currency)} style={{flex:1,minWidth:0}} onPress={()=>managing?toggle([row.entry.id]):onProduct(p)}><Cover product={p} marketId={marketId} background={neutral} muted={muted}/><View pointerEvents="none" style={{position:'absolute',bottom:4,left:4,maxWidth:'93%',backgroundColor:'rgba(37,28,36,0.64)',borderRadius:3,paddingHorizontal:4,paddingVertical:2}}><Text numberOfLines={1} style={{...ts,fontSize:11,color:'#fff',fontVariant:['tabular-nums']}}>{generalMoney(p.price_minor,p.currency)}</Text></View></Pressable>)}{Array.from({length:3-row.products.length},(_,i)=><View key={'empty'+i} style={{flex:1}}/>)}</View>
     </View>
    </View>
   </View>;
  }
  if(kind==='channels')return <View style={{flexDirection:'row',paddingHorizontal:9,paddingVertical:8,gap:3}}>{item.items.map(row=><Pressable key={row.entry.id} testID={'footprints-channel-'+row.entry.id} accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked:selection.has(row.entry.id)}:{disabled:featureLaunching}} disabled={featureLaunching} onPress={()=>open(row)} style={{flex:1,minWidth:0,alignItems:'center',gap:6,minHeight:65}}>
   {footprintFeature(row.entry.id)&&!managing?<FeatureChannelIcon feature={footprintFeature(row.entry.id)!} dark={dark}/>:<View style={{width:36,height:36,borderRadius:18,backgroundColor:soft,alignItems:'center',justifyContent:'center'}}>{managing?tick(selection.has(row.entry.id)):<FootIcon name={isChannel(row.entry.id)?channelIcons[row.entry.id]:'grid'} color={accent} size={20}/>}</View>}
   <Text numberOfLines={2} style={{...ts,fontSize:11,textAlign:'center',color:muted}}>{row.label}</Text>
  </Pressable>)}{Array.from({length:5-item.items.length},(_,i)=><View key={'channel-space'+i} style={{flex:1}}/>)}</View>;
  const row=item.items[0],checked=selection.has(row.entry.id);
  return <Pressable accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked}:undefined} onPress={()=>open(row)} style={{paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:10,minHeight:45,borderBottomWidth:.5,borderColor:line}}>{managing?tick(checked):<FootIcon name="play" color={accent} size={19}/>}<Text style={{...ts,flex:1,fontSize:13}} numberOfLines={2}>{row.label}</Text>{!managing&&<FootIcon name="next" color={muted} size={16}/>}</Pressable>;
 };
 const start=monthStart(month),offset=start.getDay(),today=dateKey(new Date());
 const hasDateFilter=kind==='products'||kind==='shops',total=history.length;
 const filterVisible=hasDateFilter||managing;
 const datesButtonLabel=day?dateLabel(day):ft('Browsing dates');
 const tabs=FOOTPRINT_KINDS.map((tab,i)=><Pressable key={tab} testID={'footprints-tab-'+tab} accessibilityRole="tab" accessibilityState={{selected:kind===tab}} onPress={()=>switchTab(tab)} style={{flex:1,minHeight:38,minWidth:fontScale>1.15?66:0,alignItems:'center',justifyContent:'center',paddingHorizontal:2}}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.78} style={{...ts,fontSize:14,color:kind===tab?accent:muted}}>{tabNames[locale]?.[i]??tabNames.en[i]}</Text></Pressable>);
 const canDelete=selected.length>0&&!busy&&!loading,canSave=!!onSave&&canDelete;
 const closeCalendar=()=>setCalendar(false);
 const skeleton=<View accessibilityLabel={ft('Loading footprints')} style={{paddingTop:10,paddingHorizontal:9,gap:13}}>{Array.from({length:kind==='products'?3:kind==='shops'?3:2},(_,i)=><View key={i} style={{gap:5}}>{kind==='shops'&&<View style={{flexDirection:'row',alignItems:'center',gap:9}}><View style={{width:44,height:44,borderRadius:22,backgroundColor:neutral}}/><View style={{width:105,height:13,borderRadius:3,backgroundColor:neutral}}/></View>}<View style={{flexDirection:'row',gap:7,paddingLeft:kind==='shops'?55:0}}>{Array.from({length:kind==='products'||kind==='shops'?3:kind==='channels'?5:2},(_,j)=><View key={j} style={{flex:1,gap:5}}><View style={{aspectRatio:kind==='live'||kind==='articles'||kind==='videos'?0.75:1,backgroundColor:neutral,borderRadius:6}}/>{kind==='products'&&<View style={{width:44,height:10,borderRadius:3,backgroundColor:neutral}}/>}</View>)}</View></View>)}</View>;
 return <View style={{flex:1,backgroundColor:bg,paddingBottom:insets.bottom}}>
  <View testID="footprints-header" style={{height:100,paddingTop:insets.top,paddingBottom:Math.max(0,Math.min(8,100-insets.top-42)),justifyContent:'flex-end',backgroundColor:bg}}>
   <View style={{height:42,flexDirection:'row',alignItems:'center',paddingHorizontal:9,gap:1}}>
    {icon('back',ft('Back'),()=>{if(!closeLayer()){pendingFeature.current=null;featureGate.close();goodiesGate.close();onBack();}},19)}
    <Text accessibilityRole="header" numberOfLines={1} style={{...ts,flex:1,fontSize:16,letterSpacing:-.2}}>{ft('Footprints')}{total>0&&<Text style={{...ts,fontSize:13}}> ({total})</Text>}</Text>
    {icon('search',ft('Search history'),()=>{setSearching(s=>!s);setQuery('');setCalendar(false);},19)}
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setManaging(m=>!m);setSelected([]);setCalendar(false);}} hitSlop={4} style={{height:42,paddingHorizontal:6,justifyContent:'center'}}><Text style={{...ts,fontSize:13}}>{managing?ft('Done'):ft('Manage')}</Text></Pressable>
    {icon('more',ft('More actions'),()=>{setMenu(true);setCalendar(false);},18)}
   </View>
  </View>
  {fontScale>1.15||width<330?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={{paddingHorizontal:10}}>{tabs}</ScrollView>:<View style={{flexDirection:'row',paddingHorizontal:12}}>{tabs}</View>}
  {searching&&<View style={{flexDirection:'row',alignItems:'center',backgroundColor:neutral,marginHorizontal:16,marginTop:3,marginBottom:6,borderRadius:7,paddingHorizontal:9,minHeight:36}}><FootIcon name="search" color={muted} size={16}/><TextInput autoFocus value={query} onChangeText={setQuery} placeholder={ft('Search footprints')} placeholderTextColor={muted} style={{...ts,flex:1,minHeight:36,paddingHorizontal:8,fontSize:13}}/>{icon('close',ft('Clear search'),()=>setQuery(''),16)}</View>}
  {filterVisible&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingTop:5,paddingBottom:5,minHeight:44}}>
   {hasDateFilter?<Pressable testID="footprints-date-filter" accessibilityRole="button" accessibilityLabel={ft('Filter by date')} accessibilityState={{expanded:calendar}} onPress={()=>{setCalendar(s=>!s);setMenu(false);}} hitSlop={4} style={{backgroundColor:calendar||day?soft:neutral,minHeight:34,borderRadius:6,paddingHorizontal:10,flexDirection:'row',alignItems:'center',gap:5}}><Text style={{...ts,fontSize:12,color:calendar||day?accent:ink}}>{datesButtonLabel}</Text><FootIcon name={calendar?'up':'down'} color={calendar||day?accent:muted} size={13}/></Pressable>:<View/>}
   {managing?<Pressable accessibilityRole="button" disabled={busy||loading||!history.some(x=>x.kind===kind)} onPress={()=>deleteSelected()} hitSlop={6} style={{paddingVertical:8}}><Text style={{...label,color:history.some(x=>x.kind===kind)&&!loading&&!busy?muted:line}}>{ft('Clear history')}</Text></Pressable>:day?<Pressable accessibilityRole="button" accessibilityLabel={ft('Show all dates')} onPress={()=>setDay(undefined)} hitSlop={6} style={{paddingVertical:8}}><Text style={{...label,color:muted}}>{ft('All dates')}</Text></Pressable>:null}
  </View>}
  {channelActive&&channelRegistry.status==='loading'&&<ActivityIndicator accessibilityLabel={ft('Loading channels')} color={accent} size="small" style={{paddingVertical:5}}/>}
  {channelActive&&channelRegistry.status==='error'&&<View style={{paddingHorizontal:16,paddingVertical:6,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{...label,flex:1,color:muted}}>{directoryCopy(locale).unavailable}</Text><Pressable accessibilityRole="button" onPress={channelRegistry.retry}><Text style={{...label,color:accent}}>{directoryCopy(locale).retry}</Text></Pressable></View>}
  {channelActive&&featureLaunching&&<ActivityIndicator accessibilityLabel={ft('Opening channel')} color={accent} size="small" style={{paddingVertical:5}}/>}
  {error&&<View style={{paddingHorizontal:16,paddingVertical:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:soft}}><Text style={{...label,flex:1}}>{ft('Could not refresh footprints.')}</Text><Pressable accessibilityRole="button" onPress={retry} hitSlop={6}><Text style={{...label,color:accent}}>{ft('Retry')}</Text></Pressable></View>}
  <View style={{flex:1}}>
   <FlatList key={kind} ref={list} onContentSizeChange={(_w,h)=>{listHeight.current=h;if(restoreScroll.current>0&&rows.length)list.current?.scrollToOffset({offset:restoreScroll.current,animated:false});}} onScrollBeginDrag={()=>{restoreScroll.current=0;}} onScrollEndDrag={event=>{void storeContinuity(scrollKey,Math.max(0,event.nativeEvent.contentOffset.y)).catch(()=>{});}} onMomentumScrollEnd={event=>{void storeContinuity(scrollKey,Math.max(0,event.nativeEvent.contentOffset.y)).catch(()=>{});}} data={rows} keyExtractor={item=>item.key} renderItem={renderItem} contentContainerStyle={{flexGrow:1,paddingBottom:10}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshing={loading&&!!entries[kind]&&kind!=='shops'} onRefresh={retry} initialNumToRender={8} windowSize={7} ListFooterComponent={loading&&rows.length>0?<ActivityIndicator style={{padding:12}} size="small" color={accent}/>:null} ListEmptyComponent={loading?skeleton:<View style={{alignItems:'center',paddingHorizontal:28,paddingTop:Math.max(70,Math.min(130,width*.3)),gap:9}}><View style={{width:43,height:43,borderRadius:22,backgroundColor:soft,alignItems:'center',justifyContent:'center'}}><FootIcon name="history" size={23} color={accent}/></View><Text style={{...ts,fontSize:13,color:muted,textAlign:'center'}}>{error?ft('History could not load'):query||day?ft('No matching footprints'):kind==='articles'||kind==='videos'?ft('No media history is available yet'):ft('No footprints yet')}</Text>{!error&&!query&&!day&&(kind==='articles'||kind==='videos')&&<Text style={{...label,color:muted,textAlign:'center'}}>{ft('Opened shopping guides and Moment videos appear here when available.')}</Text>}</View>}/>
   {calendar&&<View testID="footprints-calendar-overlay" style={{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:4}}>
    <Pressable accessibilityRole="button" accessibilityLabel={ft('Close calendar')} onPress={closeCalendar} style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(30,20,25,0.28)'}}/>
    <View accessibilityViewIsModal style={{backgroundColor:bg,borderBottomLeftRadius:12,borderBottomRightRadius:12,paddingHorizontal:12,paddingTop:3,paddingBottom:9}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minHeight:33}}>{icon('previous',ft('Previous month'),()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()-1,1)),15)}<Text style={{...ts,fontSize:14}}>{month.toLocaleDateString(locale,{month:'long',year:'numeric'})}</Text>{icon('next',ft('Next month'),()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()+1,1)),15)}</View>
     <View style={{flexDirection:'row',flexWrap:'wrap'}}>
      {Array.from({length:7},(_,i)=><Text key={'weekday'+i} style={{...label,color:muted,width:'14.2857%',textAlign:'center',paddingVertical:7}}>{new Date(2024,0,7+i).toLocaleDateString(locale,{weekday:'short'})}</Text>)}
      {Array.from({length:42},(_,i)=>{const date=new Date(month.getFullYear(),month.getMonth(),i-offset+1),key=dateKey(date),sameMonth=date.getMonth()===month.getMonth(),checked=day===key;return <Pressable key={key} accessibilityRole="button" accessibilityLabel={date.toLocaleDateString(locale,{year:'numeric',month:'long',day:'numeric'})} accessibilityState={{selected:checked}} onPress={()=>{setDay(key);setMonth(monthStart(date));closeCalendar();}} style={{width:'14.2857%',height:37,alignItems:'center',justifyContent:'center'}}><View style={{width:27,height:27,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:checked?accent:key===today?soft:'transparent'}}><Text style={{...ts,fontSize:13,color:checked?'#fff':key===today?accent:sameMonth?ink:muted,opacity:!sameMonth&&!checked?0.65:1}}>{date.getDate()}</Text></View><View style={{width:3,height:3,borderRadius:2,backgroundColor:dates.has(key)?accent:'transparent'}}/></Pressable>})}
     </View>
     {day&&<Pressable accessibilityRole="button" onPress={()=>{setDay(undefined);closeCalendar();}} style={{alignSelf:'center',paddingHorizontal:12,paddingVertical:8}}><Text style={{...label,color:accent}}>{ft('All dates')}</Text></Pressable>}
    </View>
   </View>}
  </View>
  {managing&&<View style={{paddingHorizontal:16,paddingTop:10,paddingBottom:9,backgroundColor:bg,flexDirection:'row',alignItems:'center',gap:9,borderTopWidth:.5,borderColor:line}}>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:all,disabled:!visibleIds.length||busy||loading}} disabled={!visibleIds.length||busy||loading} onPress={()=>toggle(visibleIds)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:6,minHeight:41}}>{tick(all)}<Text style={{...label,color:muted}}>{ft('All')}{selected.length?' ('+selected.length+')':''}</Text></Pressable>
   {kind==='products'&&onSave&&<Pressable accessibilityRole="button" disabled={!canSave} onPress={save} style={{flex:1,minHeight:40,borderRadius:7,backgroundColor:neutral,alignItems:'center',justifyContent:'center',opacity:canSave?1:.6}}><Text style={{...ts,fontSize:13}}>{ft('Save')}</Text></Pressable>}
   <Pressable accessibilityRole="button" disabled={!canDelete} onPress={()=>deleteSelected(selected)} style={{flex:1,minHeight:40,borderRadius:7,backgroundColor:soft,alignItems:'center',justifyContent:'center',opacity:canDelete?1:.65}}><Text style={{...ts,fontSize:13,color:accent}}>{ft('Delete')}</Text></Pressable>
  </View>}
  {openedGuide&&<View style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:bg,zIndex:9}}><View style={{height:100,paddingBottom:5,flexDirection:'row',alignItems:'flex-end',borderBottomWidth:.5,borderColor:line}}>{icon('back',ft('Back to Footprints'),()=>setOpenedGuide(undefined))}<Text style={{...ts,fontSize:16,height:42,textAlignVertical:'center',paddingTop:10,flex:1}} numberOfLines={1}>{openedGuide}</Text></View><ScrollView contentContainerStyle={{padding:16}}><Text style={{...ts,fontSize:14,lineHeight:22}}>{guideShareText(guideCopy,openedGuide)}</Text></ScrollView></View>}
  {playing&&<MomentVideoModal momentId={playing.id} uri={playing.uri} caption={playing.caption} signature={playing.signature} close={()=>{setPlaying(undefined);retry();}}/>}
  {menu&&<GeneralSignatureMenu testPrefix="footprints" close={()=>setMenu(false)} onAction={action=>{setMenu(false);onQuickAction(action);}}/>}
 </View>;
}
