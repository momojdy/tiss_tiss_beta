import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Image,PanResponder,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,type ImageSourcePropType} from 'react-native';
import Reanimated,{cancelAnimation,Easing as SlideEasing,interpolate,useAnimatedStyle,useSharedValue,withDelay,withTiming,type SharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Path,Polygon,Defs,LinearGradient as SvgGradient,Stop} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {GenderBadge} from '../../../shared/member/GenderBadge';
import {compactBioSpacing} from '../../../shared/member/memberIdentity';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {Avatar,Empty,Glyph,IconButton,Pill,photos,profilePostImage,s,ACCENT,type Palette} from './profilePrimitives';
import {RECORDS,TABS,filterPosts,toggleSelection,type Identity,type Post,type Tab,type Route,type RecordKey,type MemberConnectionKind} from './profilePreviewModel';
import {WishRecognitionIcons} from '../home/discovery/PreviewWishlistScreen';
import type {MemberAccount} from './useMemberAccount';
import {BodyFigure,useProfilePreview} from './ProfilePreviewContext';
import {formatJourneyMoney,journeyCurrencyTotals,memberDaysRoute,readMemberTenure,type JourneyFinanceState} from './memberJourney';
import {achievementRoute,achievementTarget} from './useMemberAchievements';
import {readWishRecognition,type WishRecognitionCounts} from './wishRecognition';
import {ReturnToTopButton} from '../../../shared/ui/ReturnToTopButton';
import {readPublishedWorkImage} from '../../../lib/profileActivityBackend';
import {discussionProfile,readCreatorHeader,type CreatorHeaderData} from './content-discussion';
import {workReactionOptions} from '../../../shared/member/work-reactions';
type Common={c:Palette;dark:boolean;identity:Identity;go:(r:Route)=>void;back:()=>void};
/** Tiny translucent gift bubbles anchored to the avatar, with a slow opposing vertical drift. */
function FloatingGiftAvatar({c,recognition,go,reduce,active,avatarUrl,onPhotoPress}:{avatarUrl?:string|null;onPhotoPress?:()=>void;c:Palette;recognition:WishRecognitionCounts|null;go:(r:Route)=>void;reduce:boolean;active:boolean}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profilepages");

 const drift=useRef(new Animated.Value(0)).current;
 useEffect(()=>{drift.setValue(0);if(reduce||!active)return;const timing=(toValue:number)=>Animated.timing(drift,{toValue,duration:1700,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});const loop=Animated.loop(Animated.sequence([timing(1),timing(0)]));loop.start();return()=>{loop.stop();drift.setValue(0);};},[drift,reduce,active]);
 const openGift=(kind?:'received'|'granted')=>go({id:'wish-recognition',page:'utility',title:'Gift activity',giftDirection:kind==='received'?'Received':'Granted'});
 return <View testID="profile-avatar-gift-bubbles" style={{width:88,height:72,position:'relative',overflow:'visible'}}>{onPhotoPress?<Pressable testID="member-profile-photo" accessibilityRole="button" accessibilityLabel={accountCopy("copy_48afa7776e56", "Profile photo options")} onPress={onPhotoPress}><Avatar key={avatarUrl??''} c={c} size={72} uri={avatarUrl}/></Pressable>:<Avatar key={avatarUrl??''} c={c} size={72} uri={avatarUrl}/>}
 {recognition?.received!=null&&<Animated.View testID="profile-gift-bubble-received" style={{position:'absolute',left:42,top:-12,zIndex:2,transform:[{translateY:drift.interpolate({inputRange:[0,1],outputRange:[0,-3]})}]}}><WishRecognitionIcons received={recognition.received} granted={0} bubble showGranted={false} onExplain={openGift}/></Animated.View>}
 {recognition?.granted!=null&&<Animated.View testID="profile-gift-bubble-granted" style={{position:'absolute',left:58,top:24,zIndex:3,transform:[{translateY:drift.interpolate({inputRange:[0,1],outputRange:[-2,2]})}]}}><WishRecognitionIcons received={0} granted={recognition.granted} bubble showReceived={false} onExplain={openGift}/></Animated.View>}
 </View>;
}
const journeyMetrics = [
 {id:memberDaysRoute,label:'Days with us',sample:'3350'},
 {id:'total_saved',label:'Total saved',sample:'₱204'},
 {id:'year_savings',label:'Year savings',sample:'₱0.00'},
 {id:'month_spend',label:'Month spend',sample:'₱0.00'},
] as const;
const journeyMetricStyle = {flex:1,minWidth:0,alignItems:'center',gap:4} as const;

