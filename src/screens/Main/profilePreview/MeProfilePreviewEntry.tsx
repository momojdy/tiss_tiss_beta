import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Alert,Image,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaProvider,useSafeAreaInsets} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {PreviewChatQuickMenu,type ChatQuickMenuPage} from '../home/discovery/PreviewChatQuickMenu';
import {PreviewWishlistScreen} from '../home/discovery/PreviewWishlistScreen';
import {PreviewBackProvider} from '../home/discovery/PreviewNavigationContext';
import {BodyAvatarEditor,useProfilePreview} from './ProfilePreviewContext';
import {PrivatePage,SocialPage} from './ProfilePages';
import {MemberAchievementsScreen} from './MemberAchievementsScreen';
import {achievementRoute,useMemberAchievements} from './useMemberAchievements';
import {MemberJourneyFinanceScreen} from './MemberJourneyFinanceScreen';
import {useMemberJourneyFinance} from './useMemberJourneyFinance';
import {isJourneyFinanceMetric,memberDaysRoute,readMemberTenure} from './memberJourney';
import {useMemberAccount} from './useMemberAccount';
import ConnectionsScreen from './MemberConnectionsScreen';
import MessagesScreen from '../mainMessagesScreen';
import {DeleteWorksSheet,ShareProfileSheet} from './CreatorWorkSheets';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import {MemberProfileEditor,MemberProfileField} from './MemberProfileEditor';
import AccountSecurityScreen from '../mainAccountSecurityScreen';
import {MemberPhotoSheet} from './MemberPhotoSheet';
import QRIdentityScreen from '../mainQRIdentityScreen';
import ProfilePrivacyScreen from '../mainProfilePrivacyScreen';
import {ProfileWishesScreen} from './ProfileWishesScreen';
import type {GiftDirection} from './profileWishes';
import {prepareMemberProfileLink} from '../../../lib/memberProfileLink';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useProfileActivity} from '../../../lib/useProfileActivity';
import {selectedWorkReaction} from '../../../lib/profileActivityStore';
import {defaultWorkReaction,type WorkReaction} from '../../../shared/member/work-reactions';
import {WorkActions} from './WorkActions';
import {ContentDiscussion} from './ContentDiscussion';
import {CreatorAnalytics} from './CreatorAnalytics';
import {readDefaultWorkPrivacy} from './creator-insights';
import {useWorkView} from './work-views';
import {profileActivityPosts,profileWorkPosts} from './profileActivityPosts';
import {deleteProfileWorks,discardUnpublishedWorkArtwork,saveUnpublishedProfileWork,setPublishedWorkPrivacy,type WorkDraft} from '../../../lib/profileActivityBackend';
import {WorkDrafts} from './WorkDrafts';
import {chooseProfileWorkPhoto,WorkComposer,type WorkComposerInput,type WorkComposition} from './WorkComposer';
import {newProfileWorkId} from './work-image';
import {ProfileWorkMedia} from './ProfileWorkMedia';

type MemberQrNavigation=Pick<React.ComponentProps<typeof QRIdentityScreen>,
 'onOpenBuyer'|'onOpenShop'|'onOpenWallet'|'onOpenHelpPay'>;

import {MembershipPreview} from './membership/MembershipPreview';
import {WardrobeSourceSheet,WardrobeMediaPreview,type WardrobeMode} from './membership/WardrobeImportPreview';
import {PrivacyPage,MediaPage,RecordPage,ComposePage} from './ProfileTools';
import {SizeArchivePreview,initialSizeProfiles} from './SizeArchivePreview';
import {SkinArchivePreview,type SkinPreferences} from './SkinArchivePreview';
import {ACCENT,Empty,Header,Pill,Row,profilePostImage,palette,s} from './profilePrimitives';
import {IDENTITY,PRIVACY,POSTS,MEDIA,ROOT,filterPosts,pushRoute,popRoute,type Privacy,type Post,type Tab,type Route,type RecordKey} from './profilePreviewModel';

