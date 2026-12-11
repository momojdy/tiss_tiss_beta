import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useState,useCallback} from 'react';
import {Pressable,ScrollView,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import Svg,{Path,Circle,Defs,RadialGradient,LinearGradient,Stop} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors,PreviewImage} from './PreviewPrimitives';
import {getPreviewProduct} from './previewCatalog';
import {formatPreviewPrice} from './previewTypes';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import {WISH_ME,WISH_PEER,WISH_PUBLIC,discoverWishes,filterGiftHistory,canDiscoverWishOwner,wishLists,wishRecognition,wishlistPrivacy,wishAvailability,wishGiftFor,wishSelection,wishPersonName,canViewWishList,wishCode,ownWishListId,type WishPerson,type WishList,type WishGift,type WishVisibility,type WishMarket,type GiftDirection,type GiftStatusFilter} from './previewWishlistModel';
import type {HomeDesignPreviewModel} from './useHomeDesignPreview';

type Pane='lists'|'profile'|'list'|'edit'|'privacy'|'checkout'|'history'|'legend'|'saved';
const STATUS:Record<WishGift['status'],string>={reserved:'Reserved',granted:'Wish granted',shipping:'On its way',delivered:'Wish came true',cancelled:'Cancelled',refunded:'Refunded',rejected:'Declined'};
const VISIBILITY:Record<WishVisibility,string>={private:'Private',unlisted:'Unlisted',public:'Public'};
type IconName=React.ComponentProps<typeof Feather>['name'];
function Button({label,onPress,primary=false,disabled=false,id,icon}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean;id?:string;icon?:IconName}){
 const {styles:s,colors}=useTheme();
 return <Pressable testID={id} accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.button,primary&&s.primary,disabled&&{opacity:.4}]}>
  {icon?<Feather name={icon} size={15} color={primary?'#fff':colors.accent}/>:null}<Text style={[s.buttonText,primary&&s.white]}>{label}</Text>
 </Pressable>;
}
function Choice({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){
 const {styles:s,colors}=useTheme();
 return <Pressable accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={onPress} style={[s.choice,selected&&s.chosen]}><Text style={[s.copy,selected&&{color:colors.accent}]}>{label}</Text></Pressable>;
}
function Toggle({label,value,onChange,detail}:{label:string;value:boolean;onChange:(value:boolean)=>void;detail?:string}){
 const {styles:s,colors}=useTheme();
 return <View style={s.setting}><View style={s.flex}><Text style={s.title}>{label}</Text>{detail?<Text style={s.note}>{detail}</Text>:null}</View><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{true:colors.accent,false:colors.line}}/></View>;
}
/** A miniature translucent soap bubble, not an opaque badge or solid card. */
function WishBubbleGlass({tint,dark}:{tint:string;dark:boolean}){
 return <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={30} height={30} viewBox="0 0 30 30">
  <Defs>
   <RadialGradient id="wishBubbleBody" cx="37%" cy="30%" rx="75%" ry="75%">
    <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark?.16:.38}/><Stop offset=".57" stopColor={tint} stopOpacity={dark?.04:.035}/><Stop offset="1" stopColor={tint} stopOpacity={dark?.22:.16}/>
   </RadialGradient>
   <LinearGradient id="wishBubbleRim" x1="0" y1="0" x2="1" y2="1">
    <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark?.72:.95}/><Stop offset=".44" stopColor={tint} stopOpacity=".28"/><Stop offset=".75" stopColor="#C6B5EC" stopOpacity=".65"/><Stop offset="1" stopColor="#F6D7A8" stopOpacity=".65"/>
   </LinearGradient>
  </Defs>
  <Circle cx="15" cy="15" r="14.1" fill="url(#wishBubbleBody)" stroke="url(#wishBubbleRim)" strokeWidth=".85"/>
  <Path d="M4.5 12Q5.7 6.3 11.2 4.8" fill="none" stroke="#FFFFFF" strokeOpacity={dark?.68:.92} strokeWidth="1.3" strokeLinecap="round"/>
  <Path d="M18.7 26Q23.5 24.6 25.4 20.7" fill="none" stroke="#F7D8B5" strokeOpacity=".65" strokeWidth=".8" strokeLinecap="round"/>
 </Svg></View>;
}
/** Compact profile recognition: two distinct thin gift-arrow symbols, numbers only.
 * Text is available on tap and to assistive technology, not crowded into the profile. */