/** Six decorative medallions from the original Journey card. */
const achievementPreviewGlyphs=['award','gift','heart','sparkle','book','users'];
function JourneyMedallion({name,dark,c}:{name:string;dark:boolean;c:Palette}){
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:24,height:27,alignItems:'center',justifyContent:'center'}}>
  <Svg width={24} height={27} viewBox="0 0 24 27" style={StyleSheet.absoluteFill}>
   <Defs><SvgGradient id="medallionMetal" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={dark?'#77707E':'#F8F6FA'}/><Stop offset=".48" stopColor={dark?'#504957':'#C6C0CA'}/><Stop offset="1" stopColor={dark?'#89818E':'#E8E4EB'}/></SvgGradient></Defs>
   <Polygon points="12,1 22,7 22,20 12,26 2,20 2,7" fill="url(#medallionMetal)" stroke={dark?'#8B8190':'#D0C9D4'} strokeWidth=".6"/>
   <Path d="M12 1 17 9 22 7M2 7 7 9 12 1M2 20 7 18 12 26M22 20 17 18 12 26M7 9h10v9H7z" fill="none" stroke={dark?'#C0B7C6':'#FFFFFF'} strokeOpacity=".42" strokeWidth=".65"/>
  </Svg><Glyph name={name} color={dark?c.ink:'#716B78'} size={13}/>
 </View>;
}
export function PrivatePage({c,dark,identity,locale,finance,earnedAchievements,achievementGoal=achievementTarget,mask,setMask,values,go,back,reduce,active,liveAccount,account,retryAccount,onPhotoPress,owner}:Common&{onPhotoPress?:()=>void;liveAccount:boolean;owner?:string;account?:MemberAccount;retryAccount:()=>void;locale:string;finance:JourneyFinanceState;earnedAchievements?:number;achievementGoal?:number;mask:boolean;setMask:(v:boolean)=>void;values:Partial<Record<RecordKey,string>>;reduce:boolean;active:boolean}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profilepages");

 const insets=useSafeAreaInsets();const [collapsed,setCollapsed]=useState(false);const {avatar,recognition}=useProfilePreview();const glass={backgroundColor:dark?'rgba(45,37,51,0.62)':'rgba(255,255,255,0.48)',borderColor:dark?'rgba(255,255,255,0.09)':'rgba(255,255,255,0.76)',borderWidth:0.7};
 const open=(id:string,title:string)=>go({id,page:'utility',title});
 const [liveRecognition,setLiveRecognition]=useState<{owner:string;counts:WishRecognitionCounts|null}>();
 useEffect(()=>{
  if(!liveAccount||!owner||!active)return;
  let current=true;
  void import('./wishRecognition').then(({readWishRecognition})=>readWishRecognition(owner)).then(counts=>{if(current)setLiveRecognition({owner,counts});}).catch(()=>{});
  return()=>{current=false;};
 },[active,liveAccount,owner]);
 const privateRecognition=liveAccount?(liveRecognition?.owner===owner?liveRecognition?.counts??null:null):recognition;
 const tenure = liveAccount ? readMemberTenure(account?.createdAt) : null;
 const days = tenure ? new Intl.NumberFormat(locale).format(tenure.days) : '—';
 const name=identity.nickname;
 const wantissId=liveAccount?(account?.wantissNumber?'Wantiss ID · '+account.wantissNumber:'My Wantiss QR'):'Wantiss ID';
 const counts: [string|number,string,MemberConnectionKind][]=[
  [liveAccount?account?.following??'—':18,'Following','following'],
  [liveAccount?account?.followers??'—':0,'Followers','followers'],
  [liveAccount?account?.friends??'—':5,'Friends','friends'],
 ];

 return <View style={{flex:1,backgroundColor:c.bg}}><LinearGradient pointerEvents="none" colors={dark?[MAIN_DARK.pink,MAIN_DARK.raised,MAIN_DARK.background]:['#F4D5E7','#F9E8D8','#EDE3EF']} locations={[0,.32,1]} style={StyleSheet.absoluteFill}/><ScrollView testID="profile-private-scroll" showsVerticalScrollIndicator={false} onScroll={e=>setCollapsed(e.nativeEvent.contentOffset.y>135)} scrollEventThrottle={32} contentContainerStyle={{paddingBottom:insets.bottom+24}}>
 <View style={{paddingTop:insets.top+43,paddingHorizontal:10,paddingBottom:8}}>
 <View style={{flexDirection:'row',alignItems:'center',gap:7,paddingTop:20,paddingBottom:8}}><FloatingGiftAvatar c={c} recognition={privateRecognition} go={go} reduce={reduce} active={active&&!collapsed} avatarUrl={account?.avatarUrl} onPhotoPress={onPhotoPress}/><View style={{flex:1}}><View style={{flexDirection:'row',alignItems:'center',gap:5}}><Text style={{fontSize:18,fontWeight:'600',color:c.ink,flexShrink:1}} numberOfLines={1}>{name}</Text><GenderBadge label={account?.identity?.gender} choice={account?.genderChoice} color={c.accent}/></View><Pressable accessibilityRole="button" accessibilityLabel={wantissId} onPress={()=>open('qr','My Wantiss QR')} style={s.inline}><Text style={{color:c.muted,fontSize:10}}>{wantissId}</Text><Glyph name="qr" color={c.muted} size={13}/></Pressable><View style={[s.inline,{gap:13,marginTop:7}]}>{counts.map(([n,t,connection])=><Pressable key={t} accessibilityRole="button" accessibilityLabel={t + ": " + n} onPress={()=>go({id:'connections',page:'connections',connection})}><Text style={{fontSize:15,color:c.ink,fontWeight:'600'}}>{n}</Text><Text style={{fontSize:10,color:c.muted}}>{t}</Text></Pressable>)}</View></View><Pill c={c} label={accountCopy("copy_15c4aa13037e", "Edit profile")} onPress={()=>go({id:'edit',page:'edit'})}/></View>
  {account?.unavailable?<Pressable accessibilityRole="button" onPress={retryAccount} style={{alignSelf:'flex-start',paddingVertical:6}}><Text style={{color:c.accent,fontSize:12}}>{accountCopy("copy_23f1dd316b29", "Retry member details")}</Text></Pressable>:null}
  <Pressable testID="profile-membership-card" accessibilityRole="button" accessibilityLabel={accountCopy("copy_93ef6bb9c7f0", "Membership, growth 469 out of 1000, benefits")} onPress={()=>open('membership','Membership center')} style={[s.panel,glass,{paddingHorizontal:11,paddingVertical:10,overflow:'hidden',flexDirection:'row',alignItems:'center',gap:10}]}>
   <LinearGradient pointerEvents="none" colors={dark?['rgba(202,151,189,0.06)','rgba(255,255,255,0.01)']:['rgba(255,255,255,0.18)','rgba(255,255,255,0.02)']} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
   <View style={{paddingRight:10,borderRightWidth:StyleSheet.hairlineWidth,borderRightColor:dark?'rgba(255,255,255,0.15)':'rgba(130,120,135,0.22)',gap:5}}>
    <Text style={{fontSize:12,fontWeight:'500',color:c.ink}}>{accountCopy("copy_9feceb9333b5", "Membership")}</Text>
    <View style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:5,paddingVertical:2,borderRadius:4,backgroundColor:dark?'rgba(161,145,172,0.22)':'rgba(130,115,151,0.14)'}}><Text style={{fontSize:10,fontWeight:'500',color:dark?c.ink:'#65576F'}}>{accountCopy("copy_7c968fb71f50", "Member")}</Text><Glyph name="next" color={c.muted} size={10}/></View>
   </View>
   <View style={{flex:1,minWidth:0,gap:7}}>
    <Text numberOfLines={1} style={{color:c.accent,fontSize:12,fontWeight:'500'}}>{accountCopy("copy_66b06e996553", "Growth") + " "}<Text style={{fontSize:15,fontWeight:'600'}}>469</Text></Text>
    <View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{flex:1,height:7,borderRadius:5,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth,borderColor:dark?'rgba(255,255,255,0.13)':'rgba(255,255,255,0.9)',backgroundColor:dark?'rgba(255,255,255,0.08)':'rgba(255,255,255,0.48)'}}><LinearGradient colors={[c.accent,dark?'#ED9DC9':'#E769B8']} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:'46.9%',height:'100%',borderRadius:5}}/></View><Text style={{color:c.accent,fontSize:10,fontWeight:'500',fontVariant:['tabular-nums']}}>1000</Text></View>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:2}}><Text style={{fontSize:10,color:c.muted}}>{accountCopy("copy_d5b67bc930cd", "Benefits")}</Text><Glyph name="next" color={c.muted} size={12}/></View>
  </Pressable>
  <View testID="profile-journey-card" style={[s.panel,glass,{marginTop:10,paddingHorizontal:11,paddingVertical:12,overflow:'hidden'}]}>
   <LinearGradient pointerEvents="none" colors={dark?['rgba(255,255,255,0.035)','rgba(199,167,208,0.025)']:['rgba(255,255,255,0.32)','rgba(255,255,255,0.08)']} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
   <View style={[s.inline,{gap:8}]}><Text style={{fontSize:14,fontWeight:'500',color:c.ink}}>{accountCopy("copy_8873ec84383d", "Wantiss journey")}</Text></View>
   <View style={{flexDirection:'row',marginTop:13,marginBottom:15}}>
    {journeyMetrics.map(({id,label,sample}) => {
      const isDays = id === memberDaysRoute;
      const totals = !isDays && finance.status === 'ready' ? journeyCurrencyTotals(finance.rows,id) : [];
      const amounts = totals.map(({amount,currency})=>formatJourneyMoney(amount,currency,locale));
      const value = !liveAccount ? sample : isDays ? days : amounts[0] ?? (finance.status === 'ready' ? '0' : '—');
      const description = label + ': ' + (amounts.length ? amounts.join(', ') : value === '—' ? 'Unavailable' : value);
      return <Pressable key={id} accessibilityRole="button" accessibilityLabel={description}
        onPress={()=>open(liveAccount ? id : label,label)} style={journeyMetricStyle}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{color:c.ink,fontSize:16,fontWeight:'600',fontVariant:['tabular-nums']}}>{value.startsWith('₱')?<><Text style={{fontSize:11,fontWeight:'400'}}>₱</Text>{value.slice(1)}</>:value}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{color:c.muted,fontSize:10,textAlign:'center'}}>{label}</Text>
        {amounts.length>1?<Text style={{color:c.muted,fontSize:10}}>+{amounts.length-1}{" " + accountCopy("copy_187897ce0afc", "more")}</Text>:null}
      </Pressable>;
    })}
   </View>
   <Pressable testID="profile-achievements-preview" accessibilityRole="button"
    accessibilityLabel={'Achievements, '+(earnedAchievements===undefined?'progress unavailable':earnedAchievements+' of '+achievementGoal)}
    onPress={()=>open(achievementRoute,'Achievements')} style={{flexDirection:'row',alignItems:'flex-end',gap:6}}>
    <View style={{gap:3}}><Text style={{fontSize:12,color:c.ink,fontWeight:'500'}}>{accountCopy("copy_74cf2bc63fe1", "Achievements")}</Text><Text style={{fontSize:16,color:c.ink,fontWeight:'600',textAlign:'center'}}>{earnedAchievements ?? '—'}<Text style={{fontSize:12,color:c.muted,fontWeight:'400'}}> / {achievementGoal}</Text></Text></View>
    <View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',justifyContent:'space-evenly'}}>{achievementPreviewGlyphs.map(name=><JourneyMedallion key={name} name={name} c={c} dark={dark}/>)}</View><View style={{height:27,justifyContent:'center'}}><Glyph name="next" color={c.muted} size={12}/></View>
   </Pressable>
  </View>
 </View>
 <View style={[s.panel,glass,{marginHorizontal:10,paddingVertical:0}]}><View style={[s.inline,{height:40}]}><Text style={[s.section,{color:c.ink,flex:1}]}>{accountCopy("copy_870a575b8dfe", "My records")}</Text><IconButton name={mask?'hide':'eye'} label={mask?accountCopy("copy_811430ccc473", "Show personal records"):accountCopy("copy_85a98b3b82ea", "Hide personal records")} onPress={()=>setMask(!mask)} c={c} size={18}/></View></View>
 <Pressable testID="profile-body-avatar-entry" accessibilityRole="button" onPress={()=>go({id:'body-avatar',page:'bodyAvatar'})} style={[s.panel,glass,{marginHorizontal:10,marginTop:7}]}><View style={s.inline}><Glyph name="users" color={c.muted} size={16}/><Text style={{color:c.ink,fontSize:13,flex:1,fontWeight:'500'}}>{accountCopy("copy_a40a8bf08ac6", "My avatar")}</Text></View><View style={[s.inline,{marginTop:6}]}><BodyFigure avatar={avatar??undefined} width={52} height={90}/><View style={{flex:1}}><Text style={{fontSize:13,color:c.ink,fontWeight:'500'}}>{accountCopy("copy_ac1a4ffd71bf", "Your head-to-toe avatar")}</Text><Text style={{fontSize:11,color:c.muted,marginTop:3}}>{avatar?accountCopy("copy_3d0c293ba440", "Ready to try on products"):accountCopy("copy_8c4450bdcba1", "Create a body avatar for product previews")}</Text></View><Text style={{color:c.accent,fontSize:12}}>{avatar?accountCopy("copy_464c4ffd019e", "Edit"):accountCopy("copy_4759498ac2a7", "Create")} ›</Text></View></Pressable>
 {RECORDS.map(([key,title,description,value,action,icon])=><Pressable key={key} accessibilityRole="button" accessibilityLabel={title} onPress={()=>go({id:'record-'+key,page:'record',record:key,title})} style={[s.panel,glass,{marginHorizontal:10,marginTop:7}]}><View style={s.inline}><Glyph name={icon} color={c.muted} size={16}/><Text style={{color:c.ink,fontSize:13,flex:1,fontWeight:'500'}}>{title}</Text></View><View style={[s.inline,{marginTop:8,minHeight:35}]}>{key==='wardrobe'?<View style={{flexDirection:'row',gap:3}}>{[0,1,9].map(i=><Image key={i} source={photos[i]} style={{width:36,height:45,borderRadius:4}}/>)}</View>:null}<View style={{flex:1}}><Text style={{fontSize:13,fontWeight:'500',color:c.ink}}>{description}</Text>{(values[key]??value)?<Text style={{fontSize:12,color:c.muted,marginTop:4}}>{mask?'••••••':values[key]??value}</Text>:null}</View><Text style={{fontSize:12,color:c.accent}}>{action} ›</Text></View></Pressable>)}
 </ScrollView>
 <View style={[s.fixedHeader,{paddingTop:insets.top+5,backgroundColor:collapsed?c.surface:'transparent'}]}><IconButton name="back" label={accountCopy("copy_76900f1bfd16", "Back")} onPress={back} c={c}/>{collapsed?<>{onPhotoPress?<Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_48afa7776e56", "Profile photo options")} onPress={onPhotoPress}><Avatar key={account?.avatarUrl??''} size={30} c={c} uri={account?.avatarUrl}/></Pressable>:<Avatar key={account?.avatarUrl??''} size={30} c={c} uri={account?.avatarUrl}/>}<View style={[s.inline,{flex:1}]}><Text style={{flexShrink:1,color:c.ink,fontSize:14,fontWeight:'500'}} numberOfLines={1}>{name}</Text><GenderBadge label={account?.identity?.gender} choice={account?.genderChoice} color={c.accent}/></View></>:<View style={{flex:1}}/>}{liveAccount?<Pressable accessibilityRole="button" onPress={()=>go({id:'social',page:'social'})} style={s.inline}><Text style={{fontSize:12,color:c.ink}}>{accountCopy("copy_eb62575c0965", "Social profile")}</Text><Glyph name="next" color={c.ink} size={14}/></Pressable>:null}</View></View>;
}
function headerPhotos(posts: Post[]) {
 return filterPosts(posts,'Works').flatMap(post=>{
  const image=profilePostImage(post);
  return (post.work?.own||!post.private)&&(image||post.work?.mediaPath)?[{post,image}]:[];
 });
}

const highlightSlide = {duration: 300, easing: SlideEasing.inOut(SlideEasing.cubic)};
const highlightOffsets = [0, 0.21, 0.37];
const highlightTilts = [0, 4, 7];
const highlightScales = [1, 0.97, 0.92];

function HighlightCard({progress,page,slot,count,width,cardWidth,children}:{
 progress:SharedValue<number>;page:number;slot:number;count:number;width:number;cardWidth:number;
 children:React.ReactNode;
}) {
 const motion=useAnimatedStyle(()=>{
  const fraction=progress.get()-page;
  const position=(item:number)=>8+(width-16)*highlightOffsets[item];
  const translateX=slot===0
   ?interpolate(fraction,[0,0.66,1],[position(0),-cardWidth-20,-cardWidth-20],'clamp')
   :slot===count
    ?interpolate(fraction,[0,0.66,1],[width+32,width+32,position(count-1)],'clamp')
    :interpolate(fraction,[0,1],[position(slot),position(slot-1)],'clamp');
  const from=Math.min(slot,count-1);
  const to=Math.max(0,slot-1);
  const tilt=interpolate(fraction,[0,1],[highlightTilts[from],highlightTilts[to]],'clamp');
  const scale=interpolate(fraction,[0,1],[highlightScales[from],highlightScales[to]],'clamp');
  return {transform:[{translateX},{rotate:tilt+'deg'},{scale}]};
 });
 return <Reanimated.View
  accessibilityElementsHidden={slot!==0} importantForAccessibility={slot===0?'auto':'no-hide-descendants'}
  pointerEvents={slot===count?'none':'auto'}
  style={[workHighlightStyles.tile,{width:width?cardWidth:'100%',zIndex:count+1-slot},motion]}>
  {children}
 </Reanimated.View>;
}

function WorkHighlights({c,highlights,go,t,owner,active,animate}:{
 c:Palette;highlights:ReturnType<typeof headerPhotos>;go:(route:Route)=>void;t:(source:string)=>string;
 owner?:string;active:boolean;animate:boolean;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profilepages");

 const [page,setPage]=useState(0);
 const [width,setWidth]=useState(0);
 const [previews,setPreviews]=useState<Record<string,CreatorHeaderData>>({});
 const progress=useSharedValue(0);
 const size=highlights.length;
 const count=Math.min(3,size);
 const index=((page%size)+size)%size;
 const current=highlights[index];
 const currentId=current?.post.work?.id;
 const nextId=highlights[(index+1)%size]?.post.work?.id;
 const missing=[...new Set([currentId,nextId])].filter((id):id is string=>!!id&&!previews[id]).join(',');
 const advance=React.useCallback((delay=0)=>{
  const slide=withTiming(page+1,highlightSlide,finished=>{
   if(finished)scheduleOnRN(setPage,page+1);
  });
  progress.set(delay?withDelay(delay,slide):slide);
 },[page,progress]);
 const move=(direction:number)=>{
  if(size<2)return;
  if(animate&&direction===1){advance();return;}
  cancelAnimation(progress);
  progress.set(page+direction);
  setPage(page+direction);
 };

 useEffect(()=>{setPreviews({});},[owner,active]);
 useEffect(()=>{
  if(!owner||!active||!missing)return;
  const controller=new AbortController();
  const ids=missing.split(',');
  void readCreatorHeader(ids,controller.signal).then(data=>{
   if(controller.signal.aborted)return;
   setPreviews(previous=>({...previous,...Object.fromEntries(ids.map(id=>[id,data]))}));
  }).catch(()=>{});
  return()=>controller.abort();
 },[owner,active,missing]);

 useEffect(()=>{
  progress.set(page);
  if(animate&&count>1&&width)advance(2300);
  return()=>cancelAnimation(progress);
 },[advance,animate,count,page,progress,width]);

 if(!current)return <View style={{height:65}}/>;
 const cardWidth=(width-16)*(count===3?0.64:count===2?0.77:1);
 const cards=Array.from({length:width?count+(count>1&&animate?1:0):1},
  (_,slot)=>highlights[(index+slot)%size]);
 const header=currentId?previews[currentId]:undefined;
 const comments=header?.comments.filter(comment=>comment.target===currentId).slice(0,5)??[];
 const emojis=header?.reactions.filter(item=>item.target===currentId).slice(0,3)??[];

 return <View style={workHighlightStyles.frame}>
  <View testID="profile-crisp-highlights" style={workHighlightStyles.stage}
   onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
   {cards.map(({post,image},slot)=><HighlightCard key={page+slot+':'+post.id}
    progress={progress} page={page} slot={slot} count={count} width={width} cardWidth={cardWidth}>
    <Pressable accessibilityRole="button" accessibilityLabel={post.title||accountCopy("copy_104ab9213e28", t('Work'))}
     accessibilityActions={slot===0&&count>1?[
      {name:'decrement',label:accountCopy("copy_43f03f486863", t('Previous work'))},{name:'increment',label:accountCopy("copy_c6c8885df4ea", t('Next work'))},
     ]:undefined}
     onAccessibilityAction={event=>{
      if(event.nativeEvent.actionName==='increment')move(1);
      if(event.nativeEvent.actionName==='decrement')move(-1);
     }}
     onPress={()=>slot===0?go({id:post.id,page:'detail',post:post.id,title:post.title}):move(1)}>
     <HighlightPhoto image={image} path={post.work?.mediaPath} c={c}/>
    </Pressable>
    {slot===0&&(comments.length||emojis.length)?<View pointerEvents="box-none" style={workHighlightStyles.overlays}>
     {comments.map((comment,i)=><Pressable key={comment.id} accessibilityRole="button"
      style={[workHighlightStyles.badge,{alignSelf:i%2?'flex-end':'flex-start'}]}
      accessibilityLabel={(comment.name||accountCopy("copy_4d2cc51b3595", t('Wantiss member')))+' · '+comment.body}
      onPress={()=>go({id:'connection-person-'+comment.author_id,page:'connectionPerson',personId:comment.author_id,person:discussionProfile(comment)})}>
      <Text numberOfLines={1} style={workHighlightStyles.snippet}>{comment.body}</Text>
     </Pressable>)}
     {emojis.length?<View pointerEvents="none" style={[workHighlightStyles.badge,{alignSelf:'flex-end',marginTop:'auto'}]}>
      <Text style={workHighlightStyles.emoji}>{emojis.map(item=>workReactionOptions.find(option=>option.key===item.reaction)?.emoji).join(' ')}</Text>
     </View>:null}
    </View>:null}
   </HighlightCard>)}
  </View>
 </View>;
}

function HighlightPhoto({image,path,c}:{image?:ImageSourcePropType;path?:string|null;c:Palette}) {
 const [photo,setPhoto]=useState<{path:string;uri:string}>();
 const [failed,setFailed]=useState<ImageSourcePropType>();
 useEffect(()=>{
  if(!path||(image&&failed!==image))return;
  let active=true;
  void readPublishedWorkImage(path).then(uri=>{if(active&&uri)setPhoto({path,uri});}).catch(()=>{});
  return()=>{active=false;};
 },[image,path,failed]);
 const source=photo&&photo.path===path?{uri:photo.uri}:failed!==image?image:undefined;
 return source?<Image source={source} onError={()=>setFailed(image)} resizeMode="contain" style={workHighlightStyles.photo}/>
  :<View style={[workHighlightStyles.photo,{alignItems:'center',justifyContent:'center'}]}>
    <Glyph name="image" color={c.muted} size={22}/>
   </View>;
}

const workHighlightStyles=StyleSheet.create({
 frame:{marginHorizontal:14,marginTop:12,marginBottom:4},
 stage:{overflow:'hidden',height:218},
 tile:{position:'absolute',left:0,top:12,borderRadius:12,overflow:'hidden'},
 photo:{width:'100%',height:192},
 overlays:{position:'absolute',top:11,bottom:11,left:9,right:9,gap:4},
 badge:{maxWidth:'84%',backgroundColor:'rgba(23,18,23,0.88)',paddingHorizontal:9,paddingVertical:3,borderRadius:12},
 snippet:{color:'#FFF',fontSize:11,lineHeight:15},
 emoji:{fontSize:13,lineHeight:18},
});

export function SocialPage({c,dark,reduce=false,identity,posts,tab,setTab,privateOnly,setPrivateOnly,selected,setSelected,batch,setBatch,go,back,manage,share,create,activity}:Common&{reduce?:boolean;posts:Post[];tab:Tab;setTab:(t:Tab)=>void;privateOnly:boolean;setPrivateOnly:(v:boolean)=>void;selected:string[];setSelected:(v:string[])=>void;batch:boolean;setBatch:(v:boolean)=>void;manage:()=>void;share:()=>void;create:()=>void;activity:{feedback:React.ReactNode;translate:(source:string)=>string;owner:string;active:boolean;account?:MemberAccount;locale:string};}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profilepages");

 const insets=useSafeAreaInsets(),{width}=useWindowDimensions();
 const socialScroll=useRef<ScrollView>(null);
 const [showTop,setShowTop]=useState(false);
 const switchTab=(t:Tab)=>{setTab(t);setBatch(false);setSelected([]);};
 const swipe=PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)>24&&Math.abs(g.dx)>Math.abs(g.dy)*1.6,onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>48){const i=TABS.indexOf(tab)+(g.dx<0?1:-1);if(TABS[i])switchTab(TABS[i]);}}});
 const items=filterPosts(posts,tab,privateOnly);
 const {feedback:activityFeedback,translate:t,owner,active,account,locale}=activity;
 const highlights=headerPhotos(posts);
 const [giftResult,setGiftResult]=useState<{owner:string;counts:WishRecognitionCounts|null}>();
 useEffect(()=>{
  if(!owner||!active)return;
  const controller=new AbortController();
  void readWishRecognition(owner).then(counts=>{
   if(!controller.signal.aborted)setGiftResult({owner,counts});
  }).catch(()=>{if(!controller.signal.aborted)setGiftResult(undefined);});
  return()=>controller.abort();
 },[owner,active]);
 const gifts=giftResult?.owner===owner?giftResult?.counts:null;
 const count=(n:number|null|undefined)=>n==null?'—':new Intl.NumberFormat(locale).format(n);
 const connections=[['followers','Followers'],['following','Following']] as const;
 const bio=compactBioSpacing(identity.bio).trim();
 return <View style={{flex:1,backgroundColor:c.surface}}>
 <ScrollView ref={socialScroll} showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}
  scrollEventThrottle={16} onScroll={({nativeEvent})=>setShowTop(nativeEvent.contentOffset.y>560)} contentContainerStyle={{paddingBottom:insets.bottom+76}}>
 <View><LinearGradient colors={dark?[MAIN_DARK.raised,MAIN_DARK.pink,c.surface]:['#D3C8D5','#EAE4EA','#FFFFFF']} style={{paddingTop:insets.top+43}}>{!(tab==='Works'&&(privateOnly||batch))?<WorkHighlights c={c} highlights={highlights} owner={owner} active={active} go={go} t={t} animate={!reduce&&active}/>:<View style={{height:65}}/>}</LinearGradient>
 <View style={{paddingHorizontal:14,paddingTop:12,paddingBottom:13,flexDirection:'row',gap:10,alignItems:'center'}}>
 <Avatar key={account?.avatarUrl??''} c={c} size={49} uri={account?.avatarUrl}/>
 <View style={{flex:1}}>
  <Text style={{fontSize:18,fontWeight:'600',color:c.ink}} numberOfLines={1}>{identity.nickname}</Text>
  <View testID="profile-social-stats-with-gifts" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginTop:3}}>
   {connections.map(([connection,label])=><Pressable key={connection} accessibilityRole="button"
      onPress={()=>go({id:'connections',page:'connections',connection})} hitSlop={6}>
      <Text style={{fontSize:11,color:c.muted}}>{count(account?.[connection])} {t(label)}</Text>
     </Pressable>)}
   {gifts?<WishRecognitionIcons granted={gifts.granted??0} received={gifts.received??0}
     showGranted={gifts.granted!=null} showReceived={gifts.received!=null} compact
     onExplain={kind=>go({id:'wish-recognition',page:'utility',title:'Gift activity',giftDirection:kind==='received'?'Received':'Granted'})}/>:null}
  </View>
  {account?.wantissNumber?<Text style={{fontSize:10,color:c.muted,marginTop:5}}>{accountCopy("copy_266c8f27aa06", t('Wantiss ID'))} · {account.wantissNumber}</Text>:null}
  {bio?<Text style={{fontSize:12,color:c.muted,marginTop:5}}>{bio}</Text>:null}
 </View></View></View>
 <View style={{backgroundColor:c.surface}}><View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:6,borderBottomColor:c.line,borderBottomWidth:StyleSheet.hairlineWidth}}>{TABS.map(item=><Pressable key={item} testID={'profile-tab-'+item} accessibilityRole="tab" aria-selected={tab===item} onPress={()=>switchTab(item)} style={{paddingVertical:11,paddingHorizontal:8,alignItems:'center'}}><Text style={{fontSize:13,color:tab===item?c.ink:c.muted,fontWeight:tab===item?'600':'400'}}>{t(item)}</Text><View style={{height:2,width:18,backgroundColor:tab===item?c.accent:'transparent',marginTop:5,borderRadius:2}}/></Pressable>)}<View style={{flex:1}}/>{tab==='Works'?<IconButton name="list" label={accountCopy("copy_1b9a68a65cde", t('Manage works'))} c={c} onPress={manage} size={18}/>:null}</View>
 {tab==='Works'&&(privateOnly||batch)?<View style={{flexDirection:'row',gap:8,padding:8}}>{privateOnly?<Pill c={c} label={accountCopy("copy_280d7bed23d8", "Private works ×")} onPress={()=>{setPrivateOnly(false);setSelected([]);}}/>:null}{batch?<Pill c={c} label={'Selected '+selected.length+' · Done'} onPress={()=>{setBatch(false);setSelected([]);}}/>:null}</View>:null}</View>
 <View {...swipe.panHandlers} style={{minHeight:255}}>{activityFeedback??(items.length?<View style={{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:3,gap:5}}>{items.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.title||accountCopy("copy_536b133a8a7e", t('Open work'))} accessibilityState={batch?{selected:selected.includes(p.id)}:undefined} onPress={()=>batch?setSelected(toggleSelection(selected,p.id)):go({id:p.id,page:'detail',post:p.id,title:p.title})} style={{width:(width-11)/2}}><View style={{aspectRatio:3/4,backgroundColor:c.raised,borderRadius:5,overflow:'hidden'}}>{profilePostImage(p)?<Image source={profilePostImage(p)} style={{width:'100%',height:'100%'}}/>:<Text numberOfLines={8} style={{color:c.ink,padding:12,paddingTop:28}}>{p.title}</Text>}<CreatorSignature path={p.signature} color={!profilePostImage(p)&&p.signatureChoice==='auto'?c.ink:p.signatureColor??(profilePostImage(p)?undefined:c.ink)} opacity={workSignatureOpacity}/>{!p.activity&&p.private?<View style={{position:'absolute',left:5,top:5,backgroundColor:'#0007',padding:3,borderRadius:4}}><Glyph name="lock" color="#FFF" size={14}/></View>:null}{batch?<View style={[s.selection,{backgroundColor:selected.includes(p.id)?ACCENT:'#0004'}]}>{selected.includes(p.id)?<Glyph name="check" color="#FFF" size={13}/>:null}</View>:null}</View>{p.title?<Text numberOfLines={2} style={{color:c.ink,fontSize:12,padding:5}}>{p.title}</Text>:null}</Pressable>)}</View>:<Empty c={c} text={t(privateOnly?'No private works yet':'Nothing here yet')}/>)}</View>
 </ScrollView>
 <View style={[s.fixedHeader,{paddingTop:insets.top+5,backgroundColor:dark?MAIN_DARK.raised:'#E7DFE7'}]}><IconButton name="back" label={accountCopy("copy_76900f1bfd16", t('Back'))} onPress={back} c={c}/><View style={{flex:1}}/><Pill c={c} label={accountCopy("copy_71daebefad04", t('Creator center'))} onPress={()=>go({id:'creator',page:'creator',title:'Creator center'})}/><IconButton name="edit" label={accountCopy("copy_15c4aa13037e", t('Edit profile'))} c={c} onPress={()=>go({id:'edit',page:'edit'})}/><IconButton name="settings" label={accountCopy("copy_54345f962d13", t('Privacy settings'))} c={c} onPress={()=>go({id:'privacy',page:'privacy'})}/><IconButton name="share" label={accountCopy("copy_0590386ef566", t('Share profile'))} c={c} onPress={share}/></View>
 {showTop?<ReturnToTopButton testID="creator-center-top" bottom={insets.bottom+78}
  onPress={()=>socialScroll.current?.scrollTo({y:0,animated:!reduce})}/>:null}
 <Pressable testID="profile-create" accessibilityRole="button" accessibilityLabel={accountCopy("copy_04cf56a00915", t('Create a work'))} onPress={create} style={{position:'absolute',right:13,bottom:insets.bottom+18,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:ACCENT,elevation:3}}><Glyph name="plus" color="#FFF" size={26}/></Pressable></View>;
}
