import React,{useEffect,useMemo,useRef} from 'react';
import {ActivityIndicator,Animated,Image,Keyboard,Pressable,ScrollView,StatusBar,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {SafeAreaView} from 'react-native-safe-area-context';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {type GeneralProduct,type GeneralVisualResults} from '../../../lib/generalCommerce';
import {DEFAULT_VISUAL_FILTERS,filterVisualProducts,visualCategories,type VisualFilters,type VisualSort} from '../../../lib/homeVisualSearchModel';
import {GeneralCoverMedia} from './GeneralCoverMedia';
import {marketSearchCopy,SearchProductResults} from './MarketSearchPresentation';
import {MAGENTA,PINK_BG} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

type Props={
 dark:boolean;marketId?:string;ownerId?:string;offline:boolean;busy:boolean;photo?:string;
 visual?:GeneralVisualResults;failed:boolean;notice?:string;filters:VisualFilters;onFilters:(value:VisualFilters)=>void;
 initialOffset?:number;onOffset:(offset:number)=>void;onClose:()=>void;onTake:()=>void;onChoose:()=>void;onRetry:()=>void;
 onProduct?:(product:GeneralProduct)=>void;onShop?:(product:GeneralProduct)=>void;exactMatches?:React.ReactNode;
};
const sorts:readonly [VisualSort,string][]=[['match','Best match'],['sales','Most sold'],['priceLow','Price: low to high'],['priceHigh','Price: high to low']];

export function HomeVisualSearchView(props:Props){
 const {dark,marketId,ownerId,offline,busy,photo,visual,failed,notice,filters,onFilters,onOffset,onClose,onTake,onChoose,onRetry,onProduct,onShop,exactMatches}=props;
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const c={bg:dark?MAIN_DARK.background:'#FFF',surface:dark?MAIN_DARK.surface:'#FFF',ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',accent:dark?MAIN_DARK.accent:MAGENTA,soft:dark?MAIN_DARK.pink:PINK_BG,line:dark?MAIN_DARK.line:'#EDE5E9'};
 const matches=useMemo(()=>filterVisualProducts(visual?.products??[],filters),[visual,filters]);
 const categories=useMemo(()=>visualCategories(visual?.products??[]),[visual]);
 const list=useRef<ScrollView>(null),restore=useRef(props.initialOffset??0);
 const change=(value:VisualFilters)=>{restore.current=0;list.current?.scrollTo({y:0,animated:false});onOffset(0);onFilters(value);};
 const ready=!!marketId&&!offline;
 const label={fontSize:13,color:c.ink};
 const iconButton=(name:React.ComponentProps<typeof Icon>['name'],text:string,action:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={t(text)} disabled={disabled} onPress={action} style={[s.icon,{opacity:disabled ? .45 : 1}]}><Icon name={name} size={23} color={c.ink}/></Pressable>;
 const empty=(message:string,action?:()=>void,actionLabel='Retry')=><View style={s.empty}><Icon name="image-search-outline" size={32} color={c.accent}/><Text style={{...label,textAlign:'center'}} accessibilityLiveRegion="polite">{t(message)}</Text>{action?<Pressable accessibilityRole="button" onPress={action} style={{padding:12}}><Text style={{color:c.accent,fontSize:14}}>{t(actionLabel)}</Text></Pressable>:null}</View>;

 if(photo&&busy)return <PhotoScan photo={photo} accent={c.accent} onClose={onClose}/>;
 return <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:c.bg}} testID="home-visual-search">
  <StatusBar barStyle={dark?'light-content':'dark-content'}/>
  <View style={[s.header,{backgroundColor:c.surface,borderColor:c.line}]} testID="visual-results-search-row">
   {photo?<Pressable accessibilityRole="button" accessibilityLabel={t('Change photo')} disabled={!ready||busy} onPress={onTake}>
    <Image source={{uri:photo}} style={{width:49,height:49,borderRadius:7,backgroundColor:c.soft}} resizeMode="cover" accessibilityLabel={t('Selected photo')}/>
   </Pressable>:null}
   <View style={[s.inputFrame,{backgroundColor:c.soft}]}>
    <TextInput accessibilityLabel={t('Filter visual matches')} placeholder={t('Filter visual matches')} placeholderTextColor={c.muted} value={filters.query} maxLength={120} onChangeText={query=>change({...filters,query})} onSubmitEditing={Keyboard.dismiss} returnKeyType="search" style={{flex:1,minWidth:0,fontSize:14,color:c.ink,paddingVertical:10}}/>
    {filters.query?iconButton('close','Clear filters',()=>change({...filters,query:''})):null}
    <Pressable accessibilityRole="button" accessibilityLabel={t('Filter visual matches')} onPress={Keyboard.dismiss} style={s.searchIcon}><Icon name="magnify" color={c.accent} size={24}/></Pressable>
   </View>
   {iconButton('close','Close',onClose)}
  </View>
  {!ready?<View style={{paddingHorizontal:12,paddingTop:8}}><Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13}}>{t(offline?'Reconnect to search.':'Choose a shopping country to search.')}</Text></View>:null}
  {!photo?empty(notice||'Photo search unavailable. Try again.',ready?onTake:undefined,'Take a photo'):<>
   {visual?.products.length?<View style={{borderBottomWidth:.5,borderColor:c.line}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.categoryRow}>
     {[{id:null,label:t('All matches')},...categories].map(row=><Pressable key={row.id??'all'} accessibilityRole="button" accessibilityState={{selected:filters.category===row.id}} onPress={()=>change({...filters,category:row.id})} style={[s.chip,{backgroundColor:filters.category===row.id?c.soft:c.surface}]}><Text style={{fontSize:12,color:filters.category===row.id?c.accent:c.muted}}>{row.label}</Text></Pressable>)}
    </ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.sortRow}>
     {sorts.map(([id,name])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:filters.sort===id}} onPress={()=>change({...filters,sort:id})} style={{paddingVertical:9,paddingHorizontal:9,borderBottomWidth:filters.sort===id?2:0,borderColor:c.accent}}><Text style={{fontSize:12,color:filters.sort===id?c.accent:c.muted,fontWeight:filters.sort===id?'500':'400'}}>{t(name)}</Text></Pressable>)}
    </ScrollView>
   </View>:null}
   <ScrollView ref={list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:6,paddingTop:5,paddingBottom:24}} scrollEventThrottle={32} onScroll={event=>onOffset(Math.max(0,event.nativeEvent.contentOffset.y))} onScrollBeginDrag={()=>{restore.current=0;}} onContentSizeChange={()=>{if(restore.current>0){list.current?.scrollTo({y:restore.current,animated:false});restore.current=0;}}}>
    {busy?<ActivityIndicator color={c.accent}/>:null}
    {failed?empty('Photo search unavailable. Try again.',ready&&!busy?onRetry:undefined):null}
    {visual?<>
     {visual.indexPending?<View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:10}}><Text accessibilityLiveRegion="polite" style={{flex:1,color:c.muted,fontSize:12}}>{t('Some catalogue photos are still being indexed.')}</Text><Pressable accessibilityRole="button" disabled={!ready||busy} onPress={onRetry} style={{padding:8}}><Text style={{color:c.accent}}>{t('Retry')}</Text></Pressable></View>:null}
     {matches.length&&marketId&&ownerId&&onProduct?<GeneralCoverMedia marketId={marketId} ownerId={ownerId}><SearchProductResults products={matches} marketId={marketId} dark={dark} words={marketSearchCopy(locale)} locale={locale} list={false} shops={false} tab="browse" browseColumns={2} onProduct={onProduct} onShop={onShop}/></GeneralCoverMedia>:!visual.products.length?empty('No visually similar products found.',ready?onChoose:undefined,'Change photo'):!matches.length?empty('No matches for these filters',()=>change({...DEFAULT_VISUAL_FILTERS}),'Clear filters'):null}
    </>:null}
    {exactMatches?<><Text style={{fontSize:14,fontWeight:'500',color:c.ink,paddingVertical:10}}>{t('Exact listing matches')}</Text>{exactMatches}</>:null}
    {notice?<Text accessibilityLiveRegion="polite" style={{color:c.muted,padding:12}}>{t(notice)}</Text>:null}
   </ScrollView>
  </>}
 </SafeAreaView>;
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
  <StatusBar barStyle="light-content" backgroundColor="#000"/>
  <Image source={{uri:photo}} resizeMode="contain" style={StyleSheet.absoluteFill} accessibilityLabel={t('Selected photo')}/>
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
 scanLine:{position:'absolute',left:18,right:18,top:0,height:2,opacity:.85},
 scanBottom:{position:'absolute',bottom:0,left:0,right:0,alignItems:'center',gap:12,paddingBottom:14},
 scanNotice:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:7,backgroundColor:'#0008',borderRadius:8},
 cancel:{paddingVertical:12,paddingHorizontal:25,backgroundColor:'#0008',borderRadius:18},
 inputFrame:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:4,borderRadius:9,paddingLeft:12,paddingRight:3,height:49},
 categoryRow:{gap:6,paddingHorizontal:8,paddingVertical:5,alignItems:'center'},
 chip:{paddingHorizontal:10,paddingVertical:8,borderRadius:5},
 sortRow:{paddingHorizontal:5,alignItems:'center'},
 empty:{paddingVertical:44,paddingHorizontal:24,alignItems:'center',gap:12},
});