export function WishRecognitionIcons({received,granted,showReceived=true,showGranted=true,bubble=false,compact=false,onExplain}:{received:number;granted:number;showReceived?:boolean;showGranted?:boolean;bubble?:boolean;compact?:boolean;onExplain:(kind?:'received'|'granted')=>void}){
 const {styles:s,colors,dark}=useTheme();
 return <View style={[s.recognition,compact&&!bubble&&{gap:4,flexShrink:0}]} testID="preview-wish-recognition">
  {([{kind:'received',value:received,show:showReceived,color:colors.accent,label:'Wishes came true'},{kind:'granted',value:granted,show:showGranted,color:'#A47B2B',label:'Wishes granted'}] as const).filter(item=>item.show).map(item=>
   <Pressable key={item.kind} testID={'preview-wish-'+item.kind+'-count'} accessibilityRole="button" accessibilityLabel={item.label+': '+item.value} accessibilityHint="Open gift activity" onPress={()=>onExplain(item.kind)} style={[s.recognitionItem,compact&&!bubble&&{minHeight:28,gap:2,paddingHorizontal:0},bubble&&{width:30,height:30,minHeight:30,paddingHorizontal:0,justifyContent:'center',backgroundColor:'transparent'}]} hitSlop={bubble?8:compact?4:0}>
    {bubble?<WishBubbleGlass tint={item.color} dark={dark}/>:null}
    <Svg style={bubble?{position:'absolute',left:6,top:4}:undefined} width={bubble?18:compact?14:20} height={bubble?18:compact?14:20} viewBox="0 0 24 24" stroke={item.color} strokeWidth={1.35} fill="none" strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
     <Path d="M3 11h12v4H3zM4 15v7h10v-7M9 11v11M9 11C1 11 3 4 6 7l3 4c8 0 6-7 3-4l-3 4"/>
     {item.kind==='received'?<Path d="M19 2v10m-3-3 3 3 3-3"/>:<Path d="M19 12V2m-3 3 3-3 3 3"/>}
    </Svg><Text numberOfLines={1} adjustsFontSizeToFit={bubble} minimumFontScale={0.65} style={[s.recognitionNumber,{color:item.color},compact&&!bubble&&{fontSize:10,lineHeight:13},bubble&&{position:'absolute',left:14.25,top:14,width:12,textAlign:'center',fontSize:8,lineHeight:10,includeFontPadding:false}]}>{item.value.toLocaleString()}</Text>
   </Pressable>)}
 </View>;
}
function ProductSummary({id,selection}:{id:string;selection?:string}){
 const {styles:s}=useTheme();
 const product=getPreviewProduct(id);
 if(!product)return <Text style={s.note}>Product unavailable</Text>;
 return <View style={s.product}><PreviewImage source={product.images[0]} style={s.photo} showSkeleton/><View style={s.flex}><Text numberOfLines={2} style={s.title}>{product.title}</Text>{selection?<Text style={s.note} numberOfLines={2}>{selection}</Text>:null}<Text style={s.price}>{formatPreviewPrice(product.price)}</Text></View></View>;
}
/** Balance the bounded discovery list using the same image-ratio estimate as the Home masonry feed. */
function WishDiscoveryMasonry({wishes,onOpen}:{wishes:ReturnType<typeof discoverWishes>;onOpen:(list:WishList)=>void}){
 const {styles:s,colors}=useTheme();
 const columns:[typeof wishes,typeof wishes]=[[],[]];const heights=[0,0];
 for(const wish of wishes){const column=heights[0]<=heights[1]?0:1;columns[column].push(wish);heights[column]+=1/(getPreviewProduct(wish.productId)?.imageRatio??1)+.76;}
 return <View testID="wish-discovery-masonry" style={s.wishMasonry}>{columns.map((column,index)=><View key={index} style={s.wishColumn}>{column.map(({list,productId,friend})=>{
  const product=getPreviewProduct(productId);
  return <Pressable key={list.owner+':'+productId} testID={'wish-discovery-card-'+list.owner+'-'+productId} accessibilityRole="button" accessibilityLabel={wishPersonName(list.owner)+', '+(friend?'Friend':'Public wish')+', '+(product?.title??'Product unavailable')+', View wish'} onPress={()=>onOpen(list)} style={s.wishCard}>
   {product?<PreviewImage source={product.images[0]} style={{width:'100%',aspectRatio:product.imageRatio}} showSkeleton/>:null}
   <View style={s.wishCardBody}><Text numberOfLines={1} style={s.note}>{wishPersonName(list.owner)} · {friend?'Friend':'Public wish'}</Text><Text numberOfLines={2} style={s.title}>{product?.title??'Product unavailable'}</Text>{product?<Text style={s.price}>{formatPreviewPrice(product.price)}</Text>:null}<View style={s.wishCardAction}><Text style={s.wishActionText}>View wish</Text><Svg width={12} height={12} viewBox="0 0 24 24"><Path d="m9 5 7 7-7 7" stroke={colors.accent} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" fill="none"/></Svg></View></View>
  </Pressable>;
 })}</View>)}</View>;
}
export function PreviewWishlistScreen({model,active,initialPane='lists',initialDirection='All',onExit}:{model:HomeDesignPreviewModel;active:boolean;initialPane?:'lists'|'saved'|'history';initialDirection?:GiftDirection;onExit?:()=>void}){
 const {styles:s,colors}=useTheme();
 const {wishSession:session,wishContext:context,updateWishes:update}=model;
 const insets=useSafeAreaInsets();
 const [stack,setStack]=useState<Pane[]>([initialPane]);
 const [direction,setDirection]=useState<GiftDirection>(initialDirection);const [statusFilter,setStatusFilter]=useState<GiftStatusFilter>('All statuses');
 const discovered=discoverWishes(session,context,WISH_ME,Date.now());const history=filterGiftHistory(session,WISH_ME,direction,statusFilter);
 const pane=stack.at(-1)??'lists';
 const [person,setPerson]=useState<WishPerson>(WISH_ME);
 const [actor,setActor]=useState<WishPerson>(WISH_ME);
 const [listId,setListId]=useState('');
 const [code,setCode]=useState('');
 const [accessCode,setAccessCode]=useState<string|undefined>();
 const [name,setName]=useState('');
 const [description,setDescription]=useState('');
 const [visibility,setVisibility]=useState<WishVisibility>('private');
 const [giftEnabled,setGiftEnabled]=useState(false);
 const [giftId,setGiftId]=useState('');
 const [anonymous,setAnonymous]=useState(false);
 const [message,setMessage]=useState('');
 const [addTarget,setAddTarget]=useState('');
 const [optionId,setOptionId]=useState('');
 const [error,setError]=useState('');
 const lists=wishLists(session,context);
 const list=lists.find(item=>item.id===listId);
 const privacy=wishlistPrivacy(session,person);
 const profileBlocked=actor!==person&&!canDiscoverWishOwner(session,person,actor);
 const recognition=wishRecognition(session,person);
 const reserved=session.gifts.find(gift=>gift.id===giftId);
 const push=(next:Pane)=>{setError('');update({type:'clearNotice'});setStack(previous=>[...previous,next]);};
 const back=useCallback(()=>{
  if(pane==='checkout'&&reserved?.status==='reserved')update({type:'cancel',giftId:reserved.id,actor:reserved.giver});
  if(stack.length<=1)return false;
  setStack(previous=>previous.slice(0,-1));setError('');update({type:'clearNotice'});return true;
 },[pane,reserved,stack.length,update]);
 usePreviewOverlayBack(useCallback(()=>active&&back(),[active,back]));
 const openList=(item:WishList,viewer:WishPerson,providedCode?:string)=>{
  if(!canViewWishList(session,item,viewer,providedCode)){setError('This wishlist is private, unavailable, or the preview code is incorrect.');return;}
  setListId(item.id);setActor(viewer);setAccessCode(providedCode);setOptionId('');push('list');
 };
 const edit=(item?:WishList)=>{
  setAddTarget(item?.id??'');setName(item?.name??'');setDescription(item?.settings.description??'');setVisibility(item?.settings.visibility??'private');setGiftEnabled(item?.settings.gifting??false);push('edit');
 };
 const saveEdit=()=>{
  const trimmed=name.trim();
  if(!trimmed){setError('Enter a collection title.');return;}
  if(!addTarget&&context.names.some(value=>value.toLocaleLowerCase()===trimmed.toLocaleLowerCase())){setError('A collection with this name already exists.');return;}
  if(addTarget){update({type:'settings',listId:addTarget,patch:{description,visibility,gifting:visibility!=='private'&&giftEnabled}});}
  else{model.createWishCollection(trimmed,{description,visibility,gifting:visibility!=='private'&&giftEnabled});}
  back();
 };
 const startGift=(item:WishList,id:string)=>{
  const why=wishAvailability(session,item,id,actor,Date.now(),accessCode);
  if(why){setError(why);return;}
  const nextId='preview-wish-gift-'+session.next;
  update({type:'begin',listId:item.id,productId:id,actor,unlistedCode:accessCode,now:Date.now()});
  setGiftId(nextId);setAnonymous(false);setMessage('');push('checkout');
 };
 const title=pane==='lists'?'Wishlists':pane==='profile'?'Wantiss profile':pane==='list'?(list?.name??'Wishlist'):pane==='edit'?(addTarget?'Wishlist settings':'Create wishlist'):pane==='privacy'?'Gifting & privacy':pane==='checkout'?'Grant this wish':pane==='history'?'Gift activity':pane==='legend'?'Wish recognition':'Saved products';
 const profile=(owner:WishPerson,viewer:WishPerson)=>{setPerson(owner);setActor(viewer);push('profile');};
 const viewLists=(owner:WishPerson,viewer:WishPerson)=>lists.filter(item=>item.owner===owner&&(owner===viewer||item.settings.visibility==='public'&&canViewWishList(session,item,viewer)));
 const collectionRow=(item:WishList,viewer:WishPerson)=>(
  <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={'Open '+item.name} onPress={()=>openList(item,viewer)} style={s.listRow}>
   <View style={s.cover}>{item.productIds.filter(id=>viewer===item.owner||wishlistPrivacy(session,item.owner).showHistory||wishGiftFor(session,item.owner,id,Date.now())?.status!=='delivered').slice(0,4).map(id=>{const p=getPreviewProduct(id);return p?<PreviewImage key={id} source={p.images[0]} style={s.coverPhoto}/>:null;})}{!item.productIds.length?<Feather name="heart" size={22} color={colors.muted}/>:null}</View>
   <View style={s.flex}><Text style={s.title} numberOfLines={1}>{item.name}</Text><Text style={s.note}>{item.productIds.filter(id=>viewer===item.owner||wishlistPrivacy(session,item.owner).showHistory||wishGiftFor(session,item.owner,id,Date.now())?.status!=='delivered').length} wishes · {VISIBILITY[item.settings.visibility]}</Text>{item.settings.description?<Text numberOfLines={1} style={s.note}>{item.settings.description}</Text>:null}</View><Feather name="chevron-right" size={17} color={colors.muted}/>
  </Pressable>);
 return <View testID="preview-wishlist-screen" style={[s.screen,{paddingTop:insets.top}]}>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={()=>{if(!back())(onExit??model.pop)();}} style={s.headerButton}><Feather name="chevron-left" size={24} color={colors.ink}/></Pressable><Text style={s.headerTitle} numberOfLines={1}>{title}</Text><View style={s.headerButton}/></View>
  <ScrollView key={pane+':'+listId+':'+person} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content,{paddingBottom:Math.max(24,insets.bottom+18)}]} showsVerticalScrollIndicator={false}>
   <Text style={s.notice}>Design preview · No real publishing, payment or delivery</Text>
   {!!error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
   {!!session.notice?<Text accessibilityLiveRegion="polite" style={s.note}>{session.notice}</Text>:null}
   {pane==='lists'?<>
    <View style={s.row}><Text style={s.sectionTitle}>My wishlists</Text><Pressable accessibilityRole="button" accessibilityLabel="Create wishlist" onPress={()=>edit()}><Feather name="plus" size={23} color={colors.accent}/></Pressable></View>
    {viewLists(WISH_ME,WISH_ME).map(item=>collectionRow(item,WISH_ME))}
    <Button label={'All saved products ('+context.favorites.length+')'} icon="heart" onPress={()=>{setAddTarget('');push('saved');}}/>
    <Button label="My profile preview" icon="user" onPress={()=>profile(WISH_ME,WISH_ME)}/>
    <Button label="Gifting & privacy" icon="lock" onPress={()=>push('privacy')}/>
    <Button label="Gift activity" icon="gift" onPress={()=>push('history')}/>
    <Text style={s.sectionTitle}>{session.privacy.publicDiscovery?'Friends & public wishlists':'Friends’ wishlists'}</Text>
    {viewLists(WISH_PEER,WISH_ME).map(item=>collectionRow(item,WISH_ME))}{viewLists(WISH_PUBLIC,WISH_ME).map(item=>collectionRow(item,WISH_ME))}
    {canDiscoverWishOwner(session,WISH_PEER,WISH_ME)?<Button label="View Sophie's sample profile" icon="user" onPress={()=>profile(WISH_PEER,WISH_ME)}/>:null}{canDiscoverWishOwner(session,WISH_PUBLIC,WISH_ME)?<Button label="View Alex's sample profile" icon="user" onPress={()=>profile(WISH_PUBLIC,WISH_ME)}/>:null}
    <Text style={s.sectionTitle}>Open an unlisted wishlist</Text>
    <TextInput value={code} onChangeText={setCode} accessibilityLabel="Unlisted preview code" autoCapitalize="none" autoCorrect={false} placeholder="Paste a preview code" placeholderTextColor={colors.muted} style={s.input}/>
    <Button label="Open wishlist" disabled={!code.trim()} onPress={()=>{const item=lists.find(value=>wishCode(value.id)===code.trim());if(item)openList(item,WISH_ME,code.trim());else setError('Invalid or revoked preview code.');}}/>
    <Button label="Use Sophie's sample code" onPress={()=>setCode(wishCode('peer:home'))}/>
   </>:null}
   {pane==='profile'&&profileBlocked?<><Text style={s.note}>This sample profile is unavailable to this viewer.</Text>{person===WISH_ME?<Button label="Return to owner view" onPress={()=>setActor(WISH_ME)}/>:null}</>:null}
   {pane==='profile'&&!profileBlocked?<>
    <View style={s.profile}><View style={s.avatar}><Text style={s.initial}>{person===WISH_ME?'W':person===WISH_PEER?'SM':'AR'}</Text></View><Text style={s.profileName}>{wishPersonName(person)}</Text><Text style={s.note}>{actor===person?'Owner view':'Public profile preview'}</Text>
     <WishRecognitionIcons {...recognition} showReceived={actor===person||privacy.showReceived} showGranted={actor===person||privacy.showGranted} onExplain={kind=>{if(actor===person&&person===WISH_ME){setDirection(kind==='received'?'Received':'Granted');push('history');}else push('legend');}}/>
     {person===WISH_ME?<Button label={actor===WISH_ME?'Preview as visitor':'Return to owner view'} onPress={()=>setActor(actor===WISH_ME?WISH_PEER:WISH_ME)}/>:null}
    </View>
    <Text style={s.sectionTitle}>Wishlists</Text>{viewLists(person,actor).map(item=>collectionRow(item,actor))}
    {!viewLists(person,actor).length?<Text style={s.note}>No visible wishlists yet.</Text>:null}
    {actor===person&&person===WISH_ME?<Button label="Gifting & privacy" onPress={()=>push('privacy')}/>:null}
    {person===WISH_ME?<Button label="Preview as non-friend" onPress={()=>setActor(WISH_PUBLIC)}/>:null}
    {person===WISH_ME&&actor===WISH_PEER?<Text style={s.note}>Visitor view uses a fictional gift giver. You can test a gift to your own published wishlist without any real purchase.</Text>:null}
   </>:null}
   {pane==='legend'?<><Text style={s.title}>Wishes came true</Text><Text style={s.copy}>Gifts received and successfully delivered. Cancelled or refunded gifts do not count.</Text><Text style={s.title}>Wishes granted</Text><Text style={s.copy}>Gifts you bought for someone else that were successfully delivered. Self-purchases do not count.</Text><Text style={s.note}>Recognition is optional on public profiles. No ranking or competition.</Text></>:null}
   {pane==='edit'?<>
    <Text style={s.title}>Title</Text><TextInput accessibilityLabel="Wishlist title" value={name} onChangeText={setName} editable={!addTarget} maxLength={40} placeholder="Birthday wishes" placeholderTextColor={colors.muted} style={s.input}/>
    <Text style={s.title}>Description</Text><TextInput accessibilityLabel="Wishlist description" value={description} onChangeText={setDescription} maxLength={200} multiline placeholder="Optional" placeholderTextColor={colors.muted} style={[s.input,{minHeight:72,textAlignVertical:'top'}]}/>
    <Text style={s.title}>Visibility</Text><View style={s.choices}>{(['private','unlisted','public'] as const).map(value=><Choice key={value} label={VISIBILITY[value]} selected={visibility===value} onPress={()=>{setVisibility(value);if(value==='private')setGiftEnabled(false);}}/>)}</View>
    <Text style={s.note}>{visibility==='private'?'Only you can see it.':visibility==='unlisted'?'Only people with the preview code can view it.':'Visible to friends; non-friends only if both members enable public wish discovery.'}</Text>
    {visibility!=='private'?<Toggle label="Allow people to grant wishes" detail="Recipient must also enable gifts and select an eligible delivery market." value={giftEnabled} onChange={setGiftEnabled}/>:null}
    <Button id="preview-wishlist-confirm" label="Save wishlist" primary disabled={!name.trim()} onPress={saveEdit}/>
   </>:null}
   {pane==='privacy'?<>
    <Text style={s.title}>Recipient delivery market</Text><Text style={s.note}>Choose a fictional destination. No street address or telephone number is collected or shown. Only PH has eligible sample products.</Text>
    <View style={s.choices}>{([['none','Not selected'],['PH','Philippines'],['HT','Haiti'],['DO','Dominican Republic'],['US','USA'],['CA','Canada']] as const).map(([value,label])=><Choice key={value} label={label} selected={session.privacy.market===value} onPress={()=>update({type:'privacy',patch:{market:value as WishMarket}})}/>)}</View>
    <Toggle label="Public wish discovery" detail="Off: only friends can see your shared wishes and you only see friends’ wishes. On: discover and share eligible public wishes with other opted-in members." value={session.privacy.publicDiscovery} onChange={value=>update({type:'privacy',patch:{publicDiscovery:value}})}/>
    <Toggle label="Accept wishlist gifts" value={session.privacy.acceptGifts} onChange={value=>update({type:'privacy',patch:{acceptGifts:value}})}/>
    <Toggle label="Allow gift messages" value={session.privacy.allowMessages} onChange={value=>update({type:'privacy',patch:{allowMessages:value}})}/>
    <Toggle label="Show received recognition" value={session.privacy.showReceived} onChange={value=>update({type:'privacy',patch:{showReceived:value}})}/>
    <Toggle label="Show granted recognition" value={session.privacy.showGranted} onChange={value=>update({type:'privacy',patch:{showGranted:value}})}/>
    <Toggle label="Show fulfilled wishes to visitors" value={session.privacy.showHistory} onChange={value=>update({type:'privacy',patch:{showHistory:value}})}/>
    <Toggle label="Block sample member" detail="Prevents this fictional member from viewing your lists or granting new gifts." value={session.privacy.blockPeer} onChange={value=>update({type:'privacy',patch:{blockPeer:value}})}/>
   </>:null}
   {pane==='saved'?<>
    {!context.favorites.length?<Text style={s.note}>No products saved. Save something from the marketplace first.</Text>:null}
    {context.favorites.map(id=><View key={id} style={s.item}><Pressable onPress={()=>model.openProduct(id)} accessibilityRole="button"><ProductSummary id={id}/></Pressable>
     <View style={s.choices}>{context.names.map(collection=><Choice key={collection} label={collection} selected={context.memberships[id]?.includes(collection)??false} onPress={()=>context.memberships[id]?.includes(collection)?model.removeWishMember(id,collection):model.addWishMember(id,collection)}/>)}</View>
     <Button label="Unsave" onPress={()=>model.toggleFavorite(id)}/>
    </View>)}
   </>:null}
   {pane==='list'&&list&&canViewWishList(session,list,actor,accessCode)?<>
    <Text style={s.note}>{wishPersonName(list.owner)} · {VISIBILITY[list.settings.visibility]}</Text>{list.settings.description?<Text style={s.copy}>{list.settings.description}</Text>:null}
    {actor===list.owner?<><View style={s.choices}><Button label="Settings" icon="settings" onPress={()=>edit(list)}/><Button label="Add saved products" icon="plus" onPress={()=>push('saved')}/></View>
     {list.settings.visibility!=='private'?<><Text style={s.note}>Preview sharing code (not a live link)</Text><Text selectable style={s.code}>{wishCode(list.id)}</Text><Button label="View as sample gift giver" onPress={()=>{setActor(WISH_PEER);setAccessCode(list.settings.visibility==='unlisted'?wishCode(list.id):undefined);}}/></>:null}
    </>:list.owner===WISH_ME?<Button label="Return to owner view" onPress={()=>setActor(WISH_ME)}/>:null}
    {!list.productIds.length?<Text style={s.note}>This wishlist is empty. Add products from your saved finds.</Text>:null}
    {list.productIds.map(id=>{
     const p=getPreviewProduct(id),selection=wishSelection(session,list,id),gift=wishGiftFor(session,list.owner,id,Date.now());
     if(!p||!selection)return null;
     if(actor!==list.owner&&gift?.status==='delivered'&&!wishlistPrivacy(session,list.owner).showHistory)return null;
     const why=wishAvailability(session,list,id,actor,Date.now(),accessCode);
     return <View style={s.item} key={id}><Pressable accessibilityRole="button" onPress={()=>model.openProduct(id,selection)}><ProductSummary id={id} selection={p.options.map(option=>selection.options[option.id]).filter(Boolean).join(' · ')}/></Pressable>
      {gift?<Text style={s.status}>{STATUS[gift.status]}</Text>:null}
      {actor===list.owner?<><Button label={optionId===id?'Hide options':'Preferred options'} disabled={!!gift} onPress={()=>setOptionId(optionId===id?'':id)}/>{optionId===id&&!gift?p.options.map(option=><View key={option.id}><Text style={s.note}>{option.label}</Text><View style={s.choices}>{option.values.map(value=><Choice key={value} label={value} selected={selection.options[option.id]===value} onPress={()=>update({type:'selection',productId:id,selection:{...selection,options:{...selection.options,[option.id]:value}}})}/>)}</View></View>):null}<Button label="Remove from wishlist" disabled={!!gift} onPress={()=>model.removeWishMember(id,list.name)}/></>:<><Button label={gift?STATUS[gift.status]:'Grant this wish'} primary disabled={!!why} onPress={()=>startGift(list,id)} id={'preview-grant-'+id}/>{why&&!gift?<Text style={s.note}>{why}</Text>:null}</>}
     </View>;
    })}
   </>:null}
   {pane==='list'&&(!list||!canViewWishList(session,list,actor,accessCode))?<><Text style={s.note}>This wishlist is no longer available to this viewer.</Text><Button label="Return to owner view" onPress={()=>setActor(WISH_ME)}/></>:null}
   {pane==='checkout'?reserved?<><ProductSummary id={reserved.productId} selection={Object.values(reserved.selection.options).join(' · ')}/><View style={s.setting}><Text style={s.title}>Gift recipient</Text><Text style={s.copy}>{wishPersonName(reserved.owner)}</Text></View>
    <Text style={s.note}>Delivery to recipient's private sample address · Philippines. Exact location and contact details are hidden.</Text><View style={s.setting}><Text style={s.copy}>Product</Text><Text style={s.copy}>{formatPreviewPrice(reserved.price)}</Text></View><View style={s.setting}><Text style={s.copy}>Sample shipping</Text><Text style={s.copy}>{formatPreviewPrice(reserved.shipping)}</Text></View><View style={s.setting}><Text style={s.title}>Total</Text><Text style={s.price}>{formatPreviewPrice(reserved.price+reserved.shipping)}</Text></View>
    <Text style={s.status}>{STATUS[reserved.status]}</Text>
    {reserved.status==='reserved'?<><Toggle label="Send anonymously" value={anonymous} onChange={setAnonymous}/>{wishlistPrivacy(session,reserved.owner).allowMessages?<TextInput value={message} onChangeText={setMessage} maxLength={200} multiline accessibilityLabel="Gift message" placeholder="Optional personal message" placeholderTextColor={colors.muted} style={s.input}/>:null}<Text style={s.note}>Reserved for five minutes. No card or Wallet funds will be used.</Text><Button id="preview-wish-pay" primary label="Confirm sample gift" onPress={()=>update({type:'pay',giftId:reserved.id,actor:reserved.giver,anonymous,message,unlistedCode:accessCode,now:Date.now()})}/><Button label="Cancel reservation" onPress={()=>update({type:'cancel',giftId:reserved.id,actor:reserved.giver})}/></>:<><Button label="View gift activity" primary onPress={()=>push('history')}/><Button label="Return to wishlist" onPress={()=>back()}/></>}
   </>:<Text style={s.note}>Reservation unavailable. Return to the wishlist and try again.</Text>:null}
   {pane==='history'?<>
    <View style={s.row}><Text style={s.sectionTitle}>My recognition</Text><WishRecognitionIcons {...wishRecognition(session,WISH_ME)} onExplain={kind=>setDirection(kind==='received'?'Received':'Granted')}/></View>
    <View style={s.choices}>{(['All','Received','Granted'] as const).map(value=><Choice key={value} label={value} selected={direction===value} onPress={()=>setDirection(value)}/>)}</View><View style={s.choices}>{(['All statuses','In progress','Delivered','Closed'] as const).map(value=><Choice key={value} label={value} selected={statusFilter===value} onPress={()=>setStatusFilter(value)}/>)}</View>
    {!history.length?<Text style={s.note}>No gifts match these filters.</Text>:null}
    {history.map(gift=><View key={gift.id} style={s.item}><ProductSummary id={gift.productId} selection={Object.values(gift.selection.options).join(' · ')}/><Text style={s.note}>{gift.owner===WISH_ME?'Received from '+(gift.anonymous?'Anonymous':wishPersonName(gift.giver)):'Gift to '+wishPersonName(gift.owner)}</Text><Text style={s.status}>{STATUS[gift.status]}</Text>{!!gift.message?<Text style={s.copy}>{gift.message}</Text>:null}
     {gift.status==='reserved'?<Button label="Cancel sample reservation" onPress={()=>update({type:'cancel',giftId:gift.id,actor:gift.giver})}/>:null}
     {['granted','shipping'].includes(gift.status)?<><Text style={s.note}>Development-only fulfillment controls</Text><Button label={gift.status==='granted'?'Simulate dispatch':'Simulate verified delivery'} primary onPress={()=>update({type:'simulate',giftId:gift.id,actor:gift.giver})}/><Button label="Simulate recipient declining gift" onPress={()=>update({type:'reject',giftId:gift.id,actor:gift.owner})}/></>:null}
     {['granted','shipping','delivered'].includes(gift.status)?<Button label="Simulate refund to payer" onPress={()=>update({type:'refund',giftId:gift.id,actor:gift.giver})}/>:null}
    </View>)}
    <View style={s.row}><Text style={[s.sectionTitle,s.flex]}>Wishes you can grant</Text><Pressable testID="wish-discovery-settings" accessibilityRole="button" accessibilityLabel="Wish discovery privacy" onPress={()=>push('privacy')} hitSlop={8} style={s.wishSettings}><Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.muted} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" fill="none"><Circle cx={12} cy={12} r={3}/><Path d="M10 2h4l.6 2.6 1.5.9 2.6-.8 2 3.5-2 1.8v1.8l2 1.8-2 3.5-2.6-.8-1.5.9L14 20h-4l-.6-2.8-1.5-.9-2.6.8-2-3.5 2-1.8V10l-2-1.8 2-3.5 2.6.8 1.5-.9z" transform="translate(0 1)"/></Svg></Pressable></View>
    <Text style={s.note}>{session.privacy.publicDiscovery?'A small selection from friends and opted-in members.':'A small selection from friends only. Enable public wish discovery in privacy settings to see more.'}</Text>
    {!discovered.length?<Text style={s.note}>No eligible wishes to grant right now.</Text>:null}
    {discovered.length?<WishDiscoveryMasonry wishes={discovered} onOpen={item=>openList(item,WISH_ME)}/>:null}
   </>:null}
  </ScrollView>
 </View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:colors.surface},header:{minHeight:48,flexDirection:'row',alignItems:'center',borderBottomWidth:.5,borderColor:colors.line},headerButton:{width:46,alignItems:'center',justifyContent:'center',height:44},headerTitle:{flex:1,textAlign:'center',fontSize:15,fontFamily:'Inter_400Regular',fontWeight:'400',color:colors.ink},
 content:{padding:14,gap:12},notice:{fontSize:10,color:colors.muted,backgroundColor:colors.soft,padding:9,borderRadius:5,fontFamily:'Inter_400Regular',fontWeight:'400'},error:{fontSize:12,color:colors.danger,fontFamily:'Inter_400Regular',fontWeight:'400'},title:{fontSize:13,fontFamily:'Inter_400Regular',fontWeight:'400',color:colors.ink},sectionTitle:{fontSize:15,fontFamily:'Inter_400Regular',fontWeight:'400',color:colors.ink},copy:{fontSize:12,color:colors.ink,lineHeight:18,fontFamily:'Inter_400Regular',fontWeight:'400'},note:{fontSize:11,color:colors.muted,lineHeight:16,fontFamily:'Inter_400Regular',fontWeight:'400'},price:{fontSize:16,color:colors.accent,fontFamily:'Inter_400Regular',fontWeight:'400'},status:{fontSize:12,color:colors.green,fontFamily:'Inter_400Regular',fontWeight:'400'},flex:{flex:1,minWidth:0,gap:3},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},listRow:{flexDirection:'row',alignItems:'center',gap:11,paddingVertical:9,borderBottomWidth:.5,borderColor:colors.line},cover:{width:66,height:66,backgroundColor:colors.soft,borderRadius:7,overflow:'hidden',flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center'},coverPhoto:{width:33,height:33},photo:{width:76,height:76,borderRadius:6},product:{flexDirection:'row',alignItems:'center',gap:10},item:{gap:9,paddingVertical:9,borderBottomWidth:.5,borderColor:colors.line},
 button:{minHeight:40,paddingHorizontal:12,paddingVertical:8,borderRadius:8,borderWidth:.5,borderColor:colors.line,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},buttonText:{fontSize:12,color:colors.ink,fontFamily:'Inter_400Regular',fontWeight:'400',textAlign:'center',flexShrink:1},primary:{backgroundColor:colors.accent,borderColor:colors.accent},white:{color:'#fff'},choices:{flexDirection:'row',flexWrap:'wrap',gap:6},choice:{paddingHorizontal:10,paddingVertical:9,borderRadius:6,borderWidth:.5,borderColor:colors.line},chosen:{borderColor:colors.accent,backgroundColor:colors.blush},
 input:{minHeight:42,borderWidth:.5,borderColor:colors.line,borderRadius:7,padding:11,color:colors.ink,fontSize:13,fontFamily:'Inter_400Regular',fontWeight:'400'},code:{fontSize:11,color:colors.accent,backgroundColor:colors.soft,padding:10,fontFamily:'Inter_400Regular',fontWeight:'400'},setting:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:5},
 profile:{alignItems:'center',gap:7,paddingVertical:14},avatar:{width:66,height:66,borderRadius:33,backgroundColor:colors.blush,alignItems:'center',justifyContent:'center'},initial:{fontSize:24,fontFamily:'Inter_400Regular',fontWeight:'400',color:colors.accent},profileName:{fontSize:18,fontFamily:'Inter_400Regular',fontWeight:'400',color:colors.ink},
 wishMasonry:{flexDirection:'row',alignItems:'flex-start',gap:8},wishColumn:{flex:1,minWidth:0,gap:8},wishCard:{borderRadius:9,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,backgroundColor:colors.surface,overflow:'hidden'},wishCardBody:{padding:8,gap:4},wishCardAction:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:3},wishActionText:{fontSize:11,color:colors.accent,fontFamily:'Inter_400Regular',fontWeight:'400'},wishSettings:{width:32,height:32,alignItems:'center',justifyContent:'center'},
 recognition:{flexDirection:'row',alignItems:'center',gap:11},recognitionItem:{minHeight:36,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:4},recognitionNumber:{fontSize:14,fontFamily:'Inter_400Regular',fontWeight:'400',fontVariant:['tabular-nums']},
});
