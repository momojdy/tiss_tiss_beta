import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {rememberLiveFootprint} from '../../../lib/searchFootprint';
import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Alert,Animated,AppState,FlatList,Linking,Platform,Pressable,RefreshControl,ScrollView,Text,TextInput,View,type NativeScrollEvent,type NativeSyntheticEvent,type ViewToken} from 'react-native';
import {HomePullSurface,useHomePullMotion} from '../../../lib/HomePullSurface';
import {retainDiscoveryOrder} from '../../../lib/discoveryRefreshOrder';
import {newDiscoverySeed} from '../../../lib/personalizedDiscovery';
import {useDiscoveryReturn} from './useDiscoveryReturn';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import WalletPoints from '../../../components/wallet/WalletPoints';
import {generalMoney,generalOperationId,readGeneralVouchers,type GeneralCurrency,type GeneralVoucher,type GeneralProduct} from '../../../lib/generalCommerce';
import {notifyGeneralPreferencesChanged} from '../../../lib/generalShoppingPreferences';
import {actOnFavsComment,addFavsComment,engageFavs,favsCommentPresentation,favsDisplayProducts,favsPostPresentation,isFavsStreamUrl,readFavs,readFavsAssets,readFavsComments,recordFavsViews,reportFavs,watchFavsStream,withdrawFavs,type FavsAssets,type FavsComment,type FavsPage,type FavsPost} from '../../../lib/generalFavs';
import {asShoppingProduct} from './GeneralProductPresentation';
import type {GeneralRequest} from './GeneralShopping';
import {GeneralMyPublications,GeneralPublicationComposer,GeneralPublicationModeration} from './GeneralFollowingPublication';
import {colors as baseColors,PreviewEmpty} from './discovery/PreviewPrimitives';
import {FollowingIcon,PreviewFollowingPost} from './discovery/PreviewFollowingPost';
import {PreviewFollowingShopAvatar} from './discovery/PreviewFollowingShopAvatar';
import {GeneralFollowingGradientShopAvatar} from './GeneralFollowingGradientShopAvatar';
import {generalFollowingShopMedia} from '../../../lib/generalFavsShopMedia';
import {FollowingPanel,PreviewFollowingActionsSheet,PreviewFollowingCategories,PreviewFollowingComments} from './discovery/PreviewFollowingActionsSheet';
import {followingFeedStyles,type PreviewFollowingHandle} from './discovery/PreviewFollowingFeed';
import {FOLLOWING_FILTERS,initialFollowingScroll,stepFollowingScroll,type FollowingFilter,type FollowingFeedback} from './discovery/previewFollowingModel';
import {formatShoppingPrice,type PreviewProduct} from './discovery/previewTypes';

type Props={marketId?:string;ownerId?:string|null;offline:boolean;active:boolean;revision:number;onDepthChange:(value:boolean)=>void;onRequest:(request:GeneralRequest)=>void;onExplore:()=>void;onChooseMarket:()=>void};
type Overlay={kind:'actions'|'comments'|'offers';postId:string}|{kind:'report';postId:string;targetId:string;targetKind:'post'|'comment'}|{kind:'categories'|'rewards'|'options'|'compose'|'myPosts'|'moderation'};
type Status='loading'|'ready'|'error';
const emptyPage:FavsPage={posts:[],shops:[],categories:[],moderator:false};
const emptyAssets:FavsAssets={products:{},photos:{}};
const unique=<T extends {id:string},>(rows:readonly T[])=>[...new Map(rows.map(row=>[row.id,row])).values()];

