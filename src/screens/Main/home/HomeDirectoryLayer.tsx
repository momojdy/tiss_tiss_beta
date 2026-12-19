import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Animated,BackHandler,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions,type LayoutChangeEvent} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Feather} from '@expo/vector-icons';
import {HomeCategoryIcon} from '../../../lib/HomeCategoryIcon';
import {CATEGORY_BRANDS} from '../../../lib/homeCarouselContract';
import {homeCategorySlug} from '../../../lib/wantissHomeContent';
import {activeDirectorySection,directoryCopy,directorySections,featureLabel,type DirectoryGroupId,type DirectorySectionId} from '../../../lib/homeDirectoryModel';
import type {ChannelFeature} from '../../../lib/homeChannelContract';
import {useHomeDirectoryRegistry} from '../../../lib/useHomeDirectoryRegistry';
import type {useHomeDirectoryPreferences} from '../../../lib/useHomeDirectoryPreferences';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useMainAppearance,toggleMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {useUnreadSummary} from '../../../shared/inbox/useUnreadSummary';
import {useFeaturePalette} from '../../../shared/featurePalette/useFeaturePalette';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import {PaletteQuickMenu} from '../../../shared/featurePalette/PaletteQuickMenu';
import {QUICK_MENU_DOT_SIZES} from '../../../shared/quickMenu/FloatingQuickMenuButton';
import type {QuickMenuAction} from '../../../shared/quickMenu/menuContract';
import {useHome} from './HomeContentContext';
import {F_INTER,MAGENTA} from './homeConstants';

type Preferences=ReturnType<typeof useHomeDirectoryPreferences>;
type Props={owner:string;scope:string;offline:boolean;available:readonly ChannelFeature[];preferences:Preferences;onClose:()=>void;onFeature:(feature:ChannelFeature)=>void;onQuick:(action:Exclude<QuickMenuAction,'dark'>)=>void;launching:boolean;onCancelLaunch:()=>void};
type Group=ReturnType<typeof directorySections>[number];
type Colors={bg:string;ink:string;muted:string;line:string;soft:string;accent:string};

