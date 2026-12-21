import {VisualSearchLimitNotice,useVisualSearchRemaining} from './VisualSearchLimitNotice';
import type {VisualSearchFailure} from '../../../lib/visualSearchLimit';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Animated,Image,Keyboard,PanResponder,Pressable,ScrollView,StatusBar,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {Feather as Icon} from '@expo/vector-icons';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {FULL_VISUAL_CROP,visualSheetHeight,type VisualCrop} from '../../../lib/visualCrop';
import {VisualCropEditor} from './VisualCropEditor';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {generalMoney,type GeneralProduct,type GeneralVisualResults} from '../../../lib/generalCommerce';
import {generalCardTitle} from '../../../lib/generalCardFacts';
import {displayedComparison} from '../../../lib/marketSearch';
import type {WantissLocale} from '../../../lib/locales';
import {DEFAULT_VISUAL_FILTERS,filterVisualProducts,visualCategories,type VisualFilters,type VisualSort} from '../../../lib/homeVisualSearchModel';
import {GeneralCoverMedia,useGeneralCover} from './GeneralCoverMedia';
import {generalEngagementLabel,marketSearchCopy} from './MarketSearchPresentation';
import {F_INTER,MAGENTA,PINK_BG} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

type Props={
 dark:boolean;marketId?:string;ownerId?:string;offline:boolean;busy:boolean;photo?:string;
 visual?:GeneralVisualResults;failed:boolean;failure?:VisualSearchFailure;notice?:string;filters:VisualFilters;onFilters:(value:VisualFilters)=>void;
 initialOffset?:number;onOffset:(offset:number)=>void;onClose:()=>void;onTake:()=>void;onChoose:()=>void;onRetry:()=>void;crop?:VisualCrop;cropSearching?:boolean;onCropChange?:(value:VisualCrop)=>void;onCropCommit?:(value:VisualCrop)=>void;
 onProduct?:(product:GeneralProduct)=>void;onShop?:(product:GeneralProduct)=>void;exactMatches?:React.ReactNode;
};
const sorts:readonly [VisualSort,string][]=[['match','Best match'],['sales','Most sold']];

