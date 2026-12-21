import {conversationText,presenceText} from '../../lib/conversationText';
import {useCommerceTheme} from '../../shared/appearance/commerceStyles';
import {MessageHeaderIcon} from '../../shared/messaging/MessageHeaderIcon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { CreatorSignature } from '../../shared/member/CreatorSignature';
import ProfilePrivacyScreen from './mainProfilePrivacyScreen';
import { PublicBirthday } from '../../shared/member/PublicBirthday';
import { GenderBadge } from '../../shared/member/GenderBadge';
import { compactBioSpacing, type GenderChoice } from '../../shared/member/memberIdentity';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File as ExpoFile } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Clipboard from 'expo-clipboard';
import {canRecallMessage,canCopyMessage,canForwardMessage,quotedMessage,messageQuoteText,sameMessageRows,type MessageInteractionRow} from '../../shared/messaging/messageInteractions';
import {MessageActionMenu,QuotePreview,RecalledMessage,ServiceSatisfaction,MessageBulkToolbar,MessageSelectionToggle,type MessageMenuAnchor} from '../../shared/messaging/ConversationMessageActions';
import {reportMessageToSupport} from '../../shared/messaging/reportMessage';
import {ConversationSharePicker} from '../../shared/messaging/ConversationSharePicker';
import {useShopConversationRating} from '../../shared/messaging/useShopConversationRating';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { loadMessageUnreadCounts, subscribeInboxCursorRefresh, notifyInboxReadChanged } from '../../services/inboxReadState';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {changeConnection, ConnectionsBackendPending, readConnectionRelationship, readConnections, readMessageDisplayProfiles, type ConnectionAction} from './profilePreview/connections';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MessageGroupManager from './MessageGroupManager';
import MessageMarketingManager from './MessageMarketingManager';
import {helpPayIdFromLink} from '../../features/Goodies/helpPayApi';
import {Keyboard,BackHandler} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ChatHeader,ChatMerchantMark} from './home/discovery/PreviewSellerChatSettings';
import {GeneralInquiryCard,PendingGeneralInquiry,type GeneralInquiryContext,type InquiryAction} from '../../shared/messaging/GeneralInquiryCard';
import type {GeneralChatOverlayDestination} from './home/GeneralChatProductOverlay';
import {canKeepGeneralChatSelection,generalChatSelectionKey} from '../../lib/generalChatSelection';
import type {PreviewSelection} from './home/discovery/previewTypes';
import {shopPresenceStatus,withShopRequestDeadline,type GeneralShopThreadSnapshot} from '../../lib/generalShopChat';
import {decodeGeneralInquiry,generalInquiryPreview,GENERAL_INQUIRY_PREFIX} from '../../lib/generalInquiry';
import {GeneralCommunitySheet} from './home/GeneralCommunitySheet';
import {generalMoney,generalOperationId,sendGeneralProductInquiry,discoverGeneralShop,readGeneralCommunity,readGeneralReviewable,readGeneralShopPresence,type GeneralProduct,type GeneralCommunity} from '../../lib/generalCommerce';
import {ComposerIcon,EmojiComposer,type EmojiTab} from './home/discovery/PreviewChatComposerExtras';
import {StatusBar} from 'expo-status-bar';
import {ConversationPresence,conversationStylesFor,darkConversationPalette} from '../../shared/messaging/ConversationVisuals';
import {ContactCard,ConversationContactPicker} from '../../shared/messaging/ConversationContactPicker';
import {acceptedFriendIds,type ConversationContact} from '../../shared/messaging/conversationContacts';
import {ConversationSettingsDropdown} from '../../shared/messaging/ConversationSettingsDropdown';
import {ConversationGallery,ConversationThinIcon,type GalleryItem} from '../../shared/messaging/ConversationSettingsContent';
import {canShareConversationText,conversationLinks,isWantissLink,scopedConversationMessages,WANTISS_LINK_NOTICE} from '../../shared/messaging/conversationSharing';
import {GeneralSignatureMenu} from './home/GeneralSignatureMenu';
import {PreviewChatQuickMenu} from './home/discovery/PreviewChatQuickMenu';
import {QUICK_MENU_DOT_SIZES} from '../../shared/quickMenu/FloatingQuickMenuButton';
import { WishRecognitionMark } from '../../shared/member/WishRecognitionMark';
import {MomentVideoModal, momentVideoDuration} from './profilePreview/MomentVideo';
import {contactMomentPageSize,contactMomentPreviewLimit,deleteContactMoment,readContactMoments,setContactMomentPrivacy,type ContactMoment,type MomentCursor} from './profilePreview/contactMoments';
import {TextMomentBubble} from './profilePreview/TextMomentBubble';
import {ProfileWishesScreen} from './profilePreview/ProfileWishesScreen';
import {ProfilePublishedWorks} from './profilePreview/ProfilePublishedWorks';
import {CommentButton,DiscussionModal} from './profilePreview/ContentDiscussion';
import {palette as profilePalette} from './profilePreview/profilePrimitives';
import type {GiftDirection} from './profilePreview/profileWishes';
import {readWishRecognition,type WishRecognitionCounts} from './profilePreview/wishRecognition';
import type {QuickMenuAction,QuickMenuInbox} from '../../shared/quickMenu/menuContract';
import {groupInviteCodeFromLink} from '../../features/Goodies/groupInviteLinks';
import {WantissStickerPicker,StickerMessage,stickerMessagePreview} from '../../shared/messaging/WantissStickerPicker';
import {decodeStickerMessage,encodeStickerMessage,STICKER_BODY_PREFIX} from '../../shared/messaging/stickerCatalogue';
import {additionalOriginColors, featureOrigin, featurePalette, originColors, originIndicator, contrastInk} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import {useReducedMotion} from '../../shared/featurePalette/UnreadDot';
import {VoiceRecorder,VoiceMessage} from '../../shared/messaging/VoiceNote';
import {sendVoiceNote,VOICE_PREFIX} from '../../shared/messaging/voiceNotes';
const ATTACHMENT_PREFIX='[wantiss-attachment-v1]';
type SharedAttachment={kind:'image'|'video'|'document'|'contact'|'product'|'store'|'help-pay';path?:string;name:string;mime?:string;reference?:string;price?:number;image?:string};
const decodeAttachment=(body:string):SharedAttachment|null=>{if(!body.startsWith(ATTACHMENT_PREFIX))return null;try{const v=JSON.parse(body.slice(ATTACHMENT_PREFIX.length));return ['image','video','document','contact','product','store','help-pay'].includes(v.kind)?v:null;}catch{return null;}};
function AttachmentMessage({body,onOpenShop,onOpenContact,onOpenHelpPay,onOpenWantissLink,onLongPress}:{body:string;onLongPress?:(e:{nativeEvent:{pageX:number;pageY:number}})=>void;onOpenShop?:(id:string)=>void;onOpenContact?:(id:string,name:string,avatar?:string)=>void;onOpenHelpPay?:(id:string)=>void;onOpenWantissLink?:(url:string)=>void}){
 const {locale,t}=useWantissLanguage();
 const msg=(source:string)=>{const text=conversationText(locale,source);return text===source?t(source):text;};
 const {styles:s,colors,dark}=useMessageTheme();
 const {muted:MUTED,accent:MAGENTA}=colors;
 const item=decodeAttachment(body);
 const [url,setUrl]=useState('');
 useEffect(()=>{let live=true;if(!item?.path)return;void supabase.storage.from('wantiss-message-files').createSignedUrl(item.path,3600).then(({data})=>{if(live)setUrl(data?.signedUrl||'');});return()=>{live=false;};},[item?.path]);
 if(decodeStickerMessage(body))return <StickerMessage body={body}/>;
 if(!item)return <View style={{gap:5}}><Text style={s.bubbleText}>{generalInquiryPreview(body)}</Text>{conversationLinks(body).map(link=><Pressable key={link} accessibilityRole="link" onPress={()=>onOpenWantissLink?.(link)}><Text style={{fontSize:12,color:MAGENTA}} numberOfLines={2}>{msg("Open Wantiss link ›")}</Text></Pressable>)}</View>;
 const storeId=item.kind==='store'&&item.reference&&isWantissLink(item.reference)&&item.reference.startsWith('wantiss://goodies/store/')?item.reference.slice('wantiss://goodies/store/'.length):null;
 return <Pressable onLongPress={onLongPress} onPress={()=>{if(!url&&!item.reference)return;if(storeId&&onOpenShop){onOpenShop(storeId);return;}if(item.kind==='contact'&&item.reference&&onOpenContact){onOpenContact(item.reference,item.name,item.image);return;}if(item.kind==='help-pay'){const id=helpPayIdFromLink(item.reference||'');if(id&&onOpenHelpPay){onOpenHelpPay(id);return;}if(!id){Alert.alert(msg('Invalid payment request'),msg('This Help Pay card cannot be verified.'));return;}}if(url&&item.path){void Linking.openURL(url).catch(()=>Alert.alert(msg('Attachment unavailable'),msg('This attachment cannot be opened on this device yet.')));return;}if(item.reference&&isWantissLink(item.reference)){onOpenWantissLink?.(item.reference);return;}Alert.alert(msg('Link unavailable'),msg(WANTISS_LINK_NOTICE));}} style={{minWidth:140,maxWidth:245,gap:5}}>
 {(item.kind==='product'||item.kind==='store')&&item.image?<Image source={{uri:item.image}} style={{width:215,height:130,borderRadius:10}} resizeMode="cover"/>:null}
 {item.kind==='help-pay'?<View style={{padding:15,borderRadius:15,borderWidth:1,borderColor:dark?'#355944':'#C9E3C7',backgroundColor:dark?'#21382C':'#EFF8EE',minWidth:210,gap:6}}><MaterialCommunityIcons name="wallet-outline" size={24} color={dark?"#86C9AE":"#438C53"}/><Text style={{fontSize:15,fontWeight:'800',color:dark?'#E4F4E8':'#1A2517'}}>{msg("Help pay a Goodies order")}</Text><Text style={{fontSize:12,color:dark?'#ACCEAE':'#567653'}}>{msg("Tap to view the live bill and contribute")}</Text><Text style={{fontSize:11,color:dark?'#86C9AE':'#438C53',fontWeight:'700'}}>{msg("Open in Wantiss Wallet →")}</Text></View>:null}
 {item.kind==='contact'?<ContactCard dark={dark} contact={{id:item.reference||'',name:item.name,avatar:item.image}}/>:null}
 {item.kind==='product'&&typeof item.price==='number'?<Text style={{color:MAGENTA,fontWeight:'700'}}>₱{item.price.toFixed(2)}</Text>:null}
 {item.kind==='image'&&url?<Image source={{uri:url}} style={{width:215,height:175,borderRadius:10}} resizeMode="cover"/>:null}
 {item.kind!=='contact'&&item.kind!=='help-pay'?<Text style={s.bubbleText}>{item.kind==='store'?item.name:item.kind==='product'?item.name:item.name}</Text>:null}
 {item.path&&!url?<Text style={{fontSize:11,color:MUTED}}>{msg("Loading attachment…")}</Text>:null}
 </Pressable>;
}
const PINK='#FBE8EF',MAGENTA='#BF008E',INK='#302631',MUTED='#827783';
// Match the avatar displayed at the top left of the Me screen.
const DEFAULT_AVATAR='https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/MainDefaultAvatar.PNG';
const SmoothPrivacySwitch=({value}:{value:boolean})=>{const {styles:s,colors,dark}=useMessageTheme();const progress=useRef(new Animated.Value(value?1:0)).current;useEffect(()=>{Animated.timing(progress,{toValue:value?1:0,duration:220,easing:Easing.out(Easing.cubic),useNativeDriver:false}).start();},[value,progress]);return <Animated.View style={[s.privacyTrack,{backgroundColor:progress.interpolate({inputRange:[0,1],outputRange:[dark?colors.line:'#E9E8ED',MAGENTA]})}]}><Animated.View style={[s.privacyThumb,{backgroundColor:'#FFFFFF',transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,17]})}]}]}/></Animated.View>;};
type Message=MessageInteractionRow;
const formatConversationDate=(value:string,locale:string)=>{const d=new Date(value);if(Number.isNaN(d.getTime()))return '';const now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString(locale,{year:'2-digit',month:'2-digit',day:'2-digit'});};