export function HomeDirectoryLayer({owner,scope,offline,available,preferences,onClose,onFeature,onQuick,launching,onCancelLaunch}:Props){
 const {dark}=useMainAppearance(),{locale}=useWantissLanguage(),copy=directoryCopy(locale),reduced=useReducedMotion();
 const c:Colors=dark?{bg:MAIN_DARK.background,ink:MAIN_DARK.ink,muted:MAIN_DARK.muted,line:MAIN_DARK.line,soft:MAIN_DARK.raised,accent:MAIN_DARK.accent}:{bg:'#fff',ink:'#242424',muted:'#77727b',line:'#e3dee3',soft:'#f5f3f5',accent:MAGENTA};
 const palette=useFeaturePalette('marketplace',dark),inbox=useUnreadSummary(dark);
 const registry=useHomeDirectoryRegistry(owner,scope,true,offline);
 const groups=directorySections(registry.registry,available);
 const allowed=new Set(groups.flatMap(group=>group.features));
 const recent=preferences.value.recent.filter(id=>allowed.has(id)),pinned=preferences.value.pinned.filter(id=>allowed.has(id));
 const [screen,setScreen]=useState<'hub'|'directory'>('hub'),[visited,setVisited]=useState(false),[menu,setMenu]=useState(false),[managing,setManaging]=useState(false),[query,setQuery]=useState('');
 const input=useRef<TextInput>(null);
 const {copy:homeCopy}=useHome();
 const {width,height}=useWindowDimensions(),[entry]=useState(()=>new Animated.Value(reduced?0:-height)),[slide]=useState(()=>new Animated.Value(width));
 const closing=useRef(false),alive=useRef(true),directoryClosing=useRef(false),backRef=useRef<()=>void>(()=>{});
 useLayoutEffect(()=>{alive.current=true;Animated.timing(entry,{toValue:0,duration:reduced?0:280,useNativeDriver:true}).start();return()=>{alive.current=false;entry.stopAnimation();slide.stopAnimation();};},[entry,slide,reduced]);
 const close=()=>{
  if(closing.current)return;closing.current=true;
  Animated.timing(entry,{toValue:-height,duration:reduced?0:240,useNativeDriver:true}).start(({finished})=>{if(finished&&alive.current)onClose();});
 };
 const openDirectory=(edit=false,focus=false)=>{
  if(closing.current||directoryClosing.current)return;
  setManaging(edit);setVisited(true);setScreen('directory');
  slide.stopAnimation();slide.setValue(reduced?0:width);
  Animated.timing(slide,{toValue:0,duration:reduced?0:260,useNativeDriver:true}).start(({finished})=>{if(finished&&focus&&alive.current)input.current?.focus();});
 };
 const back=()=>{
  if(menu){setMenu(false);return;}
  if(launching)onCancelLaunch();
  if(screen==='directory'){
   Keyboard.dismiss();
   if(directoryClosing.current)return;
   directoryClosing.current=true;
   Animated.timing(slide,{toValue:width,duration:reduced?0:220,useNativeDriver:true}).start(({finished})=>{directoryClosing.current=false;if(finished&&alive.current){setScreen('hub');setManaging(false);setQuery('');}});
   return;
  }
  close();
 };
 useLayoutEffect(()=>{backRef.current=back;});
 useEffect(()=>{const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{backRef.current();return true;});return()=>subscription.remove();},[]);
 const launch=(feature:ChannelFeature)=>{if(!launching&&!closing.current&&allowed.has(feature))onFeature(feature);};
 const visibleGroups=groups.map(group=>{const sections=group.sections.map(section=>({...section,features:section.features.filter(feature=>[featureLabel(feature),homeCopy['cat_'+homeCategorySlug(featureLabel(feature))]].some(label=>label?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))})).filter(section=>section.features.length);return {...group,sections,features:sections.flatMap(section=>section.features)};}).filter(group=>group.features.length);
 const status=registry.status==='loading'?<View style={styles.status}><ActivityIndicator color={c.accent}/><Text style={{color:c.muted,fontFamily:F_INTER,fontSize:13}}>{copy.loading}</Text></View>:registry.status==='error'?<View style={styles.status}><Text style={{color:c.muted,fontFamily:F_INTER,fontSize:13,textAlign:'center'}}>{offline?copy.offline:copy.unavailable}</Text>{!offline?<Pressable accessibilityRole="button" onPress={registry.retry} style={styles.hit}><Text style={{color:c.accent,fontFamily:F_INTER}}>{copy.retry}</Text></Pressable>:null}</View>:null;
 const tile=(feature:ChannelFeature,edit=false)=> <DirectoryTile key={feature} feature={feature} c={c} disabled={launching||edit&&!preferences.ready} selected={edit&&pinned.includes(feature)} editing={edit} pinLabel={pinned.includes(feature)?copy.remove:copy.pin} onPress={()=>edit?preferences.toggle(feature):launch(feature)}/>;
 const heading=(title:string,action?:{label:string;press:()=>void})=><View style={styles.heading}><Text style={[styles.section,{color:c.ink}]}>{title}</Text>{action?<Pressable accessibilityRole="button" onPress={action.press} style={styles.hit}><Text style={{color:c.accent,fontFamily:F_INTER,fontSize:12}}>{action.label}</Text></Pressable>:null}</View>;
 const header=(title:string)=><View style={styles.header}>
  <Pressable accessibilityRole="button" accessibilityLabel={copy.back} testID="home-directory-back" onPress={back} style={styles.iconHit}><Feather name="chevron-left" size={24} color={c.ink}/></Pressable>
  <Text accessibilityRole="header" style={[styles.title,{color:c.ink}]} numberOfLines={1}>{title}</Text>
  <Pressable accessibilityRole="button" accessibilityLabel={copy.menu} testID="home-directory-menu" onPress={()=>{Keyboard.dismiss();setMenu(true);}} style={[styles.iconHit,{flexDirection:'row',gap:3}]}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} style={{height:size,width:size,borderRadius:size/2,backgroundColor:c.ink}}/>)}</Pressable>
 </View>;
 const search=(isHub:boolean)=>isHub?<Pressable accessibilityRole="button" accessibilityLabel={copy.search} onPress={()=>openDirectory(false,true)} style={[styles.search,{backgroundColor:c.soft}]}>
  <Feather name="search" size={18} color={c.muted}/><Text style={{flex:1,color:c.muted,fontFamily:F_INTER,fontSize:14}}>{copy.search}</Text>
 </Pressable>:<View style={[styles.search,{backgroundColor:c.soft}]}>
  <Feather name="search" size={18} color={c.muted}/><TextInput ref={input} testID="home-directory-search" accessibilityLabel={copy.search} value={query} onChangeText={setQuery} placeholder={copy.search} placeholderTextColor={c.muted} style={{flex:1,color:c.ink,fontSize:14,fontFamily:F_INTER,padding:0}} autoCorrect={false}/>{query?<Pressable accessibilityRole="button" accessibilityLabel={copy.clear} onPress={()=>setQuery('')} style={styles.iconHit}><Feather name="x" size={18} color={c.muted}/></Pressable>:null}
 </View>;
 return <Animated.View testID="home-channel-layer" accessibilityViewIsModal onAccessibilityEscape={back} style={[StyleSheet.absoluteFill,{zIndex:100,elevation:24,backgroundColor:c.bg,transform:[{translateY:entry}]}]}>
  <SafeAreaView style={{flex:1,backgroundColor:c.bg}} edges={['top','bottom']}>
   <View pointerEvents={screen==='hub'&&!menu?'auto':'none'} accessibilityElementsHidden={screen!=='hub'||menu} importantForAccessibility={screen==='hub'&&!menu?'auto':'no-hide-descendants'} style={{flex:1}}>
    {header(copy.hub)}
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:16}}>
     {search(true)}
     {heading(copy.recent,{label:copy.all,press:()=>openDirectory()})}
     {status??(recent.length?<View style={styles.grid}>{recent.map(feature=><View key={feature} style={{width:'25%'}}>{tile(feature)}</View>)}</View>:<Text style={[styles.note,{color:c.muted}]}>{copy.emptyRecent}</Text>)}
     {heading(copy.my,{label:copy.manage,press:()=>openDirectory(true)})}
     <View style={styles.grid}>{pinned.map((feature,index)=><View key={feature} style={{width:'25%'}}><DirectoryTile feature={feature} c={c} disabled={launching} editing={false} onPress={()=>launch(feature)}/><View style={{flexDirection:'row',justifyContent:'center'}}>
       {index>0?<Pressable accessibilityRole="button" accessibilityLabel={copy.up+' '+featureLabel(feature)} onPress={()=>preferences.move(feature,-1)} style={styles.smallHit}><Feather name="chevron-left" size={16} color={c.muted}/></Pressable>:null}
       {index<pinned.length-1?<Pressable accessibilityRole="button" accessibilityLabel={copy.down+' '+featureLabel(feature)} onPress={()=>preferences.move(feature,1)} style={styles.smallHit}><Feather name="chevron-right" size={16} color={c.muted}/></Pressable>:null}
       </View></View>)}
       <Pressable accessibilityRole="button" accessibilityLabel={copy.add} testID="home-directory-add" onPress={()=>openDirectory(true)} style={[styles.tile,{minHeight:87}]}><View style={[styles.plus,{borderColor:c.line}]}><Feather name="plus" size={24} color={c.muted}/></View><Text style={[styles.label,{color:c.ink}]}>{copy.add}</Text></Pressable>
     </View>
     {!pinned.length?<Text style={[styles.note,{color:c.muted}]}>{copy.emptyPins}</Text>:null}
     <Pressable accessibilityRole="button" testID="home-directory-open-all" onPress={()=>openDirectory()} style={[styles.allLink,{borderColor:c.line}]}><Text style={[styles.section,{color:c.accent}]}>{copy.all}</Text><Feather name="chevron-right" size={19} color={c.accent}/></Pressable>
    </ScrollView>
    <Pressable accessibilityRole="button" testID="home-directory-return-home" onPress={close} style={[styles.return,{backgroundColor:c.soft}]}><Feather name="chevron-up" size={18} color={c.ink}/><Text style={{fontFamily:F_INTER,fontSize:14,color:c.ink}}>{copy.home}</Text></Pressable>
   </View>
   {visited?<Animated.View pointerEvents={screen==='directory'&&!menu?'auto':'none'} accessibilityElementsHidden={screen!=='directory'||menu} importantForAccessibility={screen==='directory'&&!menu?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.bg,transform:[{translateX:slide}],opacity:screen==='directory'?1:0}]}><SafeAreaView style={{flex:1,backgroundColor:c.bg}} edges={['top','bottom']}>
    {header(copy.all)}
    {search(false)}
    <DirectoryList key={visibleGroups.map(group=>group.features.join(',')).join('|')} groups={visibleGroups} recent={query.trim()?[]:recent} c={c} label={id=>copy[id]} status={status} empty={copy.empty} tile={feature=>tile(feature,managing)} recentTitle={copy.recent}/>
    {managing?<Pressable accessibilityRole="button" onPress={()=>setManaging(false)} style={[styles.return,{backgroundColor:c.soft}]}><Text style={{fontFamily:F_INTER,fontSize:14,color:c.accent}}>{copy.done}</Text></Pressable>:null}
   </SafeAreaView></Animated.View>:null}
  </SafeAreaView>
  <PaletteQuickMenu inline visible={menu} close={()=>setMenu(false)} onAction={action=>{if(action==='dark'){void toggleMainAppearance().then(ok=>{if(!ok)Alert.alert('Appearance','Could not change appearance. Please try again.');});}else onQuick(action);}} p={{paper:c.bg,ink:c.ink,teal:c.accent,line:c.line,muted:c.muted,plaque:c.soft,fontFamily:F_INTER}} palette={palette} dark={dark} reducedMotion={reduced} inbox={inbox} testPrefix="home-directory" regularTypography compact/>
 </Animated.View>;
}