export const GeneralFollowingFeed=forwardRef<PreviewFollowingHandle,Props>(function GeneralFollowingFeed({marketId,ownerId,offline,active,revision,onDepthChange,onRequest,onExplore,onChooseMarket},ref){
 const {styles:s,colors}=useCommerceTheme(followingFeedStyles,baseColors);
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 const [filter,setFilter]=useState<FollowingFilter>('all'),[category,setCategory]=useState('All'),[sellerFilter,setSellerFilter]=useState<string>();
 const [snapshot,setSnapshot]=useState<FavsPage>(emptyPage),[assets,setAssets]=useState<FavsAssets>(emptyAssets),[status,setStatus]=useState<Status>('loading');
 const [refreshing,setRefreshing]=useState(false),[more,setMore]=useState(false),[paging,setPaging]=useState(false),[reducedMotion,setReducedMotion]=useState(false);
 const [overlay,setOverlay]=useState<Overlay|null>(null),[notice,setNotice]=useState(''),[filterVisible,setFilterVisible]=useState(true),[filterHeight,setFilterHeight]=useState(43);
 const [comments,setComments]=useState<FavsComment[]|null>(null),[commentMore,setCommentMore]=useState(false),[commentError,setCommentError]=useState(false),[mutating,setMutating]=useState(false);
 const [reason,setReason]=useState('');
 const body=useRef<FlatList<FavsPost>>(null),shopRail=useRef<ScrollView>(null),filterRail=useRef<ScrollView>(null);
 const scroll=useRef(initialFollowingScroll),railY=useRef(86),heightRef=useRef(43),offset=useRef(0);
 const filterPosition=useRef(new Animated.Value(86)).current;
 const loadedFilter=useRef(''),loadedRevision=useRef(revision);
 const readAbort=useRef<AbortController|null>(null),pageCache=useRef(new Map<string,{page:FavsPage;assets:FavsAssets;time:number;more:boolean}>());
 const explicitRefresh=useRef(false),previousPage=useRef(emptyPage),discoverySession=useRef(newDiscoverySeed());
 const pullMotion=useHomePullMotion(),reportPullOffset=useRef<((y:number)=>void)|null>(null);
 useLayoutEffect(()=>{previousPage.current=snapshot;},[snapshot]);
 const generation=useRef(0),loading=useRef(false),nextOffset=useRef(0),alive=useRef(true),actionPending=useRef(false),commentSequence=useRef(0),commentOperationKey=useRef('');
 const noticeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const viewed=useRef(new Set<string>()),viewContext=useRef({active,offline,marketId,ownerId});
 viewContext.current={active,offline,marketId,ownerId};
 const canRead=!!marketId&&!!ownerId&&!offline;
 const load=async(reset:boolean,refresh=false,retain=false,silent=false,manual=false)=>{
  if(!marketId||!ownerId||offline||(!reset&&loading.current))return;
  if(reset)readAbort.current?.abort();
  const controller=new AbortController();readAbort.current=controller;
  const ticket=reset?++generation.current:generation.current;
  if(reset)explicitRefresh.current=manual;
  const previous=previousPage.current;
  const discovery=filter==='all'&&category==='All'&&!sellerFilter;
  const seed=discovery?(reset&&(manual||!retain)?newDiscoverySeed():discoverySession.current):undefined;
  const start=reset?0:nextOffset.current,target=retain?Math.max(20,nextOffset.current):20;
  const key=JSON.stringify([marketId,ownerId,filter,category,sellerFilter]);
  const current=()=>alive.current&&ticket===generation.current&&!controller.signal.aborted;
  loading.current=true;
  if(reset){if(refresh){if(!silent)setRefreshing(true);}else setStatus('loading');}else {setPaging(true);setMore(false);}
  let firstCommitted=false;
  try{
   let page=await readFavs(marketId,filter,category,sellerFilter,start,controller.signal,seed);
   let lastPageSize=page.posts.length;
   if(!current())return;
   if(reset&&retain&&lastPageSize===20){
    const offsets=Array.from({length:Math.max(0,Math.ceil(target/20)-1)},(_,i)=>(i+1)*20);
    for(let at=0;at<offsets.length&&lastPageSize===20;at+=3){
     const extras=await Promise.all(offsets.slice(at,at+3).map(index=>readFavs(marketId,filter,category,sellerFilter,index,controller.signal,seed)));
     if(!current())return;
     for(const extra of extras){if(lastPageSize!==20)break;lastPageSize=extra.posts.length;page={...page,posts:unique([...page.posts,...extra.posts])};}
    }
   }
   const first={...page,posts:page.posts.slice(0,4),shops:page.shops.slice(0,8)};
   const head=await readFavsAssets(marketId,manual?page:first,ownerId,controller.signal);
   if(!current())return;
   if(!refresh){
    if(reset&&seed)discoverySession.current=seed;
    nextOffset.current=start+first.posts.length;
    setSnapshot(previous=>reset?first:{...previous,posts:unique([...previous.posts,...first.posts])});
    setAssets(previous=>reset?head:{products:{...previous.products,...head.products},photos:{...previous.photos,...head.photos}});
    setStatus('ready');firstCommitted=true;
   }
   // Render the first visible cards and rail before signing the remaining page.
   const rest={...page,posts:page.posts.slice(4),shops:page.shops.slice(8)};
   const tail=manual?emptyAssets:await readFavsAssets(marketId,rest,ownerId,controller.signal);
   if(!current())return;
   const data={products:{...head.products,...tail.products},photos:{...head.photos,...tail.photos}};
   // A new seeded discovery snapshot comes from the server; only a short,
   // silent refresh retains existing order, and explicit filters remain unchanged.
   const visible=(post:FavsPost)=>post.product_ids.some(id=>!!data.products[id]&&!!data.photos[id]?.some(photo=>!!photo.url));
   if(reset&&refresh&&discovery){
    const ordered=retain&&!manual?retainDiscoveryOrder(page.posts,previous.posts):page.posts;
    page={...page,posts:ordered};
   }
   if(manual&&page.posts.filter(visible)[0]?.id===previous.posts.filter(visible)[0]?.id)toast('You’re up to date.');
   if(reset&&seed)discoverySession.current=seed;
   nextOffset.current=start+page.posts.length;
   setSnapshot(previous=>reset?page:{...previous,posts:unique([...previous.posts,...page.posts])});
   setAssets(previous=>reset?data:{products:{...previous.products,...data.products},photos:{...previous.photos,...data.photos}});
   setStatus('ready');setMore(lastPageSize===20);
   if(reset){pageCache.current.set(key,{page,assets:data,time:Date.now(),more:lastPageSize===20});if(pageCache.current.size>10)pageCache.current.delete(pageCache.current.keys().next().value!);}
  }catch{
   if(current()){
    if(!reset||firstCommitted)setMore(true);
    else if(!refresh||status!=='ready')setStatus('error');
    if(!silent)toast('Could not load updates. Try again.');
   }
  }finally{if(current()){loading.current=false;explicitRefresh.current=false;setRefreshing(false);setPaging(false);}}
 };
 const latestLoad=useRef(load);
 useEffect(()=>{latestLoad.current=load;});
 useEffect(()=>{
  alive.current=true;let mounted=true;
  AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(mounted)setReducedMotion(value);}).catch(()=>undefined);
  const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);
  return()=>{mounted=false;alive.current=false;generation.current++;readAbort.current?.abort();commentSequence.current++;subscription.remove();clearTimeout(noticeTimer.current);};
 },[]);
 useEffect(()=>{
  if(!active||!canRead){generation.current++;readAbort.current?.abort();loading.current=false;explicitRefresh.current=false;setOverlay(null);setNotice('');setRefreshing(false);setPaging(false);if(!canRead){pageCache.current.clear();discoverySession.current=newDiscoverySeed();loadedFilter.current='';setSnapshot(emptyPage);setAssets(emptyAssets);setStatus('loading');}return;}
  onDepthChange(scroll.current.deep);
  const filterKey=JSON.stringify([marketId,ownerId,filter,category,sellerFilter]);
  const sameFilter=loadedFilter.current===filterKey;loadedFilter.current=filterKey;
  const cached=pageCache.current.get(filterKey);
  const revisionChanged=loadedRevision.current!==revision;loadedRevision.current=revision;
  if(revisionChanged)pageCache.current.clear();
  const usable=!revisionChanged&&cached&&Date.now()-cached.time<30000;
  if(usable){if(!sameFilter||status!=='ready'){setSnapshot(cached.page);setAssets(cached.assets);setStatus('ready');nextOffset.current=cached.page.posts.length;setMore(cached.more);}return;}
  const retainCurrent=sameFilter&&status==='ready';
  if(!sameFilter){setSnapshot(emptyPage);setAssets(emptyAssets);setMore(false);nextOffset.current=0;}
  void load(true,retainCurrent,retainCurrent,retainCurrent);
  // Every filter/market/activity change invalidates in-flight responses.
 },[active,marketId,ownerId,offline,filter,category,sellerFilter,revision]);
 useDiscoveryReturn(active&&canRead&&filter==='all'&&category==='All'&&!sellerFilter,()=>{if(!actionPending.current)void load(true,true,false,true);});
 useEffect(()=>{const subscription=AppState.addEventListener('change',state=>{if(state==='active'&&active&&canRead&&!loading.current&&!actionPending.current&&status==='ready')void load(true,true,true,true);});return()=>subscription.remove();},[active,canRead,marketId,ownerId,filter,category,sellerFilter,status]);
 useEffect(()=>{if(!active||!canRead||!snapshot.posts.some(post=>post.live_url))return;const timer=setInterval(()=>{if(!loading.current&&!actionPending.current)void load(true,true,true,true);},60000);return()=>clearInterval(timer);},[active,canRead,snapshot.posts,filter,category,sellerFilter]);
 const position=(y:number)=>{
  if(!active||!Number.isFinite(y))return;
  offset.current=y;reportPullOffset.current?.(y);const previous=scroll.current,next=stepFollowingScroll(previous,y,railY.current,heightRef.current);scroll.current=next;
  if(previous.filterY!==next.filterY)filterPosition.setValue(next.filterY);
  if(previous.filterVisible!==next.filterVisible)setFilterVisible(next.filterVisible);
  if(previous.deep!==next.deep)onDepthChange(next.deep);
 };
 const resetRails=()=>{shopRail.current?.scrollTo({x:0,animated:false});filterRail.current?.scrollTo({x:0,animated:false});};
 const returnToTop=()=>{resetRails();body.current?.scrollToOffset({offset:0,animated:!reducedMotion});if(reducedMotion)position(0);};
 useImperativeHandle(ref,()=>({returnToTop}));
 function toast(message:string){if(!alive.current)return;clearTimeout(noticeTimer.current);setNotice(message);noticeTimer.current=setTimeout(()=>setNotice(''),1750);}
 const close=()=>{commentSequence.current++;setOverlay(null);};
 const mutate=async(fn:()=>Promise<void>,failure='Could not save this change. Try again.')=>{
  if(!canRead||actionPending.current)return false;
  const interrupted=loading.current;
  actionPending.current=true;pageCache.current.clear();readAbort.current?.abort();generation.current++;loading.current=false;explicitRefresh.current=false;setPaging(false);setRefreshing(false);setMutating(true);
  try{await fn();return true;}catch{toast(failure);return false;}finally{actionPending.current=false;if(alive.current){setMutating(false);const scope=viewContext.current;if(interrupted&&!loading.current&&scope.active&&!scope.offline&&scope.marketId===marketId&&scope.ownerId===ownerId)void latestLoad.current(true,true,true,true);}}
 };
 const cards=useMemo(()=>Object.fromEntries(Object.values(assets.products).map(product=>[product.id,asShoppingProduct(product,assets.photos[product.id]??[])])),[assets]);
 const shops=useMemo(()=>snapshot.shops.flatMap(shop=>{
  const card=cards[shop.product_id];return card?[{...card,sellerName:shop.name}]:[];
 }),[snapshot.shops,cards]);
 const posts=useMemo(()=>snapshot.posts.filter(post=>post.product_ids.some(id=>cards[id]?.images.length)),[snapshot.posts,cards]);
 const overlayPost=overlay&&'postId' in overlay?snapshot.posts.find(row=>row.id===overlay.postId):undefined;
 const productsFor=(post:FavsPost)=>favsDisplayProducts(post).flatMap(id=>cards[id]?.images.length?[cards[id]]:[]);
 const openProduct=(id:string)=>{const product=assets.products[id];if(product)onRequest({kind:'product',product});else toast('This product is unavailable.');};
 const goShop=(id:string)=>{
  const representative=snapshot.shops.find(row=>row.business_id===id)?.product_id??snapshot.posts.find(row=>row.business_id===id)?.product_ids[0];
  const product=representative?assets.products[representative]:undefined;
  if(!product||!marketId){toast('This shop is unavailable.');return;}
  onRequest({kind:'shopCatalogue',product});
 };
 const toggleLike=(post:FavsPost)=>void mutate(async()=>{
  await engageFavs(marketId!,post.id,'like',!post.liked);
  if(alive.current)setSnapshot(previous=>({...previous,posts:previous.posts.map(row=>row.id===post.id?{...row,liked:!post.liked,likes:Math.max(0,row.likes+(post.liked?-1:1))}:row)}));
  void latestLoad.current(true,true,true,true);
 });
 const toggleFollow=(post:FavsPost)=>void mutate(async()=>{
  await engageFavs(marketId!,post.id,'follow',!post.following);
  if(post.kind==='merchant')notifyGeneralPreferencesChanged(ownerId!,marketId!);
  if(!alive.current)return;
  setSnapshot(previous=>({...previous,posts:previous.posts.map(row=>row.author_key===post.author_key?{...row,following:!post.following,special:post.following?false:row.special}:row)}));
  close();toast(post.following?'Unfollowed':'Thanks for following');
  void latestLoad.current(true,true,true,true);
 });
 const special=(post:FavsPost)=>void mutate(async()=>{await engageFavs(marketId!,post.id,'special',!post.special);close();toast(post.special?'Special follow removed':'Special follow set');void latestLoad.current(true,true,true,true);});
 const feedback=(post:FavsPost,why:FollowingFeedback)=>void mutate(async()=>{await engageFavs(marketId!,post.id,why);close();toast('We’ll show fewer updates like this');void latestLoad.current(true,true,true,true);});
 const chooseFilter=(id:FollowingFilter)=>{
  if(id==='category'){setOverlay({kind:'categories'});return;}
  setFilter(id);setSellerFilter(undefined);body.current?.scrollToOffset({offset:0,animated:false});position(0);
 };
 const refresh=():boolean=>{if(!active||!canRead||explicitRefresh.current||actionPending.current)return false;explicitRefresh.current=true;void load(true,true,false,false,true);return true;};
 const resetFeed=()=>{setFilter('all');setCategory('All');setSellerFilter(undefined);returnToTop();if(filter==='all'&&category==='All'&&!sellerFilter)refresh();};
 const readComments=async(id:string,append=false)=>{
  if(!marketId)return;
  const ticket=++commentSequence.current;setCommentError(false);if(!append)setComments(null);
  try{const rows=await readFavsComments(marketId,id,append?comments?.length??0:0);if(ticket!==commentSequence.current||!alive.current)return;
   setComments(previous=>append?unique([...(previous??[]),...rows]):rows);setCommentMore(rows.length===50);
  }catch{if(ticket===commentSequence.current&&alive.current)setCommentError(true);}
 };
 const openComments=(id:string)=>{setOverlay({kind:'comments',postId:id});setCommentMore(false);void readComments(id);};
 const addComment=async(post:FavsPost,text:string,parent?:string)=>{
  const key=post.id+'|'+text.trim()+'|'+(parent??'');
  if(commentOperationKey.current!==key){commentOperationKey.current=key;commentOperation.current=generalOperationId();}
  return mutate(async()=>{
   await addFavsComment(marketId!,post.id,commentOperation.current,text,parent);
   const rows=await readFavsComments(marketId!,post.id,Math.max(0,(comments?.length??0)-10));
   if(!alive.current)return;commentOperationKey.current='';setComments(previous=>unique([...(previous??[]),...rows]));
   setSnapshot(previous=>({...previous,posts:previous.posts.map(row=>row.id===post.id?{...row,comments:row.comments+1,latest_comment:{author:'You',body:text.trim()}}:row)}));
   setCommentMore(rows.length===50);
  },'Could not send your comment. Try again.');
 };
 const commentOperation=useRef(generalOperationId());
 const likeComment=(post:FavsPost,id:string)=>void mutate(async()=>{
  const row=comments?.find(value=>value.id===id);if(!row)return;
  await actOnFavsComment(marketId!,post.id,id,'like',!row.liked);
  if(alive.current)setComments(previous=>previous?.map(value=>value.id===id?{...value,liked:!row.liked}:value)??[]);
 });
 const deleteComment=(post:FavsPost,id:string)=>Alert.alert('Delete comment?','Your comment will be removed.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void mutate(async()=>{
  await actOnFavsComment(marketId!,post.id,id,'delete');
  if(alive.current){setComments(previous=>previous?.filter(row=>row.id!==id)??[]);setSnapshot(previous=>({...previous,posts:previous.posts.map(row=>row.id===post.id?{...row,comments:Math.max(0,row.comments-1),latest_comment:undefined}:row)}));}
 })}]);
 const openReport=(postId:string,targetId:string,targetKind:'post'|'comment')=>{setReason('');setOverlay({kind:'report',postId,targetId,targetKind});};
 const submitReport=()=>{if(overlay?.kind!=='report'||reason.trim().length<3)return;const target=overlay;void mutate(async()=>{await reportFavs(marketId!,target.postId,target.targetId,target.targetKind,reason.trim());close();toast('Report submitted');});};
 const withdraw=(post:FavsPost)=>Alert.alert('Withdraw publication?','It will no longer appear in the feed.',[{text:'Cancel',style:'cancel'},{text:'Withdraw',style:'destructive',onPress:()=>void mutate(async()=>{await withdrawFavs(marketId!,post.id);close();void load(true,true);})}]);
 const viewsCallback=useRef(({viewableItems}:{viewableItems:ViewToken[]})=>{
  const context=viewContext.current;if(!context.marketId||!context.active||context.offline)return;
  const ids=viewableItems.filter(token=>token.isViewable).map(token=>(token.item as FavsPost).id).filter(id=>!viewed.current.has(id)).slice(0,30);
  if(ids.length){ids.forEach(id=>viewed.current.add(id));void recordFavsViews(context.marketId,ids).catch(()=>ids.forEach(id=>viewed.current.delete(id)));}
 }).current;
 const viewabilityConfig=useRef({itemVisiblePercentThreshold:60,minimumViewTime:1000}).current;
 const selectedLabel=sellerFilter?snapshot.shops.find(shop=>shop.business_id===sellerFilter)?.name:undefined;
 const emptyText=offline?['You’re offline','Reconnect to see updates.']:!ownerId?['Sign in to see updates','Sign in to follow shops and save products.']:!marketId?['Choose a shopping country','Choose a market to see available publications.']:status==='error'?['Couldn’t load updates','Try again without losing your follows.']:['No updates here','Try another filter or follow a shop to see its updates.'];
 const offerLabel=(post:FavsPost,items:readonly PreviewProduct[])=>{
  if(!post.offer)return undefined;
  for(const item of items){if(!post.product_ids.includes(item.id))continue;const product=assets.products[item.id];if(!product)continue;
   const discount=Math.max(0,(product.compare_at_minor??product.price_minor)-product.price_minor,...product.skus.map(sku=>(sku.regular_price_minor??sku.price_minor)-sku.price_minor));
   if(discount>0)return 'Save up to '+formatShoppingPrice(item,discount/100);
  }
  return post.voucher_offer?'Shop vouchers available':undefined;
 };
 const railShop=(shop:PreviewProduct)=>{
  const data=snapshot.shops.find(row=>row.business_id===shop.sellerId);
  const media=generalFollowingShopMedia(data),identity={name:shop.sellerName,uri:data?.logo_url};
  return <Pressable key={shop.sellerId} testID={'following-rail-shop-'+shop.sellerId} accessibilityRole="button" accessibilityLabel={'Open '+shop.sellerName+' products'} onPress={()=>goShop(shop.sellerId)} style={s.railItem}>
   <View style={s.avatarWrap}>{media==='both'?<GeneralFollowingGradientShopAvatar shop={shop} identity={identity}/>:<PreviewFollowingShopAvatar shop={shop} media={media} identity={identity}/>}{data&&(data.live||data.new_count>0)?<View style={[s.badge,data.live&&s.liveBadge]}><Text numberOfLines={1} style={s.badgeText}>{data.live?t('Live'):t('{count} new',{count:data.new_count})}</Text></View>:null}</View>
   <Text numberOfLines={1} style={s.railLabel}>{shop.sellerName}</Text>
  </Pressable>;
 };
 const guarded=(action:()=>void)=>{if(canRead)action();else if(!marketId)onChooseMarket();else toast(offline?'Reconnect to continue.':'Sign in to continue.');};
 const sheetAction=(label:string,action:()=>void)=><Pressable accessibilityRole="button" onPress={action} style={s.state}><Text style={s.filterText}>{label}</Text></Pressable>;
 const list=<FlatList ref={body} style={s.list} testID="following-vertical-feed" data={status==='ready'&&canRead?posts:[]}
   keyExtractor={post=>post.id} initialNumToRender={2} maxToRenderPerBatch={4} windowSize={5} removeClippedSubviews={false} updateCellsBatchingPeriod={50}
   directionalLockEnabled nestedScrollEnabled showsVerticalScrollIndicator={false} bounces={Platform.OS==='web'} overScrollMode={Platform.OS==='web'?'auto':'never'} scrollEnabled={active} scrollEventThrottle={16}
   onScroll={(event:NativeSyntheticEvent<NativeScrollEvent>)=>position(event.nativeEvent.contentOffset.y)}
   onViewableItemsChanged={viewsCallback} viewabilityConfig={viewabilityConfig}
   onEndReachedThreshold={0.5} onEndReached={()=>{if(active&&more&&!loading.current)void load(false);}}
   contentContainerStyle={{paddingBottom:106}} refreshControl={Platform.OS==='web'?<RefreshControl refreshing={refreshing} onRefresh={refresh} enabled={active&&canRead} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.surface}/>:undefined}
   ListHeaderComponent={<>
    <View onLayout={e=>{if(e.nativeEvent.layout.height>0){const next=e.nativeEvent.layout.y+e.nativeEvent.layout.height;if(railY.current!==next){railY.current=next;position(offset.current);}}}}>
     <ScrollView horizontal ref={shopRail} testID="following-shop-rail" directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={s.shopRail}>
      <Pressable testID="following-shops" accessibilityRole="button" accessibilityLabel={t('Followed shops')} onPress={()=>guarded(()=>onRequest({kind:'favShops'}))} style={s.railItem}><View style={s.shortcut}><FollowingIcon name="shop" color="#fff" size={24}/></View><Text numberOfLines={1} style={s.railLabel}>{t('Followed shops')}</Text></Pressable>
      <Pressable testID="following-rewards" accessibilityRole="button" accessibilityLabel={t('Rewards')} onPress={()=>guarded(()=>setOverlay({kind:'rewards'}))} style={s.railItem}><View style={[s.shortcut,{backgroundColor:colors.gold}]}><FollowingIcon name="gift" color="#fff" size={24}/></View><Text numberOfLines={1} style={s.railLabel}>{t('Rewards')}</Text></Pressable>
      <Pressable testID="following-saved-products" accessibilityRole="button" accessibilityLabel={t('Saved products')} onPress={()=>guarded(()=>onRequest({kind:'saved'}))} style={s.railItem}><View style={[s.shortcut,{backgroundColor:colors.blush}]}><FollowingIcon name="heart" color={colors.accent} size={24}/></View><Text numberOfLines={1} style={s.railLabel}>{t('Saved finds')}</Text></Pressable>
      {shops.map(railShop)}
     </ScrollView>
    </View>
    <View style={{height:filterHeight}}/>
    {selectedLabel?<View style={[s.previewLine,{justifyContent:'flex-end'}]}><Pressable accessibilityRole="button" onPress={()=>{setSellerFilter(undefined);setFilter('all');}} style={s.selectedShop}><Text numberOfLines={1} style={[s.previewText,{color:colors.accent}]}>{selectedLabel}</Text><FollowingIcon name="close" size={12}/></Pressable></View>:null}
   </>}
   ListEmptyComponent={canRead&&status==='loading'?<View style={{padding:24}}><ActivityIndicator color={colors.accent}/></View>:<PreviewEmpty title={emptyText[0]} message={emptyText[1]} actionLabel={!marketId?'Choose country':status==='error'?'Retry':'See all updates'} onAction={!marketId?onChooseMarket:status==='error'?()=>void load(true):resetFeed}/>}
   renderItem={({item:post})=>{
    const productRows=productsFor(post);
    const products=post.live_url&&isFavsStreamUrl(post.live_url)?productRows.map((item,index)=>index===0?{...item,live:{id:post.id,title:post.caption,host:post.author_name,poster:item.images[0]}}:item):productRows;
    const watch=post.live_url&&isFavsStreamUrl(post.live_url)?()=>{if(!marketId)return;void watchFavsStream(marketId,post.id).then(url=>{if(!isFavsStreamUrl(url))throw Error('Invalid broadcast');return Linking.openURL(url);}).then(()=>{if(ownerId)void rememberLiveFootprint(ownerId,marketId,post.id);}).catch(()=>{toast('This broadcast is unavailable or has ended.');void load(true,true);});}:undefined;
    return <PreviewFollowingPost post={favsPostPresentation(post)} liveData={{products,avatar:post.avatar_url,likes:post.likes,own:!!post.own,commentAuthor:post.latest_comment?.author,offerLabel:offerLabel(post,products)}} following={post.following} special={post.following&&post.special} liked={post.liked} commentCount={post.comments} lastComment={post.latest_comment?.body}
      onFollow={()=>toggleFollow(post)} onMore={()=>setOverlay({kind:'actions',postId:post.id})} onLike={()=>toggleLike(post)} onComments={()=>openComments(post.id)}
      onShop={()=>goShop(post.business_id)} onOffer={()=>setOverlay({kind:'offers',postId:post.id})} onProduct={openProduct} onLive={watch}/>;
   }}
   ListFooterComponent={<View style={s.end}>{canRead&&status==='ready'?(paging?<ActivityIndicator color={colors.accent}/>:more?<Pressable onPress={()=>void load(false)}><Text style={s.link}>Load more</Text></Pressable>:<Text style={s.previewText}>You’re up to date.</Text>):null}<View style={{flexDirection:'row',gap:14,flexWrap:'wrap',justifyContent:'center'}}><Pressable accessibilityRole="button" onPress={refresh}><Text style={s.link}>Refresh feed</Text></Pressable><Pressable accessibilityRole="button" onPress={resetFeed}><Text style={s.link}>Reset filters</Text></Pressable><Pressable accessibilityRole="button" onPress={onExplore}><Text style={s.link}>Explore shopping</Text></Pressable></View></View>}
  />;
 const filterOverlay=<Animated.View pointerEvents={filterVisible?'auto':'none'} accessibilityElementsHidden={!filterVisible} importantForAccessibility={filterVisible?'auto':'no-hide-descendants'} onLayout={event=>{const h=Math.max(43,event.nativeEvent.layout.height);if(h!==heightRef.current){heightRef.current=h;setFilterHeight(h);position(offset.current);}}} style={[s.filterLayer,{transform:[{translateY:filterPosition}]}]}>
   <ScrollView horizontal ref={filterRail} testID="following-filter-rail" directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRail}>
    {FOLLOWING_FILTERS.map(item=>({...item,label:item.id==='preview'?'Upcoming':item.label})).map(item=><Pressable key={item.id} testID={'following-filter-'+item.id} accessibilityRole="button" accessibilityState={{selected:filter===item.id}} accessibilityLabel={item.label} onPress={()=>guarded(()=>chooseFilter(item.id))} style={[s.filter,filter===item.id&&s.selectedFilter]}><Text numberOfLines={1} style={[s.filterText,filter===item.id&&{color:colors.accent}]}>{item.id==='category'&&filter==='category'&&category!=='All'?category:item.label}</Text>{item.id==='category'?<FollowingIcon name="down" size={12} color={filter==='category'?colors.accent:colors.ink}/>:null}</Pressable>)}
   </ScrollView>
  </Animated.View>;
 return <View style={s.root} testID="general-following-live">
  {Platform.OS==='web'?<>{list}{filterOverlay}</>:<HomePullSurface overlay={filterOverlay} pull={{enabled:active&&canRead&&!overlay&&!mutating,refreshing,onAction:refresh,motion:pullMotion,allowHub:false}} offsetRef={offset} reportOffsetRef={reportPullOffset}>{list}</HomePullSurface>}
  {notice&&active?<View pointerEvents="none" accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.toast}><Text style={s.toastText}>{notice}</Text></View>:null}
  {active&&overlay?.kind==='actions'&&overlayPost?<PreviewFollowingActionsSheet post={favsPostPresentation(overlayPost)} following={overlayPost.following} special={overlayPost.special} reducedMotion={reducedMotion} onClose={close}
    own={!!overlayPost.own} onFollow={()=>toggleFollow(overlayPost)} onSpecial={()=>special(overlayPost)} onFeedback={why=>feedback(overlayPost,why)} onReport={()=>openReport(overlayPost.id,overlayPost.id,'post')} onWithdraw={overlayPost.own?()=>withdraw(overlayPost):undefined}/>:null}
  {active&&overlay?.kind==='comments'&&overlayPost?(comments!==null&&!commentError?<PreviewFollowingComments key={overlayPost.id} post={favsPostPresentation(overlayPost)} comments={[]} liveRows={comments.map(favsCommentPresentation)} liveProducts={productsFor(overlayPost)} likedIds={comments.filter(row=>row.liked).map(row=>row.id)} onAdd={(text,parent)=>addComment(overlayPost,text,parent)} onLike={id=>likeComment(overlayPost,id)} onDelete={id=>deleteComment(overlayPost,id)} onReport={id=>openReport(overlayPost.id,id,'comment')} onClose={close} reducedMotion={reducedMotion} hasMore={commentMore} onMore={()=>void readComments(overlayPost.id,true)} busy={mutating}/>:<FollowingPanel title="Comments" onClose={close} reducedMotion={reducedMotion} commentsLayout testID="following-comment-loading">{commentError?<Pressable onPress={()=>void readComments(overlayPost.id)}><Text style={s.info}>Could not load comments. Tap to retry.</Text></Pressable>:<ActivityIndicator color={colors.accent}/>}</FollowingPanel>):null}
  {active&&overlay?.kind==='categories'?<PreviewFollowingCategories categories={snapshot.categories.filter(value=>value!=='All')} selected={category} onSelect={value=>{setCategory(value);setFilter('category');setSellerFilter(undefined);close();body.current?.scrollToOffset({offset:0,animated:false});position(0);}} onClose={close} reducedMotion={reducedMotion}/>:null}
  {active&&marketId&&overlay?.kind==='offers'&&overlayPost?<FollowingPanel title="Shop offers" onClose={close} reducedMotion={reducedMotion} testID="general-favs-offers"><GeneralFavsOffers marketId={marketId} post={overlayPost} products={productsFor(overlayPost).flatMap(item=>assets.products[item.id]?[assets.products[item.id]]:[])} onProduct={id=>{close();openProduct(id);}} onShop={()=>{close();goShop(overlayPost.business_id);}}/></FollowingPanel>:null}
  {active&&overlay?.kind==='rewards'?<FollowingPanel title="Rewards" onClose={close} reducedMotion={reducedMotion} testID="following-rewards-sheet"><View style={{padding:16}}><WalletPoints strict/></View></FollowingPanel>:null}
  {active&&overlay?.kind==='options'?<FollowingPanel title="Options" onClose={close} reducedMotion={reducedMotion} testID="general-favs-options">{sheetAction('Refresh feed',()=>{close();refresh();})}{sheetAction('Reset filters',()=>{close();resetFeed();})}{sheetAction('Create publication',()=>setOverlay({kind:'compose'}))}{sheetAction('My publications',()=>setOverlay({kind:'myPosts'}))}{snapshot.moderator?sheetAction('Moderate publications',()=>setOverlay({kind:'moderation'})):null}</FollowingPanel>:null}
  {active&&marketId&&overlay?.kind==='compose'?<GeneralPublicationComposer marketId={marketId} onClose={close} onChanged={()=>{toast('Publication submitted for review');void load(true,true);}} reducedMotion={reducedMotion}/>:null}
  {active&&marketId&&overlay?.kind==='myPosts'?<GeneralMyPublications marketId={marketId} onClose={close} onChanged={()=>void load(true,true)} reducedMotion={reducedMotion}/>:null}
  {active&&marketId&&overlay?.kind==='moderation'?<GeneralPublicationModeration marketId={marketId} onClose={close} onChanged={()=>void load(true,true)} reducedMotion={reducedMotion}/>:null}
  {active&&overlay?.kind==='report'?<FollowingPanel title="Report" onClose={close} reducedMotion={reducedMotion} testID="general-favs-report"><View style={{padding:16,gap:10}}><TextInput accessibilityLabel="Report reason" value={reason} onChangeText={setReason} maxLength={200} multiline style={{borderWidth:.5,borderColor:colors.line,padding:10,borderRadius:5,minHeight:62,color:colors.ink}}/><Pressable disabled={mutating||reason.trim().length<3} onPress={submitReport} style={[s.filter,s.selectedFilter]}><Text style={s.filterText}>Submit report</Text></Pressable></View></FollowingPanel>:null}
 </View>;
});

