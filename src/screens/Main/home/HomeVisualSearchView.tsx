import React,{useMemo,useRef} from 'react';
import {ActivityIndicator,Image,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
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
 const ready=!!marketId&&!offline,hasResult=!!visual||!!exactMatches;
 const label={fontSize:13,color:c.ink};
 const iconButton=(name:React.ComponentProps<typeof Icon>['name'],text:string,action:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={t(text)} disabled={disabled} onPress={action} style={[s.icon,{opacity:disabled ? .45 : 1}]}><Icon name={name} size={23} color={c.ink}/></Pressable>;
 const sourceButton=(name:React.ComponentProps<typeof Icon>['name'],text:string,action:()=>void,primary=false)=><Pressable accessibilityRole="button" disabled={!ready||busy} onPress={action} style={[s.sourceButton,{backgroundColor:primary?c.accent:c.soft,opacity:!ready||busy ? .5 : 1}]}><Icon name={name} color={primary?'#fff':c.accent} size={20}/><Text style={{fontSize:14,color:primary?'#fff':c.ink,fontWeight:'500'}}>{t(text)}</Text></Pressable>;
 const empty=(message:string,action?:()=>void,actionLabel='Retry')=><View style={s.empty}><Icon name="image-search-outline" size={32} color={c.accent}/><Text style={{...label,textAlign:'center'}} accessibilityLiveRegion="polite">{t(message)}</Text>{action?<Pressable accessibilityRole="button" onPress={action} style={{padding:12}}><Text style={{color:c.accent,fontSize:14}}>{t(actionLabel)}</Text></Pressable>:null}</View>;

 return <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:c.bg}} testID="home-visual-search">
  <View style={[s.header,{backgroundColor:c.soft,borderColor:c.line}]}>
   {iconButton('arrow-left','Back',onClose)}
   <Text accessibilityRole="header" numberOfLines={1} style={{flex:1,fontSize:17,fontWeight:'500',color:c.ink,height:40,textAlignVertical:'center',paddingTop:9}}>{t(hasResult?'Photo search results':'Search with a photo')}</Text>
   {photo?iconButton('camera-outline','Take a photo',onTake,!ready||busy):null}
   {photo?iconButton('image-plus','Change photo',onChoose,!ready||busy):null}
  </View>
  {!ready?<View style={{paddingHorizontal:14,paddingTop:12}}><Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13}}>{t(offline?'Reconnect to search.':'Choose a shopping country to search.')}</Text></View>:null}
  {!photo?<View style={s.acquire}>
   <View style={[s.acquireImage,{backgroundColor:c.soft,borderColor:c.line}]}><Icon name="image-search-outline" color={c.accent} size={76}/></View>
   <Text style={{fontSize:15,lineHeight:22,color:c.muted,textAlign:'center',maxWidth:280}}>{t('Choose an image of the item you want to find.')}</Text>
   {sourceButton('camera-outline','Take a photo',onTake,true)}
   {sourceButton('image-outline','Choose from photos',onChoose)}
   {busy?<ActivityIndicator color={c.accent}/>:null}
   {notice?<Text style={{color:c.muted,textAlign:'center'}} accessibilityLiveRegion="polite">{t(notice)}</Text>:null}
  </View>:!hasResult&&busy?<View style={s.scanning}>
   <Image source={{uri:photo}} resizeMode="contain" style={StyleSheet.absoluteFill} accessibilityLabel={t('Selected photo')}/>
   <View style={s.scrim}/>
   <View style={[s.scanFrame,{borderColor:c.accent}]}><View style={[s.scanLine,{backgroundColor:c.accent}]}/></View>
   <View style={[s.scanNotice,{backgroundColor:c.surface}]}><ActivityIndicator size="small" color={c.accent}/><Text style={{color:c.ink,fontSize:14}} accessibilityLiveRegion="polite">{t('Searching your photo…')}</Text></View>
   <Pressable accessibilityRole="button" onPress={onClose} style={s.cancel}><Text style={{color:'#fff',fontSize:15}}>{t('Cancel')}</Text></Pressable>
  </View>:<>
   <View style={[s.queryBar,{borderBottomColor:c.line}]}>
    <Image source={{uri:photo}} style={{width:56,height:56,borderRadius:10,backgroundColor:c.soft}} resizeMode="cover" accessibilityLabel={t('Selected photo')}/>
    <View style={[s.inputFrame,{backgroundColor:c.soft}]}><Icon name="magnify" color={c.accent} size={20}/>
     <TextInput accessibilityLabel={t('Filter visual matches')} placeholder={t('Filter visual matches')} placeholderTextColor={c.muted} value={filters.query} maxLength={120} onChangeText={query=>change({...filters,query})} onSubmitEditing={Keyboard.dismiss} returnKeyType="search" style={{flex:1,minWidth:0,fontSize:14,color:c.ink,paddingVertical:10}}/>
     {filters.query?iconButton('close','Clear filters',()=>change({...filters,query:''})):null}
    </View>
   </View>
   {visual?.products.length?<View style={{borderBottomWidth:.5,borderColor:c.line}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.categoryRow}>
     {[{id:null,label:t('All matches')},...categories].map(row=><Pressable key={row.id??'all'} accessibilityRole="button" accessibilityState={{selected:filters.category===row.id}} onPress={()=>change({...filters,category:row.id})} style={[s.chip,{backgroundColor:filters.category===row.id?c.soft:c.surface,borderColor:filters.category===row.id?c.accent:c.line}]}><Text style={{fontSize:12,color:filters.category===row.id?c.accent:c.muted}}>{row.label}</Text></Pressable>)}
    </ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.sortRow}>
     {sorts.map(([id,name])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:filters.sort===id}} onPress={()=>change({...filters,sort:id})} style={{paddingVertical:9,paddingHorizontal:9,borderBottomWidth:filters.sort===id?2:0,borderColor:c.accent}}><Text style={{fontSize:12,color:filters.sort===id?c.accent:c.muted,fontWeight:filters.sort===id?'500':'400'}}>{t(name)}</Text></Pressable>)}
    </ScrollView>
   </View>:null}
   <ScrollView ref={list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{padding:10,paddingBottom:24}} scrollEventThrottle={32} onScroll={event=>onOffset(Math.max(0,event.nativeEvent.contentOffset.y))} onScrollBeginDrag={()=>{restore.current=0;}} onContentSizeChange={()=>{if(restore.current>0){list.current?.scrollTo({y:restore.current,animated:false});restore.current=0;}}}>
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
const s=StyleSheet.create({
 header:{height:100,flexDirection:'row',alignItems:'flex-end',paddingHorizontal:9,paddingBottom:10,gap:7,borderBottomWidth:.5},
 icon:{minWidth:40,minHeight:40,alignItems:'center',justifyContent:'center'},
 acquire:{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:15},
 acquireImage:{width:150,height:150,borderRadius:28,borderWidth:.5,alignItems:'center',justifyContent:'center',marginBottom:7},
 sourceButton:{width:'100%',maxWidth:320,minHeight:48,borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,padding:12},
 scanning:{flex:1,backgroundColor:'#211c22',alignItems:'center',justifyContent:'center'},
 scrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#0003'},
 scanFrame:{width:'82%',aspectRatio:1,borderRadius:20,borderWidth:2,justifyContent:'center',overflow:'hidden'},
 scanLine:{height:2,width:'100%',opacity:.8},
 scanNotice:{position:'absolute',bottom:90,flexDirection:'row',alignItems:'center',gap:10,borderRadius:20,paddingHorizontal:16,paddingVertical:12},
 cancel:{position:'absolute',bottom:24,padding:14,backgroundColor:'#242124aa',borderRadius:20},
 queryBar:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderBottomWidth:.5},
 inputFrame:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:7,borderRadius:14,paddingHorizontal:10,minHeight:46},
 categoryRow:{gap:6,paddingHorizontal:10,paddingVertical:7,alignItems:'center'},
 chip:{paddingHorizontal:11,paddingVertical:8,borderWidth:.5,borderRadius:16},
 sortRow:{paddingHorizontal:4,alignItems:'center'},
 empty:{alignItems:'center',paddingVertical:44,paddingHorizontal:24,gap:12},
});