function DirectoryTile({feature,c,disabled,editing,selected,pinLabel,onPress}:{feature:ChannelFeature;c:Colors;disabled:boolean;editing:boolean;selected?:boolean;pinLabel?:string;onPress:()=>void}){
 const {copy,images}=useHome(),{dark}=useMainAppearance();
 const label=featureLabel(feature),brand=CATEGORY_BRANDS.find(item=>item.label===label);
 if(!brand)return null;
 const slug=homeCategorySlug(label),name=copy['cat_'+slug]||label;
 return <Pressable accessibilityRole="button" accessibilityLabel={editing?pinLabel+' '+name:name} accessibilityState={{disabled,selected:editing?!!selected:undefined}} disabled={disabled} onPress={onPress} testID={'home-directory-feature-'+feature} style={[styles.tile,{width:'100%',opacity:disabled?.5:1}]}>
  <View><HomeCategoryIcon item={brand} override={images['cat_'+slug+'_asset_key']} darkOverride={images['cat_'+slug+'_dark_asset_key']} dark={dark}/>{editing?<View style={{position:'absolute',right:-3,bottom:-3,backgroundColor:selected?c.accent:c.bg,borderColor:c.line,borderWidth:StyleSheet.hairlineWidth,borderRadius:10,width:20,height:20,alignItems:'center',justifyContent:'center'}}><Feather name={selected?'check':'plus'} size={13} color={selected?'#fff':c.accent}/></View>:null}</View>
  <Text numberOfLines={2} style={[styles.label,{color:c.ink}]}>{name}</Text>
 </Pressable>;
}