type Conversation={id:string;title:string|null;participant_ids:string[];updated_at:string;feature?:string|null;ref_id?:string|null;business_id?:string|null;customer_id?:string|null};
export default function MessagesScreen({onBack,onOpenShop,onOpenHelpPay,initialConversationId,threadOnly=false,initialFriendId,connectionProfileId,registerConnectionBack,onOpenProfileQr,onOpenProfilePrivacy,onOpenProfileMenu,embedded=false,onHeaderActions,onDetailChange,onUniversalAction,onOpenGoodiesRoute,inbox,generalInquiry,initialGeneralThread,onOpenSignatureMenu}:{onBack:()=>void;onOpenShop?:(storeId:string)=>void;onOpenHelpPay?:(requestId:string,conversationId?:string)=>void;initialConversationId?:string;threadOnly?:boolean;initialFriendId?:string;connectionProfileId?:string;onOpenProfileQr?:()=>void;onOpenProfilePrivacy?:()=>void;onOpenProfileMenu?:()=>void;registerConnectionBack?:(handler:()=>boolean)=>(()=>void);embedded?:boolean;onHeaderActions?:(actions:{contacts:()=>void;search:()=>void;menu:()=>void})=>void;onDetailChange?:(open:boolean)=>void;onUniversalAction?:(action:QuickMenuAction,conversationId:string)=>void;onOpenGoodiesRoute?:(route:string,conversationId:string)=>void;inbox?:QuickMenuInbox;generalInquiry?:GeneralInquiryContext;initialGeneralThread?:GeneralShopThreadSnapshot;onOpenSignatureMenu?:()=>void}) {
 const {styles:s,colors,dark}=useMessageTheme();
 const {locale,t}=useWantissLanguage();
 const msg=(source:string)=>{const text=conversationText(locale,source);return text===source?t(source):text;};
 const {ink:INK,muted:MUTED,accent:MAGENTA}=colors;
 const conversationVisuals=conversationStylesFor(dark);
 const palette=usePaletteDocument(), mode=dark?'dark':'light';
 const reducedMotion=useReducedMotion();
 const messageColor=(feature:unknown)=>{
  const origin=featureOrigin(feature);
  return originIndicator(palette,origin,mode,'messageIndicator',origin?(originColors[origin]??additionalOriginColors[origin]??MAGENTA):MAGENTA);
 };
 const conversationAccent=(feature:unknown)=>{const colors=featurePalette(palette,feature,mode);return colors.messageIndicator??colors.primary??MAGENTA;};
 const [panel,setPanel]=useState<'inbox'|'contacts'|'addFriend'|'friendRequests'|'person'|'settings'|'group'|'marketing'|'personMoments'|'personGiftActivity'|'personWishlist'>(connectionProfileId?'person':'inbox');const [requestTab,setRequestTab]=useState<'received'|'sent'>('received');const [friendships,setFriendships]=useState<Array<{id:string;requester_id:string;recipient_id:string;status:string}>>([]);const [isFollowing,setIsFollowing]=useState(false);const [followCounts,setFollowCounts]=useState<{followers:number|null;following:number|null}>({followers:null,following:null});const [contactPrivacy,setContactPrivacy]=useState({hide_my_moments:false,hide_their_moments:false});const [momentDraft,setMomentDraft]=useState('');const [momentPhoto,setMomentPhoto]=useState<{uri:string;mimeType:string;durationMs?:number}|null>(null);const [profileBusy,setProfileBusy]=useState(false);const [scannedFriendId,setScannedFriendId]=useState<string|null>(null);const [suggestedPeople,setSuggestedPeople]=useState<Array<{id:string;name:string;avatar:string|null;number:string|null}>>([]);const [personPreview,setPersonPreview]=useState<{id:string;name:string;avatar:string|null;number:string|null;bio:string|null;status:string;membershipTier?:string|null;requestId?:string|null;isRequester?:boolean}|null>(null);const [contactProfiles,setContactProfiles]=useState<Record<string,{full_name:string|null;avatar_url:string|null;wantiss_number:string|null}>>({});const [scannerOpen,setScannerOpen]=useState(false);const [scanBusy,setScanBusy]=useState(false);const scanLock=useRef(false);const [cameraPermission,requestCameraPermission]=useCameraPermissions();const [groupConversationId,setGroupConversationId]=useState<string|undefined>(undefined);const [friendQuery,setFriendQuery]=useState('');const [emailMatch,setEmailMatch]=useState<{id:string;name:string;avatar:string|null}|null>(null);const [emailSearching,setEmailSearching]=useState(false);const [friendError,setFriendError]=useState('');const [acceptedFriendId,setAcceptedFriendId]=useState<string|null>(null);const [quickMenuOpen,setQuickMenuOpen]=useState(false);const [searchOpen,setSearchOpen]=useState(false);const [searchQuery,setSearchQuery]=useState('');const [searchScope,setSearchScope]=useState<'All'|'Stores'|'Groups'|'Contacts'|'History'>('All');
 const [searchResults,setSearchResults]=useState<Array<{id:string;label:string;detail:string;conversationId?:string}>>([]);const [currentUserId,setCurrentUserId]=useState(initialGeneralThread?.conversation.customer_id??'');const [items,setItems]=useState<Conversation[]>(initialGeneralThread?[initialGeneralThread.conversation]:[]),[unread,setUnread]=useState<Record<string,number>>({}),[storeCovers,setStoreCovers]=useState<Record<string,string>>({}),[loading,setLoading]=useState(!initialGeneralThread),[error,setError]=useState(''),[activeConversation,setActiveConversation]=useState<Conversation|null>(initialGeneralThread?.conversation??null),[messages,setMessages]=useState<Message[]>(initialGeneralThread?.messages??[]),[draft,setDraft]=useState(''),[sending,setSending]=useState(false),[lastMessages,setLastMessages]=useState<Record<string,Message>>({}),[drafts,setDrafts]=useState<Record<string,string>>({});
 const [pendingInquiry,setPendingInquiry]=useState(!!generalInquiry);
 const [inquiryBusy,setInquiryBusy]=useState(false);
 const inquiryLock=useRef(false),inquiryOperation=useRef<{key:string;id:string}|null>(null);
 const [inquiryProducts,setInquiryProducts]=useState<GeneralProduct[]>([]);
 const [inquiryProductError,setInquiryProductError]=useState(false);
 const instanceId=React.useId();
 const [inquiryDestination,setInquiryDestination]=useState<{marketId:string;product:GeneralProduct;action:InquiryAction;selection?:PreviewSelection}>();
 const [inquiryPanel,setInquiryPanel]=useState<GeneralChatOverlayDestination>();
 const [inquirySelections,setInquirySelections]=useState<Record<string,PreviewSelection>>({});
 const [inquiryNavigationReady,setInquiryNavigationReady]=useState(false);
 const inquiryFeedPager=useRef<(()=>void)|null>(null);
 const inquiryMarket=generalInquiry?.marketId??(activeConversation?.feature==='general'?messages.slice().reverse().map(m=>m.conversation_id===activeConversation.id?decodeGeneralInquiry(m.body):null).find(Boolean)?.market_id:undefined);
 const lastInquiry=activeConversation?.feature==='general'?messages.slice().reverse().map(m=>m.conversation_id===activeConversation.id?decodeGeneralInquiry(m.body):null).find(Boolean):undefined;
 const reviewProductId=generalInquiry?.product.id??lastInquiry?.product_id;
 const [shopCommunity,setShopCommunity]=useState<GeneralCommunity>();
 const [shopReviewable,setShopReviewable]=useState(false),[shopReviewOpen,setShopReviewOpen]=useState(false);
 useEffect(()=>{
  let alive=true;setShopCommunity(undefined);setShopReviewable(false);setShopReviewOpen(false);
  if(activeConversation?.feature!=='general'||!inquiryMarket||!reviewProductId)return;
  void readGeneralCommunity(inquiryMarket,reviewProductId).then(value=>{if(alive)setShopCommunity(value);}).catch(()=>{});
  void readGeneralReviewable(inquiryMarket,reviewProductId).then(rows=>{if(alive)setShopReviewable(rows.length>0);}).catch(()=>{});
  return()=>{alive=false;};
 },[activeConversation?.id,activeConversation?.feature,inquiryMarket,reviewProductId]);
 const [creator, setCreator] = useState<{ id: string; gender?: string | null; genderChoice?: GenderChoice | null; birthday?: string | null; signatureInk?: string | null }>();
 const [signContactMoment,setSignContactMoment]=useState(false);
 const [momentNotice,setMomentNotice]=useState('');
 const publishMomentLock=useRef(false);
 const isOwnProfile=!!currentUserId&&personPreview?.id===currentUserId;
 const [wishDirection,setWishDirection]=useState<GiftDirection>('received');
 const showingProfileWishes=panel==='personGiftActivity'||panel==='personWishlist';
 const waitingForConnectionSession=loading&&!currentUserId;
 const [connectionProfileLoading,setConnectionProfileLoading]=useState(!!connectionProfileId);
 const [connectionProfileAttempt,setConnectionProfileAttempt]=useState(0);
 const connectionActionInProgress=useRef(false);
 const profileMomentOwner=panel==='person'||panel==='personMoments'?personPreview?.id:undefined;
 const [wishRecognition,setWishRecognition]=useState<{owner:string;viewer:string;counts:WishRecognitionCounts|null}>();
 const currentWishCounts=wishRecognition?.owner===profileMomentOwner&&wishRecognition?.viewer===currentUserId?wishRecognition.counts:null;
 useEffect(()=>{
  if(!profileMomentOwner||!currentUserId)return;
  let active=true;
  let version=0;
  const refresh=async()=>{
   const request=++version;
   try{
    const counts=await readWishRecognition(profileMomentOwner);
    if(active&&request===version)setWishRecognition({owner:profileMomentOwner,viewer:currentUserId,counts});
   }catch{
    if(active&&request===version)setWishRecognition(undefined);
   }
  };
  void refresh();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
  return()=>{active=false;subscription.remove();};
 },[profileMomentOwner,currentUserId]);
 const [momentPreview,setMomentPreview]=useState<{owner:string;viewer:string;items:ContactMoment[];total:number|null;loading:boolean;failed:boolean}>();
 const [momentPreviewRevision,refreshMomentPreview]=useState(0);
 useEffect(()=>{
  if(!profileMomentOwner||!currentUserId)return;
  let active=true;
  void Promise.all([
   supabase.rpc('wantiss_contact_birthday',{p_person:profileMomentOwner}),
   supabase.rpc('wantiss_contact_gender_badge',{p_person:profileMomentOwner}).maybeSingle()
    .overrideTypes<{gender:string;gender_choice:GenderChoice|null},{merge:false}>(),
   profileMomentOwner===currentUserId
    ? supabase.from('profiles').select('profile_signature_ink').eq('id',profileMomentOwner).maybeSingle()
    : null,
  ]).then(([birthday,gender,profile])=>{
   if(active)setCreator({id:profileMomentOwner,gender:gender.data?.gender,genderChoice:gender.data?.gender_choice,birthday:typeof birthday.data==='string'?birthday.data:null,signatureInk:profile?.data?.profile_signature_ink});
  }).catch(()=>{if(active)setCreator(undefined);});
  return()=>{active=false;};
 },[profileMomentOwner,currentUserId]);
 const currentMomentPreview=momentPreview?.owner===profileMomentOwner&&momentPreview?.viewer===currentUserId?momentPreview:undefined;
 useEffect(()=>{
  if(!profileMomentOwner||!currentUserId)return;
  let active=true;
  setMomentPreview({owner:profileMomentOwner,viewer:currentUserId,items:[],total:null,loading:true,failed:false});
  void readContactMoments(profileMomentOwner,contactMomentPreviewLimit,undefined,true)
   .then(({items,total})=>{if(active)setMomentPreview({owner:profileMomentOwner,viewer:currentUserId,items,total,loading:false,failed:false});})
   .catch(()=>{if(active)setMomentPreview({owner:profileMomentOwner,viewer:currentUserId,items:[],total:null,loading:false,failed:true});});
  return()=>{active=false;};
 },[profileMomentOwner,currentUserId,momentPreviewRevision]);
 useEffect(()=>{
  if(!profileMomentOwner||!currentUserId)return;
  const subscription=AppState.addEventListener('change',state=>{
   if(state==='active')refreshMomentPreview(revision=>revision+1);
  });
  return()=>subscription.remove();
 },[profileMomentOwner,currentUserId]);


 const openPanel=async(next:'inbox'|'contacts'|'addFriend'|'friendRequests'|'person'|'settings'|'group'|'marketing')=>{setPanel(next);setQuickMenuOpen(false);setSearchOpen(false);setFriendError('');if(next==='contacts'||next==='addFriend'||next==='friendRequests'){const {data,error}=await supabase.from('user_friendships').select('id,requester_id,recipient_id,status').order('created_at',{ascending:false});if(error)setFriendError(error.message);else {setFriendships(data||[]);const ids=Array.from(new Set((data||[]).flatMap(f=>[f.requester_id,f.recipient_id])));if(ids.length){const {data:profiles}=await readMessageDisplayProfiles();setContactProfiles(Object.fromEntries((profiles||[]).map((p:any)=>[p.id,{full_name:p.full_name,avatar_url:p.avatar_url,wantiss_number:p.wantiss_number}])));}else setContactProfiles({});}}if(next==='addFriend'){const {data:suggestions}=await supabase.rpc('wantiss_suggest_message_friends');if(Array.isArray(suggestions))setSuggestedPeople(suggestions.map((p:any)=>({id:p.id,name:p.name||'Wantiss member',avatar:p.avatar||null,number:p.number||null})));}};
 useEffect(()=>{const email=friendQuery.trim().toLowerCase();if(panel!=='addFriend'||!email.includes('@')||!/^\S+@\S+\.\S+$/.test(email)){setEmailMatch(null);setEmailSearching(false);return;}let cancelled=false;setEmailMatch(null);setEmailSearching(true);const timer=setTimeout(()=>{void (async()=>{const {data,error}=await supabase.rpc('wantiss_find_friend_by_email',{p_email:email});if(!cancelled){setEmailMatch(!error&&data?.[0]?{id:data[0].id,name:data[0].full_name||'Wantiss member',avatar:data[0].avatar_url||null}:null);setEmailSearching(false);}})();},350);return()=>{cancelled=true;clearTimeout(timer);};},[friendQuery,panel]);
 const requestFriend=async(profileId?:string)=>{
  const {data:auth}=await supabase.auth.getUser();
  if(!auth.user){setFriendError('Sign in to send a friend request.');return;}
  const query=friendQuery.trim();
  let targetId:string|null=profileId||scannedFriendId;
  if(!targetId&&!query){setFriendError('Enter a Wantiss ID, phone number, or email address.');return;}
  if(!targetId){
   const isEmail=query.includes('@');
   const normalized=isEmail?query.toLowerCase():query.replace(/[\s()-]/g,'');
   const {data:people,error:lookupError}=isEmail
    ?await supabase.rpc('wantiss_find_friend_by_email',{p_email:normalized})
    :await supabase.rpc('wantiss_find_friend_by_identifier',{p_identifier:normalized});
   if(lookupError){setFriendError('Unable to look up this account. Please try again.');return;}
   if(!people?.[0]){setFriendError('No matching user found.');return;}
   targetId=people[0].id;
  }
  if(targetId===auth.user.id){setFriendError('You cannot add yourself.');return;}
  const {data:existing,error:existingError}=await supabase.from('user_friendships')
   .select('id,requester_id,recipient_id,status')
   .or(`and(requester_id.eq.${auth.user.id},recipient_id.eq.${targetId}),and(requester_id.eq.${targetId},recipient_id.eq.${auth.user.id})`)
   .in('status',['pending','accepted']).limit(1).maybeSingle();
  if(existingError){setFriendError(existingError.message);return;}
  if(existing){
   if(profileId)setPersonPreview(p=>p?.id===targetId?{...p,status:existing.status,requestId:existing.id,isRequester:existing.requester_id===auth.user.id}:p);
   setFriendError(existing.status==='accepted'?'You are already friends.':existing.requester_id===auth.user.id?'Friend request already sent.':'This person has already sent you a friend request.');
   return;
  }
  const {data:created,error}=await supabase.from('user_friendships')
   .insert({requester_id:auth.user.id,recipient_id:targetId,status:'pending'}).select('id').single();
  if(error){setFriendError(error.message);return;}
  setPersonPreview(p=>p?.id===targetId?{...p,status:'pending',requestId:created?.id||null,isRequester:true}:p);
  if(!profileId)await openPanel('addFriend');
  setFriendError('Friend request sent.');
 };
 const openScanner=async()=>{setFriendError('');scanLock.current=false;if(cameraPermission?.granted){setScannerOpen(true);return;}if(cameraPermission?.canAskAgain===false){setFriendError('Camera access was denied. Enable it in your device settings to scan a QR code.');return;}try{const permission=await requestCameraPermission();if(permission.granted){setScannerOpen(true);}else{setFriendError('Camera permission was not granted. You can allow it when prompted or use a QR photo.');}}catch{setFriendError('Unable to request camera permission on this device.');}};
 const onQrScanned=async({data}:{data:string})=>{if(scanLock.current)return;const value=typeof data==='string'?data.trim():'';if(!value){setFriendError('This QR code has no readable Wantiss ID.');return;}scanLock.current=true;setFriendError('Reading Wantiss QR…');try{const tokenMatch=value.match(/^wantiss:\/\/qr\?token=([A-Za-z0-9_-]{32,256})$/i);if(tokenMatch){const {data:identity,error}=await supabase.rpc('resolve_qr_identity',{p_token:tokenMatch[1]});if(error)throw error;if(!identity?.valid)throw new Error('This Wantiss QR is invalid or no longer active.');if(identity.destination!=='buyer-profile'||!identity.owner_user_id)throw new Error('Scan a personal Wantiss ID QR code to add a friend.');setScannedFriendId(identity.owner_user_id);setFriendQuery(identity.wantiss_number||identity.display_name||'Wantiss member');const {data:existing}=await supabase.from('user_friendships').select('id,requester_id,recipient_id,status').or(`and(requester_id.eq.${currentUserId},recipient_id.eq.${identity.owner_user_id}),and(requester_id.eq.${identity.owner_user_id},recipient_id.eq.${currentUserId})`).in('status',['pending','accepted']).limit(1).maybeSingle();setPersonPreview({id:identity.owner_user_id,name:identity.display_name||'Wantiss member',avatar:identity.avatar_url||null,number:identity.wantiss_number||null,bio:identity.bio||null,membershipTier:identity.membership_tier||null,status:existing?.status||'none',requestId:existing?.id||null,isRequester:existing?.requester_id===currentUserId});setFriendError('');setScannerOpen(false);setPanel('person');void loadPersonExtras(identity.owner_user_id);return;}let parsed=value;try{const json=JSON.parse(value);parsed=String(json.wantiss_number||json.wantissId||json.wantiss_id||json.user_id||json.id||value);}catch{}const match=parsed.match(/(?:wantiss:\/\/user\/|wantiss:\/\/profile\/|wantiss\.app\/u\/|wantiss\.app\/profile\/)([A-Za-z0-9_+%-]+)/i);let resolved=match?match[1]:parsed;try{resolved=decodeURIComponent(resolved);}catch{}setScannedFriendId(null);setFriendQuery(resolved);setFriendError('QR code scanned. Review the ID and send your friend request.');setScannerOpen(false);}catch(e){setFriendError(e instanceof Error?e.message:'Could not verify this Wantiss QR code.');}finally{scanLock.current=false;}};
 const scanFromPhotos=async()=>{setScanBusy(true);try{const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:false,quality:1});if(!result.canceled&&result.assets[0]?.uri){const found=await scanFromURLAsync(result.assets[0].uri,['qr']);if(found?.length&&typeof found[0]?.data==='string')await onQrScanned({data:found[0].data});else setFriendError('No QR code detected in this image. Try a clearer picture.');}}catch(e){setFriendError(e instanceof Error?e.message:'Unable to read the selected QR image.');}finally{setScanBusy(false);}};
 const deletePendingRequest=async(id:string)=>{const {data,error}=await supabase.from('user_friendships').delete().eq('id',id).eq('requester_id',currentUserId).eq('status','pending').select('id').maybeSingle();if(error){setFriendError(error.message);return;}if(!data){setFriendError('This request is no longer pending.');await openPanel('addFriend');return;}setFriendships(prev=>prev.filter(f=>f.id!==id));setFriendError('Friend request deleted.');setPersonPreview(prev=>prev?.requestId===id?{...prev,status:'none',requestId:null,isRequester:false}:prev);};
 const loadPersonExtras=useCallback(async(id:string)=>{
  const [follow,privacy,followers,following]=await Promise.all([
   supabase.from('wantiss_follows').select('follower_id').eq('follower_id',currentUserId).eq('followed_id',id).maybeSingle(),
   supabase.from('wantiss_contact_visibility').select('hide_my_moments,hide_their_moments').eq('owner_id',currentUserId).eq('contact_id',id).maybeSingle(),
   supabase.from('wantiss_follows').select('follower_id',{count:'exact',head:true}).eq('followed_id',id),
   supabase.from('wantiss_follows').select('followed_id',{count:'exact',head:true}).eq('follower_id',id),
  ]);
  if(!follow.error)setIsFollowing(!!follow.data);
  setFollowCounts({followers:followers.error?null:followers.count,following:following.error?null:following.count});
  if(!privacy.error)setContactPrivacy({hide_my_moments:!!privacy.data?.hide_my_moments,hide_their_moments:!!privacy.data?.hide_their_moments});
 },[currentUserId]);
 useEffect(()=>{
  if(!connectionProfileId)return;
  if(!currentUserId){if(!waitingForConnectionSession)setConnectionProfileLoading(false);return;}
  let active=true;
  setConnectionProfileLoading(true);
  setPersonPreview(null);
  setFriendError('');
  void (async()=>{
   try{
    if (connectionProfileId === currentUserId) {
     const {data:auth,error:authError}=await supabase.auth.getUser();
     if (authError||auth.user?.id!==connectionProfileId) return;
     const {data:profile,error}=await supabase.from('profiles')
      .select('id,profile_nickname,full_name,avatar_url,wantiss_number,profile_bio,membership_tier')
      .eq('id',connectionProfileId).maybeSingle();
     if(!active||error||!profile)return;
     setPersonPreview({
      id:profile.id,name:profile.profile_nickname?.trim()||profile.full_name?.trim()||'Wantiss member',
      avatar:profile.avatar_url,number:profile.wantiss_number,bio:profile.profile_bio,
      status:'none',membershipTier:profile.membership_tier,isRequester:false,
     });
     await loadPersonExtras(profile.id);
     return;
    }
    const [result,relation]=await Promise.all([
     readConnections('person',0,connectionProfileId),
     readConnectionRelationship(currentUserId,connectionProfileId),
    ]);
    if(!active||relation.blocked)return;
    const person=result.people.find(item=>item.id===connectionProfileId);
    if(!person)return;
    const name=person.name?.trim()||person.wantiss_number?.trim()||'Wantiss member';
    setPersonPreview({id:person.id,name,avatar:person.avatar_url,number:person.wantiss_number,bio:person.bio,
     status:relation.friendship==='friends'?'accepted':relation.friendship==='none'?'none':'pending',
     membershipTier:person.membership_tier,isRequester:relation.friendship==='sent'});
    setContactProfiles(prev=>({...prev,[person.id]:{full_name:name,avatar_url:person.avatar_url,wantiss_number:person.wantiss_number}}));
    setIsFollowing(relation.following);
    await loadPersonExtras(person.id);
   }catch{
    if(active)setFriendError('Could not update connections.');
   }finally{
    if(active)setConnectionProfileLoading(false);
   }
  })();
  return()=>{active=false;};
 },[connectionProfileId,currentUserId,loadPersonExtras,connectionProfileAttempt,waitingForConnectionSession]);
 const actOnConnection=async(action:ConnectionAction)=>{
  if(!personPreview||profileBusy||connectionProfileLoading||connectionActionInProgress.current)return;
  const id=personPreview.id;
  connectionActionInProgress.current=true;
  setProfileBusy(true);setFriendError('');
  try{
   await changeConnection(id,action);
   const relation=await readConnectionRelationship(currentUserId,id);
   if(relation.blocked){setPersonPreview(null);return;}
   setPersonPreview(prev=>prev?.id===id?{...prev,
    status:relation.friendship==='friends'?'accepted':relation.friendship==='none'?'none':'pending',
    isRequester:relation.friendship==='sent'}:prev);
   setIsFollowing(relation.following);
   await loadPersonExtras(id);
  }catch(failure){
   setFriendError(failure instanceof ConnectionsBackendPending?'This action needs a server update.':'Could not update connections.');
  }finally{
   connectionActionInProgress.current=false;setProfileBusy(false);
  }
 };
 const toggleFollow=()=>actOnConnection(isFollowing?'unfollow':'follow');
 const changeContactPrivacy=async(key:'hide_my_moments'|'hide_their_moments')=>{if(!personPreview||profileBusy)return;setProfileBusy(true);const next={...contactPrivacy,[key]:!contactPrivacy[key]};const {error}=await supabase.from('wantiss_contact_visibility').upsert({owner_id:currentUserId,contact_id:personPreview.id,...next,updated_at:new Date().toISOString()},{onConflict:'owner_id,contact_id'});setProfileBusy(false);if(error){setFriendError(error.message);return;}setContactPrivacy(next);refreshMomentPreview(revision=>revision+1);void loadPersonExtras(personPreview.id);};
 const chooseMomentPhoto=async()=>{
  try {
   const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],allowsEditing:false,quality:0.8,videoMaxDuration:45});
   const asset=result.canceled?undefined:result.assets[0];
   if(!asset)return;
   const video=asset.type==='video'||asset.mimeType?.startsWith('video/')===true;
   if(video){
    const durationMs=momentVideoDuration(asset.duration);
    if(!durationMs)throw new Error(t('Choose a video that is 45 seconds or shorter.'));
    const mimeType=asset.mimeType??'video/mp4';
    if(mimeType!=='video/mp4'&&mimeType!=='video/quicktime')throw new Error(t('Choose an MP4 or QuickTime video.'));
    if(asset.fileSize&&asset.fileSize>50*1024*1024)throw new Error(t('Choose a video smaller than 50 MB.'));
    setMomentPhoto({uri:asset.uri,mimeType,durationMs});
   }else{
    if(asset.fileSize&&asset.fileSize>10*1024*1024)throw new Error(t('Choose a photo smaller than 10 MB.'));
    setMomentPhoto({uri:asset.uri,mimeType:asset.mimeType==='image/png'?'image/png':asset.mimeType==='image/webp'?'image/webp':'image/jpeg'});
   }
   setMomentNotice('');
  } catch(reason) {
   setMomentNotice(reason instanceof Error?reason.message:'Unable to choose a photo.');
  }
 };
 const publishMoment=async()=>{
  const body=momentDraft.trim();
  if(!isOwnProfile||(!body&&!momentPhoto)||publishMomentLock.current)return;
  publishMomentLock.current=true;
  setProfileBusy(true);
  setMomentNotice('');
  let uploadedPath:string|undefined;
  try {
   const {data:auth,error:authError}=await supabase.auth.getUser();
   if(authError||auth.user?.id!==currentUserId)throw new Error('Sign in again to publish a Moment.');
   if(momentPhoto){
    const bytes=Platform.OS==='web'?await (await fetch(momentPhoto.uri)).arrayBuffer():await new ExpoFile(momentPhoto.uri).arrayBuffer();
    const maxBytes=(momentPhoto.durationMs?50:10)*1024*1024;
    if(!bytes.byteLength||bytes.byteLength>maxBytes)throw new Error(t(momentPhoto.durationMs?'Choose a video smaller than 50 MB.':'Choose a photo smaller than 10 MB.'));
    const extension=momentPhoto.mimeType==='video/quicktime'?'mov':momentPhoto.mimeType.split('/')[1]?.replace('jpeg','jpg')||'jpg';
    const path=currentUserId+'/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+extension;
    const {error}=await supabase.storage.from('wantiss-moments').upload(path,bytes,{contentType:momentPhoto.mimeType,upsert:false});
    if(error)throw error;
    uploadedPath=path;
   }
   const {error,status}=await supabase.from('wantiss_moments').insert({
    user_id:currentUserId,body,media_path:uploadedPath??null,
    ...(momentPhoto?.durationMs?{media_type:'video',duration_ms:momentPhoto.durationMs}:{}),
    ...(signContactMoment&&creator?.id===currentUserId&&creator.signatureInk?{include_creator_signature:true}:{}),
   });
   if(error){
    // A network timeout can leave a committed post. Keep its photo unless the write was rejected.
    if(uploadedPath&&status>=400&&status<500)void supabase.storage.from('wantiss-moments').remove([uploadedPath]);
    throw error;
   }
   setMomentDraft('');
   setMomentPhoto(null);
   setSignContactMoment(false);
   setMomentNotice('Moment published.');
   refreshMomentPreview(revision=>revision+1);
  } catch(reason) {
   setMomentNotice(reason instanceof Error?reason.message:'Unable to publish Moment.');
  } finally {
   publishMomentLock.current=false;
   setProfileBusy(false);
  }
 };
 const messageFriend=async(id:string)=>{if(!currentUserId)return;const {data:relations,error:relationError}=await supabase.from('user_friendships').select('id').eq('status','accepted').or(`and(requester_id.eq.${currentUserId},recipient_id.eq.${id}),and(requester_id.eq.${id},recipient_id.eq.${currentUserId})`).limit(1);if(relationError||!relations?.length){setFriendError('You must be friends before messaging.');return;}const {data:existing,error:existingError}=await supabase.from('conversations').select('id,title,participant_ids,updated_at,feature,ref_id,business_id,customer_id').eq('feature','friends').contains('participant_ids',[currentUserId,id]).limit(1).maybeSingle();if(existingError){setFriendError(existingError.message);return;}let conversation=existing as Conversation|null;if(!conversation){const {data:created,error}=await supabase.from('conversations').insert({participant_ids:[currentUserId,id],customer_id:currentUserId,feature:'friends',status:'active',title:friendDisplayName(id)}).select('id,title,participant_ids,updated_at,feature,ref_id,business_id,customer_id').single();if(error){setFriendError(error.message);return;}conversation=created as Conversation;}setPanel('inbox');await openConversation(conversation);};
 const friendDisplayName=(id:string)=>{const p=contactProfiles[id];return p?.full_name?.trim()||p?.wantiss_number?.trim()||'Wantiss member';};
 const conversationDisplayName=(c:Conversation)=>{if(c.feature!=='friends')return c.title||'Wantiss conversation';const peer=c.participant_ids?.find(id=>id!==currentUserId);return peer?friendDisplayName(peer):(c.title||'Wantiss conversation');};
 const viewContact=async(id:string,status:string,shared?:{name:string;avatar?:string})=>{
  const p=contactProfiles[id];
  let friendship=friendships.find(f=>f.requester_id===id||f.recipient_id===id);
  if(status==='contact'&&currentUserId&&!friendship){
   const {data}=await supabase.from('user_friendships').select('id,requester_id,recipient_id,status')
    .or(`and(requester_id.eq.${currentUserId},recipient_id.eq.${id}),and(requester_id.eq.${id},recipient_id.eq.${currentUserId})`)
    .in('status',['pending','accepted']).limit(1).maybeSingle();
   if(data)friendship=data;
  }
  setScannedFriendId(null);
  setPersonPreview({id,name:p?.full_name?.trim()||p?.wantiss_number?.trim()||shared?.name?.trim()||'Wantiss member',
   avatar:p?.avatar_url||shared?.avatar||null,number:p?.wantiss_number||null,bio:null,
   status:friendship?.status||(status==='contact'?'none':status),
   requestId:friendship?.id||null,isRequester:friendship?.requester_id===currentUserId});
  setPanel('person');setFriendError('');void loadPersonExtras(id);
 };
 const respondFriend=async(id:string,status:'accepted'|'declined')=>{const friend=friendships.find(f=>f.id===id);const {data,error}=await supabase.from('user_friendships').update({status}).eq('id',id).eq('recipient_id',currentUserId).eq('status','pending').select('id').maybeSingle();if(error){setFriendError(error.message);return;}if(!data){setFriendError('This request is no longer pending.');return;}await openPanel('contacts');if(status==='accepted'){const peer=friend?.requester_id===currentUserId?friend?.recipient_id:friend?.requester_id;if(peer)setAcceptedFriendId(peer);Alert.alert(msg('Friend request accepted'),msg('You are now connected. You can message each other on Wantiss.'),[{text:msg('Not now'),style:'cancel'},{text:msg('Message'),onPress:()=>{if(peer)void messageFriend(peer);}}]);}};

 useEffect(()=>{let cancelled=false;const run=async()=>{const q=searchQuery.trim();if(!searchOpen||!q||!currentUserId){setSearchResults([]);return;}const results:Array<{id:string;label:string;detail:string;conversationId?:string}>=[];if(searchScope==='Contacts'||searchScope==='All'){const {data:relations}=await supabase.from('user_friendships').select('requester_id,recipient_id').eq('status','accepted').or(`requester_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`);const ids=(relations||[]).map(f=>f.requester_id===currentUserId?f.recipient_id:f.requester_id);if(ids.length){const {data:profiles}=await supabase.from('profiles').select('id,full_name,wantiss_number').in('id',ids).or(`full_name.ilike.%${q.replace(/[%_,.()]/g,'')}%,wantiss_number.ilike.%${q.replace(/[%_,.()]/g,'')}%`).limit(30);(profiles||[]).forEach(p=>results.push({id:p.id,label:p.full_name||p.wantiss_number||'Contact',detail:'Contact'}));}}if(searchScope==='History'||searchScope==='All'){const ids=items.map(c=>c.id);if(ids.length){const {data:found}=await supabase.from('messages').select('id,conversation_id,body').in('conversation_id',ids).ilike('body',`%${q.replace(/[%_]/g,'')}%`).order('created_at',{ascending:false}).limit(50);(found||[]).forEach(m=>results.push({id:m.id,label:generalInquiryPreview(m.body),detail:'Message history',conversationId:m.conversation_id}));}}if(!cancelled)setSearchResults(results);};void run();return()=>{cancelled=true;};},[searchOpen,searchQuery,searchScope,currentUserId,items]);
 const activeRef=useRef<Conversation|null>(initialGeneralThread?.conversation??null);
 useEffect(()=>{activeRef.current=activeConversation;},[activeConversation]);
 const loadInFlight=useRef<Promise<void>|null>(null);
 const loadAgain=useRef(false);
 const hasLoaded=useRef(!!initialGeneralThread);
 const loadRef=useRef<()=>Promise<void>>(async()=>{});
 const profileCache=useRef<Record<string,{full_name:string|null;avatar_url:string|null;wantiss_number:string|null}>>({});
 const profilesTried=useRef<Set<string>>(new Set());
 const coverCache=useRef<Record<string,string>>({});
 const messageCache=useRef<Record<string,Message[]>>(initialGeneralThread?{[initialGeneralThread.conversation.id]:initialGeneralThread.messages}:{});
 const draftHydrated=useRef(!initialGeneralThread);
 const draftBeforeHydration=useRef<string|undefined>(undefined);
 useEffect(()=>{
  if(!initialGeneralThread)return;let alive=true;const id=initialGeneralThread.conversation.id;
  const key='wantiss.message-drafts.'+initialGeneralThread.conversation.customer_id;
  void AsyncStorage.getItem(key).then(raw=>{
   if(!alive)return;
   const saved:Record<string,string>=raw?JSON.parse(raw):{};
   const edited=draftBeforeHydration.current;
   if(edited!==undefined){if(edited.trim())saved[id]=edited;else delete saved[id];void AsyncStorage.setItem(key,JSON.stringify(saved));}
   else setDraft(saved[id]||'');
   draftHydrated.current=true;setDrafts(saved);
  }).catch(()=>{});
  return()=>{alive=false;};
 },[initialGeneralThread]);
 const same=(x:unknown,y:unknown)=>JSON.stringify(x)===JSON.stringify(y);
 const load=useCallback((): Promise<void>=>{
  if(initialGeneralThread)return Promise.resolve();
  if(loadInFlight.current){loadAgain.current=true;return loadInFlight.current;}
  const run=async()=>{
   const {data:{session}}=await supabase.auth.getSession();
   const uid=session?.user?.id;
   if(!uid){setLoading(false);return;}
   setCurrentUserId(prev=>prev===uid?prev:uid);
   if(!hasLoaded.current){try{const saved=await AsyncStorage.getItem('wantiss.message-drafts.'+uid);setDrafts(saved?JSON.parse(saved):{});}catch{setDrafts({});}}
   if(connectionProfileId){hasLoaded.current=true;setLoading(false);return;}
   const query=supabase.from('conversations').select('id,title,participant_ids,updated_at,feature,ref_id,business_id,customer_id').contains('participant_ids',[uid]);
   const {data,error:queryError}=await (threadOnly&&initialConversationId?query.eq('id',initialConversationId):query.order('updated_at',{ascending:false}));
   if(queryError){if(!hasLoaded.current)setError(queryError.message);setLoading(false);return;}
   const rows=((data||[]) as Conversation[]).filter(c=>!c.business_id||c.customer_id===uid);
   if(threadOnly){
    hasLoaded.current=true;setItems(rows);setError(rows.length?'':'This conversation is unavailable.');setLoading(false);return;
   }
   const friendIds=Array.from(new Set(rows.filter(c=>c.feature==='friends').flatMap(c=>c.participant_ids||[]).filter(id=>id!==uid)));
   const storeIds=Array.from(new Set(rows.filter(c=>c.feature==='goodies'&&c.ref_id).map(c=>c.ref_id as string)));
   const needProfiles=friendIds.some(id=>!profileCache.current[id]&&!profilesTried.current.has(id));
   const needCovers=storeIds.some(id=>!(id in coverCache.current));
   // Everything the list needs is fetched together, then applied in one pass so the inbox never half-renders.
   const [profilesRes,storesRes,latestRes,unreadCounts]=await Promise.all([
    needProfiles?readMessageDisplayProfiles():Promise.resolve(null),
    needCovers?supabase.from('goodies_store_schedules').select('store_id,cover_url,thumbnail_url,logo_url').in('store_id',storeIds):Promise.resolve(null),
    rows.length?supabase.from('messages').select('id,conversation_id,sender_id,body,created_at').in('conversation_id',rows.map(x=>x.id)).order('created_at',{ascending:false}).limit(1000):Promise.resolve(null),
    rows.length?loadMessageUnreadCounts(uid).catch(()=>null):Promise.resolve(new Map<string,number>())
   ]);
   if(profilesRes){if(profilesRes.error)console.warn('Friend profiles could not load:',profilesRes.error.message);else{(profilesRes.data||[]).forEach((p:any)=>{profileCache.current[p.id]={full_name:p.full_name,avatar_url:p.avatar_url,wantiss_number:p.wantiss_number};});friendIds.forEach(id=>profilesTried.current.add(id));}}
   if(storesRes){if(storesRes.error)console.warn('Store cover photos could not load:',storesRes.error.message);else{storeIds.forEach(id=>{coverCache.current[id]='';});(storesRes.data||[]).forEach((s:any)=>{const uri=s.thumbnail_url||s.logo_url||s.cover_url;if(uri)coverCache.current[s.store_id]=uri;});}}
   const covers:Record<string,string>={};storeIds.forEach(id=>{if(coverCache.current[id])covers[id]=coverCache.current[id];});
   const latest=((latestRes?.data||[]) as Message[]);
   const previews:Record<string,Message>={};latest.forEach(m=>{if(!previews[m.conversation_id])previews[m.conversation_id]=m;});
   hasLoaded.current=true;
   setItems(prev=>same(prev,rows)?prev:rows);
   setContactProfiles(prev=>{const next={...prev,...profileCache.current};return same(prev,next)?prev:next;});
   setStoreCovers(prev=>same(prev,covers)?prev:covers);
   setLastMessages(prev=>same(prev,previews)?prev:previews);
   if(unreadCounts){
    const counts:Record<string,number>={};
    for(const row of rows){
     const count=unreadCounts.get(row.id);
     if(count!==undefined)counts[row.id]=count;
    }
    setUnread(prev=>same(prev,counts)?prev:counts);
   }
   setError('');setLoading(false);
  };
  const promise=run().catch(e=>{console.warn('Messages could not load:',e);setLoading(false);}).finally(()=>{loadInFlight.current=null;if(loadAgain.current){loadAgain.current=false;void loadRef.current();}});
  loadInFlight.current=promise;return promise;
 },[connectionProfileId,threadOnly,initialConversationId,initialGeneralThread]);
 loadRef.current=load;
 const confirmedHidden=useRef<{owner:string;ids:Set<string>}>({owner:currentUserId,ids:new Set()});
 if(confirmedHidden.current.owner!==currentUserId)confirmedHidden.current={owner:currentUserId,ids:new Set()};
 const applyMessages=(id:string,next:Message[])=>{next=next.filter(m=>!confirmedHidden.current.ids.has(m.id));messageCache.current[id]=next;if(activeRef.current?.id!==id)return;setMessages(prev=>sameMessageRows(prev,next)?prev:next);};
 const messageRefreshInFlight=useRef(new Set<string>());
 const canReadGeneralThread=useRef(false);
 canReadGeneralThread.current=generalInquiry?.active!==false&&!inquiryDestination;
 const refreshMessages=async(id:string)=>{
  if(messageRefreshInFlight.current.has(id))return;messageRefreshInFlight.current.add(id);
  try{
  const {data,error:refreshError}=await withShopRequestDeadline(signal=>supabase.rpc('wantiss_secure_messages_v2',{p_conversation_id:id}).abortSignal(signal));
  if(refreshError||!data){if(activeRef.current?.id===id&&activeRef.current.feature==='general')setError('Could not refresh messages.');return;}
  const rows=data as Message[];applyMessages(id,rows);if(activeRef.current?.id===id)setError('');
  const conversation=activeRef.current;
  if(conversation?.id===id&&canReadGeneralThread.current&&AppState.currentState==='active'&&chatNearEnd.current){
   const viewer=currentUserId||(await supabase.auth.getSession()).data.session?.user.id;
   if(viewer&&activeRef.current?.id===id&&canReadGeneralThread.current&&AppState.currentState==='active'&&chatNearEnd.current){
    if(conversation.feature==='group'){
     const latest=rows.at(-1)?.created_at;
     if(latest&&rows.some(m=>m.sender_id!==viewer)){
      const {data:state,error:stateError}=await supabase.from('message_participant_state').select('last_read_at').eq('conversation_id',id).eq('user_id',viewer).maybeSingle();
      if(!stateError&&(!state?.last_read_at||Date.parse(state.last_read_at)<Date.parse(latest))&&activeRef.current?.id===id&&chatNearEnd.current&&AppState.currentState==='active'){
       const {error:readError}=await supabase.from('message_participant_state').upsert({conversation_id:id,user_id:viewer,last_read_at:latest},{onConflict:'conversation_id,user_id'});
       if(!readError){notifyInboxReadChanged(viewer);if(!threadOnly)void loadRef.current();}
      }
     }
    }else if(rows.some(m=>m.sender_id!==viewer&&!m.read_at)){
     const {error:readError}=await withShopRequestDeadline(signal=>conversation.business_id
      ?supabase.rpc('mark_conversation_read',{p_conv:id}).abortSignal(signal)
      :supabase.rpc('wantiss_mark_messages_read',{p_conversation_id:id}).abortSignal(signal));
     if(!readError){notifyInboxReadChanged(viewer);if(!threadOnly)void loadRef.current();}
    }
   }
  }
  }catch{if(activeRef.current?.id===id&&activeRef.current.feature==='general')setError('Could not refresh messages.');}
  finally{messageRefreshInFlight.current.delete(id);}
 };
 const [peerStatuses,setPeerStatuses]=useState<Record<string,{show_last_seen:boolean;show_read_receipts?:boolean;last_active_at:string|null}>>({});
 const [presenceTick,setPresenceTick]=useState(0);
 const [shopPresence,setShopPresence]=useState<{id:string;lastActive:string|null}|null>(initialGeneralThread?{id:initialGeneralThread.conversation.id,lastActive:initialGeneralThread.shop_last_active_at}:null);
 const shopPresenceClock=useRef(initialGeneralThread?Date.parse(initialGeneralThread.server_now)-Date.now():0);
 const shopThreadId=activeConversation?.feature==='general'?activeConversation.id:undefined;
 const shopStatus=shopPresence?.id===shopThreadId?(shopPresenceStatus(shopPresence?.lastActive,Date.now()+shopPresenceClock.current)??{online:false,label:'Last seen —'}):null;
 useEffect(()=>{
  if(!shopThreadId||!currentUserId||generalInquiry?.active===false||inquiryDestination)return;
  const controller=new AbortController();let busy=false;
  const refresh=async()=>{
   if(busy||controller.signal.aborted||AppState.currentState!=='active')return;busy=true;
   try{const lastActive=await readGeneralShopPresence(shopThreadId,controller.signal);if(!controller.signal.aborted)setShopPresence({id:shopThreadId,lastActive});}catch{/* Expire the last known heartbeat naturally. */}finally{busy=false;}
  };
  void refresh();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
  const interval=setInterval(()=>void refresh(),15_000);
  return()=>{controller.abort();subscription.remove();clearInterval(interval);};
 },[shopThreadId,currentUserId,generalInquiry?.active,inquiryDestination,initialGeneralThread]);
 useEffect(()=>{const interval=setInterval(()=>setPresenceTick(t=>t+1),15000);return()=>clearInterval(interval);},[]);
 const peerKey=connectionProfileId?connectionProfileId:items.filter(c=>c.feature==='friends').flatMap(c=>c.participant_ids||[]).filter(id=>id!==currentUserId).sort().join(',');
 const inChat=!!activeConversation;
 useEffect(()=>{if(!currentUserId||!peerKey||inChat)return;const peers=Array.from(new Set(peerKey.split(',').filter(Boolean)));let active=true;void Promise.all(peers.map(async id=>{const {data}=await supabase.rpc('wantiss_message_peer_privacy',{p_user_id:id});return [id,data?.[0]] as const;})).then(entries=>{if(!active)return;const next=Object.fromEntries(entries.filter(([,v])=>!!v)) as Record<string,{show_last_seen:boolean;show_read_receipts?:boolean;last_active_at:string|null}>;setPeerStatuses(prev=>same(prev,next)?prev:next);});return()=>{active=false};},[peerKey,currentUserId,presenceTick,inChat]);
 const isPeerOnline=(privacy:{show_last_seen:boolean;last_active_at:string|null}|null|undefined)=>{const age=privacy?.last_active_at?Date.now()-new Date(privacy.last_active_at).getTime():NaN;return !!privacy?.show_last_seen&&age>=0&&age<90000;};
 const [peerPrivacy,setPeerPrivacy]=useState<{show_last_seen:boolean;show_read_receipts:boolean;last_active_at:string|null}|null>(null);
 useEffect(()=>{if(!activeConversation||activeConversation.feature!=='friends'||!currentUserId)return;const peer=activeConversation.participant_ids?.find(id=>id!==currentUserId);if(!peer)return;let active=true;const refresh=async()=>{const {data}=await supabase.rpc('wantiss_message_peer_privacy',{p_user_id:peer});if(active)setPeerPrivacy(prev=>{const next=data?.[0]||null;return same(prev,next)?prev:next;});};void refresh();const interval=setInterval(()=>{void refresh();},15000);return()=>{active=false;clearInterval(interval);};},[activeConversation?.id,currentUserId]);
 const [peerTyping,setPeerTyping]=useState(false);
 const typingChannel=useRef<ReturnType<typeof supabase.channel>|null>(null);
 const lastTypingSent=useRef(0);
 useEffect(()=>{setPeerTyping(false);if(!activeConversation||activeConversation.feature!=='friends'||!currentUserId)return;let timer:ReturnType<typeof setTimeout>|undefined;const channel=supabase.channel('typing-'+activeConversation.id,{config:{broadcast:{self:false}}});channel.on('broadcast',{event:'typing'},({payload})=>{if(payload?.userId===currentUserId)return;setPeerTyping(!!payload?.typing);if(timer)clearTimeout(timer);if(payload?.typing)timer=setTimeout(()=>setPeerTyping(false),4000);}).subscribe();typingChannel.current=channel;return()=>{if(timer)clearTimeout(timer);typingChannel.current=null;void supabase.removeChannel(channel);setPeerTyping(false);};},[activeConversation?.id,activeConversation?.feature,currentUserId]);
 const sendTyping=(typing:boolean)=>{const channel=typingChannel.current;if(!channel)return;if(typing){const now=Date.now();if(now-lastTypingSent.current<2000)return;lastTypingSent.current=now;}else lastTypingSent.current=0;void channel.send({type:'broadcast',event:'typing',payload:{userId:currentUserId,typing}});};
 useEffect(()=>{if(!currentUserId)return;void supabase.rpc('wantiss_message_heartbeat');const interval=setInterval(()=>{void supabase.rpc('wantiss_message_heartbeat');},60000);return()=>clearInterval(interval);},[currentUserId]);

 const openConversation=async(c:Conversation)=>{
  activeRef.current=c;setActiveConversation(c);setMessages(messageCache.current[c.id]||[]);setDraft(drafts[c.id]||'');{const pid=c.feature==='friends'?c.participant_ids?.find(id=>id!==currentUserId):undefined;const known=pid?peerStatuses[pid]:undefined;setPeerPrivacy(known?{show_last_seen:!!known.show_last_seen,show_read_receipts:known.show_read_receipts!==false,last_active_at:known.last_active_at}:null);}void supabase.rpc('wantiss_message_heartbeat');const peerId=c.feature==='friends'?c.participant_ids?.find(id=>id!==currentUserId):null;if(peerId){void (async()=>{const {data}=await supabase.rpc('wantiss_message_peer_privacy',{p_user_id:peerId});if(data?.[0]&&activeRef.current?.id===c.id)setPeerPrivacy(data[0]);})();}
  const viewerId=currentUserId||(await supabase.auth.getUser()).data.user?.id;if(!viewerId)return;
  const {data,error:queryError}=await supabase.rpc('wantiss_secure_messages_v2',{p_conversation_id:c.id});
  if(queryError){setError(queryError.message);return;}
  const rows=(data||[]) as Message[];applyMessages(c.id,rows);if(activeRef.current?.id!==c.id)return;setError('');
  if(c.feature==='group'){void refreshMessages(c.id);return;}
  const unreadIds=rows.filter(m=>m.sender_id!==viewerId&&!m.read_at).map(m=>m.id);
  if(unreadIds.length){
   const readAt=new Date().toISOString();
   if(c.business_id||c.feature==='goodies'||c.feature==='general'){
    const {error:readError}=await supabase.rpc('mark_conversation_read',{p_conv:c.id});
    if(readError){setError(readError.message);return;}
   }else{
    const {error:readError}=await supabase.rpc('wantiss_mark_messages_read',{p_conversation_id:c.id});
    if(readError){setError(readError.message);return;}
   }
   notifyInboxReadChanged(viewerId);
   if(activeRef.current?.id!==c.id)return;
   setMessages(prev=>prev.map(m=>unreadIds.includes(m.id)?{...m,read_at:readAt}:m));void load();
  }
 };
 const openedFriendFromNotification=useRef<string|null>(null);
 useEffect(()=>{if(!initialFriendId||!currentUserId||openedFriendFromNotification.current===initialFriendId)return;openedFriendFromNotification.current=initialFriendId;void (async()=>{const {data:profiles,error:profileError}=await readMessageDisplayProfiles();if(profileError){setFriendError(profileError.message);return;}const p=(profiles||[]).find((x:any)=>x.id===initialFriendId);if(!p){setFriendError('This profile is not available.');return;}setContactProfiles(prev=>({...prev,[p.id]:{full_name:p.full_name,avatar_url:p.avatar_url,wantiss_number:p.wantiss_number}}));const {data:relations}=await supabase.from('user_friendships').select('id,requester_id,recipient_id,status').or(`and(requester_id.eq.${currentUserId},recipient_id.eq.${initialFriendId}),and(requester_id.eq.${initialFriendId},recipient_id.eq.${currentUserId})`).limit(1);const relation=relations?.[0];setPersonPreview({id:p.id,name:p.full_name?.trim()||p.wantiss_number?.trim()||'Wantiss member',avatar:p.avatar_url||null,number:p.wantiss_number||null,bio:null,status:relation?.status||'none',requestId:relation?.id||null,isRequester:relation?.requester_id===currentUserId});setActiveConversation(null);setPanel('person');void loadPersonExtras(p.id);})();},[initialFriendId,currentUserId]);
 const openedFromNotification=useRef<string|null>(initialGeneralThread?.conversation.id??null);
 useEffect(()=>{
  if(!initialConversationId || loading || openedFromNotification.current===initialConversationId)return;
  const target=items.find(c=>c.id===initialConversationId);
  if(target){openedFromNotification.current=initialConversationId;void openConversation(target);}
 },[initialConversationId,loading,items]);
 const updateDraft=(value:string)=>{if(!draftHydrated.current)draftBeforeHydration.current=value;setDraft(value);if(!activeConversation)return;if(activeConversation.feature==='friends')sendTyping(!!value.trim());const next={...drafts};if(value.trim())next[activeConversation.id]=value;else delete next[activeConversation.id];setDrafts(next);if(currentUserId&&draftHydrated.current)void AsyncStorage.setItem('wantiss.message-drafts.'+currentUserId,JSON.stringify(next));};
 const [conversationPage,setConversationPage]=useState<'search'|'products'|'media'|null>(null);
 const [conversationSettingsOpen,setConversationSettingsOpen]=useState(false);
 const [conversationSearch,setConversationSearch]=useState('');
 const [chatQuickMenu,setChatQuickMenu]=useState(false);
 const [selectedMedia,setSelectedMedia]=useState<GalleryItem|null>(null);
 const [galleryUrls,setGalleryUrls]=useState<Record<string,string>>({});
 const messageOffsets=useRef<Record<string,number>>({});
 const [highlightMessage,setHighlightMessage]=useState<string|null>(null);
 const [preferenceBusy,setPreferenceBusy]=useState(false);
 type ConversationPreference={pinned:boolean;muted:boolean;cleared_at:string|null;blocked_peer_id:string|null};
 const [conversationFlags,setConversationFlags]=useState<Record<string,ConversationPreference>>(initialGeneralThread?.preferences?{[initialGeneralThread.conversation.id]:initialGeneralThread.preferences}:{});
 useEffect(()=>{if(!currentUserId||initialGeneralThread)return;let live=true;void supabase.from('wantiss_conversation_preferences').select('conversation_id,pinned,muted,cleared_at,blocked_peer_id').eq('user_id',currentUserId).then(({data,error})=>{if(!live)return;if(error){console.warn('Conversation preferences unavailable',error.message);return;}setConversationFlags(Object.fromEntries((data||[]) .map((p:any)=>[p.conversation_id,{pinned:p.pinned,muted:p.muted,cleared_at:p.cleared_at,blocked_peer_id:p.blocked_peer_id}])));});return()=>{live=false;};},[currentUserId,initialGeneralThread]);
 const saveConversationFlag=async(patch:Partial<ConversationPreference>)=>{if(!activeConversation||!currentUserId||preferenceBusy)return;setPreferenceBusy(true);const id=activeConversation.id;const previous=conversationFlags[id]||{pinned:false,muted:false,cleared_at:null,blocked_peer_id:null};const next={...previous,...patch};setConversationFlags(prev=>({...prev,[id]:next}));const {error}=await supabase.from('wantiss_conversation_preferences').upsert({user_id:currentUserId,conversation_id:id,...next,updated_at:new Date().toISOString()},{onConflict:'user_id,conversation_id'});if(error){setConversationFlags(prev=>({...prev,[id]:previous}));Alert.alert(msg('Could not save'),locale==='en'?error.message:msg('Please try again.'));}else if(patch.cleared_at){if(activeRef.current?.id===id)setMessages([]);messageCache.current[id]=[];}setPreferenceBusy(false);};
 const toggleConversationFlag=(key:'pinned'|'muted')=>{if(!activeConversation)return;void saveConversationFlag({[key]:!conversationFlags[activeConversation.id]?.[key]});};
 const [attachmentBusy,setAttachmentBusy]=useState(false);
 const [attachmentMenu,setAttachmentMenu]=useState(false);
 const [attachmentProgress,setAttachmentProgress]=useState('');
 const [retryAttachment,setRetryAttachment]=useState<{conversationId:string;item:SharedAttachment;uri?:string;size?:number}|null>(null);
 const [shareProductOpen,setShareProductOpen]=useState(false);
 const [productUrl,setProductUrl]=useState('');
 const [productSearch,setProductSearch]=useState('');
 const [productTab,setProductTab]=useState<'Explore'|'Recent'|'Cart'|'Saved'|'Purchased'>('Explore');
 const [productDemo,setProductDemo]=useState(true);
 const [productResults,setProductResults]=useState<Array<{id:string;name:string;price:number;photo_url:string|null}>>([]);
 const [productSearching,setProductSearching]=useState(false);
 const [contactShareOpen,setContactShareOpen]=useState(false);
 const [shareFriends,setShareFriends]=useState<ConversationContact[]>([]);
 const [shareFriendsLoading,setShareFriendsLoading]=useState(false);
 const [shareFriendsError,setShareFriendsError]=useState('');
 const [composerSurface,setComposerSurface]=useState<'voice'|'emoji'|null>(null);
 const sendLock=useRef(false);
 const [recentEmojis,setRecentEmojis]=useState<string[]>(['👍','❤️','😊','😂']);
 const [messageMenu,setMessageMenu]=useState<Message|null>(null);
 const [menuAnchor,setMenuAnchor]=useState<MessageMenuAnchor>();
 const [shareMessage,setShareMessage]=useState<Message|null>(null);
 const [selectedMessages,setSelectedMessages]=useState<string[]|null>(null);
 const [deleteBusy,setDeleteBusy]=useState(false);
 const deletionLock=useRef(false);
 const selectMessage=(id:string)=>setSelectedMessages(prev=>prev===null?prev:prev.includes(id)?prev.filter(v=>v!==id):prev.length<100?[...prev,id]:prev);
 const messageTargets=useRef<Record<string,View|null>>({});
 const openMessageMenu=(message:Message,e?:{nativeEvent:{pageX:number;pageY:number;locationY?:number}})=>{
  if(selectedMessages!==null){selectMessage(message.id);return;}
  const fallback=e?{x:e.nativeEvent.pageX,y:e.nativeEvent.pageY-(e.nativeEvent.locationY??0),bottom:e.nativeEvent.pageY}:undefined;
  const show=(value:MessageMenuAnchor|undefined)=>{if(activeRef.current?.id!==message.conversation_id)return;setMenuAnchor(value);setMessageMenu(message);};
  const target=messageTargets.current[message.id];
  if(target?.measureInWindow)target.measureInWindow((x,y,w,h)=>show(w>0&&h>0?{x:x+w/2,y,bottom:y+h}:fallback));else show(fallback);
 };
 const [replyTarget,setReplyTarget]=useState<{conversationId:string;id:string}|null>(null);
 const [ratingEditing,setRatingEditing]=useState(false);
 const recallLock=useRef(false);
 const ratingThreadId=activeConversation?.business_id&&['general','goodies'].includes(activeConversation.feature||'')&&activeConversation.customer_id===currentUserId?activeConversation.id:undefined;
 const shopRating=useShopConversationRating(ratingThreadId,currentUserId);
 const chatInput=useRef<TextInput>(null);
 const chatScroll=useRef<ScrollView>(null);
 const chatNearEnd=useRef(true);
 const [chatAtEnd,setChatAtEnd]=useState(true);
 useEffect(()=>{chatNearEnd.current=true;setChatAtEnd(true);},[activeConversation?.id]);
 const profileReturn=useRef<Conversation|null>(null);
 const contactLoadVersion=useRef(0);
 const insets=useSafeAreaInsets();
 const loadShareFriends=async()=>{
  const version=++contactLoadVersion.current;
  const conversationId=activeRef.current?.id;
  setShareFriends([]);setShareFriendsError('');setShareFriendsLoading(true);
  try{
   const {data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error('Sign in to view your friends.');
   const {data:relations,error}=await supabase.from('user_friendships').select('requester_id,recipient_id,status').eq('status','accepted').or('requester_id.eq.'+user.id+',recipient_id.eq.'+user.id);
   if(error)throw error;
   const ids=acceptedFriendIds(relations||[],user.id);
   const profiles=ids.length?await readMessageDisplayProfiles():null;
   if(profiles?.error)throw profiles.error;
   if(version!==contactLoadVersion.current||activeRef.current?.id!==conversationId)return;
   setShareFriends((profiles?.data||[]).filter((p:any)=>ids.includes(p.id)).map((p:any)=>({id:p.id,name:p.full_name?.trim()||p.wantiss_number?.trim()||'Wantiss friend',avatar:p.avatar_url||undefined})));
  }catch(e){if(version===contactLoadVersion.current)setShareFriendsError('Could not load Wantiss friends.');}
  finally{if(version===contactLoadVersion.current)setShareFriendsLoading(false);}
 };
 const closeContactPicker=()=>{contactLoadVersion.current++;setContactShareOpen(false);setShareFriends([]);setShareFriendsLoading(false);};
 const openContactPicker=()=>{Keyboard.dismiss();setAttachmentMenu(false);setComposerSurface(null);setContactShareOpen(true);void loadShareFriends();};
 useEffect(()=>{setMessageMenu(null);setMenuAnchor(undefined);setShareMessage(null);setSelectedMessages(null);setReplyTarget(null);setRatingEditing(false);setInquiryPanel(undefined);setInquirySelections({});setConversationSettingsOpen(false);setConversationPage(null);setConversationSearch('');setChatQuickMenu(false);setSelectedMedia(null);setGalleryUrls({});setHighlightMessage(null);setRetryAttachment(null);messageOffsets.current={};setAttachmentMenu(false);setShareProductOpen(false);setComposerSurface(null);closeContactPicker();},[activeConversation?.id,currentUserId]);
 const closeChatOverlay=()=>{
  if(messageMenu){setMessageMenu(null);return true;}
  if(shareMessage){setShareMessage(null);return true;}
  if(selectedMessages!==null){setSelectedMessages(null);return true;}
  if(inquiryPanel){setInquiryPanel(undefined);return true;}
  if(chatQuickMenu){setChatQuickMenu(false);return true;}
  if(conversationSettingsOpen){setConversationSettingsOpen(false);return true;}
  if(selectedMedia){setSelectedMedia(null);return true;}
  if(conversationPage){setConversationPage(null);return true;}
  if(contactShareOpen){closeContactPicker();return true;}
  if(shareProductOpen){setShareProductOpen(false);return true;}
  if(composerSurface){setComposerSurface(null);return true;}
  if(attachmentMenu){setAttachmentMenu(false);return true;}
  return false;
 };
 useEffect(()=>{if(!activeConversation)return;const sub=BackHandler.addEventListener('hardwareBackPress',closeChatOverlay);return()=>sub.remove();});
 const toggleComposerSurface=(surface:'voice'|'emoji')=>{
  Keyboard.dismiss();setAttachmentMenu(false);setShareProductOpen(false);closeContactPicker();
  if(composerSurface===surface){setComposerSurface(null);requestAnimationFrame(()=>chatInput.current?.focus());}
  else setComposerSurface(surface);
 };
 useEffect(()=>{if(!shareProductOpen||activeConversation?.feature==='general')return;let live=true;setProductSearching(true);const t=setTimeout(()=>{void supabase.from('goodies_products').select('id,name,price,photo_url').eq('is_available',true).eq('review_status','approved').ilike('name','%'+productSearch.trim().replace(/[%_]/g,'')+'%').limit(12).then(({data,error})=>{if(live){setProductResults(error?[]:(data||[]) .map((p:any)=>({id:p.id,name:p.name,price:Number(p.price),photo_url:p.photo_url})));setProductSearching(false);}});},250);return()=>{live=false;clearTimeout(t);};},[shareProductOpen,productSearch]);

 const sendAttachment=async(item:SharedAttachment,uri?:string,size?:number)=>{
  if(!activeConversation||attachmentBusy||inquiryLock.current)return;
  if(conversationFlags[activeConversation.id]?.blocked_peer_id){Alert.alert(msg('Conversation blocked'),msg('Unblock this contact before sending.'));return;}
  if((item.kind==='product'||item.kind==='store'||item.kind==='help-pay')&&(!item.reference||!isWantissLink(item.reference))){Alert.alert(msg('Link not allowed'),msg(WANTISS_LINK_NOTICE));return;}
  if(size&&size>20*1024*1024){Alert.alert(msg('File too large'),msg('Maximum attachment size is 20 MB.'));return;}
  setAttachmentBusy(true);setAttachmentMenu(false);setRetryAttachment(null);setAttachmentProgress(uri?'Uploading…':'Sending…');
  let path:string|undefined;
  try{
   const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in.');
   if(activeRef.current?.id!==activeConversation.id)throw new Error('Conversation changed. Open the attachment again.');
   if(item.kind==='contact'){
    if(!item.reference||item.reference===user.id)throw new Error('Choose an accepted Wantiss friend.');
    const {data:relations,error:friendError}=await supabase.from('user_friendships').select('requester_id,recipient_id,status').eq('status','accepted').or('requester_id.eq.'+user.id+',recipient_id.eq.'+user.id);
    if(friendError||!acceptedFriendIds(relations||[],user.id).includes(item.reference))throw new Error('This contact is no longer an accepted Wantiss friend.');
   }
   if(uri){const ext=(item.name.split('.').pop()||'bin').replace(/[^a-z0-9]/gi,'').slice(0,8)||'bin';path=activeConversation.id+'/'+user.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const bytes=await new ExpoFile(uri).arrayBuffer();if(bytes.byteLength>20*1024*1024)throw new Error('Maximum attachment size is 20 MB.');const {error:uploadError}=await supabase.storage.from('wantiss-message-files').upload(path,bytes,{contentType:item.mime||'application/octet-stream',upsert:false});if(uploadError)throw uploadError;}
   if(activeRef.current?.id!==activeConversation.id)throw new Error('Conversation changed. Open the attachment again.');
   const body=ATTACHMENT_PREFIX+JSON.stringify({...item,path});
   setAttachmentProgress('Sending…');
   const target=replyTarget?.conversationId===activeConversation.id?replyTarget.id:undefined;
   const {error:sendError}=target?await supabase.rpc('wantiss_send_quoted_message',{p_conversation_id:activeConversation.id,p_body:body,p_reply_to_id:target}):activeConversation.feature==='goodies'?await supabase.rpc('goodies_send_store_message',{p_conversation_id:activeConversation.id,p_body:body}):await supabase.from('messages').insert({conversation_id:activeConversation.id,sender_id:user.id,body});if(sendError)throw sendError;
   if(target)setReplyTarget(prev=>prev?.conversationId===activeConversation.id&&prev.id===target?null:prev);
   const {data}=await supabase.rpc('wantiss_secure_messages_v2',{p_conversation_id:activeConversation.id});applyMessages(activeConversation.id,(data||[]) as Message[]);
   if(activeConversation.feature!=='goodies')await supabase.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',activeConversation.id);
  }catch(e){if(path)void supabase.storage.from('wantiss-message-files').remove([path]);if(activeRef.current?.id===activeConversation.id)setRetryAttachment({conversationId:activeConversation.id,item,uri,size});Alert.alert(msg('Could not share'),locale==='en'&&e instanceof Error?e.message:msg('Please try again. You can retry below.'));}finally{setAttachmentBusy(false);setAttachmentProgress('');}
 };
 const pickAttachment=async(kind:'image'|'camera'|'document')=>{
  const conversationId=activeRef.current?.id;if(!conversationId)return;
  try{
   if(kind==='document'){const result=await DocumentPicker.getDocumentAsync({copyToCacheDirectory:true,multiple:false});if(result.canceled||activeRef.current?.id!==conversationId)return;const a=result.assets[0];await sendAttachment({kind:'document',name:a.name,mime:a.mimeType||'application/octet-stream'},a.uri,a.size);return;}
   const result=kind==='camera'?await ImagePicker.launchCameraAsync({mediaTypes:['images'],quality:0.85}):await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.85});if(result.canceled||activeRef.current?.id!==conversationId)return;const a=result.assets[0];const video=a.type==='video';await sendAttachment({kind:video?'video':'image',name:a.fileName||('shared-'+Date.now()+(video?'.mp4':'.jpg')),mime:a.mimeType||(video?'video/mp4':'image/jpeg')},a.uri,a.fileSize);
  }catch(e){Alert.alert(msg('Attachment error'),locale==='en'&&e instanceof Error?e.message:msg('Unable to select file.'));}
 };
 useEffect(()=>{
  if(!shareProductOpen||activeConversation?.feature!=='general'||!inquiryMarket||!activeConversation.business_id)return;
  let alive=true;setProductSearching(true);setInquiryProducts([]);setInquiryProductError(false);
  const timer=setTimeout(()=>{void discoverGeneralShop(inquiryMarket,activeConversation.business_id!,{query:productSearch.trim()||undefined},0)
   .then(result=>{if(alive)setInquiryProducts(result.products);})
   .catch(()=>{if(alive)setInquiryProductError(true);})
   .finally(()=>{if(alive)setProductSearching(false);});},250);
  return()=>{alive=false;clearTimeout(timer);};
 },[shareProductOpen,activeConversation?.id,activeConversation?.feature,inquiryMarket,productSearch]);
 const sendInquiry=async(product:GeneralProduct)=>{
  const thread=activeRef.current;
  if(!inquiryMarket||!thread||thread.feature!=='general'||thread.business_id!==product.business_id||inquiryLock.current||sendLock.current||attachmentBusy)return;
  if(conversationFlags[thread.id]?.blocked_peer_id)return;
  inquiryLock.current=true;setInquiryBusy(true);
  const scope=thread.id+':'+inquiryMarket+':'+product.id;
  if(inquiryOperation.current?.key!==scope)inquiryOperation.current={key:scope,id:generalOperationId()};
  try{
   await sendGeneralProductInquiry(thread.id,inquiryMarket,product.id,inquiryOperation.current.id);
   inquiryOperation.current=null;
   if(activeRef.current?.id!==thread.id)return;
   if(product.id===generalInquiry?.product.id)setPendingInquiry(false);
   setShareProductOpen(false);chatNearEnd.current=true;
   await refreshMessages(thread.id);
  }catch{Alert.alert(msg('Could not send product'),msg('The listing may be unavailable. Retry to send the same inquiry.'));}
  finally{inquiryLock.current=false;setInquiryBusy(false);}
 };
 const sendMessage=async(stickerKey?:string):Promise<boolean>=>{
  const body=stickerKey?encodeStickerMessage(stickerKey):draft.trim();
  if(!body||!activeConversation||sending||attachmentBusy||inquiryLock.current||sendLock.current)return false;
  if(conversationFlags[activeConversation.id]?.blocked_peer_id){Alert.alert(msg('Conversation blocked'),msg('Unblock this contact before sending.'));return false;}
  if(!stickerKey&&(body.startsWith(STICKER_BODY_PREFIX)||body.startsWith(GENERAL_INQUIRY_PREFIX)||body.startsWith(VOICE_PREFIX)||!canShareConversationText(body))){Alert.alert(msg('Message not allowed'),msg(WANTISS_LINK_NOTICE));return false;}
  sendLock.current=true;setSending(true);
  const conversation=activeConversation;
  try{
   const {data:auth}=await supabase.auth.getUser();if(!auth.user||activeRef.current?.id!==conversation.id)return false;
   const target=replyTarget?.conversationId===conversation.id?replyTarget.id:undefined;
   const {error:sendError}=target?await supabase.rpc('wantiss_send_quoted_message',{p_conversation_id:conversation.id,p_body:body,p_reply_to_id:target}):conversation.feature==='goodies'
    ? await supabase.rpc('goodies_send_store_message',{p_conversation_id:conversation.id,p_body:body})
    : await supabase.from('messages').insert({conversation_id:conversation.id,sender_id:auth.user.id,body});
   if(sendError){Alert.alert(msg('Could not send message'),locale==='en'?sendError.message:msg('Try again after checking your conversation.'));return false;}
   if(target)setReplyTarget(prev=>prev?.conversationId===conversation.id&&prev.id===target?null:prev);
   if(!stickerKey){
    if(activeRef.current?.id===conversation.id){sendTyping(false);setDraft('');if(!draftHydrated.current)draftBeforeHydration.current='';}
    setDrafts(prev=>{const next={...prev};delete next[conversation.id];if(draftHydrated.current)void AsyncStorage.setItem('wantiss.message-drafts.'+auth.user!.id,JSON.stringify(next));return next;});
   }
   try{
    if(conversation.feature==='group')void refreshMessages(conversation.id);
    if(conversation.feature!=='goodies'&&conversation.feature!=='general')await supabase.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',conversation.id);
    const {data,error}=await supabase.rpc('wantiss_secure_messages_v2',{p_conversation_id:conversation.id});
    if(!error)applyMessages(conversation.id,(data||[]) as Message[]);
   }catch{/* The message was already accepted; do not encourage duplicate sends. */}
   return true;
  }catch(e){Alert.alert(msg('Could not send message'),locale==='en'&&e instanceof Error?e.message:msg('Try again after checking your conversation.'));return false;}
  finally{sendLock.current=false;setSending(false);}
 };
 useEffect(()=>{if(connectionProfileId||threadOnly)return;const timer=setInterval(()=>{if(AppState.currentState==='active'&&!activeRef.current)void loadRef.current();},10000);return()=>clearInterval(timer);},[connectionProfileId,threadOnly]);
 useEffect(()=>{
  if(!currentUserId||connectionProfileId||threadOnly)return;
  // Cursor events refresh unread counts without advancing the local read cursor.
  return subscribeInboxCursorRefresh(currentUserId,()=>{void loadRef.current();});
 },[currentUserId,connectionProfileId,threadOnly]);
 useEffect(()=>{if(!currentUserId||!activeConversation?.id)return;const id=activeConversation.id;return subscribeInboxCursorRefresh(currentUserId,()=>{if(activeRef.current?.id===id&&AppState.currentState==='active')void refreshMessages(id);});},[currentUserId,activeConversation?.id]);
 useEffect(()=>{if(!activeConversation?.id||generalInquiry?.active===false||inquiryDestination)return;const id=activeConversation.id;const timer=setInterval(()=>{if(AppState.currentState==='active')void refreshMessages(id);},5000);return()=>clearInterval(timer);},[activeConversation?.id,generalInquiry?.active,inquiryDestination]);
 useEffect(()=>{let alive=true;let uid='';let timer:ReturnType<typeof setTimeout>|undefined;let channel:ReturnType<typeof supabase.channel>|undefined;const schedule=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{if(!threadOnly)void loadRef.current();const c=activeRef.current;if(c)void refreshMessages(c.id);},400);};void (async()=>{if(initialGeneralThread){uid=initialGeneralThread.conversation.customer_id;}else{await loadRef.current();if(connectionProfileId&&!activeConversation?.id)return;const {data:{session}}=await supabase.auth.getSession();uid=session?.user?.id||'';}if(!alive||!uid||generalInquiry?.active===false||inquiryDestination)return;const scope=threadOnly&&initialConversationId;channel=supabase.channel('customer-messages-'+uid+'-'+instanceId).on('postgres_changes',{event:'*',schema:'public',table:'messages',...(scope?{filter:'conversation_id=eq.'+scope}:{})},schedule).on('postgres_changes',{event:'*',schema:'public',table:'conversations',...(scope?{filter:'id=eq.'+scope}:{})},schedule).subscribe();})();return()=>{alive=false;if(timer)clearTimeout(timer);if(channel)void supabase.removeChannel(channel)};},[connectionProfileId,connectionProfileId?activeConversation?.id:undefined,generalInquiry?.active,instanceId,inquiryDestination,initialGeneralThread,threadOnly,initialConversationId]);
 useEffect(()=>{onDetailChange?.(!!activeConversation||panel!=='inbox'||searchOpen);},[activeConversation,panel,searchOpen,onDetailChange]);
 useEffect(()=>{if(!embedded||!onHeaderActions)return;onHeaderActions({contacts:()=>void openPanel('contacts'),search:()=>{setPanel('inbox');setSearchOpen(true);setQuickMenuOpen(false);},menu:()=>{setPanel('inbox');setQuickMenuOpen(v=>!v);setSearchOpen(false);}});},[embedded,onHeaderActions]);
 const peerId=activeConversation?.feature==='friends'?activeConversation.participant_ids?.find(id=>id!==currentUserId):undefined;
 const identityName=activeConversation?conversationDisplayName(activeConversation):'';
 const openInquiryProduct=(marketId:string,product:GeneralProduct,action:InquiryAction,selection?:PreviewSelection)=>{
  Keyboard.dismiss();setComposerSurface(null);setAttachmentMenu(false);
  if(action==='options'||(action==='buy'&&selection&&!canKeepGeneralChatSelection(product,selection))){
   setInquiryPanel({kind:'options',marketId,product,selection});return;
  }
  if(generalInquiry?.marketId===marketId){generalInquiry.onAction(product,action,selection);return;}
  setInquiryNavigationReady(false);setInquiryDestination({marketId,product,action,selection});
 };
 const ChatProductOverlay=inquiryPanel?require('./home/GeneralChatProductOverlay').GeneralChatProductOverlay as typeof import('./home/GeneralChatProductOverlay').GeneralChatProductOverlay:null;
 const InquiryShopping=inquiryDestination?require('./home/GeneralShopping').GeneralShopping as typeof import('./home/GeneralShopping').GeneralShopping:null;
 const flags=activeConversation?conversationFlags[activeConversation.id]:undefined;
 const scopedMessages=activeConversation?scopedConversationMessages(messages,activeConversation.id,flags?.cleared_at):[];
 const interactionTone={ink:INK,muted:MUTED,accent:conversationAccent(activeConversation?.feature),surface:dark?darkConversationPalette.incoming:'#FFF'};
 const quoteTarget=activeConversation&&replyTarget?.conversationId===activeConversation.id?quotedMessage(scopedMessages,activeConversation.id,replyTarget.id):undefined;
 const messageName=(message:Message)=>message.sender_id===currentUserId?msg('You'):contactProfiles[message.sender_id]?.full_name||identityName;
 const menuMessage=messageMenu&&activeConversation?quotedMessage(scopedMessages,activeConversation.id,messageMenu.id):undefined;
 const hasServiceReply=!!ratingThreadId&&scopedMessages.some(m=>m.sender_id!==currentUserId&&!m.recalled_at);
 const rateService=async(score:number)=>{
  if(await shopRating.rate(score))setRatingEditing(false);
  else Alert.alert(msg('Could not save rating'),msg('Please try again.'));
 };
 const recallMessage=(message:Message)=>{
  if(!activeConversation||message.conversation_id!==activeConversation.id||!canRecallMessage(message,currentUserId)||recallLock.current)return;
  Alert.alert(msg('Recall message?'),msg('This removes the text from both sides of the conversation.'),[
   {text:msg('Cancel'),style:'cancel'},
   {text:msg('Recall'),style:'destructive',onPress:()=>{if(recallLock.current||activeRef.current?.id!==message.conversation_id)return;recallLock.current=true;void (async()=>{
    try{
     const {data,error}=await supabase.rpc('wantiss_recall_message',{p_conversation_id:message.conversation_id,p_message_id:message.id});
     if(error||!data)throw error||new Error('Recall failed');
     const rows=messageCache.current[message.conversation_id]??messages;
     applyMessages(message.conversation_id,rows.map(m=>m.id===message.id?{...m,body:'Message recalled',reply_to_id:null,recalled_at:data}:m));
     setReplyTarget(prev=>prev?.id===message.id?null:prev);
     void refreshMessages(message.conversation_id);
    }catch{Alert.alert(msg('Could not recall message'),msg('Please try again.'));}finally{recallLock.current=false;}
   })();}}
  ]);
 };
 const enterBulk=(id:string)=>{
  Keyboard.dismiss();setComposerSurface(null);setShareProductOpen(false);setAttachmentMenu(false);closeContactPicker();setSelectedMessages([id]);
 };
 const deleteMessages=(ids:string[])=>{
  const conversation=activeConversation;
  if(!conversation||!ids.length||deletionLock.current)return;
  Alert.alert(msg('Delete messages?'),msg('These messages will be removed only from your chat history.'),[
   {text:msg('Cancel'),style:'cancel'},
   {text:msg('Delete'),style:'destructive',onPress:()=>{if(deletionLock.current||activeRef.current?.id!==conversation.id)return;deletionLock.current=true;setDeleteBusy(true);void (async()=>{
    try{
     const {data,error}=await supabase.rpc('wantiss_hide_messages',{p_conversation_id:conversation.id,p_message_ids:ids});
     if(error||data!==ids.length)throw error||new Error('Delete failed');
     const hidden=new Set(ids);if(confirmedHidden.current.owner===currentUserId)ids.forEach(id=>confirmedHidden.current.ids.add(id));applyMessages(conversation.id,(messageCache.current[conversation.id]??messages).filter(m=>!hidden.has(m.id)));
     setReplyTarget(prev=>prev?.conversationId===conversation.id&&hidden.has(prev.id)?null:prev);
     if(activeRef.current?.id===conversation.id)setSelectedMessages(null);
     notifyInboxReadChanged(currentUserId);void refreshMessages(conversation.id);void loadRef.current();
    }catch{Alert.alert(msg('Could not delete messages'),msg('Please try again.'));}finally{deletionLock.current=false;setDeleteBusy(false);}
   })();}}
  ]);
 };
 const mediaItems:GalleryItem[]=scopedMessages.flatMap((message):GalleryItem[]=>{
  const item=decodeAttachment(message.body),base={messageId:message.id,date:formatConversationDate(message.created_at,locale)};
  const inquiry=decodeGeneralInquiry(message.body);
  if(inquiry)return [{...base,id:message.id,kind:'product',title:inquiry.title}];
  if(item){
   if(item.kind==='image'||item.kind==='video'||item.kind==='document'){
    if(!item.path||!item.path.startsWith(message.conversation_id+'/'))return [];
    return [{...base,id:message.id,kind:item.kind==='image'?'photo':item.kind==='video'?'video':'file',title:item.name,image:item.kind==='image'?galleryUrls[message.id]:undefined}];
   }
   if((item.kind==='product'||item.kind==='store')&&item.reference&&isWantissLink(item.reference))return [{...base,id:message.id,kind:'product',title:item.name,image:item.image,reference:item.reference}];
   if(item.kind==='help-pay'&&item.reference&&isWantissLink(item.reference))return [{...base,id:message.id,kind:'link',title:item.name,reference:item.reference}];
   return [];
  }
  return conversationLinks(message.body).map((link,i)=>({...base,id:message.id+'-'+i,kind:'link',title:link,reference:link}));
 });
 const mediaKey=conversationPage==='media'?scopedMessages.filter(m=>decodeAttachment(m.body)?.kind==='image').map(m=>m.id).join(','):'';
 useEffect(()=>{
  if(!activeConversation||conversationPage!=='media')return;
  let live=true;const id=activeConversation.id;
  const photos=scopedMessages.filter(m=>decodeAttachment(m.body)?.kind==='image'&&decodeAttachment(m.body)?.path?.startsWith(id+'/'));
  void Promise.all(photos.map(async m=>{const {data}=await supabase.storage.from('wantiss-message-files').createSignedUrl(decodeAttachment(m.body)!.path!,3600);return [m.id,data?.signedUrl||''] as const;})).then(rows=>{if(live&&activeRef.current?.id===id)setGalleryUrls(Object.fromEntries(rows));});
  return()=>{live=false;};
 },[activeConversation?.id,conversationPage,mediaKey]);
 const openWantissLink=(link:string)=>{
  if(!activeConversation||!isWantissLink(link)){Alert.alert(msg('Link unavailable'),msg(WANTISS_LINK_NOTICE));return;}
  const match=link.match(/^wantiss:\/\/goodies\/(product|store)\/([a-z0-9_-]+)$/i);
  if(match){if(onOpenGoodiesRoute)onOpenGoodiesRoute(match[1]+':'+match[2],activeConversation.id);else if(match[1]==='store')onOpenShop?.(match[2]);else Alert.alert(msg('Product unavailable'),msg('This product destination is not connected here.'));return;}
  const invite=groupInviteCodeFromLink(link);if(invite&&onOpenGoodiesRoute){onOpenGoodiesRoute('groupinvite:'+invite,activeConversation.id);return;}
  const pay=helpPayIdFromLink(link);if(pay&&onOpenHelpPay){onOpenHelpPay(pay,activeConversation.id);return;}
  Alert.alert(msg('Link unavailable'),msg('This Wantiss destination is not connected here.'));
 };
 const openConversationPage=(page:'search'|'products'|'media')=>{Keyboard.dismiss();setConversationSettingsOpen(false);setComposerSurface(null);setAttachmentMenu(false);setShareProductOpen(false);closeContactPicker();setConversationSearch('');setSelectedMedia(null);setConversationPage(page);};
 const jumpToMessage=(id:string)=>{
  if(!scopedMessages.some(m=>m.id===id))return;
  Keyboard.dismiss();setConversationPage(null);setSelectedMedia(null);chatNearEnd.current=false;setHighlightMessage(id);
  requestAnimationFrame(()=>chatScroll.current?.scrollTo({y:Math.max(0,(messageOffsets.current[id]??0)-10),animated:true}));
 };
 const selectMedia=(item:GalleryItem)=>{
  if(decodeGeneralInquiry(scopedMessages.find(m=>m.id===item.messageId)?.body||'')){jumpToMessage(item.messageId);return;}
  if(item.reference){openWantissLink(item.reference);return;}
  if(scopedMessages.some(m=>m.id===item.messageId))setSelectedMedia(item);
 };
 const blockPeer=activeConversation&&activeConversation.feature!=='group'&&activeConversation.participant_ids?.filter(id=>id!==currentUserId).length===1?activeConversation.participant_ids.find(id=>id!==currentUserId):undefined;
 const matchingMessages=conversationSearch.trim()?scopedMessages.filter(m=>(decodeAttachment(m.body)?.name||generalInquiryPreview(m.body)).toLowerCase().includes(conversationSearch.trim().toLowerCase())):[];
 const identityAvatar=activeConversation?.feature==='goodies'&&activeConversation.ref_id?storeCovers[activeConversation.ref_id]:peerId?contactProfiles[peerId]?.avatar_url||DEFAULT_AVATAR:undefined;
 const closeConversation=()=>{
  if(closeChatOverlay())return;
  if(threadOnly){onBack();return;}
  activeRef.current=null;setActiveConversation(null);if(connectionProfileId)setPanel('person');void load();
 };
 const openChatProfile=(id:string,status:string,shared?:{name:string;avatar?:string})=>{
  profileReturn.current=activeConversation;activeRef.current=null;setActiveConversation(null);void viewContact(id,status,shared);
 };
 const backFromPanel=()=>{
  if(showingProfileWishes){setPanel(panel==='personWishlist'&&isOwnProfile?'personGiftActivity':'person');return;}
  if(panel==='personMoments'){setPanel('person');refreshMomentPreview(revision=>revision+1);return;}
  if(panel==='person'&&profileReturn.current){const previous=profileReturn.current;profileReturn.current=null;setPanel('inbox');void openConversation(previous);}
  else if(connectionProfileId)onBack();
  else if(panel==='person')void openPanel(scannedFriendId?'addFriend':'contacts');
  else if(panel!=='inbox')void openPanel('inbox');
  else onBack();
 };
 useEffect(()=>{
  if((panel!=='personMoments'&&!showingProfileWishes)||registerConnectionBack)return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(showingProfileWishes){setPanel(panel==='personWishlist'&&isOwnProfile?'personGiftActivity':'person');return true;}
   setPanel('person');
   refreshMomentPreview(revision=>revision+1);
   return true;
  });
  return()=>subscription.remove();
 },[panel,registerConnectionBack,showingProfileWishes,isOwnProfile]);
 useEffect(()=>registerConnectionBack?.(()=>{
  if(activeConversation){closeConversation();return true;}
  if(showingProfileWishes||panel==='personMoments'||(panel==='person'&&profileReturn.current)){backFromPanel();return true;}
  return false;
 }));
 if(panel==='settings')return <ProfilePrivacyScreen initialSection="messages" onBack={()=>void openPanel('inbox')}/>;

 return <KeyboardAvoidingView style={[s.root,dark&&{backgroundColor:darkConversationPalette.canvas}]} behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={0}>
 {activeConversation?<StatusBar style={dark?'light':'dark'}/>:null}
 {activeConversation?<ChatHeader dark={dark} title={identityName} titleAccessibilityLabel="Open conversation profile or store" onBack={closeConversation}
  leading={activeConversation.feature==='general'?<ChatMerchantMark name={identityName} size={32}/>:identityAvatar?<Image source={{uri:identityAvatar}} style={{width:32,height:32,borderRadius:activeConversation.feature==='goodies'?6:16}}/>:undefined}
  subtitle={activeConversation.feature==='friends'&&peerTyping?<Text style={{fontSize:10,color:MAGENTA}}>{msg("typing…")}</Text>:activeConversation.feature==='friends'&&peerPrivacy?.show_last_seen&&peerPrivacy.last_active_at?<ConversationPresence dark={dark} online={isPeerOnline(peerPrivacy)} label={presenceText(locale,isPeerOnline(peerPrivacy),peerPrivacy.last_active_at)}/>:activeConversation.feature==='general'?<View style={{flexDirection:'row',alignItems:'center',gap:5}}>{shopCommunity?.seller_rating!=null?<Text style={{color:MAGENTA,fontSize:11}}>★ {shopCommunity.seller_rating.toFixed(1)}</Text>:null}{shopStatus?<ConversationPresence dark={dark} online={shopStatus.online} label={presenceText(locale,shopStatus.online,shopPresence?.lastActive,Date.now()+shopPresenceClock.current)}/>:null}</View>:undefined}
  onTitlePress={peerId?()=>openChatProfile(peerId,'accepted'):activeConversation.feature==='goodies'&&activeConversation.ref_id?()=>openWantissLink('wantiss://goodies/store/'+activeConversation.ref_id):undefined} onQuickMenu={()=>{Keyboard.dismiss();setConversationSettingsOpen(false);if(onOpenSignatureMenu)onOpenSignatureMenu();else setChatQuickMenu(true);}}>
  <Pressable accessibilityRole="button" accessibilityLabel={msg("Search this conversation")} testID="main-chat-search" onPress={()=>openConversationPage('search')} style={conversationVisuals.iconButton}><ConversationThinIcon name="search" color={INK} size={22}/></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={msg("Conversation settings")} testID="main-chat-settings" onPress={()=>{Keyboard.dismiss();setConversationSettingsOpen(true);}} style={conversationVisuals.iconButton}><ComposerIcon color={INK} name="settings"/></Pressable>
  </ChatHeader>:(!embedded||panel!=='inbox'||searchOpen)&&<View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={msg("Back")} onPress={backFromPanel} style={s.back} hitSlop={12}><MessageHeaderIcon name="back" size={20} color={MAGENTA}/></Pressable><View style={{flex:1,height:38,justifyContent:'center'}}><Text style={s.title}>{panel==='personGiftActivity'?'Gift Activity':panel==='personWishlist'?'Wishlist':panel==='inbox'?'Messages':panel==='contacts'?'Contacts':panel==='addFriend'?'Add friend':panel==='friendRequests'?'Friend requests':(panel==='person'||panel==='personMoments')?'Profile':panel==='group'?'Groups':panel==='marketing'?'Marketing messages':'Message settings'}</Text></View>{panel==='inbox'?<><Pressable accessibilityLabel={msg("Contacts")} onPress={()=>void openPanel('contacts')} style={s.headerAction}><MessageHeaderIcon name="contacts" size={21} color={INK}/></Pressable><Pressable accessibilityLabel={msg("Search conversations")} onPress={()=>{setSearchOpen(v=>!v);setQuickMenuOpen(false);}} style={s.headerAction}><MessageHeaderIcon name="search" size={21} color={INK}/></Pressable><Pressable accessibilityLabel={msg("Message actions")} onPress={()=>{setQuickMenuOpen(v=>!v);setSearchOpen(false);}} style={s.headerAction}><MessageHeaderIcon name="plus" size={23} color={INK}/></Pressable></> :(panel==='person'||panel==='personMoments')&&onOpenProfileMenu?<Pressable testID="main-profile-quick-menu" accessibilityRole="button" accessibilityLabel={t('Profile options')} onPress={()=>{Keyboard.dismiss();onOpenProfileMenu();}} style={[s.headerAction,{flexDirection:'row',gap:3}]}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:MAGENTA}}/>)}</Pressable>:null}</View>}
 {!activeConversation&&searchOpen?<View style={s.searchPanel}><TextInput keyboardAppearance={dark?'dark':'light'} autoFocus value={searchQuery} onChangeText={setSearchQuery} placeholder={msg("Search conversations")} placeholderTextColor={MUTED} style={s.searchInput}/><View style={s.scopeRow}>{(['All','Stores','Groups','Contacts','History'] as const).map(scope=><Pressable key={scope} onPress={()=>setSearchScope(scope)} style={[s.scopeItem,searchScope===scope&&s.scopeActive]}><Text style={[s.scopeText,searchScope===scope&&{color:MAGENTA}]}>{scope}</Text></Pressable>)}</View></View>:null}
 {!activeConversation&&quickMenuOpen?<><Pressable style={s.menuBackdrop} onPress={()=>setQuickMenuOpen(false)} accessibilityLabel={msg("Close message actions")}/><View style={s.quickMenu}><Pressable onPress={()=>{setQuickMenuOpen(false);setSearchOpen(true);setSearchScope('All');}} style={s.menuItem}><Text style={s.menuText}>{msg("Search conversations")}</Text></Pressable><Pressable onPress={()=>void openPanel('addFriend')} style={s.menuItem}><Text style={s.menuText}>{msg("Add friend")}</Text></Pressable><Pressable onPress={()=>void openPanel('contacts')} style={s.menuItem}><Text style={s.menuText}>{msg("Contacts")}</Text></Pressable><Pressable onPress={()=>{setGroupConversationId(undefined);void openPanel('group');}} style={s.menuItem}><Text style={s.menuText}>{msg("Start group chat")}</Text></Pressable><Pressable onPress={()=>void openPanel('marketing')} style={s.menuItem}><Text style={s.menuText}>{msg("Marketing messages")}</Text></Pressable><Pressable onPress={()=>void openPanel('settings')} style={s.menuItem}><Text style={s.menuText}>{msg("Message settings")}</Text></Pressable></View></>:null}
 {!activeConversation&&panel==='inbox'&&searchOpen&&searchQuery.trim()&&searchResults.length?<ScrollView style={{maxHeight:220}} contentContainerStyle={{paddingHorizontal:16}}>{searchResults.map(result=><Pressable key={result.id} style={s.simpleRow} onPress={()=>{if(result.conversationId){const c=items.find(x=>x.id===result.conversationId);if(c)void openConversation(c);}else void openPanel('contacts');}}><View style={{flex:1}}><Text style={s.conversationTitle} numberOfLines={1}>{result.label}</Text><Text style={s.preview}>{result.detail}</Text></View></Pressable>)}</ScrollView>:null}
 {showingProfileWishes&&personPreview?<ProfileWishesScreen key={currentUserId+':'+personPreview.id+':'+panel}
   person={personPreview.id} viewerId={currentUserId} name={personPreview.name} owner={isOwnProfile} pane={panel==='personGiftActivity'?'activity':'wishlist'}
   direction={wishDirection} onDirection={setWishDirection} onWishlist={()=>setPanel('personWishlist')}/>
 : (panel==='person'||panel==='personMoments')&&personPreview?<ScrollView key={panel}
  testID={panel==='personMoments'?'member-person-moments':'member-person-profile'} contentContainerStyle={s.personPage} keyboardShouldPersistTaps="handled"><View style={s.personHero}><Image source={{uri:personPreview.avatar||DEFAULT_AVATAR}} style={s.personAvatar}/><View style={{flex:1,gap:5}}><View style={s.personNameRow}><Text style={s.personName}>{personPreview.name}</Text>{creator?.id===personPreview.id?<GenderBadge label={creator.gender} choice={creator.genderChoice} color={MAGENTA}/>:null}</View>{creator?.id===personPreview.id?<PublicBirthday monthDay={creator.birthday} color={MUTED}/>:null}{personPreview.number?<Text style={s.personSub}>Wantiss ID · {personPreview.number}</Text>:null}{personPreview.membershipTier?<Text style={s.personSub}>Membership · {personPreview.membershipTier}</Text>:null}</View>{personPreview.id!==currentUserId?<Pressable onPress={()=>void toggleFollow()} accessibilityRole="button" accessibilityLabel={isFollowing?t('Unfollow'):t('Follow')} disabled={profileBusy||connectionProfileLoading} style={s.profileFollow}><MaterialCommunityIcons name={isFollowing?'check':'plus'} size={14} color={MAGENTA}/><Text style={s.followText}>{isFollowing?'Following':'Follow'}</Text></Pressable>:null}</View><View style={s.profileStats} testID="contact-profile-stats">
  <View style={s.profileStatCounts}>
   {followCounts.followers!=null?<Text style={s.profileStat}><Text style={s.profileStatNumber}>{followCounts.followers}</Text> {t('Followers')}</Text>:null}
   {followCounts.following!=null?<Text style={s.profileStat}><Text style={s.profileStatNumber}>{followCounts.following}</Text> {t('Following')}</Text>:null}
   {currentMomentPreview?.total!=null?<Text style={s.profileStat}><Text style={s.profileStatNumber}>{currentMomentPreview.total}</Text> moments</Text>:null}
  </View>
  <ContactWishRecognition counts={currentWishCounts} onOpen={direction=>{
   setWishDirection(direction);
   setPanel(isOwnProfile?'personGiftActivity':'personWishlist');
  }}/>
 </View>
  {panel==='personMoments'?<ContactMomentsFeed key={currentUserId+':'+personPreview.id} personId={personPreview.id}
  onOwnerChange={isOwnProfile?()=>refreshMomentPreview(revision=>revision+1):undefined}/>:<>
 {personPreview.status==='accepted'?<Pressable accessibilityRole="button" style={s.profileMessageLink} onPress={()=>void messageFriend(personPreview.id)}>
  <Text style={s.profileMessageLinkText}>{msg("Message")}</Text>
 </Pressable>:null}
 {isOwnProfile&&onOpenProfileQr?<Pressable accessibilityRole="button" style={s.profileMessageLink} onPress={onOpenProfileQr}>
  <Text style={s.profileMessageLinkText}>{msg("My Wantiss QR")}</Text>
 </Pressable>:null}
 {personPreview.bio?.trim()?<View style={s.personSection}><Text style={s.personLabel}>{t('About')}</Text><Text style={s.personValue}>{compactBioSpacing(personPreview.bio).trim()}</Text></View>:null}
 {!isOwnProfile?<View style={s.personSection}><Text style={s.personLabel}>{msg("Connection")}</Text>
  <Text style={s.personValue}>{personPreview.status==='accepted'?'Friends':personPreview.status==='pending'?'Request pending':'Not connected yet'}</Text>
 </View>:null}
 <View style={[s.personSection,s.momentsSection]}>{isOwnProfile?<>
  <Text style={s.momentsHeading}>{msg("Add a Moment")}</Text>
  <TextInput accessibilityLabel={msg("Write a Moment")} keyboardAppearance={dark?'dark':'light'} editable={!profileBusy} value={momentDraft}
    onChangeText={setMomentDraft} multiline maxLength={2000} placeholder={msg("Share a moment…")} style={s.momentInput}/>
  <Pressable accessibilityRole="button" disabled={profileBusy} onPress={()=>void chooseMomentPhoto()} style={s.followButton}>
   <MaterialCommunityIcons name="image-outline" size={17} color={MAGENTA}/><Text style={s.followText}>{t(momentPhoto?'Replace media':'Add photo or video')}</Text>
  </Pressable>
  {momentPhoto?<>{momentPhoto.durationMs?<Text style={s.personValue}>{t('Video')} · {Math.ceil(momentPhoto.durationMs/1000)}s</Text>:
   <Image source={{uri:momentPhoto.uri}} style={s.momentImage}/>}
   <Pressable accessibilityRole="button" disabled={profileBusy} onPress={()=>setMomentPhoto(null)} style={s.followButton}>
    <Text style={s.followText}>{t(momentPhoto.durationMs?'Remove video':'Remove photo')}</Text>
   </Pressable>
  </>:null}
  {creator?.id===currentUserId&&creator.signatureInk?<><View style={s.privacyRow}><Text style={s.personValue}>{msg("Add creator signature")}</Text>
   <Switch accessibilityLabel={msg("Add creator signature")} disabled={profileBusy} value={signContactMoment} onValueChange={setSignContactMoment}/>
  </View>
  {signContactMoment?<CreatorSignature path={creator.signatureInk} inline/>:null}
  </>:null}
  <Pressable accessibilityRole="button" disabled={(!momentDraft.trim()&&!momentPhoto)||profileBusy} onPress={()=>void publishMoment()} style={s.followButton}>
   <Text style={s.followText}>{profileBusy?'Publishing…':'Publish Moment'}</Text>
  </Pressable>
  {momentNotice?<Text accessibilityLiveRegion="polite" style={s.personHint}>{momentNotice}</Text>:null}
  {onOpenProfilePrivacy?<Pressable accessibilityRole="button" style={s.profileMessageLink} onPress={onOpenProfilePrivacy}>
   <Text style={s.profileMessageLinkText}>{msg("Moments privacy")}</Text>
  </Pressable>:null}
 </>:null}{currentMomentPreview?.items.length?<ContactMomentsPreview moments={currentMomentPreview.items} onOpen={()=>setPanel('personMoments')}/>
 :<><Text style={s.momentsHeading}>{t('Moments')}</Text>
   {currentMomentPreview?.failed?<Pressable accessibilityRole="button" onPress={()=>refreshMomentPreview(revision=>revision+1)} style={s.profileMessageLink}>
    <Text style={s.profileMessageLinkText}>{t('Try again')}</Text>
   </Pressable>:(!currentMomentPreview||currentMomentPreview.loading)?<ActivityIndicator color={MAGENTA}/>:<Text style={s.personSub}>{t('No visible moments yet')}</Text>}
 </>}</View>
 {currentUserId?<ProfilePublishedWorks key={currentUserId+':'+personPreview.id} person={personPreview.id} viewer={currentUserId} nickname={personPreview.name}/>:null}
 {personPreview.status==='accepted'?<View style={s.personSection}><Text style={s.personLabel}>{msg("Contact privacy")}</Text>{([['hide_my_moments','Hide my Moments from this person'],['hide_their_moments','Hide this person’s Moments']] as const).map(([key,label])=><Pressable key={key} accessibilityRole="switch" accessibilityLabel={t(label)} aria-checked={contactPrivacy[key]} style={s.privacyRow} disabled={profileBusy} onPress={()=>void changeContactPrivacy(key)}><Text style={s.personValue}>{t(label)}</Text><SmoothPrivacySwitch value={contactPrivacy[key]}/></Pressable>)}</View>:null}{personPreview.id!==currentUserId&&personPreview.status!=='accepted'&&personPreview.status!=='pending'?<Pressable style={s.personPrimary} disabled={profileBusy} onPress={()=>void actOnConnection('request')}><Text style={s.personPrimaryText}>{msg("Send friend request")}</Text></Pressable>:null}{personPreview.status==='pending'?<><Text style={s.personHint}>{personPreview.isRequester?'Request sent':'Friend request received'}</Text>{personPreview.isRequester?<Pressable disabled={profileBusy} onPress={()=>void actOnConnection('cancel')} style={s.cancelRequest}><Text style={s.cancelRequestText}>{msg("Delete request")}</Text></Pressable>:null}
 {!personPreview.isRequester?<View style={{flexDirection:'row',gap:12,flexWrap:'wrap'}}>
  <Pressable accessibilityRole="button" disabled={profileBusy} onPress={()=>void actOnConnection('accept')} style={s.requestAccept}><Text style={s.requestAcceptText}>{t('Accept')}</Text></Pressable>
  <Pressable accessibilityRole="button" disabled={profileBusy} onPress={()=>void actOnConnection('decline')} style={s.requestSecondary}><Text style={s.requestSecondaryText}>{t('Decline')}</Text></Pressable>
 </View>:null}</>:null}{friendError?<Text accessibilityLiveRegion="polite" style={s.personHint}>{connectionProfileId?t(friendError):friendError}</Text>:null}</>}</ScrollView> :panel==='person'&&connectionProfileId?<View style={s.personPage}>
  {connectionProfileLoading?<ActivityIndicator color={MAGENTA}/>:<>
   <Text style={s.personValue}>{t('This profile is unavailable.')}</Text>
   <Pressable accessibilityRole="button" style={s.profileMessageLink} onPress={()=>{setConnectionProfileLoading(true);setConnectionProfileAttempt(x=>x+1);}}>
    <Text style={s.profileMessageLinkText}>{t('Try again')}</Text>
   </Pressable>
  </>}
 </View>:panel==='group'?<MessageGroupManager conversationId={groupConversationId} onBack={()=>void openPanel('inbox')} onCreated={id=>{setGroupConversationId(undefined);void openPanel('inbox');void load();openedFromNotification.current=null;void supabase.from('conversations').select('id,title,participant_ids,updated_at,feature,ref_id,business_id').eq('id',id).single().then(({data})=>{if(data)void openConversation(data as Conversation);});}}/>:panel==='marketing'?<MessageMarketingManager onBack={()=>void openPanel('inbox')}/>:panel!=='inbox'?<ScrollView contentContainerStyle={{padding:16}}>{panel==='contacts'?<>{acceptedFriendId?<View style={s.acceptedBanner}><View style={{flex:1}}><Text style={s.acceptedTitle}>{msg("Friend request accepted")}</Text><Text style={s.acceptedDetail}>{msg("You're connected. You can now message each other.")}</Text></View><Pressable onPress={()=>{const peer=acceptedFriendId;setAcceptedFriendId(null);void messageFriend(peer);}} style={s.acceptedMessage}><Text style={s.acceptedMessageText}>{msg("Message")}</Text></Pressable></View>:null}<Pressable style={s.simpleRow} onPress={()=>void openPanel('addFriend')}><Text style={s.conversationTitle}>{msg("Add friend")}</Text></Pressable>
 {friendships.map(f=><Pressable key={f.id} onPress={()=>void viewContact(f.requester_id===currentUserId?f.recipient_id:f.requester_id,f.status)} style={s.simpleRow}>{contactProfiles[f.requester_id===currentUserId?f.recipient_id:f.requester_id]?.avatar_url?<Image source={{uri:contactProfiles[f.requester_id===currentUserId?f.recipient_id:f.requester_id].avatar_url!}} style={s.contactAvatar}/>:<Image source={{uri:DEFAULT_AVATAR}} style={s.contactAvatar} resizeMode="cover"/>}<View style={{flex:1}}><Text style={s.conversationTitle}>{friendDisplayName(f.requester_id===currentUserId?f.recipient_id:f.requester_id)}</Text><Text style={s.preview}>{f.status==='pending'?(f.requester_id===currentUserId?'Request sent':'Friend request'):f.status==='accepted'?'Contact':f.status}</Text></View>{f.recipient_id===currentUserId&&f.status==='pending'?<View style={{flexDirection:'row',gap:18}}><Pressable onPress={()=>void respondFriend(f.id,'accepted')}><Text style={{color:MAGENTA}}>{msg("Accept")}</Text></Pressable><Pressable onPress={()=>void respondFriend(f.id,'declined')}><Text style={{color:MUTED}}>{msg("Decline")}</Text></Pressable></View>:null}</Pressable>)}</>:panel==='friendRequests'?<>{/* Full friend request list */}<View style={s.requestTabs}>{(['received','sent'] as const).map(tab=><Pressable key={tab} onPress={()=>setRequestTab(tab)} style={[s.requestTab,requestTab===tab&&s.requestTabActive]}><Text style={[s.requestTabText,requestTab===tab&&s.requestTabTextActive]}>{tab==='received'?'Received':'Sent'} ({friendships.filter(f=>f.status==='pending'&&(tab==='received'?f.recipient_id===currentUserId:f.requester_id===currentUserId)).length})</Text></Pressable>)}</View><View style={s.requestSection}>{requestTab==='received'?(friendships.filter(f=>f.status==='pending'&&f.recipient_id===currentUserId).length?friendships.filter(f=>f.status==='pending'&&f.recipient_id===currentUserId).map(f=><View key={f.id} style={s.requestRow}><Pressable style={s.requestPerson} onPress={()=>void viewContact(f.requester_id,f.status)}><Image source={{uri:contactProfiles[f.requester_id]?.avatar_url||DEFAULT_AVATAR}} style={s.contactAvatar}/><View style={{flex:1}}><Text style={s.conversationTitle}>{friendDisplayName(f.requester_id)}</Text><Text style={s.preview}>{msg("Wants to connect with you")}</Text></View></Pressable><Pressable accessibilityLabel={msg("Accept friend request")} style={s.requestAccept} onPress={()=>void respondFriend(f.id,'accepted')}><Text style={s.requestAcceptText}>{msg("Accept")}</Text></Pressable><Pressable accessibilityLabel={msg("Decline friend request")} style={s.requestSecondary} onPress={()=>void respondFriend(f.id,'declined')}><Text style={s.requestSecondaryText}>{msg("Decline")}</Text></Pressable></View>):<Text style={s.addHint}>{msg("No incoming requests")}</Text>):(friendships.filter(f=>f.status==='pending'&&f.requester_id===currentUserId).length?friendships.filter(f=>f.status==='pending'&&f.requester_id===currentUserId).map(f=><View key={f.id} style={s.requestRow}><Pressable style={s.requestPerson} onPress={()=>void viewContact(f.recipient_id,f.status)}><Image source={{uri:contactProfiles[f.recipient_id]?.avatar_url||DEFAULT_AVATAR}} style={s.contactAvatar}/><View style={{flex:1}}><Text style={s.conversationTitle}>{friendDisplayName(f.recipient_id)}</Text><Text style={s.preview}>{msg("Request sent · View profile")}</Text></View></Pressable><Pressable accessibilityLabel={msg("Delete sent friend request")} style={s.requestSecondary} onPress={()=>Alert.alert(msg('Delete friend request?'),msg('This will cancel your pending request.'),[{text:msg('Keep request'),style:'cancel'},{text:msg('Delete request'),style:'destructive',onPress:()=>void deletePendingRequest(f.id)}])}><Text style={s.requestSecondaryText}>{msg("Delete")}</Text></Pressable></View>):<Text style={s.addHint}>{msg("No pending sent requests")}</Text>)}</View></>:panel==='addFriend'?<><Text style={s.addIntro}>{msg("Find people on Wantiss")}</Text><View style={s.friendSearch}><TextInput keyboardAppearance={dark?'dark':'light'} value={friendQuery} onChangeText={v=>{setFriendQuery(v);setScannedFriendId(null);setFriendError('');}} placeholder={msg("Wantiss ID, phone, or email")} placeholderTextColor={MUTED} style={[s.searchInput,{flex:1,backgroundColor:"transparent"}]} autoCapitalize="none" keyboardType="default"/><Pressable accessibilityLabel={msg("Scan Wantiss QR code")} onPress={()=>void openScanner()} style={s.scanAction}><MaterialCommunityIcons name="qrcode-scan" size={21} color={INK}/></Pressable></View>{friendQuery.trim().includes("@")?(emailSearching?<Text style={s.addHint}>{msg("Searching for account…")}</Text>:emailMatch?<View style={{paddingVertical:10,flexDirection:"row",alignItems:"center",gap:10}}><Image source={{uri:emailMatch.avatar||DEFAULT_AVATAR}} style={{width:42,height:42,borderRadius:21}}/><Text style={{color:INK,fontSize:14,fontWeight:"600",flex:1}}>{emailMatch.name}</Text></View>:<Text style={s.addHint}>{msg("No matching account found for this email.")}</Text>):null}{!emailMatch?<Text style={s.addHint}>{msg("Enter a Wantiss ID, phone number, email address, or scan their personal QR code.")}</Text>:null}{scannerOpen?<View style={s.scannerWrap}>{cameraPermission?.granted?<CameraView style={{flex:1}} facing="back" active={scannerOpen} barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={scanLock.current?undefined:onQrScanned}/>:<View style={s.permissionPanel}><MaterialCommunityIcons name="camera-outline" size={32} color="#FFFFFF"/><Text style={s.permissionTitle}>{msg("Camera access needed")}</Text><Text style={s.permissionBody}>{msg("Enable camera access to scan live, or upload a QR photo below.")}</Text><Pressable style={s.permissionButton} onPress={()=>{if(cameraPermission?.canAskAgain===false)void Linking.openSettings();else void requestCameraPermission();}}><Text style={{color:INK,fontWeight:'600'}}>{cameraPermission?.canAskAgain===false?'Open camera settings':'Allow camera access'}</Text></Pressable></View>}<View pointerEvents="none" style={s.scanFrame}/><View style={s.scanBottomActions}><Pressable disabled={scanBusy} onPress={()=>void scanFromPhotos()} style={s.uploadButton}><MaterialCommunityIcons name="upload-outline" size={17} color={INK}/><Text style={s.uploadButtonText}>{scanBusy?'Reading…':'Upload QR photo'}</Text></Pressable></View><Pressable onPress={()=>setScannerOpen(false)} style={s.scanClose}><Text style={{color:'#FFF',fontSize:13}}>{msg("Close scanner")}</Text></Pressable></View>:null}<Pressable onPress={()=>void requestFriend()} style={s.simpleRow}><Text style={{color:MAGENTA}}>{msg("Send friend request")}</Text></Pressable><View style={s.requestSection}><View style={s.requestHeading}><Text style={s.suggestionsTitle}>{msg("Received requests")}</Text><Pressable accessibilityLabel={msg("See all received friend requests")} onPress={()=>{setRequestTab('received');void openPanel('friendRequests');}}><Text style={s.requestSeeAll}>{msg("See all")}</Text></Pressable></View>{friendships.filter(f=>f.status==='pending'&&f.recipient_id===currentUserId).length?friendships.filter(f=>f.status==='pending'&&f.recipient_id===currentUserId).slice(0,3).map(f=><View key={f.id} style={s.requestRow}><Pressable style={s.requestPerson} onPress={()=>void viewContact(f.requester_id,f.status)}><Image source={{uri:contactProfiles[f.requester_id]?.avatar_url||DEFAULT_AVATAR}} style={s.contactAvatar}/><View style={{flex:1}}><Text style={s.conversationTitle}>{contactProfiles[f.requester_id]?.full_name||'Wantiss member'}</Text><Text style={s.preview}>{msg("Wants to connect with you")}</Text></View></Pressable><Pressable accessibilityLabel={msg("Accept friend request")} style={s.requestAccept} onPress={()=>void respondFriend(f.id,'accepted')}><Text style={s.requestAcceptText}>{msg("Accept")}</Text></Pressable><Pressable accessibilityLabel={msg("Decline friend request")} style={s.requestSecondary} onPress={()=>void respondFriend(f.id,'declined')}><Text style={s.requestSecondaryText}>{msg("Decline")}</Text></Pressable></View>):<Text style={s.addHint}>{msg("No incoming requests")}</Text>}</View><View style={s.requestSection}><View style={s.requestHeading}><Text style={s.suggestionsTitle}>{msg("Sent requests")}</Text><Pressable accessibilityLabel={msg("See all sent friend requests")} onPress={()=>{setRequestTab('sent');void openPanel('friendRequests');}}><Text style={s.requestSeeAll}>{msg("See all")}</Text></Pressable></View>{friendships.filter(f=>f.status==='pending'&&f.requester_id===currentUserId).length?friendships.filter(f=>f.status==='pending'&&f.requester_id===currentUserId).slice(0,3).map(f=><View key={f.id} style={s.requestRow}><Pressable style={s.requestPerson} onPress={()=>void viewContact(f.recipient_id,f.status)}><Image source={{uri:contactProfiles[f.recipient_id]?.avatar_url||DEFAULT_AVATAR}} style={s.contactAvatar}/><View style={{flex:1}}><Text style={s.conversationTitle}>{contactProfiles[f.recipient_id]?.full_name||'Wantiss member'}</Text><Text style={s.preview}>{msg("Request sent · View profile")}</Text></View></Pressable><Pressable accessibilityLabel={msg("Delete sent friend request")} style={s.requestSecondary} onPress={()=>Alert.alert(msg('Delete friend request?'),msg('This will cancel your pending request.'),[{text:msg('Keep request'),style:'cancel'},{text:msg('Delete request'),style:'destructive',onPress:()=>void deletePendingRequest(f.id)}])}><Text style={s.requestSecondaryText}>{msg("Delete")}</Text></Pressable></View>):<Text style={s.addHint}>{msg("No pending sent requests")}</Text>}</View><View style={s.suggestionsHead}><Text style={s.suggestionsTitle}>{msg("People you may know")}</Text><Text style={s.addHint}>{msg("Based on mutual connections")}</Text></View>{suggestedPeople.length?suggestedPeople.map(p=><Pressable key={p.id} style={s.simpleRow} onPress={()=>{setScannedFriendId(p.id);setFriendQuery(p.number||p.name);setPersonPreview({id:p.id,name:p.name,avatar:p.avatar,number:p.number,bio:null,status:'none'});setPanel('person');void loadPersonExtras(p.id);}}><Image source={{uri:p.avatar||DEFAULT_AVATAR}} style={s.contactAvatar}/><View style={{flex:1}}><Text style={s.conversationTitle}>{p.name}</Text><Text style={s.preview}>{msg("View profile")}</Text></View><MaterialCommunityIcons name="chevron-right" size={19} color={MUTED}/></Pressable>):<Text style={s.addHint}>{msg("Suggestions will appear when you have mutual connections.")}</Text>}</>:null}{friendError?<Text style={s.body}>{friendError}</Text>:null}</ScrollView>:activeConversation?<View style={conversationVisuals.canvas} testID="main-conversation-new-layout" accessibilityElementsHidden={!!conversationPage||chatQuickMenu||conversationSettingsOpen} importantForAccessibility={conversationPage||chatQuickMenu||conversationSettingsOpen?'no-hide-descendants':'auto'}>{error?<Text style={s.body}>{error}</Text>:null}
 <ScrollView ref={chatScroll} style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chatTimeline} onLayout={()=>{if(chatNearEnd.current)chatScroll.current?.scrollToEnd({animated:false});}} onContentSizeChange={()=>{if(chatNearEnd.current)chatScroll.current?.scrollToEnd({animated:false});}} onScroll={e=>{const {contentOffset,layoutMeasurement,contentSize}=e.nativeEvent;const wasNearEnd=chatNearEnd.current;chatNearEnd.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-80;setChatAtEnd(chatNearEnd.current);if(!wasNearEnd&&chatNearEnd.current)void refreshMessages(activeConversation.id);}} scrollEventThrottle={32}>
 {activeConversation.feature==='general'&&scopedMessages.some(m=>decodeGeneralInquiry(m.body))?<Text style={{textAlign:'center',fontSize:10,color:MUTED,letterSpacing:0.4}}>{msg("PRODUCT INQUIRY")}</Text>:null}
 {scopedMessages.map(m=>{if(m.recalled_at)return <View key={m.id} onLayout={e=>{messageOffsets.current[m.id]=e.nativeEvent.layout.y;}} style={{flexDirection:'row',alignItems:'center'}}>{selectedMessages!==null?<MessageSelectionToggle tone={interactionTone} translate={msg} checked={selectedMessages.includes(m.id)} onPress={()=>selectMessage(m.id)}/>:null}<Pressable ref={node=>{messageTargets.current[m.id]=node;}} onLongPress={e=>openMessageMenu(m,e)} onPress={selectedMessages!==null?()=>selectMessage(m.id):undefined} style={{flex:1}}><RecalledMessage mine={m.sender_id===currentUserId} tone={interactionTone} translate={msg}/></Pressable></View>;const quoted=quotedMessage(scopedMessages,m.conversation_id,m.reply_to_id);const inquiry=activeConversation.feature==='general'?decodeGeneralInquiry(m.body):null;const mine=m.sender_id===currentUserId;const avatar=mine?contactProfiles[currentUserId]?.avatar_url:contactProfiles[m.sender_id]?.avatar_url||identityAvatar;return <View key={m.id} onLayout={e=>{messageOffsets.current[m.id]=e.nativeEvent.layout.y;}} style={[conversationVisuals.row,mine&&conversationVisuals.mine,highlightMessage===m.id&&{backgroundColor:dark?colors.pink:'#F3D9E9',borderRadius:6}]}>
 {selectedMessages!==null?<MessageSelectionToggle tone={interactionTone} translate={msg} checked={selectedMessages.includes(m.id)} onPress={()=>selectMessage(m.id)}/>:null}
 {!mine?(activeConversation.feature==='general'?<ChatMerchantMark name={identityName} size={31}/>:<Image source={{uri:avatar||DEFAULT_AVATAR}} style={conversationVisuals.avatar}/>):null}
 <View pointerEvents={selectedMessages!==null?'none':'auto'} style={[conversationVisuals.column,mine&&conversationVisuals.ownColumn,selectedMessages!==null&&{maxWidth:'68%'}]}>
 {!mine&&activeConversation.feature!=='friends'?<Text style={conversationVisuals.sender}>{contactProfiles[m.sender_id]?.full_name||identityName}</Text>:null}
 {inquiry?<Pressable ref={node=>{messageTargets.current[m.id]=node;}} onLongPress={e=>openMessageMenu(m,e)} delayLongPress={350}><GeneralInquiryCard inquiry={inquiry} dark={dark} context={generalInquiry}
  selection={inquirySelections[generalChatSelectionKey(inquiry.market_id,inquiry.product_id)]}
  onService={item=>{Keyboard.dismiss();setComposerSurface(null);setAttachmentMenu(false);setInquiryPanel({kind:'service',marketId:item.market_id,productId:item.product_id,title:item.title});}}
  onAction={(product,action,selection)=>openInquiryProduct(inquiry.market_id,product,action,selection)}/></Pressable>:<Pressable ref={node=>{messageTargets.current[m.id]=node;}} accessibilityRole="button" accessibilityHint={msg('Hold for message actions')} onLongPress={e=>openMessageMenu(m,e)} delayLongPress={350} accessibilityActions={[{name:'longpress',label:msg('Message actions')}]} onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='longpress')openMessageMenu(m);}} style={[conversationVisuals.bubble,mine&&conversationVisuals.ownBubble,decodeAttachment(m.body)?.kind==='product'&&{backgroundColor:colors.surface},decodeStickerMessage(m.body)&&{backgroundColor:'transparent',padding:0,borderWidth:0}]}>{m.body.startsWith(VOICE_PREFIX)?<VoiceMessage body={m.body} conversationId={m.conversation_id} senderId={m.sender_id} messageId={m.id} tone={interactionTone} translate={msg}/>:<AttachmentMessage body={m.body} onLongPress={e=>openMessageMenu(m,e)} onOpenShop={id=>openWantissLink('wantiss://goodies/store/'+id)} onOpenHelpPay={id=>onOpenHelpPay?.(id,activeConversation.id)} onOpenWantissLink={openWantissLink} onOpenContact={(id,name,avatar)=>openChatProfile(id,'contact',{name,avatar})}/>}</Pressable>}
 {m.reply_to_id?<View style={{marginTop:4,maxWidth:'100%',minWidth:150}}><QuotePreview tone={interactionTone} translate={msg} name={quoted?messageName(quoted):undefined} body={messageQuoteText(quoted,msg)} onJump={quoted?()=>jumpToMessage(quoted.id):undefined}/></View>:null}
 <View style={s.chatMeta}><Text style={conversationVisuals.timestamp}>{new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</Text>{mine&&['general','goodies'].includes(activeConversation.feature||'')?<Text style={[conversationVisuals.timestamp,!m.read_at&&{color:interactionTone.accent}]}>{msg(m.read_at?'Read':'Unread')}</Text>:null}{mine&&activeConversation.feature==='friends'?<Text accessibilityLabel={m.read_at&&peerPrivacy?.show_read_receipts===true?'Read, two checkmarks':'Delivered, one checkmark'} style={[s.chatReceipt,{color:conversationAccent(activeConversation.feature)}]}>{m.read_at&&peerPrivacy?.show_read_receipts===true?'✓✓':'✓'}</Text>:null}</View>
 </View>{mine?<View style={conversationVisuals.avatar}>{avatar?<Image source={{uri:avatar}} style={conversationVisuals.avatar}/>:<ComposerIcon name="user" size={18} color={MUTED}/>}</View>:null}
 </View>;})}
 {selectedMessages===null&&hasServiceReply&&(shopRating.ready||shopRating.error)?<ServiceSatisfaction tone={interactionTone} translate={msg} score={shopRating.score} busy={shopRating.busy} editing={ratingEditing} onEdit={()=>setRatingEditing(true)} onRate={score=>void rateService(score)} error={shopRating.error?'Could not load service rating':undefined} onRetry={()=>void shopRating.refresh()}/>:null}
 </ScrollView>
 {selectedMessages!==null?<MessageBulkToolbar count={selectedMessages.length} busy={deleteBusy} tone={interactionTone} translate={msg} onCancel={()=>setSelectedMessages(null)} onDelete={()=>deleteMessages(selectedMessages)}/>:null}
 <View style={{display:selectedMessages===null?'flex':'none'}}>
 {activeConversation.feature==='general'&&!chatAtEnd&&scopedMessages.some(m=>m.sender_id!==currentUserId&&!m.read_at)?<Pressable accessibilityRole="button" onPress={()=>{chatNearEnd.current=true;setChatAtEnd(true);chatScroll.current?.scrollToEnd({animated:true});void refreshMessages(activeConversation.id);}} style={{alignSelf:'flex-end',margin:8,paddingHorizontal:12,paddingVertical:8,backgroundColor:colors.surface,borderRadius:20}}><Text style={{color:MAGENTA}}>⌄ {scopedMessages.filter(m=>m.sender_id!==currentUserId&&!m.read_at).length} new messages</Text></Pressable>:null}
 {error&&activeConversation.feature==='general'?<Pressable onPress={()=>void refreshMessages(activeConversation.id)} style={{padding:9}}><Text style={{color:MAGENTA}}>{msg("Could not refresh messages · Retry")}</Text></Pressable>:null}
 {activeConversation.feature==='general'&&generalInquiry&&pendingInquiry&&!shareProductOpen?<PendingGeneralInquiry context={generalInquiry} dark={dark} busy={inquiryBusy} onSend={()=>void sendInquiry(generalInquiry.product)} onDismiss={()=>setPendingInquiry(false)}/>:null}
 {shareProductOpen&&activeConversation.feature==='general'?<View style={{padding:12,gap:8,backgroundColor:colors.surface}}>
  <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:INK,fontWeight:'600'}}>{msg("Share a shop product")}</Text><Pressable onPress={()=>setShareProductOpen(false)}><Text style={{color:MAGENTA}}>{msg("Close")}</Text></Pressable></View>
  {inquiryMarket?<><TextInput value={productSearch} onChangeText={setProductSearch} placeholder={msg("Search this shop")} placeholderTextColor={MUTED} style={{color:INK,padding:9,borderWidth:1,borderColor:colors.line,borderRadius:8}}/>
   {productSearching?<ActivityIndicator color={MAGENTA}/>:inquiryProductError?<Text style={{color:MUTED}}>{msg("Could not load products. Reopen to retry.")}</Text>:<ScrollView style={{maxHeight:180}} keyboardShouldPersistTaps="handled">{inquiryProducts.map(product=><Pressable key={product.id} accessibilityRole="button" disabled={inquiryBusy} onPress={()=>void sendInquiry(product)} style={{flexDirection:'row',gap:8,paddingVertical:9}}><Text style={{flex:1,color:INK}} numberOfLines={2}>{product.title}</Text><Text style={{color:MAGENTA}}>{generalMoney(product.price_minor,product.currency)}</Text></Pressable>)}{!inquiryProducts.length?<Text style={{color:MUTED}}>{msg("No matching products")}</Text>:null}</ScrollView>}</>:<Text style={{color:MUTED}}>{msg("Open the listing in General shopping to share another product.")}</Text>}
 </View>:null}
 {activeConversation.feature==='general'&&shopReviewable&&!shareProductOpen?<Pressable accessibilityRole="button" onPress={()=>{Keyboard.dismiss();setShopReviewOpen(true);}} style={{alignSelf:'flex-start',marginHorizontal:10,marginBottom:7,paddingHorizontal:10,paddingVertical:8,borderRadius:7,backgroundColor:colors.surface}}><Text style={{color:INK}}>☺  Rate shop</Text></Pressable>:null}
 {attachmentProgress?<View style={{paddingHorizontal:15,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:8}}><ActivityIndicator size="small" color={MAGENTA}/><Text style={{color:MAGENTA}}>{attachmentProgress}</Text></View>:null}{retryAttachment?.conversationId===activeConversation.id&&!attachmentBusy?<Pressable onPress={()=>void sendAttachment(retryAttachment.item,retryAttachment.uri,retryAttachment.size)} style={{padding:9}}><Text style={{color:MAGENTA}}>Retry failed attachment: {retryAttachment.item.name}</Text></Pressable>:null}{contactShareOpen?<View style={s.contactPanel}><View style={s.contactHeader}><Text style={s.contactTitle}>{msg("Share a contact card")}</Text><Pressable accessibilityRole="button" accessibilityLabel={msg("Close contact picker")} onPress={closeContactPicker} style={conversationVisuals.iconButton}><ComposerIcon color={INK} name="x" size={19}/></Pressable></View><ConversationContactPicker dark={dark} friends={shareFriends} loading={shareFriendsLoading} error={shareFriendsError} onRetry={()=>void loadShareFriends()} disabled={attachmentBusy} onSelect={id=>{const friend=shareFriends.find(p=>p.id===id);if(!friend)return;closeContactPicker();void sendAttachment({kind:'contact',name:friend.name,reference:friend.id,image:friend.avatar});}}/></View>:null}{shareProductOpen&&activeConversation.feature!=='general'&&<View style={{padding:12,gap:8,backgroundColor:dark?colors.pink:'#FFF7FB'}}><Text style={{color:INK,fontWeight:'600'}}>{msg("Share a Goodies product")}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={{gap:7}}>{(['Explore','Recent','Cart','Saved','Purchased'] as const).map(tab=><Pressable key={tab} onPress={()=>setProductTab(tab)} style={{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:productTab===tab?MAGENTA:dark?colors.surface:'#FFFFFF'}}><Text style={{color:productTab===tab?(dark?darkConversationPalette.canvas:'#FFF'):INK,fontSize:12,fontWeight:'600'}}>{tab}</Text></Pressable>)}</ScrollView>{productTab!=='Explore'?<Text style={{fontSize:11,color:MUTED}}>{productTab} collection</Text>:null}<TextInput keyboardAppearance={dark?'dark':'light'} value={productSearch} onChangeText={setProductSearch} placeholder={msg("Search products")} placeholderTextColor={MUTED} style={{borderWidth:1,borderColor:dark?colors.line:'#EBD6E4',padding:9,borderRadius:8,color:INK}}/>{productSearching?<ActivityIndicator color={MAGENTA}/>:null}<ScrollView style={{maxHeight:180}} keyboardShouldPersistTaps="handled">{(productTab==='Explore'?productResults:productDemo?productResults.slice(productTab==='Recent'?0:productTab==='Cart'?1:productTab==='Saved'?2:3,productTab==='Recent'?6:productTab==='Cart'?5:productTab==='Saved'?6:7):[]).map(product=><Pressable key={product.id} onPress={()=>{void sendAttachment({kind:'product',name:product.name,price:product.price,image:product.photo_url||undefined,reference:'wantiss://goodies/product/'+product.id});setShareProductOpen(false);}} style={{paddingVertical:9,flexDirection:'row',alignItems:'center',gap:8}}>{product.photo_url?<Image source={{uri:product.photo_url}} style={{width:38,height:38,borderRadius:6}}/>:null}<Text style={{flex:1,color:INK}} numberOfLines={1}>{product.name}{productTab!=='Explore'?'':''}</Text><Text style={{color:MAGENTA}}>₱{product.price.toFixed(2)}</Text></Pressable>)}</ScrollView><Text style={{color:MUTED,fontSize:12}}>{msg("Or share a product link")}</Text><TextInput keyboardAppearance={dark?'dark':'light'} value={productUrl} onChangeText={setProductUrl} placeholder={msg("Paste Wantiss product URL")} placeholderTextColor={MUTED} autoCapitalize="none" style={{borderWidth:1,borderColor:dark?colors.line:'#EBD6E4',padding:9,borderRadius:8,color:INK}}/><View style={{flexDirection:'row',gap:16}}><Pressable onPress={()=>{const url=productUrl.trim();if(!isWantissLink(url)||!/^wantiss:\/\/goodies\/product\//i.test(url)){Alert.alert(msg('Link not allowed'),msg('Only Wantiss product links can be shared.'));return;}void sendAttachment({kind:'product',name:'Shared product',reference:url});setShareProductOpen(false);setProductUrl('');}}><Text style={{color:MAGENTA,fontWeight:'700'}}>{msg("Share")}</Text></Pressable><Pressable onPress={()=>setShareProductOpen(false)}><Text style={{color:MUTED}}>{msg("Cancel")}</Text></Pressable></View></View>}{replyTarget?.conversationId===activeConversation.id?<View style={{paddingHorizontal:10,paddingTop:4}}><QuotePreview tone={interactionTone} translate={msg} name={quoteTarget?messageName(quoteTarget):undefined} body={messageQuoteText(quoteTarget,msg)} onDismiss={()=>setReplyTarget(null)}/></View>:null}<View style={[conversationVisuals.composer,dark&&{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:darkConversationPalette.line},{paddingBottom:composerSurface||attachmentMenu?6:Math.max(8,insets.bottom)}]}>
 <Pressable accessibilityRole="button" accessibilityLabel={composerSurface==='voice'?'Switch to keyboard':'Voice input'} onPress={()=>toggleComposerSurface('voice')} style={conversationVisuals.iconButton}><ComposerIcon color={INK} name={composerSurface==='voice'?'keyboard':'mic'}/></Pressable>
 <View style={conversationVisuals.inputWrap}><TextInput keyboardAppearance={dark?'dark':'light'} ref={chatInput} editable={composerSurface!=='voice'} value={draft} onChangeText={updateDraft} onFocus={()=>{setComposerSurface(null);setAttachmentMenu(false);}} maxLength={activeConversation.feature==='goodies'?2000:undefined} placeholder={msg("Message...")} placeholderTextColor={MUTED} multiline style={conversationVisuals.input}/><Pressable accessibilityRole="button" accessibilityLabel={msg("Emoji")} onPress={()=>toggleComposerSurface('emoji')} style={conversationVisuals.inputAction}><ComposerIcon color={INK} name={composerSurface==='emoji'?'keyboard':'smile'} size={21}/></Pressable></View>
 {draft.trim()&&composerSurface!=='emoji'&&composerSurface!=='voice'?<Pressable accessibilityRole="button" accessibilityLabel={msg("Send message")} disabled={sending} onPress={()=>{chatNearEnd.current=true;void sendMessage();}} style={conversationVisuals.iconButton}><ComposerIcon name="send" color={conversationAccent(activeConversation.feature)}/></Pressable>:null}
 <Pressable accessibilityRole="button" accessibilityLabel={msg("Share product")} disabled={attachmentBusy} onPress={()=>{Keyboard.dismiss();setComposerSurface(null);setAttachmentMenu(false);closeContactPicker();setShareProductOpen(v=>!v);}} style={conversationVisuals.iconButton}><ComposerIcon color={INK} name="shopping-bag"/></Pressable>
 <Pressable accessibilityRole="button" accessibilityLabel={msg("More communication actions")} accessibilityState={{expanded:attachmentMenu}} disabled={attachmentBusy} onPress={()=>{Keyboard.dismiss();setComposerSurface(null);setShareProductOpen(false);closeContactPicker();setAttachmentMenu(v=>!v);}} style={conversationVisuals.iconButton}><ComposerIcon color={INK} name={attachmentMenu?'x-circle':'plus-circle'}/></Pressable>
 </View>
 {composerSurface==='voice'?<View style={{paddingBottom:Math.max(8,insets.bottom)}}><VoiceRecorder key={activeConversation.id+':'+currentUserId} tone={interactionTone} translate={msg} disabled={sending||attachmentBusy||!!conversationFlags[activeConversation.id]?.blocked_peer_id} onClose={()=>setComposerSurface(null)} onSend={async note=>{
 const thread=activeRef.current;if(!thread||thread.id!==activeConversation.id||!currentUserId||sendLock.current||attachmentBusy||conversationFlags[thread.id]?.blocked_peer_id)return false;
 sendLock.current=true;setSending(true);
 try{const target=replyTarget?.conversationId===thread.id?replyTarget.id:undefined;await sendVoiceNote(thread.id,currentUserId,note,target);
 if(activeRef.current?.id===thread.id){setReplyTarget(null);chatNearEnd.current=true;void refreshMessages(thread.id);}return true;
 }catch{return false;}finally{sendLock.current=false;setSending(false);}
 }}/></View>:null}
 {composerSurface==='emoji'?<View style={{paddingBottom:Math.max(8,insets.bottom)}}><WantissStickerPicker dark={dark} ink={INK} surface={colors.surface} muted={MUTED} key={activeConversation.id+':'+currentUserId} owner={currentUserId} disabled={sending||attachmentBusy} onSend={key=>{chatNearEnd.current=true;return sendMessage(key);}} onKeyboard={()=>toggleComposerSurface('emoji')} renderEmoji={()=><EmojiComposer dark={dark} nativeOnly tab="emoji" onTab={()=>{}} draft={draft} recent={recentEmojis} favorites={[]} onEmoji={emoji=>{updateDraft(draft+emoji);setRecentEmojis(previous=>[emoji,...previous.filter(v=>v!==emoji)].slice(0,8));}} onBackspace={()=>updateDraft(Array.from(draft).slice(0,-1).join(''))} onSend={()=>{chatNearEnd.current=true;void sendMessage();}} onSticker={()=>{}} onOpen={()=>{}} disabled={sending}/>}/></View>:null}
 {attachmentMenu?<View style={[s.chatActionGrid,{paddingBottom:Math.max(10,insets.bottom)}]}>{([{label:'Camera',icon:'camera',run:()=>void pickAttachment('camera')},{label:'Album',icon:'image',run:()=>void pickAttachment('image')},{label:'Files',icon:'folder',run:()=>void pickAttachment('document')},{label:'Products',icon:'shopping-bag',run:()=>{setAttachmentMenu(false);setShareProductOpen(true);}},{label:'Contact card',icon:'user',run:openContactPicker}] as const).map(action=><Pressable accessibilityRole="button" key={action.label} onPress={action.run} style={s.chatAction}><View style={s.chatActionTile}><ComposerIcon color={INK} name={action.icon} size={24}/></View><Text style={s.chatActionLabel}>{action.label}</Text></Pressable>)}</View>:null}</View></View>:loading?<View style={s.center}><ActivityIndicator color={MAGENTA}/><Text style={s.body}>{msg("Loading conversations…")}</Text></View>:error?<View style={s.center}><MaterialCommunityIcons name="alert-circle-outline" size={30} color={MAGENTA}/><Text style={s.body}>{error}</Text><Pressable onPress={()=>{setLoading(true);void load()}} style={s.retry}><Text style={{color:'#FFF',fontWeight:'700'}}>{msg("Try again")}</Text></Pressable></View>:items.length===0?<View style={s.center}><View style={s.icon}><MaterialCommunityIcons name="message-text-outline" size={30} color={MAGENTA}/></View><Text style={s.heading}>{msg("No conversations yet")}</Text><Text style={s.body}>{msg("When you start a conversation with someone on Wantiss, it will appear here.")}</Text></View>:<ScrollView contentContainerStyle={{padding:14}}>{items.filter(c=>(searchScope!=='Stores'||!searchOpen||c.feature==='goodies'||!!c.business_id)&&(searchScope!=='Groups'||!searchOpen||c.participant_ids.length>2)&&(!searchOpen||!searchQuery.trim()||searchScope==='History'||searchScope==='Contacts'||(c.title||'').toLowerCase().includes(searchQuery.trim().toLowerCase())||(lastMessages[c.id]?.body||'').toLowerCase().includes(searchQuery.trim().toLowerCase()))).sort((a,b)=>Number(!!conversationFlags[b.id]?.pinned)-Number(!!conversationFlags[a.id]?.pinned)||new Date(b.updated_at).getTime()-new Date(a.updated_at).getTime()).map(c=><Pressable key={c.id} testID={'main-inbox-thread-'+c.id} accessibilityRole="button" onPress={()=>void openConversation(c)} style={s.row}>{c.feature==='goodies'&&c.ref_id&&storeCovers[c.ref_id]?<Image source={{uri:storeCovers[c.ref_id]}} style={{width:44,height:44,borderRadius:12,marginRight:12}} resizeMode="cover"/>:c.feature==='friends'&&c.participant_ids?.find(id=>id!==currentUserId)&&contactProfiles[c.participant_ids.find(id=>id!==currentUserId)!]?.avatar_url?<Image source={{uri:contactProfiles[c.participant_ids.find(id=>id!==currentUserId)!].avatar_url!}} style={{width:44,height:44,borderRadius:22,marginRight:12}}/>:<Image source={{uri:DEFAULT_AVATAR}} style={{width:44,height:44,borderRadius:22,marginRight:12}}/>}<View style={{flex:1}}><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={s.conversationTitle}>{conversationDisplayName(c)}</Text>{conversationFlags[c.id]?.pinned?<MaterialCommunityIcons name="pin" size={13} color={MAGENTA}/>:null}{conversationFlags[c.id]?.muted?<MaterialCommunityIcons name="bell-off-outline" size={13} color={MUTED}/>:null}{c.feature==='friends'&&isPeerOnline(peerStatuses[c.participant_ids?.find(id=>id!==currentUserId)||''])?<View style={{width:8,height:8,borderRadius:4,backgroundColor:'#22C55E'}}/>:null}</View><Text style={[s.preview,drafts[c.id]?s.draftPreview:null]} numberOfLines={1}>{drafts[c.id]?'Draft: '+drafts[c.id]:(decodeAttachment(lastMessages[c.id]?.body||'')?('Shared '+(decodeAttachment(lastMessages[c.id]?.body||'')?.kind==='store'?'a store: ':decodeAttachment(lastMessages[c.id]?.body||'')?.kind==='product'?'a product: ':'an attachment: ')+(decodeAttachment(lastMessages[c.id]?.body||'')?.name||'')):stickerMessagePreview(generalInquiryPreview(lastMessages[c.id]?.body||'')))}</Text></View><View style={s.rowRight}><Text style={s.rowDate}>{formatConversationDate(lastMessages[c.id]?.created_at||c.updated_at,locale)}</Text>{!!unread[c.id]&&<View style={[s.badge,{backgroundColor:messageColor(c.feature)}]}><Text style={[s.badgeText,{color:contrastInk(messageColor(c.feature))}]}>{unread[c.id]}</Text></View>}</View></Pressable>)}</ScrollView>}
 {activeConversation&&conversationPage?<View style={s.conversationPage} accessibilityViewIsModal testID={'main-conversation-'+conversationPage}>
  <ChatHeader dark={dark} title={conversationPage==='search'?'Search messages':conversationPage==='products'?'Shared products':'Shared media'} onBack={()=>{Keyboard.dismiss();setConversationPage(null);}} onQuickMenu={()=>{Keyboard.dismiss();setChatQuickMenu(true);}}/>
  {conversationPage==='search'?<>
   <View style={s.conversationSearchField}><ConversationThinIcon name="search" size={18} color={MUTED}/><TextInput keyboardAppearance={dark?'dark':'light'} autoFocus accessibilityLabel={msg("Search this conversation")} placeholder={msg("Search this conversation")} placeholderTextColor={MUTED} value={conversationSearch} onChangeText={setConversationSearch} style={s.conversationSearchInput}/></View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:14,paddingBottom:Math.max(12,insets.bottom)}}>{conversationSearch.trim()?matchingMessages.length?matchingMessages.map(m=><Pressable key={m.id} accessibilityRole="button" onPress={()=>jumpToMessage(m.id)} style={s.conversationResult}><Text numberOfLines={2} style={s.settingsName}>{decodeAttachment(m.body)?.name||generalInquiryPreview(m.body)}</Text><Text style={s.preview}>{formatConversationDate(m.created_at,locale)}</Text></Pressable>):<Text style={s.body}>{msg("No matching messages in this conversation.")}</Text>:<Text style={s.body}>{msg("Search messages shared in this conversation only.")}</Text>}</ScrollView>
  </>:<ScrollView contentContainerStyle={{flexGrow:1,paddingBottom:Math.max(12,insets.bottom)}}><ConversationGallery dark={dark} items={mediaItems} products={conversationPage==='products'} onSelect={selectMedia}/></ScrollView>}
 </View>:null}
 {menuMessage?<MessageActionMenu tone={interactionTone} dark={dark} translate={msg} anchor={menuAnchor} onClose={()=>setMessageMenu(null)}
  onReply={!menuMessage.recalled_at?()=>{setReplyTarget({conversationId:menuMessage.conversation_id,id:menuMessage.id});setComposerSurface(null);setAttachmentMenu(false);setShareProductOpen(false);closeContactPicker();requestAnimationFrame(()=>chatInput.current?.focus());}:undefined}
  onShare={canForwardMessage(menuMessage,currentUserId,true)?()=>{Keyboard.dismiss();requestAnimationFrame(()=>setShareMessage(menuMessage));}:undefined}
  onReport={!menuMessage.recalled_at&&menuMessage.sender_id!==currentUserId?()=>Alert.alert(msg('Report this message?'),msg('This sends the selected message to Wantiss support for review.'),[{text:msg('Cancel'),style:'cancel'},{text:msg('Report'),onPress:()=>{void reportMessageToSupport(menuMessage).then(code=>Alert.alert(msg('Report submitted'),code)).catch(()=>Alert.alert(msg('Could not submit report'),msg('Please try again.')));}}]):undefined}
  onDelete={()=>deleteMessages([menuMessage.id])} onBulkDelete={()=>enterBulk(menuMessage.id)}
  onCopy={canCopyMessage(menuMessage)?()=>{void Clipboard.setStringAsync(menuMessage.body).catch(()=>Alert.alert(msg('Could not copy message')));}:undefined}
  onRecall={canRecallMessage(menuMessage,currentUserId)?()=>recallMessage(menuMessage):undefined}/>:null}
 {shareMessage&&activeConversation?.id===shareMessage.conversation_id?<ConversationSharePicker source={shareMessage} ownerId={currentUserId} tone={interactionTone} translate={msg} onClose={()=>setShareMessage(null)} onSent={()=>{void refreshMessages(shareMessage.conversation_id);void loadRef.current();}}/>:null}
 {activeConversation&&selectedMedia?<View style={[s.conversationPage,{zIndex:45}]} accessibilityViewIsModal><ChatHeader dark={dark} title={selectedMedia.title} onBack={()=>setSelectedMedia(null)}/><View style={{flex:1,justifyContent:'center',padding:18}}>{selectedMedia.kind==='photo'&&galleryUrls[selectedMedia.messageId]?<Image source={{uri:galleryUrls[selectedMedia.messageId]}} style={{width:'100%',height:300}} resizeMode="contain"/>:<AttachmentMessage body={scopedMessages.find(m=>m.id===selectedMedia.messageId)?.body||''} onOpenWantissLink={openWantissLink}/>}<Pressable accessibilityRole="button" onPress={()=>jumpToMessage(selectedMedia.messageId)} style={{padding:16,alignItems:'center'}}><Text style={{color:MAGENTA,fontSize:13}}>{msg("View in conversation")}</Text></Pressable></View></View>:null}
 {activeConversation&&conversationSettingsOpen?<ConversationSettingsDropdown pinned={!!flags?.pinned} muted={!!flags?.muted} blocked={!!flags?.blocked_peer_id} busy={preferenceBusy} canBlock={!!blockPeer}
 onClose={()=>setConversationSettingsOpen(false)} onProducts={()=>openConversationPage('products')} onMedia={()=>openConversationPage('media')}
 onPin={()=>toggleConversationFlag('pinned')} onMute={()=>toggleConversationFlag('muted')}
 onMembers={activeConversation.feature==='group'?()=>{setGroupConversationId(activeConversation.id);activeRef.current=null;setActiveConversation(null);void openPanel('group');}:undefined}
 onClear={()=>Alert.alert(msg('Clear conversation?'),msg('Older messages will be hidden for your account only.'),[{text:msg('Cancel'),style:'cancel'},{text:msg('Clear'),style:'destructive',onPress:()=>void saveConversationFlag({cleared_at:new Date().toISOString()})}])}
 onBlock={()=>{if(!blockPeer)return;if(flags?.blocked_peer_id){void saveConversationFlag({blocked_peer_id:null});return;}Alert.alert(msg('Block messages in this conversation?'),undefined,[{text:msg('Cancel'),style:'cancel'},{text:msg('Block'),style:'destructive',onPress:()=>void saveConversationFlag({blocked_peer_id:blockPeer})}]);}}/>:null}
 {activeConversation&&chatQuickMenu&&generalInquiry&&threadOnly&&onUniversalAction?<GeneralSignatureMenu close={()=>setChatQuickMenu(false)} onAction={key=>onUniversalAction(key,activeConversation.id)} testPrefix="general-shop-chat"/>:activeConversation&&chatQuickMenu?<PreviewChatQuickMenu dark={dark} page="menu" testID="main-conversation-quick-menu" inbox={inbox} feature={activeConversation.feature??'general'} reducedMotion={reducedMotion} onClose={()=>setChatQuickMenu(false)} onAction={key=>{setChatQuickMenu(false);if(key==='messages'){if(threadOnly){onBack();return;}setConversationPage(null);activeRef.current=null;setActiveConversation(null);if(connectionProfileId)setPanel('person');void load();return;}if(onUniversalAction)onUniversalAction(key,activeConversation.id);else Alert.alert(msg('Unavailable'),msg('This destination is not connected here.'));}}/>:null}
  {shopReviewOpen&&inquiryMarket&&reviewProductId?<GeneralCommunitySheet marketId={inquiryMarket} productId={reviewProductId} mode="reviews" onClose={()=>setShopReviewOpen(false)} onChanged={setShopCommunity}/>:null}
  {inquiryPanel&&ChatProductOverlay?<ChatProductOverlay destination={inquiryPanel} dark={dark} onClose={()=>setInquiryPanel(undefined)}
   onKeep={selection=>{if(inquiryPanel.kind!=='options')return;const key=generalChatSelectionKey(inquiryPanel.marketId,inquiryPanel.product.id);setInquirySelections(previous=>({...previous,[key]:selection}));setInquiryPanel(undefined);}}/>:null}
  {InquiryShopping&&inquiryDestination&&currentUserId?<InquiryShopping key={inquiryDestination.marketId+':'+inquiryDestination.product.id+':'+inquiryDestination.action}
  marketId={inquiryDestination.marketId} ownerId={currentUserId} dark={dark} showFeed={false} feedPager={inquiryFeedPager}
  request={inquiryNavigationReady?undefined:{kind:'inquiry',product:inquiryDestination.product,action:inquiryDestination.action,selection:inquiryDestination.selection}}
  onRequestHandled={()=>setInquiryNavigationReady(true)} onAvailability={()=>{}} onSearch={()=>{}}
  onExit={()=>setInquiryDestination(undefined)}
  renderFeed={()=>inquiryNavigationReady?null:<View style={[StyleSheet.absoluteFill,{backgroundColor:colors.surface,justifyContent:'center',alignItems:'center',gap:12,zIndex:100}]}><ActivityIndicator color={MAGENTA}/><Pressable onPress={()=>setInquiryDestination(undefined)}><Text style={{color:MAGENTA}}>{msg("Cancel opening product")}</Text></Pressable></View>}/>:null}
 </KeyboardAvoidingView>;
}
const lightMessagingPalette={ink:INK,muted:MUTED,accent:MAGENTA,pink:PINK,surface:'#FFFFFF',background:'#FFFFFF',line:'#EDE5E9'};
const useMessageTheme=()=>useCommerceTheme(s,lightMessagingPalette);
function PersonMomentsGrid({moments,styles:s,actions}:{moments:readonly ContactMoment[];styles:ReturnType<typeof useMessageTheme>['styles'];actions?:(id:string)=>React.ReactNode}) {
 const {colors,dark}=useMessageTheme();
 const {t}=useWantissLanguage();
 const [playing,setPlaying]=useState<ContactMoment>();
 return <View style={s.momentsGrid}>
  {[0,1].map(column=><View key={column} style={s.momentsColumn}>
   {moments.filter((_,index)=>index%2===column).map((moment,index)=><View key={moment.id} style={[s.momentsTile,!moment.has_photo&&!moment.image_url&&s.textMomentTile]}>
    {moment.has_video?<Pressable accessibilityRole="button" accessibilityLabel={t('Play Moment video')}
      disabled={!moment.video_url} onPress={()=>setPlaying(moment)}
      style={{height:150,alignItems:'center',justifyContent:'center'}}>
      <MaterialCommunityIcons name="play-circle-outline" size={34} color={colors.accent}/>
      <CreatorSignature path={moment.creator_signature}/>
     </Pressable>:moment.image_url?<View><Image source={{uri:moment.image_url}}
     style={[s.momentsTileImage,{height:column===0?(index%2===0?220:150):(index%2===0?155:230)}]}/><CreatorSignature path={moment.creator_signature}/></View>:null}
    {!!moment.body?.trim()&&(
     moment.has_photo||moment.image_url||moment.has_video?<Text style={s.momentsTileText}>{moment.body}</Text>
      :<TextMomentBubble body={moment.body} tint={colors.accent} dark={dark}/>
    )}
    {!moment.image_url&&!moment.has_video?<CreatorSignature path={moment.creator_signature} inline/>:null}
    {actions?.(moment.id)}
   </View>)}
  </View>)}
  {playing?.video_url?<MomentVideoModal momentId={playing.id} uri={playing.video_url} caption={playing.body} signature={playing.creator_signature} close={()=>setPlaying(undefined)}/>:null}
 </View>;
}

