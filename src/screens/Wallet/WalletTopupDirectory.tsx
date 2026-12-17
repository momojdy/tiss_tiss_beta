import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,BackHandler,Keyboard,LayoutAnimation,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path,Rect,Circle} from 'react-native-svg';
import {WalletNavIcon} from '../../components/wallet/WalletNavIcon';
import type {WalletMethodIcon} from '../../components/wallet/WalletMethodList';
import {WalletPageHeader} from '../../components/wallet/WalletPageHeader';
import {useManagedAccountCopy} from '../../lib/useManagedAccountCopy';
import type {RemittanceProvider} from './WalletRemittanceScreen';
import {useWalletTheme} from '../../shared/appearance/walletStyles';
import {WalletTopupGuide,type GuideRect,type TopupGuideStep} from './WalletTopupGuide';

const tabs=['counter','banks','global'] as const;
type Category='all'|typeof tabs[number];
type MethodId='card'|'bank'|'mobile'|'digital'|RemittanceProvider;
type Availability='all'|'available'|'unavailable';
export type TopupMethod={id:MethodId;title:string;icon:WalletMethodIcon;availability:Exclude<Availability,'all'>|'checking';subtitle?:string;onPress:()=>void};
export type TopupFilters={category:Category;methods:string[];availability:Availability};
export const defaultTopupFilters:TopupFilters={category:'all',methods:[],availability:'all'};
const labels:Record<Category,string>={all:'How to cash in',counter:'Over-the-Counter',banks:'Local Banks',global:'Global Banks and Partners'};
const OTC=[
 ['machines','Cash in Machines','mobile'],['convenience','Convenience Stores','shop'],['pawn','Pawnshops','coin'],['payment','Payment Facilities','counter'],
 ['supermarkets','Supermarkets','cart'],['department','Department Stores','bag'],['drug','Drug Stores','medical'],['logistics','Logistics','truck'],
 ['gas','Gas Stations','gas'],['retail','Retail Stores','bag'],['sari','Sari-Sari Stores','shop'],
] as const;
const LOCAL=['AUB','Bank of China','Bank of Commerce','BDO','China Bank','EastWest Bank','HSBC','LandBank','Maybank','Metrobank','PBCOM','PNB','PSBank','RCBC','Security Bank'];
const CLAIMS=['Ayannah','InstantCash','IntelExpress','Japan Remit Finance','MoneyGram','Remitly','Ria','Western Union'];
const REMITTANCE=['AlfaPay App by Al Fardan Exchange','AliPayHK','Azimo','BCRemit','Bettr','Botim','bWallet','Careem','Coinshot','Cross Remittance','e&money','E9pay','EEC','EMQ Send','Far East Express','Fastpay International Ltd','Global Remit','GmoneyTrans','Instant Cash','JRF','Kabayan Remittance','KEB Hana Bank','LBC USA','LMI','Lulu Money','OTT Remit','Pacific Ace','Panda Remit','PayForex','PayIt','Remitly','TapTapSend','TikFX','TNG','Transfer Galaxy','uLink/Uniteller','TransferGo','URemit','Viamericas','Wall Street Exchange','Warba Bank','WireBarley','WFSG','Xoom'];
const FILTERS:Record<Exclude<Category,'all'>,readonly (readonly [string,string])[]>={counter:['machines','convenience','department','drug','gas','logistics','pawn','payment','retail','sari'].map(id=>[id,OTC.find(o=>o[0]===id)![1]] as const),banks:[['linked','via Linked Accounts'],['other','via Bank Website or Mobile App']],global:[['partners','Partners'],['international','International Banks'],['claims','Online Remittance Claim'],['remittance','Remittance Partners']]};
const searchKey=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
const categoryTitle=(c:Category)=>labels[c];
const paths:Record<string,string>={
 counter:'M3 4h18v5H3zM5 9v12m14-12v12M3 21h18M7 14h10M9 11h6',
 shop:'M3 9l2-5h14l2 5M4 9v12h16V9M2 9h20M8 21v-7h8v7',
 coin:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 17V7h4a3 3 0 0 1 0 6H9m-2 2h10',
 cart:'M2 3h3l3 13h11l3-10H6M10 21h.01M18 21h.01',
 bag:'M5 8h14l2 13H3L5 8Zm4 1V6a3 3 0 0 1 6 0v3',
 medical:'M5 3h14v18H5zM12 7v10M8 12h8',
 truck:'M2 6h13v12H2zM15 10h4l3 4v4h-7M6 21h.01M19 21h.01',
 gas:'M4 21V3h12v18M4 11h12M2 21h16M16 7h3l3 4v6a2 2 0 0 1-4 0v-3',
 mobile:'M7 2h10v20H7zM10 5h4M11 19h2',
 globe:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c-6 5-6 15 0 20m0-20c6 5 6 15 0 20',
 bank:'M2 9l10-6 10 6H2m2 12h16M6 11v7m6-7v7m6-7v7M3 18h18',
 barcode:'M3 4v16M6 4v16M10 4v16M13 4v16M18 4v16M21 4v16'
};
function Art({name,size=38,color,tint}:{name:string;size?:number;color:string;tint:string}){
 return <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}><Rect x="4" y="5" width="40" height="39" rx="9" fill={tint}/><Rect x="9" y="10" width="30" height="29" rx="6" fill={color} opacity=".10"/><Path d={paths[name]??paths.shop} transform="translate(9 9) scale(1.25)" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none"/></Svg>
}
function Brand({name,color,tint}:{name:string;color:string;tint:string}){
 const known:Record<string,{mark:string;color:string}>={'MoneyGram':{mark:'G',color:'#D62931'},'Western Union':{mark:'W',color:'#C29200'},'PayPal':{mark:'P',color:'#2873AD'},'TapTapSend':{mark:'T',color:'#277F61'},'Payoneer':{mark:'P',color:'#A85E3D'},'EU':{mark:'EU',color:'#3155A5'},'UK':{mark:'UK',color:'#3155A5'},'USA':{mark:'US',color:'#A94756'}};
 const k=known[name],mark=k?.mark??name.split(/[\s&]+/).map(x=>x[0]).join('').slice(0,3).toUpperCase();
 return <View style={{width:31,height:28,alignItems:'center',justifyContent:'center'}}><Text allowFontScaling={false} style={{fontSize:mark.length>2?9:13,fontWeight:'500',color:k?.color??color,backgroundColor:k?undefined:tint,borderRadius:4,padding:3}}>{mark}</Text></View>
}
function useMotion(){const [reduced,setReduced]=useState(false);useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{live=false;sub.remove()}},[]);return reduced}
export function WalletTopupDirectory({methods,filters,query,onQuery,onCategory,onFilter,onReset,guideOpen,onGuideClose,scrollMemory,registerBack}:{methods:TopupMethod[];filters:TopupFilters;query:string;onQuery:(q:string)=>void;onCategory:(c:Category)=>void;onFilter:()=>void;onReset:()=>void;guideOpen:boolean;onGuideClose:()=>void;scrollMemory:{current:Partial<Record<Category,number>>};registerBack?:(fn:()=>boolean)=>()=>void}){
 const copy=useManagedAccountCopy('dictionary.account.wallet.wallettopupdirectory');
 const {styles}=useWalletTheme(light),reduced=useMotion(),insets=useSafeAreaInsets();
 const category=filters.category,[child,setChild]=useState<string|null>(null),[collapsed,setCollapsed]=useState<string[]>([]),[expanded,setExpanded]=useState<string|null>(null);
 const [index,setIndex]=useState(0),[anchors,setAnchors]=useState<Record<string,GuideRect>>({}),[viewport,setViewport]=useState({width:0,height:0}),[offset,setOffset]=useState(0),[ready,setReady]=useState(false);
 const scroll=useRef<ScrollView>(null),offsetRef=useRef(0),contentHeight=useRef(0),restored=useRef<string|null>(null),previousGuide=useRef(false),pendingChild=useRef<string|null>(null);
 const search=searchKey(query.trim()),matches=(name:string)=>!search||searchKey(name).includes(search);
 const permits=(key:string)=>!filters.methods.length||filters.methods.includes(key);
 const currentMethod=(id:MethodId)=>methods.find(m=>m.id===id);
 const animate=()=>{if(!reduced)LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)};
 const toggle=(key:string)=>{animate();setCollapsed(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key])};
 const expand=(key:string)=>{animate();setExpanded(prev=>prev===key?null:key)};
 const track=(key:string,r:GuideRect)=>setAnchors(prev=>{const old=prev[key];return old&&old.x===r.x&&old.y===r.y&&old.width===r.width&&old.height===r.height?prev:{...prev,[key]:r}});
 const goCategory=(key:Category)=>{if(key===category)return;Keyboard.dismiss();setChild(null);setExpanded(null);setCollapsed([]);setAnchors({});restored.current=null;scrollMemory.current[key]=0;onCategory(key)};
 const goChild=(key:string)=>{Keyboard.dismiss();onQuery('');setChild(key);setExpanded(null);setAnchors({});restored.current=null;scroll.current?.scrollTo({y:0,animated:false})};
 const localBack=()=>{if(guideOpen){onGuideClose();return true}if(child){setChild(null);setExpanded(null);restored.current=null;scroll.current?.scrollTo({y:0,animated:false});return true}if(category!=='all'){goCategory('all');return true}return false};
 useEffect(()=>{if(!registerBack)return;return registerBack(localBack)},[registerBack,category,child,guideOpen,onGuideClose]);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',localBack);return()=>sub.remove()},[category,child,guideOpen,onGuideClose]);
 useEffect(()=>{setChild(pendingChild.current);pendingChild.current=null;setExpanded(null);setCollapsed([]);restored.current=null;scroll.current?.scrollTo({y:0,animated:false})},[category]);
 const remember=(y:number)=>{offsetRef.current=y;if(!child&&!guideOpen)scrollMemory.current[category]=y;setOffset(y)};
 const restore=()=>{const key=category+':'+(child??'');if(restored.current===key||!contentHeight.current||!viewport.height)return;restored.current=key;const y=child?0:Math.max(0,Math.min(scrollMemory.current[category]??0,contentHeight.current-viewport.height));scroll.current?.scrollTo({y,animated:false});offsetRef.current=y;setOffset(y)};
 useEffect(()=>{restore()},[category,child,viewport.height]);
 const S=(key:string,title:string,body:string):TopupGuideStep=>({key,title,body});
 const overviewSteps=[S('overview','Cashing in to your Wantiss Wallet','Pick your preferred cash in method.'),S('counter','From cash to Wantiss!','Transfer cash into your Wallet through participating cash in counters at local supermarkets, retail stores, cash in machines, and more. These are design previews until providers are connected.'),S('banks','Cash in from anywhere, anytime!','Cash in online through your bank. Explore linked accounts or your bank’s mobile app or website.'),S('global','No bank? No problem!','You can also explore global payment partners or claim remittances through remittance partners.'),S('recent','Recent cash in partners','Your recently used partners will appear here. Sample shortcuts are shown for this preview.')];
 const counterSteps=[S('barcode','Cash in via code or barcode','Generate a code or barcode for quicker cash in when a participating provider is connected.'),S('grid','Find a cash in partner','Choose a partner category to explore the places where you could cash in.')];
 const bankSteps=[S('linked','Link your bank account here!','Tap Link Bank Account to see how linked account cash in would work. Bank linking is not connected in this preview.'),S('other','Cash in via your bank’s app or site','Explore how to cash in via your bank’s mobile app or website.'),S('otherways','Not on the list? Not a problem!','If your bank isn’t on the list, check the other available ways to cash in.')];
 const globalSteps=[S('partners','Cash in with global partners','Explore payment partners for quicker transactions when they are connected.'),S('international','Get funds from banks abroad!','Explore cash in through international bank partners.'),S('claims','Remit through Wantiss','Explore claiming remittances using reference numbers and remittance amounts. Claims are not submitted in this preview.'),S('remittance','Cash in through other remittance partners!','View how to cash in through remittance partners’ websites, mobile apps or branches.')];
 const allSteps=category==='all'?overviewSteps:category==='counter'?counterSteps:category==='banks'?bankSteps:globalSteps;
 const steps=child?[S('child','Find a cash in partner','Choose a partner to view its information. Counter connections are not yet available.')]:allSteps.filter(st=>category==='all'||st.key==='barcode'||st.key==='grid'||st.key==='otherways'||permits(st.key));
 const safeSteps=steps.length?steps:[S('controls','How to cash in','Choose a category or change your search and filters.')];
 const signature=safeSteps.map(s=>s.key).join('|'),step=safeSteps[Math.min(index,safeSteps.length-1)];
 const first=anchors.counter,last=anchors.global;
 const anchor=step.key==='overview'&&first&&last?{x:first.x,y:(anchors.overview?.y??first.y),width:first.width,height:last.y+last.height-(anchors.overview?.y??first.y)}:anchors[step.key];
 useEffect(()=>{setIndex(0);if(guideOpen&&!previousGuide.current){Keyboard.dismiss();setCollapsed([]);setExpanded(null);setReady(false)}previousGuide.current=guideOpen},[guideOpen,signature]);
 useEffect(()=>{
  if(!guideOpen||!viewport.height)return;
  setReady(true);
  if(!anchor)return;
  const max=Math.max(0,contentHeight.current-viewport.height);
  const target=Math.max(0,Math.min(max,anchor.y-Math.min(130,viewport.height*.23)));
  if(Math.abs(offsetRef.current-target)>3){scroll.current?.scrollTo({y:target,animated:!reduced});if(reduced){offsetRef.current=target;setOffset(target)}}
 },[guideOpen,index,signature,anchor?.x,anchor?.y,anchor?.height,viewport.height,reduced]);
 const shownAnchor=anchor?{...anchor,y:anchor.y-offset}:undefined;
 const next=()=>{if(index+1>=safeSteps.length){onGuideClose();return}setIndex(v=>Math.min(v+1,safeSteps.length-1))};
 const iconColor=styles.accent.color,tint=styles.art.backgroundColor;
 const arrow=(open:boolean)=><View style={{transform:[{rotate:open?'-90deg':'90deg'}]}}><WalletNavIcon name="chevron-right" size={18} color={iconColor}/></View>;
 const note=(body:string)=><Text style={styles.note}>{body}</Text>;
 const row=(name:string,key:string,action?:()=>void,body?:string,icon?:WalletMethodIcon)=><View key={key}>
  <Pressable accessibilityRole="button" accessibilityState={action?undefined:{expanded:expanded===key}} onPress={action??(()=>expand(key))} style={({pressed})=>[styles.row,pressed&&styles.pressed]}>
   {icon?<View style={styles.brand}><WalletNavIcon name={icon} size={22} color={iconColor}/></View>:<Brand name={name} color={iconColor} tint={tint}/>}
   <Text style={[styles.rowText,styles.grow]}>{name}</Text>{!action&&expanded===key?arrow(true):null}
  </Pressable>{expanded===key&&!action?<View style={styles.inlineDetail}><Text style={styles.muted}>{body??'Example provider from the reference recording. Not connected to Wantiss for cash in.'}</Text></View>:null}
 </View>;
 const methodRow=(id:MethodId,key:string=id)=>{const m=currentMethod(id);return m&&matches(m.title)?row(m.title,key,m.onPress,undefined,m.icon):null};
 const section=(key:string,title:string,description:string,children:React.ReactNode)=><View key={key} onLayout={e=>track(key,e.nativeEvent.layout)} style={styles.section}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:!collapsed.includes(key)}} onPress={()=>toggle(key)} style={styles.sectionHeader}><View style={styles.grow}><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.muted}>{description}</Text></View>{arrow(!collapsed.includes(key))}</Pressable>
  {(!collapsed.includes(key)||guideOpen)&&children}
 </View>;
 const overviewRow=(key:Exclude<Category,'all'>,name:string,art:string)=><Pressable key={key} onLayout={e=>track(key,e.nativeEvent.layout)} accessibilityRole="button" onPress={()=>goCategory(key)} style={({pressed})=>[styles.overviewRow,pressed&&styles.pressed]}><Art name={art} size={48} color={iconColor} tint={tint}/><Text style={[styles.rowText,styles.grow]}>{name}</Text></Pressable>;
 const recent=['TapTapSend','Western Union','MoneyGram'];
 const partnerAction=(name:string)=>{if(name==='MoneyGram')currentMethod('moneygram')?.onPress();else if(name==='Western Union')currentMethod('western_union')?.onPress();else {goCategory('global')}};
 const previewNotice=note('Design preview · example partners are not connected to Wantiss.');
 const cTitle=OTC.find(o=>o[0]===child)?.[1]??'Cash in partners';
 return <View style={styles.page} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setViewport(v=>v.width===width&&v.height===height?v:{width,height})}}>
 <ScrollView key={category+':'+(child??'')} ref={scroll} scrollEnabled={!guideOpen} scrollEventThrottle={16} onScroll={e=>remember(e.nativeEvent.contentOffset.y)} onContentSizeChange={(_,h)=>{contentHeight.current=h;restore()}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:Math.max(insets.bottom,20)}} accessibilityElementsHidden={guideOpen} importantForAccessibility={guideOpen?'no-hide-descendants':'auto'}>
  <View onLayout={e=>track('controls',e.nativeEvent.layout)} style={styles.searchRow}><WalletNavIcon name="search" size={19} color={styles.muted.color}/><TextInput accessibilityLabel="Search cash in partners" placeholder={copy('topup_search_short','Search')} placeholderTextColor={styles.muted.color} value={query} onChangeText={onQuery} returnKeyType="search" autoCorrect={false} style={styles.input}/>{query?<Pressable accessibilityLabel="Clear search" onPress={()=>onQuery('')} style={styles.iconButton}><WalletNavIcon name="x" size={16} color={styles.muted.color}/></Pressable>:null}<Pressable accessibilityRole="button" accessibilityLabel="Filter cash in partners" onPress={onFilter} style={styles.iconButton}><WalletNavIcon name="sliders" size={20} color={styles.ink.color}/>{filters.methods.length>0?<View style={styles.filterDot}/>:null}</Pressable></View>
  {category!=='all'&&!child?<View style={styles.tabs} accessibilityRole="tablist">{tabs.map(t=><Pressable key={t} accessibilityRole="tab" accessibilityState={{selected:category===t}} onPress={()=>goCategory(t)} style={[styles.tab,category===t&&styles.tabActive]}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.82} style={[styles.tabText,category===t&&styles.accent]}>{t==='global'?'Global Partners':labels[t]}</Text></Pressable>)}</View>:null}
  {category==='all'&&search?<View style={styles.section}><Text style={[styles.sectionTitle,{padding:14}]}>Search results</Text>{methods.filter(m=>matches(m.title)).map(m=>row(m.title,'search-'+m.id,m.onPress,undefined,m.icon))}{OTC.filter(o=>matches(o[1])).map(o=>row(o[1],'search-'+o[0],()=>{pendingChild.current=o[0];onQuery('');goCategory('counter')}))}{[...new Set([...LOCAL,...CLAIMS,...REMITTANCE,'PayPal','Payoneer','EU','UK','USA'])].filter(matches).map(n=>row(n,'search-preview-'+n,n==='MoneyGram'?currentMethod('moneygram')?.onPress:n==='Western Union'?currentMethod('western_union')?.onPress:undefined))}{!methods.some(m=>matches(m.title))&&!OTC.some(o=>matches(o[1]))&&![...LOCAL,...CLAIMS,...REMITTANCE,'PayPal','Payoneer','EU','UK','USA'].some(matches)?note('No cash in partners match your search.'):null}</View>:category==='all'?<>
    <View onLayout={e=>track('overview',e.nativeEvent.layout)} style={styles.overviewHeading}><Text style={styles.sectionTitle}>How to Cash In</Text></View>
    {overviewRow('counter','Over-the-Counter','counter')}{overviewRow('banks','Local Banks','bank')}{overviewRow('global','Global Banks and Partners','globe')}
    <View onLayout={e=>track('recent',e.nativeEvent.layout)} style={styles.recent}><Text style={styles.sectionTitle}>Recent Partners</Text><Text style={styles.muted}>Tap to cash in again through these partners</Text><View style={styles.recentRow}>{recent.map(n=><Pressable key={n} accessibilityRole="button" onPress={()=>partnerAction(n)} style={styles.recentItem}><View style={styles.recentArt}><Brand name={n} color={iconColor} tint={tint}/></View><Text style={styles.small}>{n}</Text></Pressable>)}</View>{note('Sample shortcuts · no recent transaction history is connected.')}</View>
    <Pressable accessibilityRole="button" onPress={()=>expand('cardlink')} style={styles.shortcut}><WalletNavIcon name="credit-card" size={28} color={iconColor}/><View style={styles.grow}><Text style={styles.accent}>Link a debit/credit card for more ways to pay</Text><Text style={styles.muted}>Can't cash in? Explore another payment method for Wantiss.</Text></View><WalletNavIcon name="chevron-right" size={16} color={iconColor}/></Pressable>
    {expanded==='cardlink'?<View style={styles.inlineDetail}><Text style={styles.muted}>Card linking is not part of this design preview.</Text>{methodRow('card','overview-card')}</View>:null}
    
  </>:category==='counter'?child?<View onLayout={e=>track('child',e.nativeEvent.layout)}><Text style={[styles.sectionTitle,{padding:16}]}>{cTitle}</Text>{previewNotice}{(child==='machines'?['eTap','Pay&Go']:[]).filter(matches).map(n=>row(n,'counter-'+n))}{child!=='machines'?<View style={styles.inlineDetail}><Text style={styles.muted}>Partner listings for this category will appear here once configured.</Text></View>:null}</View>:<>
    <View style={styles.banner}><Text style={styles.accent}>Cash in at participating counters</Text><Text style={styles.small}>Provider access and fees are not connected in this preview.</Text></View>
    <View onLayout={e=>track('barcode',e.nativeEvent.layout)} style={styles.barcodeWrap}><Pressable accessibilityRole="button" accessibilityState={{expanded:expanded==='barcode'}} onPress={()=>expand('barcode')} style={styles.barcode}><Art name="barcode" size={47} color={iconColor} tint={tint}/><View style={styles.grow}><Text style={styles.rowText}>Cash In via Code or Barcode</Text><Text style={styles.muted}>Generate your code/barcode here for quicker cash in.</Text></View></Pressable>{expanded==='barcode'?<View style={styles.inlineDetail}><Text style={styles.muted}>Barcode generation is not connected. No valid payment code can be issued in this preview.</Text></View>:null}</View>
    <View onLayout={e=>track('grid',e.nativeEvent.layout)} style={styles.grid}>{OTC.filter(([id,label])=>permits(id)&&matches(label)).map(([id,label,art])=><Pressable key={id} accessibilityRole="button" onPress={()=>goChild(id)} style={styles.tile}><Art name={art} size={47} color={iconColor} tint={tint}/><Text style={styles.tileText}>{label}</Text></Pressable>)}</View>
  </>:category==='banks'?<>
   {previewNotice}
   {permits('linked')&&section('linked','Linked Account Cash In','More banks you can link for your convenience.',<><View style={styles.bankBrands}>{['BPI','AllBank','UnionBank'].filter(matches).map(n=><Brand key={n} name={n} color={iconColor} tint={tint}/>)}</View><View style={styles.linkWrap}><Pressable accessibilityRole="button" accessibilityState={{expanded:expanded==='linkbank'}} onPress={()=>expand('linkbank')} style={styles.linkButton}><WalletNavIcon name="plus" size={19} color={iconColor}/><Text style={styles.accent}>Link Bank Account</Text></Pressable></View>{expanded==='linkbank'?<View style={styles.inlineDetail}><Text style={styles.muted}>Bank linking is a design placeholder. No credentials are collected.</Text></View>:null}</>)}
   {permits('other')&&section('other','Other Banks',"Cash in through our partner banks’ websites or apps.",<>{LOCAL.filter(matches).map(n=>row(n,'bank-'+n))}{methodRow('bank','bank-real')}</>)}
   <View onLayout={e=>track('otherways',e.nativeEvent.layout)}><Pressable accessibilityRole="button" onPress={()=>{onReset();setChild(null)}} style={styles.shortcut}><WalletNavIcon name="wallet" size={28} color={iconColor}/><View style={styles.grow}><Text style={styles.rowText}>Other Ways to Cash In</Text><Text style={styles.muted}>For banks not listed here, explore other ways to cash in.</Text></View><WalletNavIcon name="chevron-right" size={17} color={iconColor}/></Pressable></View>
  </>:<>
   {previewNotice}
   {permits('partners')&&section('partners','Partners','Link these partners for quicker transactions.',<>{['PayPal','Payoneer'].filter(matches).map(n=>row(n,'partner-'+n))}{methodRow('mobile','global-mobile')}{methodRow('digital','global-digital')}{methodRow('card','global-card')}</>)}
   {permits('international')&&section('international','International Banks','Cash in through our international bank partners.',<>{['EU','UK','USA'].filter(matches).map(n=>row(n,'international-'+n))}</>)}
   {permits('claims')&&section('claims','Online Remittance Claim','Claim remittances using Reference Numbers.',<>{CLAIMS.filter(matches).map(n=>row(n,'claim-'+n,n==='MoneyGram'?currentMethod('moneygram')?.onPress:n==='Western Union'?currentMethod('western_union')?.onPress:undefined))}</>)}
   {permits('remittance')&&section('remittance','Remittance Partners',"Receive remittances through partners’ websites, apps, or branches.",<>{REMITTANCE.filter(matches).map(n=>row(n,'remit-'+n))}</>)}
  </>}
 </ScrollView>
 {guideOpen?<WalletTopupGuide step={step} index={Math.min(index,safeSteps.length-1)} count={safeSteps.length} anchor={shownAnchor} viewport={viewport} ready={ready} onNext={next} onClose={onGuideClose}/>:null}
 </View>;
}
export function WalletTopupFilterScreen({filters,onBack,onApply}:{methods:TopupMethod[];filters:TopupFilters;onBack:()=>void;onApply:(f:TopupFilters)=>void}){
 const {styles}=useWalletTheme(light),{bottom}=useSafeAreaInsets();
 const [category,setCategory]=useState<Exclude<Category,'all'>>(filters.category==='all'?'counter':filters.category),[open,setOpen]=useState(false),[draft,setDraft]=useState<string[]>(filters.methods),[allChecked,setAllChecked]=useState(false),[changed,setChanged]=useState(false);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{onBack();return true});return()=>sub.remove()},[onBack]);
 const options=FILTERS[category];
 const check=(label:string,id:string,checked:boolean)=><Pressable key={id} accessibilityRole="checkbox" accessibilityState={{checked}} onPress={()=>{setChanged(true);if(id==='all'){setAllChecked(v=>!v);setDraft([])}else{setAllChecked(false);setDraft(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])}}} style={styles.filterOption}><WalletNavIcon name={checked?'check-square':'square'} size={19} color={checked?styles.accent.color:styles.muted.color}/><Text style={styles.rowText}>{label}</Text></Pressable>;
 return <View style={styles.page}><WalletPageHeader title="Top up" onBack={onBack}/><ScrollView style={styles.grow} contentContainerStyle={{paddingBottom:16}}><Pressable onPress={()=>setOpen(v=>!v)} accessibilityRole="button" accessibilityState={{expanded:open}} style={styles.filterCategory}><Text style={[styles.rowText,styles.grow]}>{categoryTitle(category)}</Text><View style={{transform:[{rotate:open?'-90deg':'90deg'}]}}><WalletNavIcon name="chevron-right" size={19} color={styles.accent.color}/></View></Pressable>{open?tabs.map(t=><Pressable key={t} onPress={()=>{setCategory(t);setDraft(t===filters.category?filters.methods:[]);setAllChecked(false);setChanged(false);setOpen(false)}} accessibilityRole="radio" accessibilityState={{checked:category===t}} style={styles.filterDropdown}><Text style={category===t?styles.accent:styles.rowText}>{categoryTitle(t)}</Text></Pressable>):null}<View style={styles.filterOptions}><Text style={[styles.sectionTitle,{marginBottom:12}]}>{category==='counter'?'Cash In Partner Categories':'Cash In Method'}</Text>{check('All','all',allChecked)}{options.map(([id,label])=>check(label,id,draft.includes(id)))}</View></ScrollView><View style={[styles.footer,{paddingBottom:Math.max(bottom,12)}]}><Pressable accessibilityRole="button" onPress={()=>changed?onApply({...filters,category,methods:draft,availability:'all'}):onBack()} style={styles.closeButton}><Text style={styles.closeText}>Close</Text></Pressable></View></View>
}
const light=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F5F8F3'},grow:{flex:1,minWidth:0},ink:{color:'#1A2517'},accent:{color:'#3F6B37',fontSize:13,fontWeight:'400'},muted:{color:'#5F6B5A',fontSize:12,lineHeight:17,fontWeight:'400'},small:{color:'#5F6B5A',fontSize:10,lineHeight:14,fontWeight:'400'},art:{backgroundColor:'#DCE8D2'},
 searchRow:{minHeight:50,flexDirection:'row',alignItems:'center',paddingHorizontal:17,gap:9,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E4EAE1'},input:{flex:1,minHeight:50,fontSize:13,color:'#1A2517',paddingVertical:0,fontWeight:'400'},iconButton:{width:34,height:39,alignItems:'center',justifyContent:'center'},filterDot:{position:'absolute',top:5,right:3,width:5,height:5,borderRadius:3,backgroundColor:'#BF008E'},
 tabs:{flexDirection:'row',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E4EAE1'},tab:{flex:1,minWidth:0,minHeight:42,alignItems:'center',justifyContent:'center',paddingHorizontal:2,borderBottomWidth:2,borderBottomColor:'transparent'},tabActive:{borderBottomColor:'#3F6B37'},tabText:{fontSize:12,color:'#5F6B5A',fontWeight:'400'},
 overviewHeading:{paddingHorizontal:18,paddingTop:32,paddingBottom:14},sectionTitle:{fontSize:14,lineHeight:19,color:'#1A2517',fontWeight:'400'},overviewRow:{minHeight:116,flexDirection:'row',alignItems:'center',paddingHorizontal:21,gap:12,marginHorizontal:15,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E4EAE1'},rowText:{fontSize:13,lineHeight:18,color:'#1A2517',fontWeight:'400'},pressed:{backgroundColor:'#E6EDE1'},
 recent:{marginTop:30,paddingHorizontal:18,gap:4},recentRow:{flexDirection:'row',gap:12,paddingTop:13,paddingBottom:10},recentItem:{width:'28%',alignItems:'center',gap:7},recentArt:{width:60,height:60,borderRadius:30,backgroundColor:'#E6EDE1',alignItems:'center',justifyContent:'center'},note:{fontSize:10,lineHeight:15,color:'#5F6B5A',fontWeight:'400',paddingHorizontal:14,paddingVertical:7},
 shortcut:{minHeight:78,paddingHorizontal:20,paddingVertical:13,flexDirection:'row',alignItems:'center',gap:11,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#E4EAE1',marginTop:12},banner:{backgroundColor:'#DCE8D2',paddingVertical:9,paddingHorizontal:14,alignItems:'center',gap:3},barcodeWrap:{paddingHorizontal:18,paddingTop:24,paddingBottom:8},barcode:{backgroundColor:'#E6EDE1',padding:8,flexDirection:'row',alignItems:'center',gap:10,borderRadius:7},
 grid:{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:14,paddingTop:3},tile:{width:'25%',minHeight:104,alignItems:'center',justifyContent:'flex-start',gap:7,paddingVertical:9,paddingHorizontal:3},tileText:{fontSize:11,lineHeight:15,color:'#1A2517',fontWeight:'400',textAlign:'center'},
 section:{borderBottomWidth:5,borderBottomColor:'#E4EAE1'},sectionHeader:{minHeight:64,paddingHorizontal:15,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:8},row:{minHeight:61,paddingHorizontal:17,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:8,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#E4EAE1'},brand:{width:31,alignItems:'center',justifyContent:'center'},inlineDetail:{paddingVertical:11,paddingHorizontal:20,backgroundColor:'#E6EDE1',gap:6},bankBrands:{flexDirection:'row',gap:18,paddingHorizontal:18,paddingBottom:17},linkWrap:{alignItems:'center',paddingVertical:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#E4EAE1'},linkButton:{minHeight:36,flexDirection:'row',gap:5,alignItems:'center',paddingHorizontal:16,borderWidth:1,borderColor:'#3F6B37',borderRadius:20},
 filterCategory:{minHeight:50,paddingHorizontal:17,flexDirection:'row',alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E4EAE1'},filterDropdown:{minHeight:43,justifyContent:'center',paddingHorizontal:18,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E4EAE1'},filterOptions:{paddingHorizontal:18,paddingTop:21,paddingBottom:18,backgroundColor:'#E6EDE1'},filterOption:{minHeight:32,flexDirection:'row',alignItems:'center',gap:9},footer:{paddingHorizontal:18,paddingTop:15},closeButton:{minHeight:42,borderRadius:25,backgroundColor:'#3F6B37',alignItems:'center',justifyContent:'center'},closeText:{color:'#FFFFFF',fontSize:13,fontWeight:'400'}
});
