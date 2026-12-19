import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Image,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {changeShopDirectory,favsAge,readShopDirectory,readShopDirectoryAssets,type ShopDirectoryPage,type ShopDirectoryQuery,type ShopDirectoryRow,type ShopDirectorySort,type ShopDirectoryStatus,type ShopDirectoryTab} from '../../../lib/generalFavs';
import {notifyGeneralPreferencesChanged} from '../../../lib/generalShoppingPreferences';
import {colors as baseColors} from './discovery/PreviewPrimitives';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {F_INTER} from './homeConstants';
import {useGeneralCover} from './GeneralCoverMedia';
import {PreviewReturnTopButton} from './discovery/PreviewReturnTopButton';

const tabs:readonly [ShopDirectoryTab,string][]=[['following','Followed'],['recommended','Recommended'],['frequent','Frequent'],['purchased','Purchased'],['delivery','Flash delivery']];
const statuses:readonly [ShopDirectoryStatus,string][]=[['all','All updates'],['new','New products'],['new_today','New in last 24h'],['offers','Offers'],['live','Live now'],['special','Special follows'],['unavailable','Unavailable shops'],['open','Open now'],['closed','Closed'],['temporarily_closed','Temporarily closed'],['not_configured','Hours not set'],['frequent_orders','Frequent orders']];
const sorts:readonly [ShopDirectorySort,string][]=[['recent','Recently followed'],['oldest','Earliest followed'],['activity','Latest activity'],['popular','Most followed']];
const defaults:ShopDirectoryQuery={tab:'following',query:'',category:null,status:'all',sort:'recent',seasonal:false,delivery:false,related:null};
const empty:ShopDirectoryPage={shops:[],total:0,following_count:0,categories:[],has_address:false,status_counts:{}};
type Menu='status'|'category'|'sort'|'filters'|'more'|null;
type Assets=Awaited<ReturnType<typeof readShopDirectoryAssets>>;
const noAssets:Assets={products:{}};
type Props={marketId:string;ownerId:string;active:boolean;onBack:()=>void;onShop:(p:GeneralProduct)=>void;onProduct:(p:GeneralProduct)=>void;onSimilar:(p:GeneralProduct)=>void};