function ContactMomentsPreview({moments,onOpen}:{moments:readonly ContactMoment[];onOpen:()=>void}) {
 const {styles:s,colors,dark}=useMessageTheme();
 const {t}=useWantissLanguage();
 return <Pressable accessibilityRole="button" accessibilityLabel={t('View all Moments')}
  onPress={onOpen} testID="contact-moments-preview" style={({pressed})=>[s.momentPreviewRow,pressed&&{opacity:0.7}]}>
  <Text style={s.momentPreviewTitle}>{t('Moments')}</Text>
  <View style={s.momentPreviewStrip} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
   {moments.slice(0,contactMomentPreviewLimit).map(moment=><View key={moment.id} style={[s.momentPreviewTile,!moment.has_photo&&!moment.image_url&&s.textMomentTile]}>
    {moment.has_video?<MaterialCommunityIcons name="play-circle-outline" size={24} color={colors.accent}/>
     :moment.image_url?<Image source={{uri:moment.image_url}} style={StyleSheet.absoluteFill}/>
     :moment.body?.trim()?(moment.has_photo?<Text style={s.momentPreviewExcerpt} numberOfLines={2}>{moment.body.trim()}</Text>
       :<TextMomentBubble compact body={moment.body.trim()} tint={colors.accent} dark={dark}/>)
     :<MaterialCommunityIcons name="image-outline" size={18} color={colors.muted}/>}
    <CreatorSignature path={moment.creator_signature}/>
   </View>)}
  </View>
 </Pressable>;
}