function DirectoryList({groups,recent,c,label,status,empty,tile,recentTitle}:{groups:Group[];recent:ChannelFeature[];c:Colors;label:(id:DirectoryGroupId|DirectorySectionId)=>string;status:React.ReactNode;empty:string;tile:(id:ChannelFeature)=>React.ReactNode;recentTitle:string}){
 const rail=useRef<ScrollView>(null),subRail=useRef<ScrollView>(null),railPositions=useRef(new Map<DirectoryGroupId,number>()),subPositions=useRef(new Map<DirectorySectionId,number>());
 const scroll=useRef<ScrollView>(null),anchors=useRef(new Map<DirectorySectionId,number>()),height=useRef(0),viewport=useRef(0),offset=useRef(0),sticky=useRef(0),jump=useRef<DirectorySectionId|undefined>(undefined),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const [active,setActive]=useState<DirectorySectionId|undefined>(groups[0]?.sections[0]?.id),reduced=useReducedMotion();
 const update=()=>{
  if(jump.current)return;
  const points=groups.flatMap(group=>group.sections.flatMap(section=>anchors.current.has(section.id)?[{id:section.id,y:anchors.current.get(section.id)!}]:[]));
  const next=activeDirectorySection(offset.current,height.current,viewport.current,points,sticky.current);setActive(old=>old===next?old:next);
 };
 const jumpTo=(id:DirectorySectionId)=>{
  const y=anchors.current.get(id);if(y===undefined)return;
  clearTimeout(timer.current);jump.current=id;setActive(id);
  scroll.current?.scrollTo({y:Math.max(0,y-sticky.current),animated:!reduced});
  timer.current=setTimeout(()=>{jump.current=undefined;update();},reduced?50:500);
 };
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const current=groups.find(group=>group.sections.some(section=>section.id===active))??groups[0];
 const sectionActive=current?.sections.find(section=>section.id===active)?.id??current?.sections[0]?.id;
 const activeGroup=current?.id;
 useEffect(()=>{if(activeGroup)rail.current?.scrollTo({x:Math.max(0,(railPositions.current.get(activeGroup)??0)-12),animated:!reduced});},[activeGroup,reduced]);
 useEffect(()=>{if(sectionActive)subRail.current?.scrollTo({x:Math.max(0,(subPositions.current.get(sectionActive)??0)-10),animated:!reduced});},[sectionActive,reduced]);
 const sectionLabel=(event:LayoutChangeEvent,id:DirectorySectionId)=>{anchors.current.set(id,event.nativeEvent.layout.y);update();};
 const grid=(ids:readonly ChannelFeature[])=> <View style={styles.grid}>{ids.map(id=><View key={id} style={{width:'25%'}}>{tile(id)}</View>)}</View>;
 return <ScrollView ref={scroll} testID="home-directory-scroll" stickyHeaderIndices={[1]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={32}
  onLayout={event=>{viewport.current=event.nativeEvent.layout.height;update();}} onContentSizeChange={(_,h)=>{height.current=h;update();}}
  onScroll={event=>{offset.current=event.nativeEvent.contentOffset.y;update();}} onScrollBeginDrag={()=>{clearTimeout(timer.current);jump.current=undefined;update();}} onMomentumScrollEnd={()=>{clearTimeout(timer.current);jump.current=undefined;update();}}>
  <View>{recent.length>0?<><Text style={[styles.section,{color:c.ink,paddingHorizontal:16,paddingVertical:8}]}>{recentTitle}</Text>{grid(recent.slice(0,4))}</>:null}</View>
  <View onLayout={event=>{sticky.current=event.nativeEvent.layout.height;}} style={{backgroundColor:c.bg}}>
   <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:12}}>{groups.map(group=><Pressable accessibilityRole="tab" accessibilityState={{selected:current?.id===group.id}} key={group.id} onLayout={e=>railPositions.current.set(group.id,e.nativeEvent.layout.x)} onPress={()=>jumpTo(group.sections[0].id)} style={[styles.tab,{borderBottomColor:current?.id===group.id?c.accent:'transparent'}]}><Text style={{fontFamily:F_INTER,fontSize:14,color:current?.id===group.id?c.accent:c.muted}}>{label(group.id)}</Text></Pressable>)}</ScrollView>
   {current?<ScrollView ref={subRail} key={current.id} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:10}}>{current.sections.map(section=><Pressable accessibilityRole="tab" accessibilityState={{selected:section.id===sectionActive}} key={section.id} onLayout={e=>{subPositions.current.set(section.id,e.nativeEvent.layout.x);if(section.id===sectionActive)subRail.current?.scrollTo({x:Math.max(0,e.nativeEvent.layout.x-10),animated:false});}} onPress={()=>jumpTo(section.id)} style={styles.subTab}><Text style={{fontFamily:F_INTER,fontSize:12,color:section.id===sectionActive?c.accent:c.muted}}>{label(section.id)}</Text></Pressable>)}</ScrollView>:null}
  </View>
  {status??(groups.length?groups.flatMap(group=>group.sections.map((section,index)=><View key={section.id} onLayout={event=>sectionLabel(event,section.id)}>{index===0?<Text style={[styles.section,{color:c.ink,paddingHorizontal:16,paddingTop:16,paddingBottom:8}]}>{label(group.id)}</Text>:null}<Text style={{fontFamily:F_INTER,fontSize:12,color:c.muted,paddingHorizontal:16,paddingVertical:8}}>{label(section.id)}</Text>{grid(section.features)}</View>)):<Text style={[styles.note,{color:c.muted}]}>{empty}</Text>)}
 </ScrollView>;
}
const styles=StyleSheet.create({
 header:{height:48,flexDirection:'row',alignItems:'center',paddingHorizontal:4},
 iconHit:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 title:{flex:1,fontFamily:F_INTER,fontSize:17,fontWeight:'400',textAlign:'center'},
 search:{marginHorizontal:14,marginVertical:8,minHeight:44,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:10,borderRadius:10},
 grid:{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:8},
 tile:{width:'25%',minHeight:84,padding:4,alignItems:'center',justifyContent:'flex-start',gap:4},
 label:{fontFamily:F_INTER,fontSize:11,fontWeight:'400',textAlign:'center'},
 heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,marginTop:10},
 section:{fontFamily:F_INTER,fontSize:15,fontWeight:'400'},
 hit:{minHeight:44,justifyContent:'center'},
 smallHit:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 plus:{width:52,height:52,borderRadius:26,borderWidth:StyleSheet.hairlineWidth,alignItems:'center',justifyContent:'center'},
 note:{fontFamily:F_INTER,fontSize:12,lineHeight:18,paddingHorizontal:16,paddingVertical:12},
 allLink:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginHorizontal:16,marginTop:20,paddingVertical:15,borderTopWidth:StyleSheet.hairlineWidth},
 return:{minHeight:48,flexDirection:'row',gap:7,alignItems:'center',justifyContent:'center',marginHorizontal:12,marginBottom:8,borderRadius:8},
 status:{padding:20,alignItems:'center',gap:10},
 tab:{paddingHorizontal:10,minHeight:44,justifyContent:'center',borderBottomWidth:1},
 subTab:{paddingHorizontal:10,minHeight:38,justifyContent:'center'},
});