function GeneralFavsOffers({marketId,post,products,onProduct,onShop}:{marketId:string;post:FavsPost;products:GeneralProduct[];onProduct:(id:string)=>void;onShop:()=>void}){
 const {styles:s,colors}=useCommerceTheme(followingFeedStyles,baseColors);
 const currencies=[...new Set(products.filter(p=>p.business_id===post.business_id).map(p=>p.currency))].sort();
 const currencyKey=currencies.join(',');
 const [vouchers,setVouchers]=useState<{currency:GeneralCurrency;voucher:GeneralVoucher}[]|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();setVouchers(null);setFailed(false);
  if(!post.voucher_offer){setVouchers([]);return;}
  void Promise.all((currencyKey.split(',').filter(Boolean) as GeneralCurrency[]).map(async currency=>(await readGeneralVouchers(marketId,post.business_id,currency,controller.signal)).map(voucher=>({currency,voucher})))).then(rows=>{if(!controller.signal.aborted)setVouchers(rows.flat());}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});return()=>controller.abort();
 },[marketId,post.business_id,post.voucher_offer,currencyKey,attempt]);
 const discounts=products.filter(p=>p.business_id===post.business_id).map(p=>({p,discount:Math.max(0,(p.compare_at_minor??p.price_minor)-p.price_minor,...p.skus.map(k=>(k.regular_price_minor??k.price_minor)-k.price_minor))})).filter(row=>row.discount>0);
 return <ScrollView style={{maxHeight:400}} contentContainerStyle={{padding:16,gap:12}}>
  {discounts.map(({p,discount})=><Pressable key={p.id} accessibilityRole="button" onPress={()=>onProduct(p.id)}><Text style={s.info}>{p.title}</Text><Text style={{color:colors.accent}}>Save up to {generalMoney(discount,p.currency)} · From {generalMoney(p.price_minor,p.currency)}</Text></Pressable>)}
  {failed?<Pressable accessibilityRole="button" onPress={()=>setAttempt(v=>v+1)}><Text style={s.info}>Could not load vouchers. Tap to retry.</Text></Pressable>:vouchers===null?<ActivityIndicator color={colors.accent}/>:vouchers.map(({currency,voucher:v})=><View key={v.id}><Text style={[s.info,{color:colors.accent}]}>{v.discount_type==='percent'?v.discount_value/100+'% off':generalMoney(v.discount_value,currency)+' off'} · {v.code}</Text><Text style={s.previewText}>Minimum {generalMoney(v.minimum_subtotal_minor,currency)}{v.maximum_discount_minor!=null?' · Up to '+generalMoney(v.maximum_discount_minor,currency):''} · Ends {new Date(v.ends_at).toLocaleDateString()}</Text></View>)}
  {vouchers?.length===0&&!discounts.length?<Text style={s.info}>No offers currently available.</Text>:null}
  <Pressable accessibilityRole="button" onPress={onShop}><Text style={s.link}>Visit shop</Text></Pressable>
 </ScrollView>;
}