export function HomeVisualSearchView(props:Props){
 const {dark,marketId,ownerId,offline,busy,photo,visual,failed,failure,notice,filters,onFilters,onOffset,onClose,onTake,onChoose,onRetry,crop=FULL_VISUAL_CROP,cropSearching,onCropChange,onCropCommit,onProduct,onShop,exactMatches}=props;
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const c={bg:dark?MAIN_DARK.background:'#FFF',surface:dark?MAIN_DARK.surface:'#FFF',ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',accent:dark?MAIN_DARK.accent:MAGENTA,soft:dark?MAIN_DARK.pink:PINK_BG,line:dark?MAIN_DARK.line:'#EDE5E9'};
 const {height}=useWindowDimensions(),insets=useSafeAreaInsets();
 const [sheetHeight,setSheetHeight]=useState(()=>visualSheetHeight(height*.57,height,insets.top,150));
 const drag=useRef({height:sheetHeight,start:sheetHeight,window:height,inset:insets.top});drag.current.height=sheetHeight;drag.current.window=height;drag.current.inset=insets.top;
 const sheetGesture=useRef(PanResponder.create({onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,onPanResponderGrant:()=>{drag.current.start=drag.current.height;},onPanResponderMove:(_,g)=>{const d=drag.current;setSheetHeight(visualSheetHeight(d.start-g.dy,d.window,d.inset,150));},onPanResponderRelease:(_,g)=>{const d=drag.current;setSheetHeight(visualSheetHeight(d.start-g.dy,d.window,d.inset,150));}})).current;
 useEffect(()=>setSheetHeight(current=>visualSheetHeight(current,height,insets.top,150)),[height,insets.top]);
 const matches=useMemo(()=>filterVisualProducts(visual?.products??[],filters),[visual,filters]);
 const categories=useMemo(()=>visualCategories(visual?.products??[]),[visual]);
 const list=useRef<ScrollView>(null),restore=useRef(props.initialOffset??0);
 const change=(value:VisualFilters)=>{restore.current=0;list.current?.scrollTo({y:0,animated:false});onOffset(0);onFilters(value);};
 const remaining=useVisualSearchRemaining(failure?.retryAt);
 const ready=!!marketId&&!offline;
 const label={fontSize:13,color:c.ink};
 const iconButton=(name:React.ComponentProps<typeof Icon>['name'],text:string,action:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={t(text)} disabled={disabled} onPress={action} style={[s.icon,{opacity:disabled ? .45 : 1}]}><Icon name={name} size={23} color={c.ink}/></Pressable>;
 const empty=(message:string,action?:()=>void,actionLabel='Retry')=><View style={s.empty}><Icon name="image" size={32} color={c.accent}/><Text style={{...label,textAlign:'center'}} accessibilityLiveRegion="polite">{t(message)}</Text>{action?<Pressable accessibilityRole="button" onPress={action} style={{padding:12}}><Text style={{color:c.accent,fontSize:14}}>{t(actionLabel)}</Text></Pressable>:null}</View>;

 if(photo&&busy&&!cropSearching)return <PhotoScan photo={photo} accent={c.accent} onClose={onClose}/>;
 return <View style={{flex:1,backgroundColor:photo?'rgba(15,10,18,.82)':c.bg}} testID="home-visual-search">
  <StatusBar barStyle={photo?'light-content':dark?'light-content':'dark-content'}/>
  {photo?<View style={{flex:1,paddingTop:insets.top}}><VisualCropEditor uri={photo} crop={crop} onChange={onCropChange??(()=>{})} onCommit={onCropCommit??(()=>{})}/></View>:null}
  <SafeAreaView edges={['bottom']} style={[{backgroundColor:c.bg,overflow:'hidden'},photo?{height:sheetHeight,borderTopLeftRadius:24,borderTopRightRadius:24}:{flex:1}]}>
  {photo?<View testID="home-visual-sheet-drag" accessible accessibilityRole="adjustable" accessibilityLabel={t('Resize results')} accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={e=>setSheetHeight(current=>visualSheetHeight(current+(e.nativeEvent.actionName==='increment'?80:-80),height,insets.top,150))} style={{height:26,justifyContent:'center',alignItems:'center'}} {...sheetGesture.panHandlers}><View style={{width:36,height:4,borderRadius:2,backgroundColor:dark?MAIN_DARK.muted:'#BFB7BE'}}/></View>:null}
  <ScrollView ref={list} testID="home-visual-sheet-scroll" style={{flex:1}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:24}} scrollEventThrottle={32} onScroll={event=>onOffset(Math.max(0,event.nativeEvent.contentOffset.y))} onScrollBeginDrag={()=>{restore.current=0;}} onContentSizeChange={()=>{if(restore.current>0){list.current?.scrollTo({y:restore.current,animated:false});restore.current=0;}}}>
  <View style={[s.header,{backgroundColor:c.surface,borderColor:c.line}]} testID="visual-results-search-row">
   {photo?<Pressable accessibilityRole="button" accessibilityLabel={t('Change photo')} disabled={!ready||busy||remaining>0} onPress={onTake}>
    <Image source={{uri:photo}} style={{width:49,height:49,borderRadius:7,backgroundColor:c.soft}} resizeMode="cover" accessibilityLabel={t('Selected photo')}/>
   </Pressable>:null}
   <View style={[s.inputFrame,{backgroundColor:c.soft}]}>
    <TextInput accessibilityLabel={t('Filter visual matches')} placeholder={t('Filter visual matches')} placeholderTextColor={c.muted} value={filters.query} maxLength={120} onChangeText={query=>change({...filters,query})} onSubmitEditing={Keyboard.dismiss} returnKeyType="search" style={{flex:1,minWidth:0,fontSize:14,color:c.ink,paddingVertical:10}}/>
    {filters.query?iconButton('x','Clear filters',()=>change({...filters,query:''})):null}
    <Pressable accessibilityRole="button" accessibilityLabel={t('Filter visual matches')} onPress={Keyboard.dismiss} style={s.searchIcon}><Icon name="search" color={c.accent} size={24}/></Pressable>
   </View>
   {iconButton('x','Close',onClose)}
  </View>
  {!ready?<View style={{paddingHorizontal:12,paddingTop:8}}><Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13}}>{t(offline?'Reconnect to search.':'Choose a shopping country to search.')}</Text></View>:null}
  {!photo?empty(notice||'Photo search unavailable. Try again.',ready?onTake:undefined,'Take a photo'):<>
   {visual?.products.length?<View style={{borderBottomWidth:.5,borderColor:c.line}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.categoryRow}>
     {[{id:null,label:t('All matches')},...categories].map(row=><Pressable key={row.id??'all'} accessibilityRole="button" accessibilityState={{selected:filters.category===row.id}} onPress={()=>change({...filters,category:row.id})} style={[s.chip,{backgroundColor:filters.category===row.id?c.soft:c.surface}]}><Text style={{fontSize:12,color:filters.category===row.id?c.accent:c.muted}}>{row.label}</Text></Pressable>)}
    </ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.sortRow}>
     {sorts.map(([id,name])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:filters.sort===id}} onPress={()=>change({...filters,sort:id})} style={{paddingVertical:9,paddingHorizontal:9,borderBottomWidth:filters.sort===id?2:0,borderColor:c.accent}}><Text style={{fontSize:12,color:filters.sort===id?c.accent:c.muted,fontWeight:filters.sort===id?'400':'400'}}>{t(name)}</Text></Pressable>)}
     <Pressable accessibilityRole="button" accessibilityLabel={t(filters.sort==='priceLow'?'Price: low to high':filters.sort==='priceHigh'?'Price: high to low':'Price')}
      accessibilityState={{selected:filters.sort==='priceLow'||filters.sort==='priceHigh'}} onPress={()=>change({...filters,sort:filters.sort==='priceLow'?'priceHigh':'priceLow'})}
      style={{flexDirection:'row',alignItems:'center',gap:4,paddingVertical:9,paddingHorizontal:12,borderBottomWidth:filters.sort==='priceLow'||filters.sort==='priceHigh'?2:0,borderColor:c.accent}}>
      <Text style={{fontSize:12,color:filters.sort==='priceLow'||filters.sort==='priceHigh'?c.accent:c.muted}}>{t('Price')}</Text>
      <Icon name={filters.sort==='priceLow'?'arrow-up':filters.sort==='priceHigh'?'arrow-down':'chevrons-down'} color={filters.sort==='priceLow'||filters.sort==='priceHigh'?c.accent:c.muted} size={14}/>
     </Pressable>
    </ScrollView>
   </View>:null}
   <View style={{paddingHorizontal:6,paddingTop:5}}>
    {busy?<ActivityIndicator color={c.accent}/>:null}
    {failed?(failure?.retryAt!==undefined?<VisualSearchLimitNotice failure={failure} remaining={remaining} ink={c.ink} muted={c.muted} accent={c.accent} onRetry={ready&&!busy?onRetry:undefined}/>:empty(failure?.message||'Photo search unavailable. Try again.',ready&&!busy?onRetry:undefined)):null}
    {visual?<>
     {matches.length&&marketId&&ownerId&&onProduct?<GeneralCoverMedia marketId={marketId} ownerId={ownerId}><VisualProductGrid products={matches} marketId={marketId} dark={dark} locale={locale} onProduct={onProduct} onShop={onShop}/></GeneralCoverMedia>:!visual.products.length?empty('No visually similar products found.',ready?onChoose:undefined,'Change photo'):!matches.length?empty('No matches for these filters',()=>change({...DEFAULT_VISUAL_FILTERS}),'Clear filters'):null}
    </>:null}
    {exactMatches?<><Text style={{fontSize:14,fontWeight:'400',color:c.ink,paddingVertical:10}}>{t('Exact listing matches')}</Text>{exactMatches}</>:null}
    {notice?<Text accessibilityLiveRegion="polite" style={{color:c.muted,padding:12}}>{t(notice)}</Text>:null}
   </View>
  </>}
  </ScrollView>
 </SafeAreaView>
 </View>;
}
/** A photo-first comparison grid for image matching, separate from text search. */
function VisualProductGrid({products,...props}:{products:GeneralProduct[];marketId:string;dark:boolean;locale:WantissLocale;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 return <View style={{flexDirection:'row',gap:6}} testID="visual-product-grid">
  {[0,1].map(column=><View key={column} style={{flex:1,minWidth:0,gap:14}}>{products.filter((_,index)=>index%2===column).map(product=><VisualProductCard key={product.id} product={product} {...props}/>)}</View>)}
 </View>;
}
function VisualProductCard({product,marketId,dark,locale,onProduct,onShop}:{product:GeneralProduct;marketId:string;dark:boolean;locale:WantissLocale;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 const c={ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',accent:dark?MAIN_DARK.accent:MAGENTA,soft:dark?MAIN_DARK.pink:PINK_BG};
 const photo=useGeneralCover(marketId,product.id),comparison=displayedComparison(product),saving=Math.max(0,comparison-product.price_minor),engagement=generalEngagementLabel(product,locale);
 return <View testID="visual-product-card" style={{gap:4,minWidth:0}}>
  <Pressable accessibilityRole="button" accessibilityLabel={product.title} onPress={()=>onProduct(product)} testID="visual-product-photo" style={{aspectRatio:1,borderRadius:7,overflow:'hidden',backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}>
   {photo?.url?<Image source={{uri:photo.url}} resizeMode="cover" style={StyleSheet.absoluteFill}/>:<Icon accessibilityLabel={marketSearchCopy(locale).imageUnavailable} name="image" color={c.muted} size={25}/>}
  </Pressable>
  <View style={{paddingHorizontal:3,gap:3}}>
   <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,color:c.ink,fontSize:14,lineHeight:18,fontWeight:'400'}}>{generalCardTitle(product)}</Text></Pressable>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',gap:5}}>
    <Text style={{fontFamily:F_INTER,color:c.accent,fontSize:16,fontWeight:'400'}}>{generalMoney(product.price_minor,product.currency)}</Text>
    {engagement?<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:11}}>{engagement}</Text>:null}
   </View>
   {saving>0?<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',gap:5}}>
    <Text style={{fontSize:11,color:c.accent}}>{generalShoppingText('Save {amount}',locale,{amount:generalMoney(saving,product.currency)})}</Text>
    <Text style={{fontSize:11,color:c.muted,textDecorationLine:'line-through'}}>{generalMoney(comparison,product.currency)}</Text>
   </View>:null}
   {onShop?<Pressable accessibilityRole="button" accessibilityLabel={marketSearchCopy(locale).shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{flexDirection:'row',alignItems:'center',gap:2,alignSelf:'flex-start',maxWidth:'100%',paddingVertical:4,paddingHorizontal:6,backgroundColor:c.soft,borderRadius:5}}>
    <Text numberOfLines={1} style={{fontSize:11,color:c.muted,flexShrink:1}}>{product.merchant_name}</Text><Icon name="chevron-right" color={c.muted} size={13}/>
   </Pressable>:null}
  </View>
 </View>;
}
/** Full photo while matching; the results toolbar mounts only after scanning. */
function PhotoScan({photo,accent,onClose}:{photo:string;accent:string;onClose:()=>void}){
 const {locale}=useWantissLanguage(),t=(label:string)=>generalShoppingText(label,locale);
 const {height}=useWindowDimensions();
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const loop=Animated.loop(Animated.sequence([
   Animated.timing(progress,{toValue:1,duration:1200,useNativeDriver:true}),
   Animated.timing(progress,{toValue:0,duration:1200,useNativeDriver:true})
  ]));
  loop.start();return()=>loop.stop();
 },[progress]);
 return <View style={s.scanning} testID="visual-photo-scanning">
  <StatusBar barStyle="light-content"/>
  <Image source={{uri:photo}} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityLabel={t('Selected photo')}/>
  <View style={s.scrim}/>
  <Animated.View pointerEvents="none" style={[s.scanLine,{backgroundColor:accent,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[height*.12,height*.77]})}]}]}/>
  <SafeAreaView edges={['bottom']} style={s.scanBottom} pointerEvents="box-none">
   <View style={s.scanNotice}><ActivityIndicator color="#fff"/><Text style={{color:'#fff',fontSize:14}} accessibilityLiveRegion="polite">{t('Searching your photo…')}</Text></View>
   <Pressable accessibilityRole="button" onPress={onClose} style={s.cancel}><Text style={{color:'#fff',fontSize:15}}>{t('Cancel')}</Text></Pressable>
  </SafeAreaView>
 </View>;
}
const s=StyleSheet.create({
 header:{height:100,flexDirection:'row',alignItems:'flex-end',paddingHorizontal:10,paddingBottom:8,gap:8,borderBottomWidth:.5},
 icon:{minWidth:42,minHeight:49,alignItems:'center',justifyContent:'center'},
 searchIcon:{width:38,height:46,alignItems:'center',justifyContent:'center'},
 scanning:{flex:1,backgroundColor:'#000'},
 scrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#0002'},
 scanLine:{position:'absolute',left:0,right:0,top:0,height:2,opacity:.85},
 scanBottom:{position:'absolute',bottom:0,left:0,right:0,alignItems:'center',gap:12,paddingBottom:14},
 scanNotice:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:7,backgroundColor:'#0008',borderRadius:8},
 cancel:{paddingVertical:12,paddingHorizontal:25,backgroundColor:'#0008',borderRadius:18},
 inputFrame:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:4,borderRadius:9,paddingLeft:12,paddingRight:3,height:49},
 categoryRow:{gap:6,paddingHorizontal:8,paddingVertical:5,alignItems:'center'},
 chip:{paddingHorizontal:10,paddingVertical:8,borderRadius:5},
 sortRow:{paddingHorizontal:5,alignItems:'center'},
 empty:{paddingVertical:44,paddingHorizontal:24,alignItems:'center',gap:12},
});