const MEMBERSHIP_ROUTE:Route={id:'membership',page:'utility',title:'Membership center'};
function Journey({onClose,onHome,initialMembership=false,memberUserId,memberQrNavigation}:{
 onClose:()=>void;onHome?:()=>void;initialMembership?:boolean;
 memberUserId?:string;memberQrNavigation?:MemberQrNavigation;
}){
 const {account,retry,updatePhoto,saveIdentityField}=useMemberAccount(initialMembership?undefined:memberUserId);
 const {locale,t}=useWantissLanguage();
 const loadProfileLink=React.useMemo(()=>memberUserId?()=>prepareMemberProfileLink(memberUserId):undefined,[memberUserId]);
 const activity=useProfileActivity(memberUserId);
 const [defaultWorkPrivacy,setDefaultWorkPrivacy]=useState<{owner:string;value:boolean}>();
 useEffect(()=>{
  if(!memberUserId)return;
  const controller=new AbortController();
  void readDefaultWorkPrivacy(controller.signal).then(value=>{
   if(!controller.signal.aborted)setDefaultWorkPrivacy({owner:memberUserId,value});
  }).catch(()=>{});
  return()=>controller.abort();
 },[memberUserId]);
 const [giftDirection,setGiftDirection]=useState<GiftDirection>('received');
 const {dark}=useMainAppearance();const {avatar,saveAvatar,wishModel}=useProfilePreview();const c=palette(dark);const insets=useSafeAreaInsets();
 const [stack,setStack]=useState<Route[]>([initialMembership?MEMBERSHIP_ROUTE:ROOT]);const [prefs,setPrefs]=useState<Privacy>(PRIVACY);const [mask,setMask]=useState(false);const [values,setValues]=useState<Partial<Record<RecordKey,string>>>({});const [posts,setPosts]=useState<Post[]>(()=>memberUserId?[]:POSTS);const [tab,setTab]=useState<Tab>('Works');const [privateOnly,setPrivateOnly]=useState(false);const [batch,setBatch]=useState(false);const [selected,setSelected]=useState<string[]>([]);const [media,setMedia]=useState<string[]>([]);const [sheet,setSheet]=useState<'manage'|'share'|'delete'|'wardrobe'|'photo'|null>(null);const [menu,setMenu]=useState<ChatQuickMenuPage|null>(null);const [reduce,setReduce]=useState(false);const nextId=useRef(0);const photoLock=useRef(false);const editLock=useRef(false);
 const [localReactions,setLocalReactions]=useState<Partial<Record<string,WorkReaction>>>({});
 useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)setReduce(v)});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);return()=>{active=false;sub.remove();};},[]);
 const [wardrobeMode,setWardrobeMode]=useState<WardrobeMode>('album');
 const membershipBack=useRef<(()=>boolean)|null>(null);
 const registerMembershipBack=React.useCallback((handler:()=>boolean)=>{membershipBack.current=handler;return()=>{if(membershipBack.current===handler)membershipBack.current=null;};},[]);
 const giftBack=useRef<(()=>boolean)|null>(null);
 const registerGiftBack=React.useCallback((handler:()=>boolean)=>{giftBack.current=handler;return()=>{if(giftBack.current===handler)giftBack.current=null;};},[]);
 const connectionBack=useRef<(()=>boolean)|null>(null);
 const registerConnectionBack=React.useCallback((handler:()=>boolean)=>{connectionBack.current=handler;return()=>{if(connectionBack.current===handler)connectionBack.current=null;};},[]);
 const [sizeProfiles,setSizeProfiles]=useState(initialSizeProfiles);
 const sizeBack=useRef<(()=>boolean)|null>(null);
 const registerSizeBack=React.useCallback((handler:()=>boolean)=>{sizeBack.current=handler;return()=>{if(sizeBack.current===handler)sizeBack.current=null;};},[]);
 const [skinPrefs,setSkinPrefs]=useState<SkinPreferences>({});const [skinConsented,setSkinConsented]=useState(false);
 const skinBack=useRef<(()=>boolean)|null>(null);
 const registerSkinBack=React.useCallback((handler:()=>boolean)=>{skinBack.current=handler;return()=>{if(skinBack.current===handler)skinBack.current=null;};},[]);
 const [workDraft,setWorkDraft]=useState<{id:string;input:WorkComposerInput;draft?:WorkDraft}>();
 const [workError,setWorkError]=useState('');
 const workMutation=useRef(false);
 const workPicker=useRef(0);
 const workEditorBack=useRef<(()=>boolean)|null>(null);
 const workRequest=useRef<{key:string;photo?:WorkComposition['photo'];id:string}|undefined>(undefined);
 const uploadedWorkFiles=useRef(new Set<string>());
 const [deletingWorks,setDeletingWorks]=useState(false);
 const [deleteWorksError,setDeleteWorksError]=useState('');
 const current=stack[stack.length-1];
 useEffect(()=>{if(memberUserId&&current.page==='social')retry();},[current.page,memberUserId,retry]);
 const viewingAchievements=current.id===achievementRoute;
 const achievements=useMemberAchievements(memberUserId,viewingAchievements,current.page==='private'||viewingAchievements);
 const earnedAchievements=memberUserId?achievements.progress?.earned:0;
 const {finance,retryFinance}=useMemberJourneyFinance(memberUserId,current.page==='private'||isJourneyFinanceMetric(current.id));
 const go=(route:Route)=>{
  if(route.page==='record'&&route.record==='wardrobe'){setSheet('wardrobe');return;}
  if(route.id==='wish-recognition')setGiftDirection(route.giftDirection==='Granted'?'granted':'received');
  setStack(prev=>pushRoute(prev,route));
 };
 const back=()=>{if(workMutation.current)return;
 if(current.page==='media')workPicker.current++;
 if(current.page==='compose'&&workDraft){
  if(workEditorBack.current?.())return;
  if(memberUserId)for(const id of uploadedWorkFiles.current)void discardUnpublishedWorkArtwork(memberUserId,id);
  uploadedWorkFiles.current.clear();
  workRequest.current=undefined;
  setWorkDraft(undefined);
 }if(current.page==='editField'&&editLock.current)return;if(menu){setMenu(null);return;}if(sheet){if(sheet!=='photo'||!photoLock.current)setSheet(null);return;}if(current.id==='wish-recognition'&&giftBack.current?.())return;if(current.id==='membership'&&membershipBack.current?.())return;if(current.page==='record'&&current.record==='sizes'&&sizeBack.current?.())return;if(current.page==='record'&&current.record==='skin'&&skinBack.current?.())return;if((current.page==='connectionPerson'||current.id==='advanced-profile')&&connectionBack.current?.())return;if(stack.length===1){onClose();return;}if(current.page==='media')setMedia([]);setStack(prev=>popRoute(prev));};
 const publish=(caption:string,priv:boolean,signature?:string)=>{if(!media.length)return;const photo=MEDIA.find(m=>m.id===media[0])?.photo??0;setPosts(p=>[{id:'work-'+(++nextId.current),photo,title:caption.trim(),private:priv,signature,liked:false,saved:false,reacted:false},...p]);setMedia([]);setTab('Works');setPrivateOnly(false);setStack(p=>p.filter(r=>r.page!=='media'&&r.page!=='compose'&&r.page!=='creator'));};
 const identity=memberUserId?{
  ...(account?.identity??IDENTITY),
  nickname:account?.identity?.nickname||account?.name||'Wantiss member',
 }:IDENTITY;
 const openPhoto=memberUserId&&account?.identity?()=>setSheet('photo'):undefined;
 const profilePosts=memberUserId?[
  ...posts,...profileWorkPosts(activity,memberUserId),...profileActivityPosts(activity,locale),
 ]:posts;
 const openedWork=current.page==='detail'?profilePosts.find(post=>post.id===current.post)?.work:undefined;
 useWorkView(memberUserId&&openedWork?.own===false?openedWork.id:undefined);
 const composeWork=(input:WorkComposerInput,draft?:WorkDraft)=>{
  workRequest.current=undefined;
  uploadedWorkFiles.current.clear();
  setWorkError('');
  const preferred=defaultWorkPrivacy?.owner===memberUserId?defaultWorkPrivacy?.value:undefined;
  setWorkDraft({id:draft?.id??newProfileWorkId(),input:{...input,privateWork:input.privateWork??preferred},draft});
  go({id:'compose',page:'compose'});
 };
 const pickWorkPhoto=()=>{
  const request=++workPicker.current;
  setWorkError('');
  void chooseProfileWorkPhoto().then(uri=>{
   if(uri&&request===workPicker.current)composeWork({uri,startWith:'photo'});
  }).catch(()=>{
   if(request===workPicker.current)setWorkError('Unable to choose a photo.');
  });
 };
 const createWork=()=>{
  setWorkError('');
  go({id:'media',page:'media'});
 };
 const draftsRoute:Route={id:'work-drafts',page:'utility'};
 const openDraft=(draft:WorkDraft)=>composeWork({
  uri:draft.image_url,hasPhoto:!!draft.media_path,caption:draft.caption,privateWork:draft.private_work,
  signed:draft.signed,ink:draft.signature_color,choice:draft.signature_choice,rememberPrivacy:draft.remember_privacy,
 },draft);
 const changePublishedPrivacy=(id:string,current:boolean)=>Alert.alert(t('Work privacy'),undefined,[
  {text:t('Cancel'),style:'cancel'},
  {text:t(current?'Make public':'Make private'),onPress:()=>void (async()=>{
   try{await setPublishedWorkPrivacy(id,!current);await activity.reload();}
   catch{Alert.alert(t('Could not change Work privacy.'));}
  })()},
 ]);
 const finishWork=()=>{
  setWorkDraft(undefined);setMedia([]);setTab('Works');setPrivateOnly(false);
  setStack(previous=>previous.filter(route=>route.id!=='work-drafts'&&!['media','compose','creator'].includes(route.page)));
 };
 const saveWork=async(composition:WorkComposition,publishNow:boolean)=>{
  if(!memberUserId||!workDraft||workMutation.current)return;
  if(publishNow&&activity.backend!=='server'){setWorkError("Work saving hasn't been enabled yet.");return;}
  workMutation.current=true;
  setWorkError('');
  const {photo,...fields}=composition;
  const key=JSON.stringify({fields,publishNow});
  const request=workRequest.current;
  const id=request&&request.key===key&&request.photo===photo?request.id:newProfileWorkId();
  workRequest.current={key,photo,id};
  if(photo)uploadedWorkFiles.current.add(id);
  try{
   await saveUnpublishedProfileWork({
    ...fields,owner:memberUserId,id:workDraft.id,requestId:id,draft:workDraft.draft,bytes:photo?.bytes,publish:publishNow,
   });
   if(publishNow&&composition.rememberPrivacy)setDefaultWorkPrivacy({owner:memberUserId,value:composition.privateWork});
   for(const upload of uploadedWorkFiles.current)if(upload!==id)void discardUnpublishedWorkArtwork(memberUserId,upload);
   uploadedWorkFiles.current.clear();
   workRequest.current=undefined;
   if(publishNow){await activity.reload();finishWork();}
   else {
    setWorkDraft(undefined);
    setStack(previous=>pushRoute(previous.filter(route=>route.page!=='compose'&&route.page!=='media'),draftsRoute));
   }
  }catch(error){
   const code=error&&typeof error==='object'&&'code'in error?error.code:undefined;
   if(['54000','40001','22023','42501','PGRST202'].some(known=>known===code))workRequest.current=undefined;
   setWorkError(code==='PGRST202'?(composition.rememberPrivacy?'Saving a default needs a server update.':"Work saving hasn't been enabled yet."):
    code==='54000'?'Delete a draft to save another Work.':
    code==='40001'?'This work changed. Reopen it before editing again.':'Could not save this Work. Try again.');
  }
  finally{workMutation.current=false;}
 };
 const removeSelectedWorks=async()=>{
  if(workMutation.current||!selected.length)return;
  workMutation.current=true;
  setDeletingWorks(true);
  setDeleteWorksError('');
  try{
   const workIds=profilePosts.flatMap(post=>post.work?.own&&selected.includes(post.id)?[post.work.id]:[]);
   if(memberUserId&&workIds.length){
    const cleaned=await deleteProfileWorks(memberUserId,workIds);
    await activity.reload();
    if(!cleaned)Alert.alert(t('Works were removed. Photo cleanup will retry.'));
   }
   setPosts(previous=>previous.filter(post=>!selected.includes(post.id)));
   setSelected([]);setBatch(false);setSheet(null);
  }catch{setDeleteWorksError(t('Could not delete selected works.'));}
  finally{workMutation.current=false;setDeletingWorks(false);}
 };

 const activityFeedback=activity.status==='loading'?<ActivityIndicator color={c.accent} style={{padding:24}}/>:
  activity.status==='error'?<View style={{padding:14,gap:8}}>
   <Text accessibilityRole="alert" style={{color:c.ink}}>{t('Could not load profile activity.')}</Text>
   <Pill c={c} label={t('Try again')} onPress={activity.reload}/>
  </View>:null;
 const render=(r:Route)=>{
 switch(r.page){
 case 'private':return <PrivatePage c={c} dark={dark} identity={identity} locale={locale} finance={finance} earnedAchievements={earnedAchievements} achievementGoal={achievements.progress?.target} mask={mask} setMask={setMask} values={values} go={go} back={back} reduce={reduce} active={r===current&&!sheet&&!menu} liveAccount={!!memberUserId} owner={memberUserId} account={account} retryAccount={retry} onPhotoPress={openPhoto}/>;
 case 'social':return <SocialPage c={c} dark={dark} reduce={reduce} identity={identity} privacy={prefs} posts={profilePosts} activity={memberUserId?{feedback:activityFeedback,translate:t,owner:memberUserId,active:r===current,account,locale}:undefined} tab={tab} setTab={setTab} privateOnly={privateOnly} setPrivateOnly={setPrivateOnly} selected={selected} setSelected={setSelected} batch={batch} setBatch={setBatch} go={go} back={back} manage={()=>setSheet('manage')} share={()=>setSheet('share')} create={createWork}/>;
 case 'privacy':return memberUserId ? <ProfilePrivacyScreen onBack={back}/> : <PrivacyPage c={c} prefs={prefs} setPrefs={setPrefs} back={back} more={()=>go({id:'more-privacy',page:'utility',title:'More privacy settings'})}/>;
 case 'media':
  if(memberUserId)return <ProfileWorkMedia c={c} t={t} back={back} pick={pickWorkPhoto} error={workError}
   canvas={()=>{workPicker.current++;composeWork({startWith:'canvas'});}}
   write={()=>{workPicker.current++;composeWork({});}} drafts={()=>go(draftsRoute)}/>;
  return <MediaPage back={back} selected={media} setSelected={setMedia}
   onNext={()=>go({id:'compose',page:'compose'})}/>;
 case 'compose':
  if(workDraft)return <WorkComposer key={workDraft.id} c={c} t={t} input={workDraft.input} back={back}
   message={workError} editorBack={workEditorBack} signature={account?.signatureInk}
   save={saveWork}/>;
  return <ComposePage c={c} selected={media} back={back} signature={account?.signatureInk} publish={publish}/>;
 case 'edit':return <MemberProfileEditor c={c} account={account} back={back} menu={()=>setMenu('menu')}
  photo={openPhoto} retry={memberUserId?retry:undefined}
  edit={field=>go({id:'edit-'+field,page:'editField',field})}
  openAccount={memberUserId?()=>go({id:'member-account',page:'utility'}):undefined}
  openAdvancedProfile={memberUserId?()=>go({id:'advanced-profile',page:'utility'}):undefined}/>;
 case 'editField':return r.field&&account?.identity?<MemberProfileField c={c} dark={dark} field={r.field} account={account} lock={editLock} save={saveIdentityField} back={back}/>:null;
 case 'connections':
 case 'connectionNotices':return <ConnectionsScreen c={c} initialTab={r.connection??'following'} active={r===current} onBack={back}
  mode={r.page==='connectionNotices'?'notices':'people'}
  onOpenPerson={(personId,person)=>go({id:'connection-person-'+personId,page:'connectionPerson',personId,person})}
  onOpenNotifications={()=>go({id:'connection-notices',page:'connectionNotices'})}/>;
 case 'connectionPerson':return r.personId?<MessagesScreen onBack={back} connectionProfileId={r.personId} connectionProfileSeed={r.person}
  registerConnectionBack={registerConnectionBack} onOpenProfileMenu={()=>setMenu('menu')}/>:null;
 case 'record':if(r.record==='skin')return <SkinArchivePreview c={c} dark={dark} prefs={skinPrefs} setPrefs={setSkinPrefs} consented={skinConsented} setConsented={setSkinConsented} back={back} registerBack={registerSkinBack} onSummary={value=>setValues(p=>({...p,skin:value}))}/>;if(r.record==='sizes')return <SizeArchivePreview c={c} dark={dark} profiles={sizeProfiles} setProfiles={setSizeProfiles} back={back} registerBack={registerSizeBack} onSummary={value=>setValues(p=>({...p,sizes:value}))}/>;return <RecordPage route={r} c={c} values={values} save={(key,value)=>setValues(p=>({...p,[key]:value}))} back={back}/>;
 case 'detail':{
  const post=profilePosts.find(p=>p.id===r.post);
  const image=post&&profilePostImage(post);
  const selection=post?.activity;
  const ownWork=post?.work?.own?activity.works.find(item=>item.id===post.work?.id):undefined;
  return <View style={{flex:1,backgroundColor:c.surface}}>
   <Header title={selection?post?.byline:t('Work')} c={c} back={back}/>
   {post?<ScrollView keyboardShouldPersistTaps="handled">
    {image?<View style={{aspectRatio:1,overflow:'hidden'}}>
     <Image source={image} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]}/>
     <CreatorSignature path={post.signature} color={post.signatureColor} opacity={workSignatureOpacity}/>
    </View>:null}
    {post.title?<Text style={{fontSize:16,color:c.ink,padding:14}}>{post.title}</Text>:null}
    {!image?<CreatorSignature path={post.signature} color={post.signatureChoice==='auto'?c.ink:post.signatureColor??c.ink} opacity={workSignatureOpacity} inline/>:null}
    {ownWork?<View style={{paddingHorizontal:14,paddingTop:10,alignItems:'flex-start'}}>
     <Pill c={c} label={t(ownWork.private_work?'Make public':'Make private')} onPress={()=>changePublishedPrivacy(ownWork.id,ownWork.private_work)}/>
    </View>:null}
    {post.details?<Text style={{color:c.muted,paddingHorizontal:14}}>{post.details}</Text>:null}
    <View style={{paddingHorizontal:14,paddingBottom:14}}>
     {selection ? <Pill c={c} label={t(selection.kind==='liked'?'Unlike publication':'Remove from collection')} selected
      onPress={()=>void activity.toggle(selection.kind,selection.id,false).then(ok=>{
       if(ok)setStack(previous=>previous[previous.length-1]?.id===r.id?popRoute(previous):previous);
       else Alert.alert(t('Could not update profile activity.'));
      })}/> : <WorkActions id={post.work?.id??post.id} c={c} t={t} activity={{
       selected: (_id,kind)=>kind==='liked'?post.liked:post.saved,
       toggle: (id,kind,selected)=>{
        if(post.work)void activity.toggleWork(kind,id,selected).then(ok=>{
         if(!ok)Alert.alert(t('Could not update profile activity.'));
        });
        else setPosts(previous=>previous.map(item=>item.id===post.id?{
         ...item,[kind==='liked'?'liked':'saved']:selected,
        }:item));
       },
       reaction: id=>post.work?selectedWorkReaction(activity.workSelections,id):
        localReactions[id]??(post.reacted?defaultWorkReaction:null),
       react: (id,reaction)=>{
        if(post.work)void activity.reactToWork(id,reaction).then(ok=>{
         if(!ok)Alert.alert(t('Could not update profile activity.'));
        });
        else {
         setLocalReactions(previous=>({...previous,[id]:reaction??undefined}));
         setPosts(previous=>previous.map(item=>item.id===post.id?{...item,reacted:!!reaction}:item));
        }
       },
      }}/>}
    </View>
    {memberUserId&&post.work?<ContentDiscussion key={post.work.id} kind="work" id={post.work.id} c={c}
      onOpenPerson={person=>go({id:'connection-person-'+person.id,page:'connectionPerson',personId:person.id,person})}/>:null}
   </ScrollView>:<Empty c={c}/>}
  </View>;
 }
 case 'bodyAvatar':return <View style={{flex:1,backgroundColor:c.bg}}><Header title="My avatar" c={c} back={back}/><ScrollView contentContainerStyle={{padding:14,paddingBottom:insets.bottom+20}}><BodyAvatarEditor c={c} initial={avatar} onSave={value=>{saveAvatar(value);back();}}/></ScrollView></View>;
 case 'creator':return <View style={{flex:1,backgroundColor:c.bg}}>
  <Header title={t('Creator center')} c={c} back={back}/>
  <Row c={c} label={t('Create a work')} onPress={createWork}/>
  <Row c={c} label={t('My works')} value={String(filterPosts(profilePosts,'Works').length)} onPress={()=>{setTab('Works');back();}}/>
  {memberUserId?<><Row c={c} label={t('Drafts')} onPress={()=>go(draftsRoute)}/>
   <Row c={c} label={t('Analytics')} onPress={()=>go({id:'creator-analytics',page:'utility'})}/>
   <Row c={c} label={t('Gift activity')} onPress={()=>go({id:'wish-recognition',page:'utility',title:'Gift activity'})}/>
   <Row c={c} label={t('Wishlist')} onPress={()=>go({id:'goodies-wishlist',page:'utility',title:'Wishlist'})}/></>:null}
 </View>;
 default:
 if(r.id==='work-drafts'&&memberUserId)return <WorkDrafts owner={memberUserId} active={r===current}
  c={c} t={t} back={back} create={createWork} open={openDraft}/>;
 if(r.id==='creator-analytics'&&memberUserId)return <CreatorAnalytics c={c} back={back}/>;
 if(r.id===achievementRoute)return <MemberAchievementsScreen c={c} earned={earnedAchievements} target={achievements.progress?.target}
  catalog={memberUserId?achievements.progress?.catalog:[]} unavailable={achievements.unavailable} back={back} retry={achievements.retry}/>;
 if(memberUserId&&isJourneyFinanceMetric(r.id))return <MemberJourneyFinanceScreen c={c} locale={locale}
  metric={r.id} finance={finance} back={back} retry={retryFinance}/>;
 if(memberUserId&&r.id===memberDaysRoute){
  const tenure=readMemberTenure(account?.createdAt);
  return <View style={{flex:1,backgroundColor:c.bg}} testID="member-days-details">
   <Header title="Days with us" c={c} back={back}/>
   {tenure?<View style={[s.panel,{margin:14,backgroundColor:c.surface,gap:8}]}>
    <Text style={{color:c.ink,fontSize:24,fontWeight:'600'}}>
     {new Intl.NumberFormat(locale).format(tenure.days)} {tenure.days===1?'day':'days'}
    </Text>
    <Text style={{color:c.muted}}>Member since {new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(tenure.joinedAt)}</Text>
   </View>:account?<View style={{padding:14,gap:12,alignItems:'flex-start'}}>
    <Text style={{color:c.muted}}>Membership date unavailable.</Text>
    <Pill c={c} label="Try again" onPress={retry}/>
   </View>:<ActivityIndicator accessibilityLabel="Loading membership date" color={c.accent} style={{marginTop:24}}/>}
  </View>;
 }
 if(memberUserId&&r.id==='advanced-profile')return <MessagesScreen
  onBack={back} connectionProfileId={memberUserId} registerConnectionBack={registerConnectionBack} onOpenProfileMenu={()=>setMenu('menu')}
  onOpenProfileQr={memberQrNavigation?()=>go({id:'qr',page:'utility'}):undefined}
  onOpenProfilePrivacy={()=>go({id:'more-privacy',page:'utility',title:'Privacy & Permissions'})}/>;
 if(memberUserId&&r.id==='member-account')return <AccountSecurityScreen onBack={back} backLabel="Back to Edit profile"/>;
 if(memberUserId&&memberQrNavigation&&r.id==='qr')return <QRIdentityScreen {...memberQrNavigation} kind="buyer_identity" onBack={back} onPrivacyPress={()=>go({id:'more-privacy',page:'utility',title:'Privacy & Permissions'})}/>;
 if(memberUserId&&(r.id==='more-privacy'||r.id==='membership-privacy'))return <ProfilePrivacyScreen onBack={back}
  initialSection={r.id==='membership-privacy'?'membership':undefined}/>;
 if(r.id==='membership')return <MembershipPreview c={c} dark={dark} active={r===current&&!sheet&&!menu} reduce={reduce} back={back} registerBack={registerMembershipBack} onOpenPrivacy={memberUserId?()=>go({id:'membership-privacy',page:'utility'}):undefined}
  membershipVisibility={prefs.membership} setMembershipVisibility={value=>setPrefs(prev=>({...prev,membership:value}))}/>;
 if(r.id==='wardrobe-media')return <WardrobeMediaPreview c={c} mode={wardrobeMode} back={back} save={count=>{setValues(prev=>({...prev,wardrobe:count+' photo'+(count===1?'':'s')}));back();}} edit={()=>setStack(prev=>pushRoute(prev,{id:'record-wardrobe',page:'record',record:'wardrobe',title:'My wardrobe'}))}/>;
 if(memberUserId&&(r.id==='goodies-wishlist'||r.id==='wish-recognition'))return <View style={{flex:1,backgroundColor:c.bg}}>
  <Header title={t(r.id==='wish-recognition'?'Gift activity':'Wishlist')} c={c} back={back}/>
  <ProfileWishesScreen person={memberUserId} viewerId={memberUserId} name={identity.nickname} owner
   pane={r.id==='wish-recognition'?'activity':'wishlist'} direction={giftDirection} onDirection={setGiftDirection}
   onWishlist={()=>go({id:'goodies-wishlist',page:'utility',title:'Wishlist'})}/>
 </View>;
 if(r.id==='wish-recognition'&&wishModel)return <PreviewBackProvider register={registerGiftBack}><PreviewWishlistScreen model={wishModel} active={r===current} initialPane="history" initialDirection={r.giftDirection??'All'} onExit={()=>setStack(prev=>popRoute(prev))}/></PreviewBackProvider>;
 return <View style={{flex:1,backgroundColor:c.bg}}><Header title={r.title} c={c} back={back}/><Empty c={c} text="This option is unavailable."/></View>;
 }};
 return <View style={{flex:1,backgroundColor:c.bg}}><StatusBar style={current.page==='media'||dark?'light':'dark'}/>{stack.map(r=><View key={r.id} accessibilityElementsHidden={r!==current} importantForAccessibility={r===current?'auto':'no-hide-descendants'} pointerEvents={r===current?'auto':'none'} style={[StyleSheet.absoluteFill,r!==current&&{display:'none'}]}>{render(r)}</View>)}
 {batch&&current.page==='social'&&selected.length>0?<View style={{position:'absolute',left:12,right:75,bottom:insets.bottom+20}}><Pressable accessibilityRole="button" onPress={()=>{setDeleteWorksError('');setSheet('delete');}} style={[s.primary,{backgroundColor:ACCENT}]}><Text style={{color:'#FFF'}}>{t('Delete selected ({count})').replace('{count}',String(selected.length))}</Text></Pressable></View>:null}
 {sheet==='photo'&&memberUserId?<MemberPhotoSheet c={c} userId={memberUserId} avatarUrl={account?.avatarUrl??null} lock={photoLock} onSaved={updatePhoto} onRefresh={retry} onClose={()=>setSheet(null)}/>:sheet==='wardrobe'?<WardrobeSourceSheet c={c} reduce={reduce} close={()=>setSheet(null)} choose={mode=>{setWardrobeMode(mode);setSheet(null);setStack(prev=>pushRoute(prev,{id:'wardrobe-media',page:'utility',title:'Wardrobe import'}));}}/>:sheet==='share'?<ShareProfileSheet c={c} t={t} loadLink={loadProfileLink} close={()=>setSheet(null)}/>:
 sheet==='delete'?<DeleteWorksSheet c={c} t={t} count={selected.length} busy={deletingWorks} error={deleteWorksError}
  close={()=>setSheet(null)} confirm={()=>void removeSelectedWorks()}/>:
 sheet==='manage'?<View style={s.overlay} accessibilityViewIsModal>
  <Pressable style={StyleSheet.absoluteFill} onPress={()=>setSheet(null)} accessibilityLabel={t('Dismiss sheet')}/>
  <View style={[s.sheet,{backgroundColor:c.surface,paddingBottom:insets.bottom+14}]}>
   {memberUserId?<Row c={c} label={t('Analytics')} onPress={()=>{setSheet(null);go({id:'creator-analytics',page:'utility'});}}/>:null}
   <Row c={c} label={t(privateOnly?'Show all works':'View private works only')} onPress={()=>{
    setTab('Works');setSelected([]);setPrivateOnly(!privateOnly);setSheet(null);
   }}/>
   <Row c={c} label={t('Batch management')} onPress={()=>{
    setTab('Works');setSelected([]);setBatch(true);setSheet(null);
   }}/>
   <Pressable accessibilityRole="button" onPress={()=>setSheet(null)} style={{alignItems:'center',padding:15}}>
    <Text style={{color:c.accent,fontSize:14}}>{t('Cancel')}</Text>
   </Pressable>
  </View>
 </View>:null}
 {menu?<PreviewChatQuickMenu page={menu} dark={dark} reducedMotion={reduce} onClose={()=>setMenu(null)} onBack={()=>setMenu('menu')} onAction={key=>{if(key==='home'){setMenu(null);onClose();onHome?.();}else setMenu(key);}}/>:null}
 {/* Native Back is intercepted by the enclosing modal through this ref-free callback. */}
 <BackBridge onBack={back}/>
 </View>;
}
const BackContext=React.createContext<(fn:()=>void)=>void>(()=>{});
function BackBridge({onBack}:{onBack:()=>void}){const register=React.useContext(BackContext);useEffect(()=>{register(onBack);},[register,onBack]);return null;}
/** Keeps the member journey over the existing Me tab. */
export default function MeProfilePreviewEntry({children,onHome,memberUserId,memberQrNavigation}:{
 children:(open:()=>void,openMembership:()=>void)=>React.ReactNode;onHome?:()=>void;
 memberUserId?:string;memberQrNavigation?:MemberQrNavigation;
}){
 const {dark}=useMainAppearance();
 const [open,setOpen]=useState(false);const [initialMembership,setInitialMembership]=useState(false);const close=()=>setOpen(false);const backRef=useRef<()=>void>(close);
 const register=React.useCallback((fn:()=>void)=>{backRef.current=fn;},[]);
 return <View style={{flex:1}}>{children(()=>{backRef.current=close;setInitialMembership(false);setOpen(true);},()=>{backRef.current=close;setInitialMembership(true);setOpen(true);})}{open?<Modal visible animationType="slide" presentationStyle="fullScreen" supportedOrientations={['portrait','landscape']} statusBarTranslucent={Platform.OS==='android'} navigationBarTranslucent={Platform.OS==='android'} onRequestClose={()=>backRef.current()}><SafeAreaProvider style={{flex:1,backgroundColor:palette(dark).bg}}><BackContext.Provider value={register}><Journey onClose={close} onHome={onHome} initialMembership={initialMembership} memberUserId={memberUserId} memberQrNavigation={memberQrNavigation}/></BackContext.Provider></SafeAreaProvider></Modal>:null}</View>;
}
