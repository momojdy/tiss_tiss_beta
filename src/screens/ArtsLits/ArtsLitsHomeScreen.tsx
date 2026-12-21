import {rememberCurrentAroundItem} from '../../lib/searchFootprint';
import {BOTTOM_NAV_GAP, BOTTOM_NAV_HEIGHT, bottomNavAnchor, bottomNavBackground, bottomNavFrame} from '../../shared/ui/bottomNavigation';
import {useFeatureAppearance} from '../../shared/appearance/useAppearance';
import {useProfileActivity} from '../../lib/useProfileActivity';
import {translateMain} from '../../lib/mainLanguageCopy';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { museumHeroXml } from './museumHeroXml';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { LinearGradient } from 'expo-linear-gradient';
import { referenceAssets } from './assets';
import { BOOKS, catalog, creators, exhibitions, floors, future, museums, works } from './catalog';
import { palettes, frameMax, serif } from './design';
import { access, categories, connectionMessages, defaultFollowing, defaultHomePreferences, normalizeHomePreferences, rememberDiscovery, editorPicks, effectiveConnection, featureLinks, newBooks, recentVisits, sectionVisibility, visibleProducts, type Category, type Connection, type Language, type PreviewPreferences, type Profile } from './model';
import { Body, Bookshelf, ContextBlock, FreeCover, Icon, Micro, Photo, Poster, Progress, Rail, Section, SectionHead, Serif, Small, TextLink, TouchIcon, VisitCard } from './components';
import PreviewSheet from './PreviewSheet';
import ArtsLitsQuickMenu from './ArtsLitsQuickMenu';
import ThemeSpill,{SpillPaper} from './ThemeSpill';
import {useSpillClock} from './useSpillClock';
import type {LiveWave} from './liveThemeWave';
import {SpillSurface,SpillScrollView} from './SpillSurface';
import {mixColor} from './themeSpillGeometry';
import {FloatingQuickMenuButton} from '../../shared/quickMenu/FloatingQuickMenuButton';
import type {QuickMenuAction,QuickMenuHostAction,QuickMenuInbox} from '../../shared/quickMenu/menuContract';
import {HomeMotionProvider} from './living-art/HomeMotion';
import { LivingArtIcon, artSize, type LivingArtTab } from './living-art/LivingArtIcon';
import { DiscoveryRow } from './DiscoveryRows';
import { preferNeighborImages, isExpandableDiscovery, discoveryExpanded, sponsorEligible, type SponsorScenario, selectHomepageRows, defaultLayout, discovery, sampleMoney, selectDiscovery, discoveryItem, entryEligible, validateLayout, type HomeLayout, type PreviewCurrency, type DisplayMode, type PreviewLocale, type PreviewRegion } from './homeRegistry';

const PREFS_KEY = 'arts-lits:V8:design-preview';
const initialPreferences:PreviewPreferences={theme:'light',saved:[],reminders:[],following:[...defaultFollowing],home:defaultHomePreferences};
function readPreferences(raw:string|null):PreviewPreferences {
  if(!raw)return initialPreferences;
  try {const x=JSON.parse(raw);const strings=(v:unknown,d:string[])=>Array.isArray(v)?v.filter((a):a is string=>typeof a==='string'):d;return {theme:x.theme==='dark'?'dark':'light',saved:strings(x.saved,[]),reminders:strings(x.reminders,[]),following:strings(x.following,[...defaultFollowing]),home:normalizeHomePreferences(x.home)};}catch{return initialPreferences;}
}
type HomeRow={id:string;content:React.ReactElement};
const tabs:LivingArtTab[]=['Home','Explore','Artrium','Library','Bazaar'];