function ContactMomentsFeed({personId,onOwnerChange}:{personId:string;onOwnerChange?:()=>void}) {
 const {styles:s,colors,dark}=useMessageTheme();
 const [discussion,setDiscussion]=useState<string>();
 const {t}=useWantissLanguage();
 const [items,setItems]=useState<ContactMoment[]>([]);
 const [next,setNext]=useState<MomentCursor|null>(null);
 const [supportsPrivacy,setSupportsPrivacy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [failed,setFailed]=useState(false);
 const [confirm,setConfirm]=useState<string>();
 const [deleting,setDeleting]=useState(false);
 const [deleteNotice,setDeleteNotice]=useState('');
 const deleteLock=useRef(false);

 function changePrivacy(id:string) {
  if(!onOwnerChange||!supportsPrivacy||deleteLock.current)return;
  const setPrivacy=async(privacy:'public'|'private')=>{
   if(deleteLock.current)return;
   deleteLock.current=true;
   setDeleting(true);
   setDeleteNotice('');
   try{
    await setContactMomentPrivacy(id,privacy);
    setItems(previous=>previous.map(item=>item.id===id?{...item,privacy_override:privacy}:item));
    onOwnerChange();
   }catch{setDeleteNotice(t('Could not change Moment privacy.'));}
   finally{deleteLock.current=false;setDeleting(false);}
  };
  const current=items.find(item=>item.id===id)?.privacy_override;
  Alert.alert(t('Moment privacy'),undefined,[
   {text:t('Cancel'),style:'cancel'},
   ...(current!=='public'?[{text:t('Make public'),onPress:()=>void setPrivacy('public')}]:[]),
   ...(current!=='private'?[{text:t('Make private'),onPress:()=>void setPrivacy('private')}]:[]),
  ]);
 }

 async function remove(id:string) {
  if(!onOwnerChange||deleteLock.current)return;
  deleteLock.current=true;
  setDeleting(true);
  setDeleteNotice('');
  try {
   const cleaned=await deleteContactMoment(id,personId);
   setItems(previous=>previous.filter(item=>item.id!==id));
   setConfirm(undefined);
   setDeleteNotice(cleaned?'Moment deleted.':'Moment deleted. The private photo could not be cleaned up.');
   onOwnerChange();
  } catch(reason) {
   setDeleteNotice(reason instanceof Error?reason.message:'Unable to delete this Moment.');
  } finally {
   deleteLock.current=false;
   setDeleting(false);
  }
 }
 const version=useRef(0);
 const pending=useRef(false);
 const load=useCallback(async(cursor?:MomentCursor)=>{
  if(pending.current)return;
  pending.current=true;
  const request=++version.current;
  setLoading(true);setFailed(false);
  try{
   const page=await readContactMoments(personId,contactMomentPageSize,cursor);
   if(request!==version.current)return;
   setItems(previous=>cursor?[...previous,...page.items]:page.items);
   setNext(page.next);
   setSupportsPrivacy(page.supportsPrivacy);
  }catch{
   if(request===version.current)setFailed(true);
  }finally{
   if(request===version.current){pending.current=false;setLoading(false);}
  }
 },[personId]);
 useEffect(()=>{
  void load();
  return()=>{version.current+=1;pending.current=false;};
 },[load]);
 return <View style={[s.personSection,s.momentsSection]} testID="contact-moments-feed">
  <Text style={s.momentsHeading}>{t('Moments')}</Text>
  {items.length?<PersonMomentsGrid moments={items} styles={s} actions={id=><View>
   <CommentButton c={profilePalette(dark)} label={t('Comments')} onPress={()=>setDiscussion(id)}/>
   {onOwnerChange&&supportsPrivacy?<Pressable accessibilityRole="button" disabled={deleting||loading}
    onPress={()=>changePrivacy(id)} style={s.profileMessageLink}>
    <Text style={s.profileMessageLinkText}>{t('Moment privacy')}</Text>
   </Pressable>:null}
   {onOwnerChange?(confirm===id?
   <View style={{padding:8,gap:6}}>
    <Pressable accessibilityRole="button" disabled={deleting} onPress={()=>void remove(id)} style={s.profileMessageLink}>
     <Text style={s.profileMessageLinkText}>Confirm delete</Text>
    </Pressable>
    <Pressable accessibilityRole="button" disabled={deleting} onPress={()=>setConfirm(undefined)} style={s.profileMessageLink}>
     <Text style={s.profileMessageLinkText}>Cancel</Text>
    </Pressable>
   </View>:
   <Pressable accessibilityRole="button" disabled={deleting||loading} onPress={()=>setConfirm(id)} style={s.profileMessageLink}>
    <Text style={s.profileMessageLinkText}>Delete Moment</Text>
   </Pressable>):null}
  </View>}/>:!loading&&!failed?<Text style={s.personSub}>{t('No visible moments yet')}</Text>:null}
  {discussion?<DiscussionModal kind="moment" id={discussion} close={()=>setDiscussion(undefined)}/>:null}
  {deleteNotice?<Text accessibilityLiveRegion="polite" style={s.personHint}>{deleteNotice}</Text>:null}
  {loading?<ActivityIndicator color={colors.accent}/>:failed||next?
   <Pressable accessibilityRole="button" onPress={()=>void load(next??undefined)} style={s.profileMessageLink}>
    <Text style={s.profileMessageLinkText}>{t(failed?'Try again':'Load more')}</Text>
   </Pressable>:null}
 </View>;
}

function ContactWishRecognition({counts,onOpen}:{counts:WishRecognitionCounts|null;onOpen:(direction:GiftDirection)=>void}) {
 const {styles:s,colors,dark}=useMessageTheme();
 const {locale,t}=useWantissLanguage();
 return <View style={s.contactRecognition} testID="contact-wish-recognition">
  {([
   {kind:'granted',label:'Wishes granted',tint:dark?'#E0BE72':'#886524'},
   {kind:'received',label:'Wishes came true',tint:colors.accent},
  ] as const).map(({kind,label,tint})=>{
   const count=counts?.[kind]?.toLocaleString(locale);
   return <Pressable key={kind} accessibilityRole="button"
    accessibilityLabel={count===undefined?t(label):t(label)+', '+count}
    onPress={()=>onOpen(kind)}
    style={s.contactRecognitionItem} testID={'contact-wish-'+kind}>
    <WishRecognitionMark kind={kind} count={count} tint={tint} dark={dark}/>
   </Pressable>;
  })}
 </View>;
}

const s=StyleSheet.create({
 momentPreviewRow:{gap:8,paddingVertical:4},
 momentPreviewTitle:{fontSize:18,fontWeight:'600',color:INK},
 momentPreviewStrip:{flexDirection:'row',gap:6},
 momentPreviewTile:{flex:1,maxWidth:'20%',aspectRatio:1,borderRadius:8,overflow:'hidden',backgroundColor:'#F4EEF2',justifyContent:'center',alignItems:'center'},
 textMomentTile:{backgroundColor:'transparent'},
 momentPreviewExcerpt:{fontSize:10,color:INK,paddingHorizontal:4},
 contactRecognition:{flexDirection:'row',alignItems:'center',flexShrink:0},
 contactRecognitionItem:{alignItems:'center',justifyContent:'center',minHeight:44,minWidth:44},
 profileStatCounts:{flex:1,flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',columnGap:14,rowGap:4},

chatTimeline:{paddingHorizontal:12,paddingTop:8,paddingBottom:26,gap:13},chatMeta:{flexDirection:'row',alignItems:'center',gap:5,marginTop:3},chatReceipt:{fontSize:12,color:MAGENTA,fontWeight:'400'},conversationPage:{position:'absolute',top:0,right:0,bottom:0,left:0,zIndex:40,backgroundColor:'#F5F2F4'},settingsIdentity:{backgroundColor:'#FFF',padding:16,flexDirection:'row',alignItems:'center',gap:10},settingsName:{fontSize:14,lineHeight:20,color:INK,fontWeight:'400'},conversationSearchField:{margin:12,backgroundColor:'#FFF',borderRadius:7,flexDirection:'row',alignItems:'center',paddingHorizontal:10,gap:8},conversationSearchInput:{flex:1,minHeight:42,fontSize:14,color:INK,fontWeight:'400'},conversationResult:{paddingVertical:11,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},contactPanel:{height:280,backgroundColor:'#FFF',paddingBottom:8},contactHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14},contactTitle:{fontSize:15,color:INK,fontWeight:'500'},chatActionGrid:{flexDirection:'row',flexWrap:'wrap',paddingTop:10,backgroundColor:'#F6F0F3'},chatAction:{width:'25%',alignItems:'center',gap:5,paddingBottom:12},chatActionTile:{width:55,height:55,backgroundColor:'#FFF',borderRadius:8,alignItems:'center',justifyContent:'center'},chatActionLabel:{fontSize:11,color:MUTED,textAlign:'center'},requestHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},requestSeeAll:{fontSize:12,color:MAGENTA,fontWeight:'500'},requestTabs:{flexDirection:'row',borderBottomWidth:1,borderBottomColor:'#EFEAF0',marginTop:8},requestTab:{flex:1,alignItems:'center',paddingVertical:13},requestTabActive:{borderBottomWidth:2,borderBottomColor:MAGENTA},requestTabText:{fontSize:13,color:MUTED},requestTabTextActive:{color:MAGENTA,fontWeight:'600'},requestSection:{marginTop:24,gap:10},requestRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#F2EFF2'},requestPerson:{flex:1,flexDirection:'row',alignItems:'center',gap:10,minWidth:0},requestAccept:{backgroundColor:MAGENTA,borderRadius:8,paddingHorizontal:12,paddingVertical:9},requestAcceptText:{color:'#FFFFFF',fontSize:12,fontWeight:'600'},requestSecondary:{paddingHorizontal:8,paddingVertical:9},requestSecondaryText:{fontSize:12,color:MUTED},acceptedBanner:{flexDirection:'row',alignItems:'center',gap:10,padding:14,marginVertical:10,backgroundColor:'#FFF5FB',borderRadius:12},acceptedTitle:{fontSize:13,fontWeight:'600',color:INK},acceptedDetail:{fontSize:12,color:MUTED,marginTop:4},acceptedMessage:{paddingHorizontal:4,paddingVertical:9},acceptedMessageText:{fontSize:13,fontWeight:'600',color:MAGENTA},profileFollow:{flexDirection:'row',alignItems:'center',gap:4,borderRadius:8,borderWidth:1,borderColor:'#E8D9E5',paddingVertical:8,paddingHorizontal:10},privacyTrack:{width:42,height:25,borderRadius:13,backgroundColor:'#E9E8ED',padding:3,justifyContent:'center',overflow:'hidden'},privacyTrackActive:{backgroundColor:MAGENTA},privacyThumb:{width:19,height:19,borderRadius:10,backgroundColor:'#FFFFFF'},privacyThumbActive:{alignSelf:'flex-end'},profileStats:{flexDirection:'row',alignItems:'center',gap:10,paddingBottom:18,borderBottomWidth:1,borderBottomColor:'#F0EDF0',marginBottom:14},profileStat:{fontSize:12,color:MUTED},profileStatNumber:{fontSize:15,fontWeight:'600',color:INK},profileActions:{flexDirection:'row',justifyContent:'flex-end',marginBottom:14},followButton:{flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderColor:'#EED8E8',paddingHorizontal:16,paddingVertical:10,borderRadius:10,alignSelf:'flex-start'},followText:{fontSize:13,color:MAGENTA,fontWeight:'500'},momentInput:{minHeight:76,borderWidth:1,borderColor:'#EDE8ED',borderRadius:10,padding:12,textAlignVertical:'top',fontSize:13,color:INK},momentCard:{paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#F2EEF2',gap:7},momentImage:{width:'100%',height:190,borderRadius:10},privacyRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:9},cancelRequest:{alignSelf:'center',padding:12,marginTop:8},cancelRequestText:{color:'#D92D36',fontSize:13},addIntro:{fontSize:16,fontWeight:'600',color:INK,marginBottom:12},addHint:{fontSize:12,color:MUTED,marginTop:10,lineHeight:18},suggestionsHead:{marginTop:30,marginBottom:12},suggestionsTitle:{fontSize:16,fontWeight:'600',color:INK},personPage:{padding:20,paddingBottom:55},personHero:{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:24},personAvatar:{width:76,height:76,borderRadius:20,backgroundColor:'#F8D7EA'},personNameRow:{flexDirection:'row',alignItems:'center',gap:6},personName:{flexShrink:1,fontSize:21,fontWeight:'600',color:INK},personSub:{fontSize:12,color:MUTED},momentsSection:{borderTopWidth:0},momentsHeading:{fontSize:18,fontWeight:'600',color:INK,marginBottom:10},momentsGrid:{flexDirection:'row',alignItems:'flex-start',gap:8},momentsColumn:{flex:1,gap:8},momentsTile:{width:'100%',borderRadius:12,overflow:'hidden',backgroundColor:'#F8F4F7'},momentsTileImage:{width:'100%',height:180},momentsTileText:{fontSize:12,color:INK,padding:9},personSection:{borderTopWidth:1,borderColor:'#F1EDF1',paddingVertical:22,gap:10},personLabel:{fontSize:13,color:MUTED},personValue:{fontSize:14,color:INK},profileMessageLink:{alignSelf:'stretch',alignItems:'center',justifyContent:'center',paddingVertical:10,marginTop:6},profileMessageLinkText:{color:MAGENTA,fontSize:14,fontWeight:'400',textAlign:'center'},personPrimary:{backgroundColor:MAGENTA,borderRadius:12,alignItems:'center',padding:15,marginTop:20},personPrimaryText:{color:'#FFFFFF',fontWeight:'600',fontSize:14},personHint:{textAlign:'center',color:MUTED,marginTop:20},contactAvatar:{width:42,height:42,borderRadius:21,marginRight:12,backgroundColor:'#F8D7EA',borderWidth:1.5,borderColor:'#FFFFFF'},friendSearch:{flexDirection:'row',alignItems:'center',backgroundColor:'#F5F2F4',borderRadius:9},scanAction:{width:46,height:42,alignItems:'center',justifyContent:'center'},scannerWrap:{height:320,overflow:'hidden',borderRadius:10,marginTop:12,backgroundColor:'#17151B'},permissionPanel:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:28,paddingBottom:55,gap:10},permissionTitle:{color:'#FFFFFF',fontSize:16,fontWeight:'600'},permissionBody:{color:'#E4DEE5',fontSize:13,textAlign:'center',lineHeight:19},permissionButton:{backgroundColor:'#FFFFFF',borderRadius:9,paddingHorizontal:16,paddingVertical:10,marginTop:4},scanBottomActions:{position:'absolute',bottom:12,left:12,right:12,alignItems:'center'},uploadButton:{minHeight:40,paddingHorizontal:18,borderRadius:9,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},uploadButtonText:{fontSize:13,color:INK,fontWeight:'500'},scanFrame:{position:'absolute',width:200,height:200,borderWidth:1,borderColor:'#FFF',borderRadius:12,alignSelf:'center',top:42},scanClose:{position:'absolute',top:10,right:10,backgroundColor:'#302631',borderRadius:8,paddingHorizontal:16,paddingVertical:10},menuBackdrop:{...StyleSheet.absoluteFill,zIndex:100},simpleRow:{minHeight:54,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9',flexDirection:'row',alignItems:'center',justifyContent:'space-between'},headerAction:{width:38,height:38,alignItems:'center',justifyContent:'center'},searchPanel:{paddingHorizontal:16,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},searchInput:{height:40,borderRadius:9,backgroundColor:'#F5F2F4',paddingHorizontal:12,fontSize:13,color:INK},scopeRow:{flexDirection:'row',gap:16,marginTop:12},scopeItem:{paddingVertical:5},scopeActive:{borderBottomWidth:2,borderBottomColor:MAGENTA},scopeText:{fontSize:12,color:MUTED,fontWeight:'400'},quickMenu:{position:'absolute',top:8,right:12,zIndex:101,elevation:12,backgroundColor:'#292630',paddingHorizontal:14,paddingVertical:5,borderRadius:9,minWidth:190},menuItem:{paddingVertical:12},menuText:{color:'#FFF',fontSize:13,fontWeight:'400'},root:{flex:1,backgroundColor:'#FFF',isolation:'isolate'},threadHeader:{height:52,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:14,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},bubble:{alignSelf:'flex-start',maxWidth:'84%',minWidth:64,backgroundColor:'#F4F1F6',padding:11,borderRadius:14,borderBottomLeftRadius:4,marginBottom:8},ownBubble:{alignSelf:'flex-end',backgroundColor:'#FBE8EF',borderBottomLeftRadius:14,borderBottomRightRadius:4},bubbleText:{fontSize:14,color:INK,lineHeight:20},messageTime:{fontSize:9,color:MUTED,marginTop:5,textAlign:'right'},composer:{flexDirection:'row',alignItems:'flex-end',padding:12,borderTopWidth:1,borderTopColor:'#F0E8ED',gap:8},input:{flex:1,maxHeight:110,minHeight:42,backgroundColor:'#FFF8FB',borderColor:'#EAD7E1',borderWidth:1,borderRadius:18,paddingHorizontal:14,paddingVertical:10,color:INK},send:{width:42,height:42,borderRadius:21,backgroundColor:MAGENTA,alignItems:'center',justifyContent:'center'},header:{height:100,paddingHorizontal:18,paddingTop:0,paddingBottom:12,backgroundColor:PINK,flexDirection:'row',alignItems:'flex-end',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},back:{width:38,height:38,alignItems:'center',justifyContent:'center',marginRight:8,backgroundColor:'transparent'},title:{fontSize:19,fontWeight:'600',color:MAGENTA},subtitle:{fontSize:12,color:MUTED,marginTop:3},center:{flex:1,alignItems:'center',justifyContent:'center',padding:32},icon:{width:66,height:66,borderRadius:22,backgroundColor:PINK,alignItems:'center',justifyContent:'center',marginBottom:15},conversationTitle:{fontSize:15,fontWeight:'500',color:INK},heading:{fontSize:15,fontWeight:'700',color:INK},body:{fontSize:13,lineHeight:20,color:MUTED,marginTop:7,textAlign:'center'},retry:{marginTop:14,backgroundColor:MAGENTA,borderRadius:10,paddingHorizontal:18,paddingVertical:10},row:{flexDirection:'row',alignItems:'center',padding:13,minHeight:74,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},preview:{fontSize:13,lineHeight:19,color:MUTED,marginTop:5},draftPreview:{color:MAGENTA},rowRight:{alignItems:'flex-end',justifyContent:'space-between',alignSelf:'stretch',paddingVertical:2,marginLeft:10,minWidth:66},rowDate:{fontSize:11,color:'#A8A0AA'},avatar:{width:44,height:44,borderRadius:15,backgroundColor:PINK,alignItems:'center',justifyContent:'center',marginRight:12},badge:{backgroundColor:'#F3DDEE',minWidth:22,height:22,borderRadius:11,alignItems:'center',justifyContent:'center',paddingHorizontal:5},badgeText:{fontSize:11,fontWeight:'700',color:'#A34492'}});