function ProductStripTile({p,marketId,onPress,onSimilar}:{p:GeneralProduct;marketId:string;onPress:()=>void;onSimilar:()=>void}){
 const {styles:s,colors:c}=useCommerceTheme(styles,baseColors);
 const cover=useGeneralCover(marketId,p.id)?.url;
 return <View style={s.product}><Pressable accessibilityRole="button" accessibilityLabel={p.title} onPress={onPress}>
  {cover?<Image source={{uri:cover}} style={s.photo} resizeMode="cover"/>:<View style={[s.photo,s.noPhoto]}><Text style={s.note}>Image unavailable</Text></View>}
  <Text numberOfLines={1} style={s.productTitle}>{p.title}</Text>
  <Text style={{color:c.accent,fontSize:13,fontWeight:'600'}}>{generalMoney(p.price_minor,p.currency)}</Text>
  <Text numberOfLines={1} style={s.note}>{favsAge(p.published_at)}</Text>
  {p.compare_at_minor&&p.compare_at_minor>p.price_minor?<Text style={s.previous}>{generalMoney(p.compare_at_minor,p.currency)}</Text>:null}
 </Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Find similar to '+p.title} style={s.similar} onPress={onSimilar}><Text style={s.note}>Find similar</Text></Pressable></View>;
}
export function GeneralFollowedShopsWorkspace({marketId,ownerId,active,onBack,onShop,onProduct,onSimilar}:Props){
 const {styles:s,colors:c}=useCommerceTheme(styles,baseColors);
 const [q,setQ]=useState(defaults),[input,setInput]=useState(''),[page,setPage]=useState(empty),[assets,setAssets]=useState(noAssets);
 const [menu,setMenu]=useState<Menu>(null),[rowMenu,setRowMenu]=useState<string|null>(null),[expanded,setExpanded]=useState(false),[manage,setManage]=useState(false),[selected,setSelected]=useState<string[]>([]);
 const [recommendations,setRecommendations]=useState<ShopDirectoryRow[]>([]),[recommendationAssets,setRecommendationAssets]=useState<Assets>(noAssets),[recommendationState,setRecommendationState]=useState<'idle'|'loading'|'ready'|'error'>('idle'),[deep,setDeep]=useState(false);
 const recommendationAbort=useRef<AbortController|null>(null);
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[paging,setPaging]=useState(false),[failure,setFailure]=useState(false),[moreFailure,setMoreFailure]=useState(false),[busy,setBusy]=useState(false);
 const readAbort=useRef<AbortController|null>(null),cache=useRef(new Map<string,{page:ShopDirectoryPage;assets:Assets;offset:number;time:number}>());
 const list=useRef<FlatList<ShopDirectoryRow>>(null),sequence=useRef(0),offset=useRef(0),pending=useRef(false),alive=useRef(true),mutation=useRef(false),activeRef=useRef(active);
 useEffect(()=>{activeRef.current=active;},[active]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;sequence.current++;readAbort.current?.abort();recommendationAbort.current?.abort();cache.current.clear();};},[]);
 useEffect(()=>{const timer=setTimeout(()=>setQ(old=>old.query===input.trim()?old:{...old,query:input.trim()}),300);return()=>clearTimeout(timer);},[input]);
 const load=useCallback(async(reset:boolean,refresh=false,retain=false)=>{
  if(!activeRef.current||(!reset&&pending.current))return;
  if(reset)readAbort.current?.abort();
  const controller=new AbortController();readAbort.current=controller;
  const ticket=reset?++sequence.current:sequence.current;
  const current=()=>alive.current&&ticket===sequence.current&&!controller.signal.aborted;
  const start=reset?0:offset.current, target=retain?Math.max(20,offset.current):20;
  const key=JSON.stringify(q);
  pending.current=true;setMoreFailure(false);
  if(reset){setFailure(false);if(refresh)setRefreshing(true);else setLoading(true);}else setPaging(true);
  try{
   let next=await readShopDirectory(marketId,q,start,controller.signal);
   if(!current())return;
   if(reset&&retain&&next.shops.length<target){
    // Refresh already-loaded pages concurrently, keeping the user's scroll in place.
    const offsets=Array.from({length:Math.max(0,Math.ceil(Math.min(target,next.total)/20)-1)},(_,i)=>(i+1)*20);
    for(let from=0;from<offsets.length;from+=3){
     const extras=await Promise.all(offsets.slice(from,from+3).map(at=>readShopDirectory(marketId,q,at,controller.signal)));
     if(!current())return;
     for(const extra of extras)next={...next,shops:[...next.shops,...extra.shops],cards:next.cards&&extra.cards?[...next.cards,...extra.cards]:undefined};
    }
   }
   const data=await readShopDirectoryAssets(marketId,next.shops,next.cards,controller.signal);
   if(!current())return;
   offset.current=start+next.shops.length;
   setPage(old=>reset?next:{...next,shops:[...new Map([...old.shops,...next.shops].map(row=>[row.business_id,row])).values()]});
   setAssets(old=>reset?data:{products:{...old.products,...data.products}});
   if(reset){cache.current.set(key,{page:next,assets:data,offset:next.shops.length,time:Date.now()});if(cache.current.size>8)cache.current.delete(cache.current.keys().next().value!);}
  }catch{if(current()){if(reset&&!refresh)setFailure(true);else if(reset)Alert.alert('Could not refresh shops','Your currently loaded shops are still available. Pull to retry.');else setMoreFailure(true);}}
  finally{if(current()){pending.current=false;setLoading(false);setRefreshing(false);setPaging(false);}}
 },[marketId,q]);
 const latestLoad=useRef(load);
 useEffect(()=>{latestLoad.current=load;},[load]);
 const loadRecommendations=useCallback(async()=>{
  recommendationAbort.current?.abort();const controller=new AbortController();recommendationAbort.current=controller;setRecommendationState('loading');
  try{const next=await readShopDirectory(marketId,{...defaults,tab:'recommended'},0,controller.signal);const data=await readShopDirectoryAssets(marketId,next.shops.slice(0,4),next.cards,controller.signal);
   if(alive.current&&!controller.signal.aborted){setRecommendations(next.shops.slice(0,4));setRecommendationAssets(data);setRecommendationState('ready');}
  }catch{if(alive.current&&!controller.signal.aborted)setRecommendationState('error');}
 },[marketId]);
 const canRecommend=active&&q.tab==='following'&&!q.query&&!q.category&&q.status==='all'&&!q.seasonal&&!q.delivery&&!manage&&!loading&&!failure&&page.shops.length>=page.total;
 useEffect(()=>{if(!canRecommend){recommendationAbort.current?.abort();setRecommendationState('idle');setRecommendations([]);setRecommendationAssets(noAssets);return;}void loadRecommendations();return()=>recommendationAbort.current?.abort();},[canRecommend,loadRecommendations]);
 const previousQuery=useRef<ShopDirectoryQuery|null>(null);
 useEffect(()=>{
  if(!active)return;
  const same=previousQuery.current===q;previousQuery.current=q;
  if(!same){
   offset.current=0;list.current?.scrollToOffset({offset:0,animated:false});setSelected([]);setDeep(false);
   const cached=cache.current.get(JSON.stringify(q));
   if(cached&&Date.now()-cached.time<30000){setPage(cached.page);setAssets(cached.assets);setLoading(false);setFailure(false);offset.current=cached.offset;void load(true,true);return;}
  }
  void load(true,same,same);
 },[active,q,load]);
 const dismiss=()=>{if(rowMenu){setRowMenu(null);return true;}if(menu){setMenu(null);return true;}if(manage){setManage(false);setSelected([]);return true;}return false;};
 usePreviewOverlayBack(dismiss);
 const change=(patch:Partial<ShopDirectoryQuery>)=>{setMenu(null);setRowMenu(null);setQ(old=>({...old,...patch}));};
 const switchTab=(tab:ShopDirectoryTab)=>{setManage(false);setSelected([]);setExpanded(tab==='recommended'||tab==='frequent'||tab==='purchased');change({tab,category:null,status:'all',sort:'recent',seasonal:false,delivery:false,related:null});};
 const toggleSelect=(id:string)=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id].slice(0,50));
 const act=async(ids:string[],action:'follow'|'unfollow'|'special'|'unspecial')=>{
  if(mutation.current||!ids.length)return;mutation.current=true;setBusy(true);setRowMenu(null);
  try{await changeShopDirectory(marketId,ids,action);cache.current.clear();setRecommendations(old=>old.filter(r=>!ids.includes(r.business_id)));notifyGeneralPreferencesChanged(ownerId,marketId);if(alive.current){setSelected([]);void latestLoad.current(true,true,true);}}
  catch{if(alive.current)Alert.alert('Shop preferences','Could not save your changes. Please try again.');}
  finally{mutation.current=false;if(alive.current)setBusy(false);}
 };
 const confirmUnfollow=(ids:string[])=>Alert.alert('Unfollow '+(ids.length===1?'shop':ids.length+' shops')+'?','You can follow them again from their shop.',[{text:'Cancel',style:'cancel'},{text:'Unfollow',style:'destructive',onPress:()=>void act(ids,'unfollow')}]);
 const chip=(label:string,fn:()=>void,selectedChip=false,icon?:React.ComponentProps<typeof MaterialCommunityIcons>['name'])=>
  <Pressable accessibilityRole="button" accessibilityState={{selected:selectedChip}} onPress={fn} style={[s.chip,selectedChip&&{backgroundColor:c.blush,borderColor:c.accent}]}><Text numberOfLines={1} style={[s.chipText,selectedChip&&{color:c.accent}]}>{label}</Text>{icon?<MaterialCommunityIcons name={icon} size={15} color={selectedChip?c.accent:c.muted}/>:null}</Pressable>;
 const choice=(label:string,checked:boolean,fn:()=>void,key=label)=><Pressable key={key} style={s.choice} accessibilityRole="button" accessibilityState={{selected:checked}} onPress={fn}><Text style={[s.text,checked&&{color:c.accent}]}>{label}</Text>{checked?<MaterialCommunityIcons name="check" size={20} color={c.accent}/>:null}</Pressable>;
 const findSimilarShop=(r:ShopDirectoryRow)=>{setExpanded(true);setManage(false);change({tab:'recommended',related:r.business_id,category:null,status:'all',seasonal:false,delivery:false,sort:'activity',query:''});setInput('');};
 const renderRow=({item:r}:{item:ShopDirectoryRow},recommended=false)=>{
  const store=recommended?recommendationAssets:assets;
  const products=(r.product_ids??[]).flatMap(id=>store.products[id]?[store.products[id]]:[]),representative=products[0];
  const visit=()=>{if(representative)onShop(representative);else Alert.alert('Shop unavailable','This shop has no available products in your market.');};
  const name=r.name||'Unavailable shop';
  return <View style={s.shop} testID={'general-followed-shop-'+r.business_id}>
   <View style={s.shopHead}>
    {manage?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:selected.includes(r.business_id)}} onPress={()=>toggleSelect(r.business_id)} style={s.check}><MaterialCommunityIcons name={selected.includes(r.business_id)?'checkbox-marked':'checkbox-blank-outline'} size={23} color={c.accent}/></Pressable>:null}
    <Pressable accessibilityRole="button" accessibilityLabel={'Visit '+name} onPress={manage?()=>toggleSelect(r.business_id):visit} style={s.shopIdentity}>
     {r.logo_url?<Image source={{uri:r.logo_url}} style={s.avatar}/>:<View style={s.initials}><Text style={{color:c.accent,fontWeight:'700',fontSize:18}}>{name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</Text></View>}
     <View style={{flex:1}}><Text numberOfLines={2} style={s.shopName}>{name}{r.special?'  ★':''}</Text>
      <Text numberOfLines={2} style={s.note}>{[!r.available?'Unavailable in this market':null,r.new_count?r.new_count+' new':null,r.followed_at?'Followed '+favsAge(r.followed_at):null,recommended||q.tab==='recommended'||q.tab==='frequent'?r.followers+' followers':null,q.tab==='purchased'||q.tab==='delivery'&&r.purchases>0?r.purchases+' completed '+(r.purchases===1?'purchase':'purchases'):null,q.tab==='frequent'?r.visits+' visit days':null,r.service_status==='open'?'Open now':r.service_status==='closed'?'Closed':r.service_status==='temporarily_closed'?'Temporarily closed':r.service_status==='not_configured'?'Hours not set':null].filter(Boolean).join(' · ')}</Text>
     </View>
    </Pressable>
    {!manage?<View style={s.actions}><Pressable accessibilityRole="button" disabled={busy||!r.available} onPress={r.followed_at?visit:()=>void act([r.business_id],'follow')} style={[s.actionButton,!r.followed_at&&{backgroundColor:c.accent,borderColor:c.accent}]}><Text style={{fontSize:12,fontWeight:'600',color:r.followed_at?c.accent:'#fff'}}>{r.followed_at?(r.available?'Visit shop':'Unavailable'):'+ Follow'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'More options for '+name} onPress={()=>{setMenu(null);setRowMenu(old=>old===r.business_id?null:r.business_id);}} hitSlop={8}><MaterialCommunityIcons name="dots-horizontal" size={24} color={c.muted}/></Pressable></View>:null}
   </View>
   {(r.offer||r.live||r.seasonal||r.deliverable||r.fast_verified)&&<View style={s.tags}>{r.offer?<Text style={s.tag}>Offers</Text>:null}{r.live?<Text style={s.tag}>Live now</Text>:null}{r.seasonal?<Text style={s.tag}>Seasonal</Text>:null}{q.tab==='delivery'?(r.fast_delivery_minutes!=null&&r.service_status==='open'?<Text style={s.tag}>Verified within {r.fast_delivery_minutes} min in your area</Text>:<Text style={s.note}>{r.service_status==='closed'||r.service_status==='temporarily_closed'?'Currently closed':r.fast_delivery_minutes==null?'Fast delivery not verified for your address':'Delivery speed unavailable'}</Text>):r.deliverable?<Text style={s.tag}>Delivery available</Text>:null}</View>}
   {rowMenu===r.business_id?<View style={s.rowMenu}>
    {representative?choice('Visit shop',false,visit):null}
    {r.followed_at?choice(r.special?'Remove special follow':'Special follow',r.special,()=>void act([r.business_id],r.special?'unspecial':'special')):null}
    {r.available?choice('Find similar shops',false,()=>findSimilarShop(r)):null}
    {r.followed_at?choice('Unfollow shop',false,()=>{setRowMenu(null);confirmUnfollow([r.business_id]);}):choice('Follow shop',false,()=>void act([r.business_id],'follow'))}
   </View>:null}
   {(recommended||q.tab==='recommended')&&!manage&&r.available?<Pressable accessibilityRole="button" accessibilityLabel={'Find similar shops to '+name} onPress={()=>findSimilarShop(r)} style={{alignSelf:'flex-end',marginTop:7}}><Text style={{color:c.accent,fontSize:12}}>Find similar shops</Text></Pressable>:null}
   {(expanded||recommended)&&!manage&&products.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.products}>{products.map(p=><ProductStripTile key={p.id} p={p} marketId={marketId} onPress={()=>onProduct(p)} onSimilar={()=>onSimilar(p)}/>)}</ScrollView>:null}
   {(expanded||recommended)&&!manage&&r.activity?<Text style={[s.note,{marginTop:8}]}>Updated {favsAge(r.activity)}</Text>:null}
  </View>;
 };
 const emptyMessage=q.tab==='delivery'&&q.delivery&&!page.has_address?'Add a saved address in Me to find shops delivering to your area.':q.query||q.category||q.status!=='all'||q.seasonal||q.delivery?'No shops match these filters.':q.tab==='following'?'Follow a shop to see its updates here.':q.tab==='frequent'?'Shops you visit on at least two days in the past month will appear here.':q.tab==='purchased'?'Shops with completed purchases will appear here.':q.tab==='delivery'?'No shops currently meet the verified fast delivery criteria.':'No matching shops available.';
 return <SafeAreaView edges={['top','bottom']} style={s.screen} testID="general-followed-shops-workspace">
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={()=>{if(!dismiss())onBack();}} style={s.icon}><MaterialCommunityIcons name="chevron-left" size={30} color={c.ink}/></Pressable><View style={{flex:1}}><Text style={s.title}>Followed shops</Text><Text style={s.note}>{loading?'':page.following_count+' following · Wantiss'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Manage followed shops" onPress={()=>{if(manage){setManage(false);setSelected([]);}else{switchTab('following');setManage(true);}}} style={s.icon}><Text style={{color:c.accent,fontWeight:'600'}}>{manage?'Done':'Manage'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="More shop options" onPress={()=>setMenu(menu==='more'?null:'more')} style={s.icon}><MaterialCommunityIcons name="dots-horizontal" size={25} color={c.ink}/></Pressable></View>
  <View style={s.search}><MaterialCommunityIcons name="magnify" size={23} color={c.muted}/><TextInput value={input} onChangeText={setInput} onSubmitEditing={()=>change({query:input.trim()})} maxLength={120} returnKeyType="search" placeholder="Search shops or products" placeholderTextColor={c.muted} style={s.input}/>{input?<Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={()=>setInput('')}><MaterialCommunityIcons name="close-circle" color={c.muted} size={19}/></Pressable>:null}</View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={s.tabs}>{tabs.map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:q.tab===id}} onPress={()=>switchTab(id)} style={[s.tab,q.tab===id&&{borderBottomColor:c.accent}]}><Text style={[s.tabText,q.tab===id&&{color:c.accent,fontWeight:'700'}]}>{label}{id==='following'&&!loading?' '+page.following_count:''}</Text></Pressable>)}</ScrollView>
  <View style={s.filters}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
   {q.tab==='delivery'?chip('Delivers to me',()=>change({delivery:!q.delivery}),q.delivery):null}
   {q.tab==='delivery'?chip('Frequent orders',()=>change({status:q.status==='frequent_orders'?'all':'frequent_orders'}),q.status==='frequent_orders'):chip('Seasonal',()=>change({seasonal:!q.seasonal}),q.seasonal)}
   {chip(statuses.find(([id])=>id===q.status)![1],()=>setMenu(menu==='status'?null:'status'),q.status!=='all','chevron-down')}
   {chip(q.category??'Category',()=>setMenu(menu==='category'?null:'category'),!!q.category,'chevron-down')}
   {chip(sorts.find(([id])=>id===q.sort)![1],()=>setMenu(menu==='sort'?null:'sort'),q.sort!=='recent','chevron-down')}
  </ScrollView><Pressable accessibilityRole="button" accessibilityLabel="Advanced shop filters" onPress={()=>setMenu(menu==='filters'?null:'filters')} style={s.icon}><MaterialCommunityIcons name="filter-variant" size={23} color={q.delivery?c.accent:c.ink}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={expanded?'Compact shop list':'Expanded shop list'} onPress={()=>setExpanded(old=>!old)} style={s.icon}><MaterialCommunityIcons name={expanded?'view-list-outline':'view-grid-outline'} size={23} color={c.accent}/></Pressable></View>
  {q.related?<View style={s.related}><Text style={s.text}>Similar shops</Text><Pressable onPress={()=>change({related:null})}><MaterialCommunityIcons name="close" size={20} color={c.muted}/></Pressable></View>:null}
  {menu?<View style={s.menu}>
   {menu==='status'?statuses.filter(([id])=>id!=='frequent_orders'||q.tab==='delivery').map(([id,label])=>choice(label+(page.status_counts?.[id]!==undefined?' ('+page.status_counts[id]+')':''),q.status===id,()=>change({status:id}),id)):null}
   {menu==='sort'?sorts.map(([id,label])=>choice(label,q.sort===id,()=>change({sort:id}),id)):null}
   {menu==='category'?<ScrollView style={{maxHeight:250}} nestedScrollEnabled>{choice('All categories',!q.category,()=>change({category:null}))}{page.categories.map(cat=>choice(cat+(page.category_counts?.[cat]!==undefined?' ('+page.category_counts[cat]+')':''),q.category===cat,()=>change({category:cat}),cat))}</ScrollView>:null}
   {menu==='filters'?<>{choice('Delivers to my saved address',q.delivery,()=>change({delivery:!q.delivery}))}{choice('Seasonal updates',q.seasonal,()=>change({seasonal:!q.seasonal}))}{choice('Special follows',q.status==='special',()=>change({status:q.status==='special'?'all':'special'}))}{choice('Reset filters',false,()=>change({category:null,status:'all',seasonal:false,delivery:false,sort:'recent',related:null}))}</>:null}
   {menu==='more'?<>{choice('Manage followed shops',manage,()=>{switchTab('following');setManage(true);})}{choice(expanded?'Compact display':'Expanded display',expanded,()=>{setExpanded(!expanded);setMenu(null);})}{choice('Refresh',false,()=>{setMenu(null);void load(true,true,true);})}</>:null}
  </View>:null}
  {manage?<View style={s.manageBar}><Pressable accessibilityRole="button" onPress={()=>setSelected(selected.length?[]:page.shops.filter(r=>r.followed_at).slice(0,50).map(r=>r.business_id))}><Text style={s.text}>{selected.length?'Clear selection':'Select loaded'}</Text></Pressable><Text style={s.note}>{selected.length} selected</Text></View>:null}
  {q.tab==='delivery'?<Text style={[s.note,{paddingHorizontal:16,paddingVertical:6}]}>Fast delivery is verified using completed local deliveries. Address eligibility and current opening status determine availability.</Text>:null}
  {loading?<View style={s.center}><ActivityIndicator color={c.accent}/></View>:failure?<View style={s.center}><Text style={s.text}>Could not load shops.</Text>{chip('Try again',()=>void load(true))}</View>:<FlatList ref={list} data={page.shops} keyExtractor={r=>r.business_id} renderItem={item=>renderRow(item)} onScroll={event=>setDeep(event.nativeEvent.contentOffset.y>400)} scrollEventThrottle={64} extraData={[expanded,manage,selected,rowMenu,busy]} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:manage?25:15,flexGrow:1}} refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.accent} onRefresh={()=>void load(true,true,true)}/>} onEndReachedThreshold={0.4} onEndReached={()=>{if(!moreFailure&&offset.current<page.total&&!pending.current)void load(false);}} ListEmptyComponent={<View style={s.center}><MaterialCommunityIcons name="storefront-outline" color={c.muted} size={42}/><Text style={[s.text,{textAlign:'center'}]}>{emptyMessage}</Text>{q.tab==='following'?chip('Discover shops',()=>switchTab('recommended')):null}</View>} ListFooterComponent={canRecommend?<View>{page.shops.length>0?<Text style={[s.note,{textAlign:'center',padding:14}]}>{page.total} {page.total===1?'shop':'shops'}</Text>:null}{recommendationState==='loading'?<ActivityIndicator color={c.accent} style={{margin:12}}/>:recommendationState==='error'?<View style={s.center}>{chip('Retry recommendations',()=>void loadRecommendations())}</View>:recommendations.length?<><Text style={[s.shopName,{margin:16}]}>Recommended for you</Text>{recommendations.map(row=><View key={row.business_id}>{renderRow({item:row},true)}</View>)}<View style={s.center}>{chip('More recommendations',()=>switchTab('recommended'))}</View></>:null}</View>:paging?<ActivityIndicator color={c.accent} style={{margin:12}}/>:moreFailure?<View style={s.center}>{chip('Retry loading more',()=>void load(false))}</View>:page.shops.length>=page.total&&page.total>0?<Text style={[s.note,{textAlign:'center',padding:14}]}>{page.total} {page.total===1?'shop':'shops'}</Text>:null}/>}
  {manage?<View style={s.bottom}><Pressable accessibilityRole="button" disabled={!selected.length||busy} style={[s.chip,{opacity:!selected.length||busy?0.45:1}]} onPress={()=>void act(selected,'special')}><Text style={s.chipText}>Special follow</Text></Pressable><Pressable accessibilityRole="button" disabled={!selected.length||busy} style={[s.bulk,{opacity:!selected.length||busy?0.45:1}]} onPress={()=>confirmUnfollow(selected)}><Text style={{color:'#fff',fontWeight:'600'}}>Unfollow{selected.length?' ('+selected.length+')':''}</Text></Pressable></View>:null}
  {deep&&!manage?<PreviewReturnTopButton testID="general-followed-shops-return-top" bottom={16} right={10} onPress={()=>list.current?.scrollToOffset({offset:0,animated:true})}/>:null}
  {busy?<ActivityIndicator color={c.accent} style={{position:'absolute',top:8,right:8}}/>:null}
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#FFFFFF'},header:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingVertical:8,gap:6},
 icon:{padding:8,alignItems:'center',justifyContent:'center'},title:{fontFamily:F_INTER,fontSize:23,fontWeight:'700',color:baseColors.ink},
 note:{fontFamily:F_INTER,fontSize:12,color:baseColors.muted},text:{fontFamily:F_INTER,fontSize:15,color:baseColors.ink},
 search:{flexDirection:'row',alignItems:'center',marginHorizontal:16,marginBottom:8,borderColor:baseColors.gold,borderWidth:1,borderRadius:13,paddingHorizontal:12,gap:8,minHeight:45,backgroundColor:baseColors.soft},
 input:{flex:1,color:baseColors.ink,fontFamily:F_INTER,fontSize:15,paddingVertical:9},
 tabs:{paddingHorizontal:12,gap:18},tab:{paddingVertical:13,borderBottomWidth:3,borderBottomColor:'transparent'},tabText:{fontFamily:F_INTER,fontSize:15,color:baseColors.ink},
 filters:{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderBottomColor:baseColors.line,paddingVertical:7,paddingRight:7},filterRow:{paddingHorizontal:12,gap:7,alignItems:'center'},
 chip:{maxWidth:180,borderRadius:8,paddingVertical:8,paddingHorizontal:11,flexDirection:'row',alignItems:'center',gap:3,borderWidth:1,borderColor:baseColors.line,backgroundColor:baseColors.soft},chipText:{fontFamily:F_INTER,fontSize:12,color:baseColors.ink},
 menu:{marginHorizontal:12,marginBottom:7,borderRadius:12,borderWidth:1,borderColor:baseColors.line,backgroundColor:baseColors.surface,paddingHorizontal:12},
 choice:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:12,gap:10},related:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:16,paddingVertical:8},
 shop:{paddingHorizontal:16,paddingVertical:15,borderBottomWidth:1,borderBottomColor:baseColors.line},shopHead:{flexDirection:'row',alignItems:'center',gap:9},shopIdentity:{flex:1,flexDirection:'row',alignItems:'center',gap:10},
 avatar:{width:49,height:49,borderRadius:15,backgroundColor:baseColors.soft},initials:{width:49,height:49,borderRadius:15,backgroundColor:baseColors.blush,alignItems:'center',justifyContent:'center'},
 shopName:{fontFamily:F_INTER,fontSize:16,fontWeight:'600',color:baseColors.ink,marginBottom:3},check:{padding:3},
 actions:{flexDirection:'row',alignItems:'center',gap:9},actionButton:{borderRadius:9,borderWidth:1,borderColor:baseColors.accent,paddingVertical:8,paddingHorizontal:11},
 tags:{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:8,marginLeft:59},tag:{fontSize:11,color:baseColors.accent,backgroundColor:baseColors.blush,paddingHorizontal:7,paddingVertical:3,borderRadius:4},
 rowMenu:{paddingHorizontal:12,borderRadius:10,backgroundColor:baseColors.soft,marginTop:10},
 products:{gap:9,paddingTop:13},product:{width:112},photo:{width:112,height:112,borderRadius:8,backgroundColor:baseColors.soft},noPhoto:{justifyContent:'center',alignItems:'center'},productTitle:{fontSize:12,color:baseColors.ink,marginTop:5},
 previous:{fontSize:10,color:baseColors.muted,textDecorationLine:'line-through'},similar:{marginTop:5,borderWidth:1,borderColor:baseColors.line,borderRadius:6,alignItems:'center',paddingVertical:5},
 center:{flex:1,minHeight:120,justifyContent:'center',alignItems:'center',padding:22,gap:14},manageBar:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:16,paddingVertical:10,backgroundColor:baseColors.soft},bottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,padding:14,borderTopWidth:1,borderTopColor:baseColors.line},bulk:{backgroundColor:baseColors.accent,borderRadius:10,padding:12,flex:1,alignItems:'center'},
});