export default function ArtsLitsHomeScreen({onBack,onUniversalAction,inbox,memberUserId,initialItem}:{initialItem?:string;memberUserId?:string;onBack:()=>void;onUniversalAction:(action:QuickMenuHostAction)=>void;inbox:QuickMenuInbox}) {
  const {width,height:windowHeight,fontScale}=useWindowDimensions(); const insets=useSafeAreaInsets();
  const screenWidth=Math.min(width,frameMax), small=screenWidth<=350, inset=small?15:21, inner=screenWidth-2*inset;
  const filterHeight=Math.max(44,Math.ceil(18.2*fontScale+22));
  const posterWidth=inner*.61, posterMaxOffset=Math.max(0,2*inset+exhibitions.length*posterWidth+(exhibitions.length-1)*12-screenWidth);
  const posterOffsets=exhibitions.map((_,i)=>Math.min(posterMaxOffset,Math.max(0,inset+i*(posterWidth+12)+(posterWidth-screenWidth)/2)));
  const [prefs,setPrefs]=useState(initialPreferences), [loaded,setLoaded]=useState(false);
  const profileActivity=useProfileActivity(memberUserId);
  const saved=memberUserId?profileActivity.collected:prefs.saved;
  const appearance=useFeatureAppearance('artslits',prefs.theme);
  const [profile,setProfile]=useState<Profile>('returning'),[connection,setConnection]=useState<Connection>('live'),[connected,setConnected]=useState<boolean|null>(null),[language,setLanguage]=useState<Language>('normal'),[sponsorScenario,setSponsorScenario]=useState<SponsorScenario>('active');
  const sponsor=sponsorScenario!=='inactive',setSponsor=(v:boolean)=>setSponsorScenario(v?'active':'inactive');
  const [dockHeight,setDockHeight]=useState(BOTTOM_NAV_HEIGHT);
  const [layout,setLayout]=useState<HomeLayout>(defaultLayout),[displayMode,setDisplayMode]=useState<DisplayMode>('personalized'),[currency,setCurrency]=useState<PreviewCurrency>('USD');
  const [draftLayout,setDraftLayout]=useState<HomeLayout|null>(null),[previousLayout,setPreviousLayout]=useState<HomeLayout|null>(null),[locale,setLocale]=useState<PreviewLocale>('en'),[region,setRegion]=useState<PreviewRegion>('HT');
  const effectiveLayout=displayMode==='cms'&&draftLayout?draftLayout:layout;
  const sponsorAccess=sponsorEligible(effectiveLayout,profile,region,sponsorScenario,Date.now());
  const [previewCategory,setPreviewCategory]=useState<Category>('All'),[limit,setLimit]=useState(6),[stack,setStack]=useState<string[]>(()=>initialItem?[initialItem]:[]),[reducedMotion,setReducedMotion]=useState(false);
  const [menuVisible,setMenuVisible]=useState(false);
  const [previewExpanded,setPreviewExpanded]=useState<Record<string,boolean>>({});
  const homePrefs=prefs.home??defaultHomePreferences,personalized=displayMode==='personalized',compact=personalized&&homePrefs.compact;
  const expandedDiscovery=personalized?homePrefs.expanded:previewExpanded;
  const category=personalized?homePrefs.category:previewCategory;
  const [sessionInterest,setSessionInterest]=useState(()=>({recentSections:defaultHomePreferences.recentSections,expanded:defaultHomePreferences.expanded,saved:[] as string[],following:[] as string[]}));
  // Learn for the next visit, not while a customer is scrolling a section.
  const interests=useMemo(()=>personalized?{...sessionInterest,compact}:undefined,[personalized,sessionInterest,compact]);
  function setCategory(value:Category){if(personalized)setPrefs(v=>({...v,home:{...(v.home??defaultHomePreferences),category:value}}));else setPreviewCategory(value);}
  const [spillTarget,setSpillTarget]=useState<PreviewPreferences['theme']|null>(null);
  const spillProgress=useSpillClock();
  const spillStartedAt=useRef(0);
  const spillBusy=useRef(false),spillSaving=useRef(false),spillMounted=useRef(true);
  const [spillSaved,setSpillSaved]=useState<boolean|null>(null);
  useEffect(()=>{spillMounted.current=true;return()=>{spillMounted.current=false;};},[]);
  // Full fluid coverage must outlive the asynchronous preference write.
  // The live scene is the only interactive scene; never remount it to switch palettes.
  const finishTheme=useCallback((mode:PreviewPreferences['theme'])=>{
    if(spillSaving.current)return;
    spillSaving.current=true;
    void appearance.setMode(mode).then(ok=>{if(spillMounted.current)setSpillSaved(ok);},()=>{if(spillMounted.current)setSpillSaved(false);});
  },[appearance.setMode]);
  useLayoutEffect(()=>{
    if(!spillTarget||spillSaved===null)return;
    // The store publishes before resolving its write. Wait through a paint
    // of the authoritative live palette, keeping the completed mask above it.
    let nextFrame=0;
    const frame=requestAnimationFrame(()=>{
      nextFrame=requestAnimationFrame(()=>{
        spillSaving.current=false;
        spillBusy.current=false;
        setSpillTarget(null);
        setSpillSaved(null);
        if(!spillSaved)Alert.alert('Appearance','Theme preference could not be saved. Try again.');
      });
    });
    return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(nextFrame);};
  },[spillTarget,spillSaved,appearance.mode]);
  const viewportHeight=useRef(windowHeight);
  const scroll=useRef<ScrollView>(null); const sectionOffsets=useRef(new Map<string,number>()); const pendingJump=useRef<string|null>(null); const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const p=palettes[appearance.mode], active=stack[stack.length-1], shown=sectionVisibility(profile,sponsor,prefs.following.length), network=effectiveConnection(connection,connected), products=visibleProducts(category,limit);
  useEffect(()=>{
    if(!active)return;
    const product=catalog.find(v=>v[0]===active||v[1]===active),entry=active.startsWith('Discovery: ')?discoveryItem(active.slice(11)):undefined;
    const named=[...works,...exhibitions,...future,...BOOKS,...museums].find(v=>v[0]===active);
    const title=product?.[1]??entry?.title??named?.[0];
    if(title)void rememberCurrentAroundItem('artsLits',product?.[0]??active,title);
  },[active]);
  const dark=appearance.dark; const floorAccess=(i:number)=>access(i,profile,sponsorAccess);
  const dispatchOpen=useRef<(name:string)=>void>(()=>{});
  const open=useCallback((name:string)=>dispatchOpen.current(name),[]);
  dispatchOpen.current=(name:string)=>{if(personalized){const section=name.startsWith('Section: ')?name.slice(9):name.startsWith('Discovery: ')?discovery.find(d=>d.items.some(i=>i.id===name.slice(11)))?.id:undefined;if(section)setPrefs(v=>{const home=rememberDiscovery(v.home??defaultHomePreferences,section);return home===v.home?v:{...v,home};});}if(name==='Marketplace'){jumpToSection('market');return;}if(name==='Editor’s picks'){jumpToSection('editor');return;}if(name.startsWith('Section: ')){const id=name.slice(9);if(rows.some(r=>r.id===id))jumpToSection(id);else if(discovery.some(d=>d.id===id)&&!(id==='recently-viewed'&&profile==='new'))setStack(v=>[...v,'Explore section: '+id]);else setStack(['Section not shown']);return;}setStack(s=>[...s,name]);}; const close=()=>{if(initialItem)onBack();else setStack([]);};const back=()=>{if(initialItem&&stack.length===1)onBack();else setStack(s=>s.slice(0,-1));};
  function changeConnection(c:Connection){if(timer.current)clearTimeout(timer.current);setConnection(c);setLimit(6);if(c==='loading')timer.current=setTimeout(()=>setConnection('live'),1200);}
  function togglePref(key:'saved'|'reminders'|'following',value:string){
    if(key==='saved'&&memberUserId){
      void profileActivity.toggle('collected',value).then(ok=>{
        if(!ok)Alert.alert(translateMain('Could not update your collection.',locale));
      });
      return;
    }
    setPrefs(prev=>({...prev,[key]:prev[key].includes(value)?prev[key].filter(v=>v!==value):[...prev[key],value]}));
  }
  useEffect(()=>{let alive=true;AsyncStorage.getItem(PREFS_KEY).then(raw=>{if(alive){const restored=readPreferences(raw);setPrefs(restored);const home=restored.home??defaultHomePreferences;setSessionInterest({recentSections:home.recentSections,expanded:home.expanded,saved:memberUserId?[]:restored.saved,following:restored.following.filter(id=>!defaultFollowing.some(v=>v===id))});}}).catch(()=>{}).finally(()=>{if(alive)setLoaded(true);});return()=>{alive=false;if(timer.current)clearTimeout(timer.current);};},[memberUserId]);
  useEffect(()=>{if(loaded)void AsyncStorage.setItem(PREFS_KEY,JSON.stringify(prefs)).catch(()=>{});},[prefs,loaded]);
  const collectedAtEntry=useRef(false);
  useEffect(()=>{
    if(!memberUserId||!loaded||profileActivity.status!=='ready'||collectedAtEntry.current)return;
    collectedAtEntry.current=true;
    setSessionInterest(previous=>({...previous,saved:[...profileActivity.collected]}));
  },[memberUserId,loaded,profileActivity.status,profileActivity.collected]);
  useEffect(()=>NetInfo.addEventListener(s=>setConnected(s.isConnected===false||s.isInternetReachable===false?false:s.isConnected)),[]);
  useEffect(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReducedMotion(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);return()=>{alive=false;sub.remove()};},[]);
  useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(spillTarget)return true;if(menuVisible)setMenuVisible(false);else if(stack.length)back();else onBack();return true});return()=>sub.remove()},[spillTarget,menuVisible,stack.length,onBack]);
  useEffect(()=>{if(reducedMotion&&spillTarget)finishTheme(spillTarget);},[reducedMotion,spillTarget,finishTheme]);
  const head=(title:string,action?:string,target?:string,aside?:string)=><SectionHead p={p} title={title} action={action} onPress={target?()=>open(target):undefined} aside={aside} small={small} language={language}/>;
  const suffix=language==='long'?' — collection internationale':'';
  const marketReady=network==='ready'||network==='offline';
  const browseLabel=locale==='fr'?(compact?'Développer la sélection':'Réduire la sélection'):locale==='ht'?(compact?'Louvri seleksyon an':'Fèmen seleksyon an'):(compact?'Expand editorial':'Collapse editorial');
  const nativeRows:HomeRow[] = useMemo(()=>[
    {id:'header',content:(<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4,paddingTop:19,paddingBottom:14,borderBottomWidth:1,borderBottomColor:p.ink}}>
          <TouchIcon p={p} compact={small} name="back" label="Back to Wantiss" onPress={onBack}/>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',flex:1,minWidth:0,gap:small?3:6}}>
            <Image source={referenceAssets.brand} resizeMode="contain" style={{width:small?20:35,height:small?20:35}} accessible={false}/>
            <Serif p={p} size={small?16:22} style={{lineHeight:small?19:23,letterSpacing:small?-.9:-1.8,flexShrink:1}}>Arts &amp; Lits</Serif>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',gap:6}}><TouchIcon p={p} compact={small} name="search" label="Search" onPress={()=>open('Search')}/><View accessible={false} pointerEvents="none" style={{width:49,height:42}}/></View>
        </View>)},
    ...(network!=='ready' ? [{id:'connection',content:(<View accessibilityLiveRegion="polite" style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:p.line}}><Body p={p} style={{fontSize:13,lineHeight:18}}>{connectionMessages[network]}</Body>{network!=='loading'&&<TextLink p={p} label="Retry" onPress={()=>changeConnection('loading')} style={{alignSelf:'flex-start',justifyContent:'flex-start',marginTop:6}} chevron={false}/>}</View>)}] : []),
    {id:'edition',content:(<View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginTop:17,marginBottom:11}}><Micro p={p} style={{fontSize:10,lineHeight:14,letterSpacing:1.35}}>The cultural edit</Micro><Micro p={p} style={{fontSize:10,lineHeight:14,letterSpacing:1.35}}>Vol. 01   /   The gallery edit</Micro>{personalized&&<Pressable testID="arts-lits-editorial-density" accessibilityRole="button" accessibilityState={{expanded:!compact}} onPress={toggleCompact} style={{minHeight:44,flexBasis:'100%',flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:5}}><Micro p={p} style={{color:p.teal,fontSize:10,lineHeight:14}}>{browseLabel}</Micro><View style={{transform:[{rotate:compact?'90deg':'-90deg'}]}}><Icon name="chevron" color={p.teal} size={13}/></View></Pressable>}</View>)},
    {id:'headline',content:(<View style={{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginBottom:19,gap:12,minHeight:131}}>
          <View style={{flex:1}}><Serif p={p} size={Math.max(45,Math.min(53,screenWidth*.13))} style={{letterSpacing:-3.8,lineHeight:Math.max(45,Math.min(53,screenWidth*.13))*.86}}>Art lives</Serif><Serif p={p} size={Math.max(45,Math.min(53,screenWidth*.13))} style={{color:p.teal,fontStyle:'italic',letterSpacing:-3.8,lineHeight:Math.max(45,Math.min(53,screenWidth*.13))*.86}}>here.</Serif></View>
          <View style={{width:22,height:131,borderLeftWidth:1,borderLeftColor:p.line,alignItems:'center',justifyContent:'center'}}><View style={{width:130,height:18,transform:[{rotate:'90deg'}]}}><Micro p={p} style={{color:p.ink,fontWeight:'400',fontSize:9,letterSpacing:2,textAlign:'center'}}>Art   /   Literature</Micro></View></View>
        </View>)},
    {id:'museum-hero',content:(<Pressable accessibilityRole="button" accessibilityLabel="The Museum, walk through a world of art, free and paid" onPress={()=>open('Museum')}>
          <View style={{height:small?235:261,overflow:'hidden'}}><View pointerEvents="none" testID="arts-lits-museum-original-illustration" style={StyleSheet.absoluteFill}><SvgXml xml={museumHeroXml} width="100%" height="100%"/></View><View style={{position:'absolute',top:12,left:13,paddingVertical:6,paddingHorizontal:8,backgroundColor:'#292922'}}><Micro p={p} style={{color:'#fff',fontSize:9,fontWeight:'400',letterSpacing:1.1}}>01 / The museum</Micro></View><View style={{position:'absolute',right:13,bottom:13,width:53,height:53,borderRadius:27,backgroundColor:'#f5f0e7',alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOpacity:.2,shadowRadius:12,shadowOffset:{width:0,height:3},elevation:2}}><Icon name="arrow" color="#162925" size={26}/></View></View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingTop:13,paddingBottom:14,borderBottomWidth:1,borderBottomColor:p.ink}}><View style={{flex:1}}><Serif p={p} size={29} style={{letterSpacing:-1,lineHeight:30,marginBottom:5}}>The Museum</Serif><Small p={p}>Walk through a world of art.</Small></View><View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{height:6,width:6,borderRadius:3,backgroundColor:p.teal}}/><Body p={p} style={{fontSize:small?10:12,letterSpacing:1,textTransform:'uppercase'}}>Free &amp; paid</Body></View></View>
        </Pressable>)},
    ...(shown.recent ? [{id:'recent',content:(<Section>{head('Recently visited','History','Museum visit history')}<Rail inset={inset} label="Recently visited museums">{recentVisits.map(v=><VisitCard key={v[0]} p={p} title={v[0]} asset={v[1]} description={v[2]} onPress={()=>open(v[3]??v[0])}/>)}</Rail></Section>)}] : []),
    {id:'discover',content:(<Section>{head('Discover museums','All','Museum discovery')}<Rail inset={inset} label="Discover museums">{museums.map(m=><VisitCard key={m[0]} p={p} title={m[0]} asset={m[1]} description={m[2]} onPress={()=>open(m[0])}/>)}</Rail></Section>)},
    ...(shown.shelf ? [{id:'shelf',content:(<Section>{head('Your shelf','Open library','Library')}<Bookshelf p={p} open={open}/><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,borderBottomWidth:1,borderBottomColor:p.line,paddingTop:11,paddingBottom:14}}><Small p={p} style={{color:p.ink,flex:1}}>Discover a new chapter.</Small><TextLink p={p} label="My bookshelf" onPress={()=>open('My Bookshelf')}/></View><View style={{flexDirection:'row',alignItems:'center',gap:12,paddingTop:15,paddingBottom:2}}><View style={{flex:1}}><Micro p={p} style={{color:p.teal,marginBottom:5,fontSize:9}}>Your reading corner</Micro><Serif p={p} size={20} style={{fontStyle:'italic'}}>The Secret Garden</Serif><Small p={p} style={{marginTop:4}}>Chapter 7 · 38% read</Small><Progress p={p} percent={38}/></View><TextLink p={p} label="Continue" onPress={()=>open('Continue reading')}/></View></Section>)}] : []),
    ...(shown.startShelf ? [{id:'start-shelf',content:(<Section>{head('Make it yours')}<ContextBlock p={p} title="Your next chapter starts here." description="Find a book you love and start building your personal shelf." action="Explore the library" onPress={()=>open('Library')}/></Section>)}] : []),
    ...(shown.listening ? [{id:'listening',content:(<Section>{head('Continue listening','Audiobooks','Audiobooks')}<View style={{flexDirection:'row',alignItems:'center',gap:14,borderTopWidth:1,borderBottomWidth:1,borderColor:p.line,paddingVertical:16}}><View style={{width:58,height:58,backgroundColor:'#5B4A7A',overflow:'hidden',shadowColor:'#2c1c0c',shadowOpacity:.3,shadowRadius:5,shadowOffset:{width:2,height:2},elevation:2}}><View style={{position:'absolute',right:-12,top:20,width:34,height:34,borderRadius:17,backgroundColor:'#E8D6EE'}}/></View><View style={{flex:1}}><Serif p={p} size={19} style={{fontStyle:'italic'}}>The Waves</Serif><Small p={p} style={{marginTop:3}}>Virginia Woolf · Chapter 3 · 4h 20m left</Small><Progress p={p} percent={24}/></View><Pressable accessibilityRole="button" accessibilityLabel="Resume The Waves, listening progress" onPress={()=>open('Continue listening')} style={{width:46,height:46,borderRadius:23,backgroundColor:p.teal,alignItems:'center',justifyContent:'center'}}><Icon name="play" color={p.paper} size={18}/></Pressable></View></Section>)}] : []),
    {id:'focus',content:(<Section>{head('In focus',undefined,undefined,'01 / The collection')}<View style={{backgroundColor:p.wallpaper,paddingTop:25,paddingBottom:23,paddingHorizontal:20,alignItems:'center'}}><LinearGradient colors={dark?['#ffffff0a','transparent']:['#ffffff55','transparent']} style={StyleSheet.absoluteFill}/><Pressable accessibilityRole="button" accessibilityLabel="Sunflowers" onPress={()=>open('Sunflowers')} style={{width:Math.min((inner-40)*.7,234),backgroundColor:p.frame,padding:6,shadowColor:p.frame,shadowOpacity:.35,shadowRadius:12,shadowOffset:{width:0,height:10},elevation:5}}><View style={{backgroundColor:'#f8f3ec',padding:(Math.min((inner-40)*.7,234)-12)*.08}}><Photo p={p} asset="monet" fit="contain" style={{aspectRatio:.8,backgroundColor:'#171b17'}}/></View></Pressable><Pressable accessibilityRole="button" onPress={()=>open('Sunflowers')} style={{width:Math.min((inner-40)*.82,260),backgroundColor:p.plaque,borderWidth:1,borderColor:p.line,paddingTop:10,paddingBottom:10,paddingLeft:11,paddingRight:24,marginTop:19}}><Micro p={p} style={{marginBottom:4}}>From the collection</Micro><Serif p={p} size={18} style={{fontStyle:'italic'}}>Sunflowers</Serif><Small p={p} style={{marginTop:5}}>{works[0][1]}</Small><View style={{position:'absolute',right:8,top:13}}><Icon name="chevron" color={p.teal} size={14}/></View></Pressable></View></Section>)},
    ...(shown.following ? [{id:'following',content:(<Section>{head('Creators you follow','All','Creators')}<Rail inset={inset} label="Followed creators">{creators.filter(c=>prefs.following.includes(c[0])).map(c=><Pressable key={c[0]} accessibilityRole="button" onPress={()=>open(c[0])} style={{width:76,flexShrink:0,alignItems:'center'}}><View style={{width:68,height:68,marginBottom:7}}><Photo p={p} asset={c[2]} style={{width:68,height:68,borderRadius:34}}/>{(c[0]==='Amara Okafor'||c[0]==='Sofia Marin')&&<View style={{position:'absolute',right:1,top:1,width:11,height:11,borderRadius:6,backgroundColor:p.teal,borderWidth:2,borderColor:p.paper}}/>}</View><Serif p={p} size={14} style={{textAlign:'center'}}>{c[0]}</Serif><Small p={p} style={{marginTop:2,textAlign:'center'}}>{c[1]}</Small></Pressable>)}</Rail></Section>)}] : []),
    {id:'floors',content:(<Section>{head('Walk the floors','Map','Museum map')}<View style={{borderBottomWidth:1,borderColor:p.line}}>{floors.map((f,i)=><Pressable key={f[0]} accessibilityRole="button" accessibilityLabel={`Floor ${i}, ${f[0]}, ${floorAccess(i)}`} onPress={()=>open(f[0])} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:66,paddingVertical:11,borderTopWidth:1,borderColor:p.line}}><Serif p={p} size={31} style={{width:29,color:p.muted,lineHeight:31}}>{i}</Serif><View style={{flex:1}}><Serif p={p} size={small?16:18}>{f[0]+suffix}</Serif><Small p={p} style={{marginTop:4}}>{f[1]+suffix}</Small></View><View style={{flexDirection:'row',alignItems:'center',gap:5,maxWidth:'35%'}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:floorAccess(i)==='Ticket'?p.rust:p.teal}}/><Small p={p} style={{color:floorAccess(i)==='Ticket'?p.rust:p.teal,textAlign:'right',flexShrink:1}}>{floorAccess(i)}</Small></View></Pressable>)}</View></Section>)},
    ...(shown.passes ? [{id:'passes',content:(<Section>{head('Your museum access','View','Museum passes')}<ContextBlock p={p} title={profile==='member'?'Arts & Lits membership':'Immersive Arts pass'} description={profile==='member'?'Includes access to floors 4 and 5.':'Floor 4 access.'}/></Section>)}] : []),
    {id:'exhibitions',content:(<Section>{head('Now showing','All','Exhibitions')}<SpillScrollView horizontal nestedScrollEnabled removeClippedSubviews={false} showsHorizontalScrollIndicator={false} accessibilityLabel="Current exhibitions" decelerationRate="fast" snapToOffsets={posterOffsets} style={{marginHorizontal:-inset,flexGrow:0,flexShrink:0,alignSelf:'stretch'}} contentContainerStyle={{paddingHorizontal:inset,gap:12,paddingBottom:4}}>{exhibitions.map(e=><Poster key={e[0]} p={p} title={e[0]} asset={e[2]} index={e[1]} accessLabel={`Floor ${e[1]} · ${floorAccess(e[1])}`} onPress={()=>open(e[0])} width={inner*.61} titleSize={Math.max(22,Math.min(31,width*.07))}/>)}</SpillScrollView></Section>)},
    {id:'opening-soon',content:(<Section>{head('Opening soon','Calendar','Exhibitions')}<View style={{borderBottomWidth:1,borderColor:p.line}}>{future.map((f,i)=><Pressable key={f[0]} accessibilityRole="button" onPress={()=>open(f[0])} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:14,borderTopWidth:1,borderColor:p.line}}><View style={{width:small?38:48,alignItems:'center'}}><Serif p={p} size={30} style={{lineHeight:27}}>{['12','19','09'][i]}</Serif><Micro p={p} style={{color:p.teal,marginTop:4,fontSize:9,lineHeight:10.5,letterSpacing:1.4}}>{i===2?'Jan':'Dec'}</Micro></View><View style={{flex:1}}><Serif p={p} size={19} style={{lineHeight:20.9}}>{f[0]}</Serif><Small p={p} style={{marginTop:3}}>Floor {f[1]} · {f[1]<4?'Free':'Admission announced at opening'}</Small></View><Body p={p} style={{fontSize:11,letterSpacing:1,textTransform:'uppercase',textAlign:'right',textDecorationLine:'underline',maxWidth:small?65:88}}>{prefs.reminders.includes(f[0])?'Reminder set':'Remind me'}</Body></Pressable>)}</View></Section>)},
    {id:'free-books',content:(<Section>{head('Free to read','More','Free to read')}<Rail inset={inset} label="Free books">{BOOKS.slice(5).map(b=><FreeCover key={b[0]} p={p} title={b[0]} author={b[1]} onPress={()=>open(b[0])}/>)}</Rail></Section>)},
    {id:'new-books',content:(<Section>{head('New on the shelves','All','New literary releases')}<Rail inset={inset} label="New publications">{newBooks.map(n=><VisitCard key={n[0]} p={p} title={n[0]} asset={n[1]} description={n[2]} onPress={()=>open(n[3]??n[0])}/>)}</Rail></Section>)},
    {id:'artworks',content:(<Section>{head('On the wall','View all','Artworks')}<View style={{flexDirection:'row',gap:16}}>{works.slice(1).map((w,i)=><Pressable key={w[0]} accessibilityRole="button" onPress={()=>open(w[0])} style={{flex:i===0?1.15:.85,paddingTop:i===1?26:0}}><Photo p={p} asset={w[2]} fit="contain" style={{aspectRatio:i===0?.8:1,backgroundColor:p.wallpaper}}/><Serif p={p} size={19} style={{marginTop:9,marginBottom:3}}>{w[0]}</Serif><Small p={p}>{w[1]}</Small></Pressable>)}</View></Section>)},
    ...(shown.collection ? [{id:'collection',content:(<Section>{head('Your art collection','View','Art collection')}<ContextBlock p={p} description="Your saved works and licensed acquisitions, together in one place."/></Section>)}] : []),
    {id:'editor',content:(<Section testID="arts-lits-editor-picks">{head('Editor’s picks',undefined,undefined,'This season')}<View style={{borderLeftWidth:2,borderLeftColor:p.teal,paddingLeft:16,paddingVertical:2}}><Serif p={p} size={24} style={{fontStyle:'italic',lineHeight:27.6,letterSpacing:-.5,marginBottom:14}}>Work that rewards slow looking and slower reading.</Serif>{editorPicks.map((e,i)=><Pressable key={e[0]} testID={`arts-lits-editor-pick-${i}`} accessibilityRole="button" accessibilityLabel={`${e[0]}, ${e[1]}`} onPress={()=>open(e[0])} style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:10,borderTopWidth:1,borderColor:p.line,paddingVertical:11,minHeight:44,flexShrink:0}}><Serif p={p} size={18} style={{flex:1,minWidth:0,lineHeight:21}}>{e[0]}</Serif><Small p={p} style={{maxWidth:'40%',textAlign:'right',flexShrink:0}}>{e[1]}</Small></Pressable>)}</View></Section>)},
    ...(shown.sponsor ? [{id:'sponsored',content:(<Section><Pressable testID="arts-lits-sponsored-card" accessibilityRole="button" accessibilityLabel="Sponsored. Between Worlds, open to all. Free entry to Floor 5 this weekend, funded by the Northlight Foundation. Visit free." onPress={()=>open('Between Worlds')} style={{position:'relative',minHeight:134,width:'100%',borderWidth:1,borderColor:p.line,backgroundColor:p.panel,overflow:'hidden'}}>
      <View testID="arts-lits-sponsored-photo" pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:small?86:104,overflow:'hidden',backgroundColor:'#12645e'}}><Image source={referenceAssets.night} resizeMode="cover" style={StyleSheet.absoluteFill} accessible={false}/></View>
      <View style={{marginLeft:small?86:104,paddingHorizontal:14,paddingVertical:13,minWidth:0}}>
        <View style={{alignSelf:'flex-start',borderWidth:1,borderColor:p.line,paddingHorizontal:5,paddingVertical:2}}><Micro p={p} style={{fontSize:11,lineHeight:12,letterSpacing:1.3}}>Sponsored</Micro></View>
        <Serif p={p} size={21} style={{lineHeight:23.1,marginTop:9,marginBottom:5}}>Between Worlds, open to all</Serif>
        <Small p={p} style={{fontSize:12,lineHeight:16.2}}>Free entry to Floor 5 this weekend, funded by the Northlight Foundation.</Small>
        <View style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,marginTop:9,paddingBottom:2,borderBottomWidth:1,borderBottomColor:p.teal}}><Body p={p} style={{fontSize:11,lineHeight:12,color:p.teal,letterSpacing:1,textTransform:'uppercase'}}>Visit free</Body><Icon name="chevron" color={p.teal} size={12}/></View>
      </View>
    </Pressable></Section>)}] : []),
    ...(shown.offer ? [{id:'membership-offer',content:(<Section><ContextBlock p={p} eyebrow="For your next visit" title="A little more culture." description="Compare optional passes and membership benefits before choosing." action="Explore memberships" onPress={()=>open('Memberships')}/></Section>)}] : []),
    {id:'feature-links',content:(<Section>{featureLinks.map(f=><View key={f[0]} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,borderTopWidth:1,borderColor:p.line,paddingVertical:18}}><Serif p={p} size={21} style={{flex:1,minWidth:0}}>{f[0]}</Serif><TextLink p={p} label={f[1]} labelStyle={{fontSize:11,letterSpacing:1,color:p.muted}} onPress={()=>open(f[2])}/></View>)}</Section>)},
    {id:'competition',content:(<Pressable accessibilityRole="button" onPress={()=>open('Poetry contest')} style={{marginTop:10,paddingVertical:17,borderTopWidth:1,borderTopColor:p.ink,borderBottomWidth:1,borderBottomColor:p.line,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><View style={{flex:1}}><Micro p={p}>The open call</Micro><Serif p={p} size={24} style={{marginVertical:4}}>Words without walls.</Serif><Small p={p}>Discover the poetry challenge</Small></View><Icon name="arrow" color={p.teal} size={24}/></Pressable>)},
    {id:'market',content:(<Section testID="arts-lits-marketplace">{head('Available now',undefined,undefined,'From the studios')}{network==='offline'&&<Small p={p} style={{marginBottom:8}}>Offline. Availability and delivery are unconfirmed.</Small>}
          <View style={{marginBottom:16,flexShrink:0}}>
            <View pointerEvents="none" style={{position:'absolute',bottom:0,left:0,right:0,height:1,backgroundColor:p.line}}/>
            <SpillScrollView testID="arts-lits-marketplace-filters" horizontal nestedScrollEnabled removeClippedSubviews={false} showsHorizontalScrollIndicator={false} accessibilityLabel="Marketplace categories" style={{height:filterHeight,flexGrow:0,flexShrink:0,alignSelf:'stretch'}} contentContainerStyle={{gap:20,alignItems:'stretch'}}>
              {categories.map(c=><Pressable key={c} testID={`arts-lits-filter-${c.toLowerCase()}`} accessibilityRole="tab" accessibilityLabel={c} accessibilityState={{selected:c===category}} onPress={()=>{setCategory(c);setLimit(6)}} style={{minHeight:44,flexShrink:0,justifyContent:'center',paddingVertical:10,paddingHorizontal:2,borderBottomWidth:2,borderBottomColor:c===category?p.teal:'transparent'}}><Body p={p} style={{fontSize:13,lineHeight:18.2,color:c===category?p.ink:p.muted}}>{c}</Body></Pressable>)}
            </SpillScrollView>
          </View>
          {network==='loading'&&<View testID="arts-lits-marketplace-skeleton" accessible accessibilityLabel="Loading available works" style={{flexDirection:'row',gap:12,flexShrink:0}}>{[0,1].map(col=><View key={col} style={{width:(inner-12)/2,gap:20}}>{(products.items.length?products.items.map(v=>v[6]):[1.1,1]).filter((_,i)=>i%2===col).map((ratio,i)=><View key={i} style={{gap:7}}><View style={{width:'100%',height:(inner-12)/2*ratio,backgroundColor:p.panel}}/><View style={{width:'82%',height:17,backgroundColor:p.panel}}/><View style={{width:'65%',height:12,backgroundColor:p.panel}}/><View style={{width:'45%',height:12,backgroundColor:p.panel}}/></View>)}</View>)}</View>}
          {marketReady&&<View testID="arts-lits-marketplace-grid" style={{flexDirection:'row',gap:12,alignItems:'flex-start',flexShrink:0}}>{[0,1].map(col=><View key={col} style={{width:(inner-12)/2,minWidth:0,gap:20,flexShrink:0}}>{products.items.filter((_,i)=>i%2===col).map(v=><View key={v[0]} style={{width:'100%',flexShrink:0}}><Pressable testID={`arts-lits-product-${v[0]}`} accessibilityRole="button" accessibilityLabel={`${v[1]}, ${v[4]}, ${sampleMoney(v[5],currency)} sample`} onPress={()=>open(v[0])} style={{width:'100%',flexShrink:0}}><Photo p={p} asset={v[3]} style={{width:(inner-12)/2,height:(inner-12)/2*v[6]}}/><Serif p={p} size={16} style={{lineHeight:18.4,marginTop:8,marginBottom:2}}>{v[1]}</Serif><Small p={p}>{v[4]}</Small><Body p={p} style={{fontSize:12,lineHeight:16.2,fontWeight:'600',marginTop:4}}>{sampleMoney(v[5],currency)}</Body></Pressable><Pressable testID={`arts-lits-save-${v[0]}`} accessibilityRole="button" accessibilityLabel={`${saved.includes(v[0])?'Remove saved':'Save'} ${v[1]}`} accessibilityState={{selected:saved.includes(v[0])}} onPress={()=>togglePref('saved',v[0])} style={{position:'absolute',top:5,right:5,width:44,height:44,alignItems:'center',justifyContent:'center'}}><View pointerEvents="none" style={{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:saved.includes(v[0])?p.teal:p.paper}}><Icon name="saved" color={saved.includes(v[0])?p.paper:p.ink} size={17}/></View></Pressable></View>)}</View>)}</View>}
          <View accessibilityLiveRegion="polite" style={{paddingVertical:14,alignItems:'center',minHeight:52}}>{!marketReady?<><Small p={p} style={{textAlign:'center'}}>{network==='loading'?'Loading available works…':network==='error'?'Catalog could not be refreshed.':'No works available right now. Explore the museum or try another category.'}</Small>{network==='error'&&<TextLink p={p} label="Retry catalog" onPress={()=>changeConnection('loading')} chevron={false}/>} {network==='empty'&&<TextLink p={p} label="Explore culture" onPress={()=>open('Explore')} chevron={false}/>}</>:products.hasMore?<TextLink p={p} label="Load more works" labelStyle={{fontSize:10,lineHeight:14,letterSpacing:1.2,textTransform:'uppercase',color:p.muted}} onPress={()=>setLimit(n=>n+6)} chevron={false}/>:<Small p={p} style={{textAlign:'center'}}>{products.total?'You’ve reached the end of this collection.':'No works in this category.'}</Small>}{marketReady&&!products.total&&category!=='All'&&<TextLink p={p} label="Browse all works" onPress={()=>{setCategory('All');setLimit(6)}} chevron={false}/>}{network==='offline'&&<TextLink p={p} label="Retry catalog" onPress={()=>changeConnection('loading')} chevron={false}/>}</View>
        </Section>)},
    {id:'footer',content:(<View style={{marginTop:28,borderTopWidth:1,borderColor:p.line,paddingTop:12}}><TextLink p={p} label="Display options" onPress={()=>open('Preview controls')} style={{alignSelf:'flex-start',justifyContent:'flex-start'}} chevron={false}/><TextLink p={p} label="Image references & credits" onPress={()=>open('Image credits')} style={{alignSelf:'flex-start',justifyContent:'flex-start'}} chevron={false}/></View>)},
  ],[p,profile,sponsor,sponsorAccess,network,small,screenWidth,inner,inset,width,fontScale,language,prefs.following,prefs.reminders,prefs.saved,category,limit,currency,onBack,open,personalized,compact,browseLabel]);
  const eligibleNative=(l:HomeLayout,now:number)=>nativeRows.filter(r=>{const entry=l.sections.find(x=>x.id===r.id);return r.id==='sponsored'?sponsorEligible(l,profile,region,sponsorScenario,now):!entry||entryEligible(entry,profile,region,now);});
  const rows=useMemo(()=>{
    const now=Date.now(),extras=selectDiscovery(effectiveLayout,profile,displayMode,region,locale,now);
    const extraRows:HomeRow[]=extras.map(d=>({id:d.id,content:<DiscoveryRow section={d} p={p} inset={inset} small={small} language={language} open={open} showContentWarning={displayMode!=='personalized'}/>}));
    const selectedRows=selectHomepageRows([...eligibleNative(effectiveLayout,now),...extraRows],effectiveLayout,profile,displayMode,interests);
    const preferred=preferNeighborImages(extras,selectedRows.map(r=>r.id),effectiveLayout,displayMode);
    return selectedRows.map(r=>{const d=preferred.find(x=>x.id===r.id);return d?{id:r.id,content:<DiscoveryRow section={d} p={p} inset={inset} small={small} language={language} open={open} showContentWarning={displayMode!=='personalized'} locale={locale} expanded={discoveryExpanded(d.id,effectiveLayout,displayMode,expandedDiscovery)} onToggle={isExpandableDiscovery(d.id)?()=>toggleDiscovery(d.id):undefined}/>}:r;});
  },[nativeRows,effectiveLayout,profile,displayMode,region,locale,sponsorScenario,p,inset,small,language,open,expandedDiscovery,interests]);
  // The layout editor uses the same actual profile, mode, eligibility and budget as the rendered homepage.
  function visibleSectionIdsForLayout(value:HomeLayout){const l=validateLayout(value),now=Date.now();return selectHomepageRows([...eligibleNative(l,now).map(r=>({id:r.id})),...selectDiscovery(l,profile,displayMode,region,locale,now).map(d=>({id:d.id}))],l,profile,displayMode,interests).map(r=>r.id);}
  // Standard native scroll, same as the other feature homepages. No touch gate,
  // deferred batches, direction lock or retry timers. Use actual native row offsets.
  function cancelJump(){pendingJump.current=null;}
  function toggleCompact(){
    pendingJump.current=null;
    // Existing measured offsets are refreshed by native onLayout as the rows reflow.
    setPrefs(v=>({...v,home:{...(v.home??defaultHomePreferences),compact:!(v.home??defaultHomePreferences).compact}}));
  }
  function toggleDiscovery(id:string,force?:boolean){
    const current=discoveryExpanded(id,effectiveLayout,displayMode,expandedDiscovery);
    const next=force??!current;if(next===current)return;
    const position=rows.findIndex(r=>r.id===id);
    for(const row of rows.slice(position+1))sectionOffsets.current.delete(row.id);
    if(personalized)setPrefs(v=>{const home=v.home??defaultHomePreferences;return {...v,home:{...home,expanded:{...home.expanded,[id]:next}}};});else setPreviewExpanded(old=>({...old,[id]:next}));
  }
  function jumpToSection(id:string){
    if(!rows.some(r=>r.id===id)){setStack(['Section not shown']);return;}
    if(isExpandableDiscovery(id))toggleDiscovery(id,true);
    setStack([]);const y=sectionOffsets.current.get(id);
    if(y===undefined){pendingJump.current=id;return;}
    cancelJump();scroll.current?.scrollTo({y,animated:!reducedMotion});
  }
  function recordSection(id:string,y:number){
    sectionOffsets.current.set(id,y);
    if(pendingJump.current===id){cancelJump();scroll.current?.scrollTo({y,animated:!reducedMotion});}
  }
  // Same root-relative placement as Flyz, Goodies, Gatherz and Prezo. App owns the Android bottom inset.
  const dockBottom=BOTTOM_NAV_GAP;
  const dockExtra=Math.ceil(13*Math.max(1,fontScale))-13;
  // Reserve a little extra space beside Home; all four labeled tabs share the rest equally.
  const previousEyeWidth=Math.max(96,Math.min(122,screenWidth*.29));
  const homeGap=small?8:10;
  const homeSlotWidth=(screenWidth-30-previousEyeWidth)/4+homeGap;
  const quickMenuAction=(action:QuickMenuAction)=>{setMenuVisible(false);if(action==='dark'){if(spillTarget||spillBusy.current)return;spillBusy.current=true;const next=dark?'light':'dark';spillStartedAt.current=performance.now();spillProgress.set(0);setSpillTarget(next);}else if(action==='saved'){if(active!=='Saved')open('Saved');}else if(action==='orders'){if(active!=='My Orders')open('My Orders');}else onUniversalAction(action);};
  const wave:LiveWave|null=spillTarget&&!reducedMotion?{from:p,to:palettes[spillTarget],progress:0,clock:spillProgress,width:screenWidth,height:Math.max(1,viewportHeight.current||windowHeight)}:null;
  const surfaceWave:LiveWave|null=wave??(menuVisible?{from:p,to:palettes[dark?'light':'dark'],progress:0,clock:spillProgress,width:screenWidth,height:Math.max(1,viewportHeight.current||windowHeight)}:null);
  const spillClock=spillTarget&&!reducedMotion?<ThemeSpill startedAt={spillStartedAt.current} clock={spillProgress} onDone={()=>finishTheme(spillTarget)}/>:null;
  const topPadding=Math.max(0,insets.top-19);
  const paperOuter=wave?mixColor(p.outer,wave.to.outer,wave.progress):p.outer;
  const quickMenuProps={visible:menuVisible,close:()=>setMenuVisible(false),p,dark,reducedMotion,inbox,onAction:quickMenuAction};
  return <HomeMotionProvider paused={!!active} reducedMotion={reducedMotion}><View style={{flex:1,minHeight:0,backgroundColor:paperOuter,alignItems:'center'}}>
    <StatusBar style={dark?'light':'dark'}/>
    <View style={{flex:1,minHeight:0,width:'100%',alignItems:'center'}}>
    <View style={{flex:1,minHeight:0,width:'100%',backgroundColor:paperOuter,alignItems:'center'}}>
    <View collapsable={false} onLayout={e=>{viewportHeight.current=e.nativeEvent.layout.height;}} style={{flex:1,minHeight:0,width:screenWidth,backgroundColor:p.paper}}>
      {!active&&wave&&<SpillPaper width={wave.width} height={wave.height} progress={wave.progress} clock={wave.clock} color={wave.to.paper}/>}
      <SpillSurface wave={!active?surfaceWave:null} style={{flex:1,minHeight:0}}>
      <View testID="arts-lits-live-foreground" collapsable={false} style={{flex:1,minHeight:0,paddingTop:topPadding,position:'relative',zIndex:1,elevation:wave&&!active?1:0,backgroundColor:'transparent'}}>
      <SpillScrollView ref={scroll} testID="arts-lits-home-scroll" scrollEventThrottle={16}
        style={{flex:1,minHeight:0,zIndex:1,elevation:0,backgroundColor:'transparent'}} contentContainerStyle={{paddingHorizontal:inset,paddingBottom:dockBottom+dockHeight+34}}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        accessibilityElementsHidden={!!active} importantForAccessibility={active?'no-hide-descendants':'auto'}>
        {rows.map(item=><View key={item.id} testID={'arts-lits-section-'+item.id} collapsable={false} onLayout={e=>{const {y}=e.nativeEvent.layout;recordSection(item.id,y);}} style={{width:'100%',flexShrink:0,alignItems:'stretch'}}>{item.content}</View>)}
      </SpillScrollView>
      {!active&&!menuVisible&&<FloatingQuickMenuButton testID="arts-lits-floating-quick-menu" top={Math.max(19,insets.top)+1} right={inset} background={dark?'#f0e9dd':p.teal} color={p.paper} onPress={()=>{if(!spillTarget){spillProgress.set(0);setMenuVisible(true);}}}/>}
      <View pointerEvents={active?'none':'box-none'} accessibilityElementsHidden={!!active} importantForAccessibility={active?'no-hide-descendants':'auto'} testID="arts-lits-dock-position" style={{...bottomNavAnchor,zIndex:100}}>
        <View testID="arts-lits-bottom-nav" onLayout={e=>{const height=Math.ceil(e.nativeEvent.layout.height);setDockHeight(old=>old===height?old:height);}} accessibilityRole="tablist" style={{...bottomNavFrame,height:BOTTOM_NAV_HEIGHT+dockExtra,overflow:'visible',backgroundColor:bottomNavBackground(dark?'#142021':undefined),borderWidth:1,borderColor:dark?'rgba(129,201,192,0.40)':'rgba(255,255,255,0.55)',flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',elevation:5,shadowColor:'#000',shadowOpacity:.13,shadowRadius:5,shadowOffset:{width:0,height:2}}}>
          {tabs.map(name=>{
            const home=name==='Home',center=name==='Artrium',bazaar=name==='Bazaar';
            const [artWidth,artHeight]=artSize[name];
            return <Pressable key={name} testID={`arts-lits-tab-${name.toLowerCase()}`} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{selected:home}} accessibilityHint={bazaar?'Opens marketplace. Long press for your personal cultural space.':undefined} accessibilityActions={bazaar?[{name:'personalSpace',label:'Open personal cultural space'}]:undefined} onAccessibilityAction={bazaar?e=>{if(e.nativeEvent.actionName==='personalSpace')open('Me');}:undefined} onLongPress={bazaar?()=>open('Me'):undefined} onPress={()=>{if(home){cancelJump();scroll.current?.scrollTo({y:0,animated:!reducedMotion});}else open(center?'Museum':bazaar?'Marketplace':name);}} style={{flex:home?0:1,width:home?homeSlotWidth:undefined,minWidth:0,height:(center?65:55)+dockExtra,alignItems:'center',justifyContent:home?'center':'flex-end',overflow:'visible',zIndex:center?2:undefined}}>
              <View pointerEvents="none" style={home?{width:artWidth,height:artHeight,overflow:'visible',transform:[{translateX:-homeGap/2}]}:{position:'absolute',width:artWidth,height:artHeight,bottom:(center?11:name==='Explore'?13.5:20)+dockExtra,left:'50%',marginLeft:-artWidth/2,overflow:'visible'}}>
                <LivingArtIcon name={name} dark={dark} reducedMotion={reducedMotion} paused={!!active}/>
              </View>
              {!home&&<Text accessible={false} style={{position:'absolute',bottom:center?6:1,left:0,right:0,fontFamily:serif,fontSize:11.5,lineHeight:13,textAlign:'center',includeFontPadding:false,color:dark?'#f0e9dd':'#222522'}}>{name}</Text>}
            </Pressable>;
          })}
        </View>
      </View>
      </View>
      </SpillSurface>
    </View>
    </View>
    {spillClock}
    </View>
    {menuVisible&&!active&&<ArtsLitsQuickMenu {...quickMenuProps} inline/>}
    <PreviewSheet previewWave={menuVisible?surfaceWave:null} wave={active?wave:null} onOpenQuickMenu={()=>{if(!spillTarget){spillProgress.set(0);setMenuVisible(true);}}} onCloseQuickMenu={()=>setMenuVisible(false)} themeTransitioning={!!spillTarget} quickMenuOverlay={active&&menuVisible?<ArtsLitsQuickMenu {...quickMenuProps} inline/>:null} p={p} width={screenWidth} stack={stack} open={open} close={close} back={back} preferences={{...prefs,saved:[...saved],theme:appearance.mode}} togglePref={togglePref} resetHomePreferences={()=>{setLimit(6);setSessionInterest({recentSections:[],expanded:{},saved:[],following:[]});setPrefs(v=>({...v,home:defaultHomePreferences}));}} profile={profile} setProfile={setProfile} connection={connection} setConnection={changeConnection} sponsor={sponsor} setSponsor={setSponsor} sponsorScenario={sponsorScenario} setSponsorScenario={setSponsorScenario} sponsorAccess={sponsorAccess} language={language} setLanguage={setLanguage} reducedMotion={reducedMotion} layout={layout} visibleSectionIdsForLayout={visibleSectionIdsForLayout} draftLayout={draftLayout} previewLayout={v=>{setDraftLayout(validateLayout(v));setDisplayMode('cms');}} publishLayout={v=>{setPreviousLayout(layout);setLayout(validateLayout(v));setDraftLayout(null);setDisplayMode('cms');}} rollbackLayout={()=>{if(previousLayout){setLayout(previousLayout);setPreviousLayout(null);setDraftLayout(null);}}} canRollback={!!previousLayout} locale={locale} setLocale={setLocale} region={region} setRegion={setRegion} displayMode={displayMode} setDisplayMode={setDisplayMode} currency={currency} setCurrency={setCurrency}/>
  </View></HomeMotionProvider>;
}
