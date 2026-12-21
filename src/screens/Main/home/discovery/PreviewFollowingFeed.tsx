import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import {StaticHomeRefreshFeedback} from '../../../../lib/StaticHomeRefreshFeedback';
import {directoryCopy} from '../../../../lib/homeDirectoryModel';
import React,{forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,FlatList,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import type {HomeDesignPreviewModel} from './useHomeDesignPreview';
import {PREVIEW_CATEGORIES,selectPreviewProducts} from './previewCatalog';
import {colors,PreviewEmpty} from './PreviewPrimitives';
import {FollowingIcon,PreviewFollowingPost} from './PreviewFollowingPost';
import {PreviewFollowingShopAvatar} from './PreviewFollowingShopAvatar';
import {FollowingPanel,PreviewFollowedShops,PreviewFollowingActionsSheet,PreviewFollowingCategories,PreviewFollowingComments} from './PreviewFollowingActionsSheet';
import {FOLLOWING_FILTERS,FOLLOWING_POSTS,addFollowingComment,applyFollowingFeedback,createFollowingSession,followingShopMedia,followingShops,initialFollowingScroll,isFollowingAuthor,likeFollowingPost,selectFollowingPosts,setCreatorFollow,stepFollowingScroll,toggleFollowingCommentLike,toggleSpecialFollowing,type FollowingFilter,type FollowingPost} from './previewFollowingModel';
import {F_INTER} from '../homeConstants';
import {useProfileActivity} from '../../../../lib/useProfileActivity';
import {useWantissLanguage} from '../../../../lib/wantissLanguage';

type Overlay={kind:'actions'|'comments';postId:string}|{kind:'categories'|'shops'|'rewards'|'states'};
type SampleState='ready'|'loading'|'empty'|'error'|'offline'|'denied'|'unavailable';
export type PreviewFollowingHandle={returnToTop:()=>void};
type Props={model:HomeDesignPreviewModel;active:boolean;memberUserId?:string;onDepthChange:(deep:boolean)=>void;onExitPreview:()=>void};
const sampleStates:readonly SampleState[]=['ready','loading','empty','error','offline','denied','unavailable'];

/** WTX-TB-003, F0000–F1419. One vertical owner; two independent horizontal rails.
 * Preview-only fixture state. No live publication, relationship, reward or order API. */
export const PreviewFollowingFeed=forwardRef<PreviewFollowingHandle,Props>(function PreviewFollowingFeed({model,active,memberUserId,onDepthChange,onExitPreview},ref){
 const {styles:s,colors}=useTheme();
 const [session,setSession]=useState(createFollowingSession);
 const profileActivity=useProfileActivity(memberUserId);
 const {t,locale}=useWantissLanguage();
 const liked=memberUserId?profileActivity.liked:session.liked;
 const [filter,setFilter]=useState<FollowingFilter>('all'),[category,setCategory]=useState('All'),[sellerFilter,setSellerFilter]=useState<string>();
 const [overlay,setOverlay]=useState<Overlay|null>(null),[sampleState,setSampleState]=useState<SampleState>('ready');
 const [refreshing,setRefreshing]=useState(false),[reducedMotion,setReducedMotion]=useState(false);
 const [notice,setNotice]=useState(''),[filterVisible,setFilterVisible]=useState(true),[filterHeight,setFilterHeight]=useState(43);
 const body=useRef<FlatList<FollowingPost>>(null),shopRail=useRef<ScrollView>(null),filterRail=useRef<ScrollView>(null);
 const scroll=useRef(initialFollowingScroll),railY=useRef(86),heightRef=useRef(43),offset=useRef(0);
 const filterPosition=useRef(new Animated.Value(86)).current;
 const refreshTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),noticeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const shops=useMemo(()=>followingShops(model.followedSellerIds),[model.followedSellerIds]);
 const posts=useMemo(()=>selectFollowingPosts(session,model.followedSellerIds,filter,category,sellerFilter,model.recentProductIds),[session,model.followedSellerIds,filter,category,sellerFilter,model.recentProductIds]);
 const overlayPost=overlay&&'postId' in overlay?FOLLOWING_POSTS.find(p=>p.id===overlay.postId):undefined;
 useEffect(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(alive)setReducedMotion(value);}).catch(()=>undefined);const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);return()=>{alive=false;subscription.remove();clearTimeout(refreshTimer.current);clearTimeout(noticeTimer.current);};},[]);
 useEffect(()=>{if(!active){setOverlay(null);setNotice('');}else onDepthChange(scroll.current.deep);},[active,onDepthChange]);
 useEffect(()=>{setSession(previous=>{const special=previous.special.filter(id=>!id.startsWith('shop:')||model.followedSellerIds.includes(id.slice(5)));return special.length===previous.special.length?previous:{...previous,special};});if(sellerFilter&&!model.followedSellerIds.includes(sellerFilter))setSellerFilter(undefined);},[model.followedSellerIds,sellerFilter]);
 const position=(y:number)=>{
  if(!active||!Number.isFinite(y))return;
  offset.current=y;
  const previous=scroll.current,next=stepFollowingScroll(previous,y,railY.current,heightRef.current);
  scroll.current=next;if(previous.filterY!==next.filterY)filterPosition.setValue(next.filterY);
  if(previous.filterVisible!==next.filterVisible)setFilterVisible(next.filterVisible);
  if(previous.deep!==next.deep&&active)onDepthChange(next.deep);
 };
 const resetRails=()=>{shopRail.current?.scrollTo({x:0,animated:false});filterRail.current?.scrollTo({x:0,animated:false});};
 const returnToTop=()=>{resetRails();body.current?.scrollToOffset({offset:0,animated:!reducedMotion});if(reducedMotion)position(0);};
 useImperativeHandle(ref,()=>({returnToTop}));
 const toast=(message:string)=>{clearTimeout(noticeTimer.current);setNotice(message);noticeTimer.current=setTimeout(()=>setNotice(''),1750);};
 const close=()=>setOverlay(null);
 const toggleLike=(id:string)=>{
  if(!memberUserId){setSession(previous=>likeFollowingPost(previous,id));return;}
  void profileActivity.toggle('liked',id).then(saved=>{if(!saved)toast(t('Could not save this like.'));});
 };
 const goShop=(sellerId:string)=>{setSession(previous=>({...previous,visited:[sellerId,...previous.visited.filter(id=>id!==sellerId)].slice(0,40)}));model.openShopProducts(sellerId);};
 const toggleFollow=(post:FollowingPost)=>{
  const following=isFollowingAuthor(post,session,model.followedSellerIds);
  if(post.kind==='merchant'){
   model.setSellerFollowing(post.sellerId,!following);
   if(following)setSession(previous=>({...previous,special:previous.special.filter(id=>id!==post.authorId)}));
  }else setSession(previous=>setCreatorFollow(previous,post,!following));
  toast(following?'Unfollowed':'Thanks for following');
 };
 const chooseFilter=(id:FollowingFilter)=>{
  if(id==='category'){setOverlay({kind:'categories'});return;}
  setFilter(id);setSellerFilter(undefined);body.current?.scrollToOffset({offset:0,animated:false});position(0);
 };
 const refresh=()=>{if(!active||refreshTimer.current!==undefined)return;setRefreshing(true);refreshTimer.current=setTimeout(()=>{refreshTimer.current=undefined;setSampleState('ready');setRefreshing(false);},520);};
 const reset=()=>{setFilter('all');setCategory('All');setSellerFilter(undefined);setSampleState('ready');setSession(createFollowingSession());body.current?.scrollToOffset({offset:0,animated:false});position(0);resetRails();};
 const selectedLabel=sellerFilter?shops.find(shop=>shop.sellerId===sellerFilter)?.sellerName:undefined;
 const emptyText=sampleState==='offline'?['You’re offline','Reconnect to see updates.']:sampleState==='error'?['Couldn’t load updates','Try again without losing your follows.']:sampleState==='denied'?['Following is unavailable','Sign in with an eligible account when this feature is released.']:sampleState==='unavailable'?['No available publications','Some updates may be withdrawn or no longer available in this market.']:['No updates here','Try another filter or follow a shop to see its updates.'];
 const railShop=(shop:ReturnType<typeof followingShops>[number])=>{
  const products=selectPreviewProducts({sellerId:shop.sellerId}),live=products.find(p=>p.live),newCount=products.filter(p=>p.isNew).length,media=followingShopMedia(products);
  return <Pressable key={shop.sellerId} testID={'following-rail-shop-'+shop.sellerId} accessibilityRole="button" accessibilityLabel={'Open '+shop.sellerName+' products'+(media==='both'?', product preview and live':media==='video'?', product preview':media==='live'?', live':'')} onPress={()=>goShop(shop.sellerId)} style={s.railItem}>
   <View style={s.avatarWrap}><PreviewFollowingShopAvatar shop={shop} media={media}/>{live||newCount>0?<View style={[s.badge,live&&s.liveBadge]}><Text numberOfLines={1} style={s.badgeText}>{live?'Live':newCount+' new'}</Text></View>:null}</View>
   <Text numberOfLines={1} style={s.railLabel}>{shop.sellerName}</Text>
  </Pressable>;
 };
 // Only visible rows are mounted. The old ScrollView eagerly decoded every
 // publication image while the original Home image tree was still mounted.
 return <View style={s.root} testID="following-preview">
  <FlatList ref={body} style={s.list} testID="following-vertical-feed" data={sampleState==='ready'?posts:[]}
   keyExtractor={post=>post.id} initialNumToRender={2} maxToRenderPerBatch={2} windowSize={5}
   removeClippedSubviews={false} updateCellsBatchingPeriod={50}
   directionalLockEnabled nestedScrollEnabled showsVerticalScrollIndicator={false} scrollEnabled={active} scrollEventThrottle={16}
   onScroll={(event:NativeSyntheticEvent<NativeScrollEvent>)=>position(event.nativeEvent.contentOffset.y)}
   contentContainerStyle={{paddingBottom:106}} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} enabled={active} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent"/>}
   ListHeaderComponent={<>
    <View onLayout={e=>{if(e.nativeEvent.layout.height>0){const next=e.nativeEvent.layout.y+e.nativeEvent.layout.height;if(railY.current!==next){railY.current=next;position(offset.current);}}}}>
    <ScrollView horizontal ref={shopRail} testID="following-shop-rail" directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={s.shopRail}>
     <Pressable testID="following-shops" accessibilityRole="button" accessibilityLabel="Followed shops" onPress={()=>setOverlay({kind:'shops'})} style={s.railItem}><View style={s.shortcut}><FollowingIcon name="shop" color="#fff" size={24}/></View><Text numberOfLines={1} style={s.railLabel}>Followed shops</Text></Pressable>
     <Pressable testID="following-rewards" accessibilityRole="button" accessibilityLabel="Rewards preview" onPress={()=>setOverlay({kind:'rewards'})} style={s.railItem}><View style={[s.shortcut,{backgroundColor:colors.gold}]}><FollowingIcon name="gift" color="#fff" size={24}/></View><Text numberOfLines={1} style={s.railLabel}>Rewards</Text></Pressable>
     <Pressable testID="following-saved-products" accessibilityRole="button" accessibilityLabel="Saved products" onPress={model.openSavedProducts} style={s.railItem}><View style={[s.shortcut,{backgroundColor:colors.blush}]}><FollowingIcon name="heart" color={colors.accent} size={24}/></View><Text numberOfLines={1} style={s.railLabel}>Saved finds</Text></Pressable>
     {shops.map(railShop)}
    </ScrollView>
   </View>
   <View style={{height:filterHeight}}/>
   {selectedLabel?<View style={[s.previewLine,{justifyContent:'flex-end'}]}><Pressable accessibilityRole="button" onPress={()=>{setSellerFilter(undefined);setFilter('all');}} style={s.selectedShop}><Text numberOfLines={1} style={[s.previewText,{color:colors.accent}]}>{selectedLabel}</Text><FollowingIcon name="close" size={12}/></Pressable></View>:null}
   </>}
   ListEmptyComponent={sampleState==='loading'?<View style={{padding:16,gap:12}}>{[0,1].map(n=><View key={n} style={{gap:9}}><View style={{height:36,width:'62%',backgroundColor:colors.soft,borderRadius:6}}/><View style={{height:12,width:'82%',backgroundColor:colors.soft,borderRadius:4}}/><View style={{height:215,marginLeft:42,backgroundColor:colors.soft,borderRadius:6}}/></View>)}</View>:<PreviewEmpty title={emptyText[0]} message={emptyText[1]} actionLabel={sampleState==='ready'?'See all updates':'Try again'} onAction={()=>{setSampleState('ready');setFilter('all');setSellerFilter(undefined);}}/>}
   renderItem={({item:post})=><PreviewFollowingPost post={post} following={isFollowingAuthor(post,session,model.followedSellerIds)} special={isFollowingAuthor(post,session,model.followedSellerIds)&&session.special.includes(post.authorId)}
    showLive={filter==='live'} liked={liked.includes(post.id)} commentCount={post.comments+(session.comments[post.id]?.length??0)} lastComment={session.comments[post.id]?.at(-1)}
    onFollow={()=>toggleFollow(post)} onMore={()=>setOverlay({kind:'actions',postId:post.id})} onLike={()=>toggleLike(post.id)}
    onComments={()=>setOverlay({kind:'comments',postId:post.id})} onShop={()=>goShop(post.sellerId)} onProduct={model.openProduct} onLive={model.openLive}/>}
   ListFooterComponent={<View style={s.end}><Text style={s.previewText}>You’re up to date.</Text><View style={{flexDirection:'row',gap:14,flexWrap:'wrap',justifyContent:'center'}}><Pressable accessibilityRole="button" onPress={()=>setOverlay({kind:'states'})}><Text style={s.link}>Preview states</Text></Pressable><Pressable accessibilityRole="button" onPress={reset}><Text style={s.link}>Reset feed</Text></Pressable><Pressable accessibilityRole="button" onPress={onExitPreview}><Text style={s.link}>Exit preview</Text></Pressable></View></View>}
  />
  <Animated.View pointerEvents={filterVisible?'auto':'none'} accessibilityElementsHidden={!filterVisible} importantForAccessibility={filterVisible?'auto':'no-hide-descendants'} onLayout={event=>{const h=Math.max(43,event.nativeEvent.layout.height);if(h!==heightRef.current){heightRef.current=h;setFilterHeight(h);position(offset.current);}}} style={[s.filterLayer,{transform:[{translateY:filterPosition}]}]}>
   <ScrollView horizontal ref={filterRail} testID="following-filter-rail" directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRail}>
    {FOLLOWING_FILTERS.map(item=><Pressable key={item.id} testID={'following-filter-'+item.id} accessibilityRole="button" accessibilityState={{selected:filter===item.id}} accessibilityLabel={item.label} onPress={()=>chooseFilter(item.id)} style={[s.filter,filter===item.id&&s.selectedFilter]}>
     <Text numberOfLines={1} style={[s.filterText,filter===item.id&&{color:colors.accent}]}>{item.id==='category'&&filter==='category'&&category!=='All'?category:item.label}</Text>{item.id==='category'?<FollowingIcon name="down" size={12} color={filter===item.id?colors.accent:colors.ink}/>:null}
    </Pressable>)}
   </ScrollView>
  </Animated.View>
  {refreshing&&active?<StaticHomeRefreshFeedback top={8} label={directoryCopy(locale).refreshing} surface={colors.surface} ink={colors.ink} fontFamily={F_INTER}/>:null}
  {notice&&active?<View pointerEvents="none" accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.toast}><Text style={s.toastText}>{notice}</Text></View>:null}
  {active&&overlay?.kind==='actions'&&overlayPost?<PreviewFollowingActionsSheet post={overlayPost} following={isFollowingAuthor(overlayPost,session,model.followedSellerIds)} special={session.special.includes(overlayPost.authorId)} reducedMotion={reducedMotion} onClose={close}
   onFollow={()=>{toggleFollow(overlayPost);close();}} onSpecial={()=>{setSession(previous=>toggleSpecialFollowing(previous,overlayPost));close();toast(session.special.includes(overlayPost.authorId)?'Special follow removed':'Special follow set');}}
   onFeedback={reason=>{setSession(previous=>applyFollowingFeedback(previous,overlayPost,reason));close();toast('We’ll show fewer updates like this');}}/>:null}
  {active&&overlay?.kind==='comments'&&overlayPost?<PreviewFollowingComments key={overlayPost.id} post={overlayPost} comments={session.comments[overlayPost.id]??[]} likedIds={session.commentLikes[overlayPost.id]??[]} replyTargets={session.commentReplies[overlayPost.id]??{}} onAdd={(value,replyTo)=>setSession(previous=>addFollowingComment(previous,overlayPost.id,value,replyTo))} onLike={id=>setSession(previous=>toggleFollowingCommentLike(previous,overlayPost.id,id))} onClose={close} reducedMotion={reducedMotion}/>:null}
  {active&&overlay?.kind==='categories'?<PreviewFollowingCategories categories={PREVIEW_CATEGORIES} selected={category} onSelect={value=>{setCategory(value);setFilter('category');setSellerFilter(undefined);close();body.current?.scrollToOffset({offset:0,animated:false});position(0);}} onClose={close} reducedMotion={reducedMotion}/>:null}
  {active&&overlay?.kind==='shops'?<PreviewFollowedShops shops={shops} onChoose={id=>{setSellerFilter(id);setFilter('all');close();body.current?.scrollToOffset({offset:0,animated:false});position(0);}} onUnfollow={id=>{model.setSellerFollowing(id,false);setSession(previous=>({...previous,special:previous.special.filter(key=>key!=='shop:'+id)}));if(sellerFilter===id)setSellerFilter(undefined);}} onClose={close} reducedMotion={reducedMotion}/>:null}
  {active&&overlay?.kind==='rewards'?<FollowingPanel title="Rewards" onClose={close} reducedMotion={reducedMotion} testID="following-rewards-sheet"><Text style={s.info}>Rewards are unavailable.</Text></FollowingPanel>:null}
  {active&&overlay?.kind==='states'?<FollowingPanel title="Preview states" onClose={close} reducedMotion={reducedMotion} testID="following-states-sheet">{sampleStates.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:value===sampleState}} onPress={()=>{setSampleState(value);close();body.current?.scrollToOffset({offset:0,animated:false});position(0);}} style={s.state}><Text style={[s.filterText,value===sampleState&&{color:colors.accent}]}>{value[0].toUpperCase()+value.slice(1)}</Text></Pressable>)}</FollowingPanel>:null}
 </View>;
});
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 root:{flex:1,minHeight:0,backgroundColor:'#fff',overflow:'hidden'},
 list:{flex:1,minHeight:0},
 shopRail:{paddingHorizontal:12,paddingTop:10,paddingBottom:13,gap:7,alignItems:'flex-start'},
 railItem:{width:65,alignItems:'center',gap:7},
 avatarWrap:{width:49,height:48,alignItems:'center',justifyContent:'flex-start'},
 shortcut:{width:43,height:43,borderRadius:22,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center',marginBottom:5},
 badge:{position:'absolute',bottom:0,minWidth:28,maxWidth:62,paddingHorizontal:4,paddingVertical:1,borderRadius:3,backgroundColor:colors.accent,borderWidth:.5,borderColor:'#fff'},
 liveBadge:{backgroundColor:colors.red},
 badgeText:{fontFamily:F_INTER,fontSize:8.5,color:'#fff',fontWeight:'400',textAlign:'center'},
 railLabel:{fontFamily:F_INTER,fontSize:10.5,fontWeight:'400',color:colors.ink,maxWidth:'100%'},
 filterLayer:{position:'absolute',top:0,left:0,right:0,zIndex:5,backgroundColor:'#fff',minHeight:43},
 filterRail:{paddingHorizontal:13,paddingVertical:5,gap:6,alignItems:'center'},
 filter:{minHeight:33,minWidth:51,borderRadius:5,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:'#F5F2F5'},
 selectedFilter:{backgroundColor:colors.blush},
 filterText:{fontFamily:F_INTER,fontSize:12,color:colors.ink,fontWeight:'400'},
 previewLine:{paddingHorizontal:13,paddingVertical:4,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'space-between'},
 previewText:{fontFamily:F_INTER,fontSize:9.5,fontWeight:'400',color:colors.muted},
 selectedShop:{flexDirection:'row',gap:4,alignItems:'center',maxWidth:'48%'},
 toast:{position:'absolute',top:'48%',alignSelf:'center',backgroundColor:'rgba(36,27,34,.86)',borderRadius:9,paddingHorizontal:17,paddingVertical:11,zIndex:8},
 toastText:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:'#fff'},
 end:{alignItems:'center',padding:17,gap:11},
 link:{fontFamily:F_INTER,fontSize:11,color:colors.accent,paddingVertical:9},
 info:{fontFamily:F_INTER,fontSize:13,lineHeight:20,color:colors.muted,padding:20},
 state:{minHeight:42,paddingHorizontal:20,justifyContent:'center',borderBottomColor:colors.line,borderBottomWidth:.5},
});
export const followingFeedStyles=s;
