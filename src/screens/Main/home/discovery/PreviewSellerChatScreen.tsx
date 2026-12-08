import React, {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import {AccessibilityInfo, ActivityIndicator, Animated, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {ComposerIcon,VoiceComposer,EmojiComposer,ChatAttachmentDestination,type ChatAttachmentPage,type ComposerSurface,type EmojiTab,type ChatComposerIconName} from './PreviewChatComposerExtras';
import Svg, {Circle,Path,Rect} from 'react-native-svg';
import type {QuickMenuAction} from '../../../../shared/quickMenu/menuContract';
import {PreviewChatQuickMenu,type ChatQuickMenuPage} from './PreviewChatQuickMenu';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {conversationVisuals} from '../../../../shared/messaging/ConversationVisuals';
import {ContactCard} from '../../../../shared/messaging/ConversationContactPicker';
import {ConversationThinIcon} from '../../../../shared/messaging/ConversationSettingsContent';
import {ConversationSettingsDropdown} from '../../../../shared/messaging/ConversationSettingsDropdown';
import {canShareConversationText,WANTISS_LINK_NOTICE} from '../../../../shared/messaging/conversationSharing';
import {PreviewImage, colors} from './PreviewPrimitives';
import {formatPreviewPrice, initialPreviewSelection, type PreviewProduct, type PreviewSelection, type PreviewCartLine} from './previewTypes';
import {getPreviewProduct} from './previewCatalog';
import {normalizePreviewSelection} from './previewState';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import {ChatHeader, ChatIcon, ChatMerchantMark, ShopConversationSubtitle, PreviewChatSubscreen, merchantChatRating, type ChatPage, type ChatViewState} from './PreviewSellerChatSettings';
import {advancePreviewChatReplies, createPreviewChatSession, getPreviewChatThread, canRatePreviewShop, nextPreviewChatReply, updatePreviewChatGlobal, updatePreviewChatSession, type PreviewChatAction, type PreviewChatGlobalAction, type PreviewChatSession, type PreviewShopRating, type PreviewChatMessage, type PreviewChatMedia} from './previewSellerChatModel';

type Props = {
  product:PreviewProduct; context?:'product'|'shop'; active?:boolean; following?:boolean;
  onBack:()=>void; onShop:(sellerId:string)=>void; onProduct:(productId:string)=>void;
  onExitHome?:()=>void; onOpenSaved?:()=>void; onOpenSellerChat?:(sellerId:string)=>void;
  session?:PreviewChatSession; onAction?:(sellerId:string,action:PreviewChatAction)=>void; onGlobal?:(action:PreviewChatGlobalAction)=>void;
  selectionFor?:(id:string)=>PreviewSelection; onSelect?:(id:string,value:PreviewSelection)=>void;
  onBuy?:(id:string,value:PreviewSelection)=>void;
  recentProductIds?:readonly string[]; cart?:readonly PreviewCartLine[]; savedIds?:readonly string[];
};
type IconName=ChatComposerIconName;
type Layer={id:number;page:ChatPage};
type OptionSheet={product:PreviewProduct;intent:'choose'|'buy'|'share';selection:PreviewSelection};
const actionPages:readonly (readonly {page:ChatAttachmentPage;label:string;icon:IconName}[])[]=[
  [{page:'camera',label:'Camera',icon:'camera'},{page:'album',label:'Album',icon:'image'},{page:'orders',label:'Orders',icon:'clipboard'},
    {page:'products',label:'Products',icon:'shopping-bag'},{page:'priceProtection',label:'Price protection',icon:'shield'},
    {page:'ticket',label:'Ticket progress',icon:'pie-chart'},{page:'payment',label:'Payments',icon:'credit-card'},{page:'files',label:'Files',icon:'folder'}],
  [{page:'location',label:'Location',icon:'map-pin'},{page:'contact',label:'Contact card',icon:'user'}],
];

function ChatLayer({layer,active,closing,onExited,reducedMotion,children}:{
  layer:Layer;active:boolean;closing:boolean;onExited:(id:number)=>void;reducedMotion:boolean;children:ReactNode;
}) {
  const {width}=useWindowDimensions();
  const position=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(reducedMotion){position.setValue(closing?1:0);if(closing)onExited(layer.id);return;}
    const animation=Animated.timing(position,{toValue:closing?1:0,duration:280,useNativeDriver:true});
    animation.start(({finished})=>{if(finished&&closing)onExited(layer.id);});
    return()=>animation.stop();
  },[closing,layer.id,onExited,position,reducedMotion]);
  return <Animated.View pointerEvents={active&&!closing?'auto':'none'} accessibilityElementsHidden={!active||closing}
    importantForAccessibility={active&&!closing?'auto':'no-hide-descendants'}
    style={[StyleSheet.absoluteFill,{backgroundColor:'#FFF',transform:[{translateX:position.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]}>
    {children}
  </Animated.View>;
}
function ProductMessage({product,selection,onProduct,onBenefits,onChoose,onBuy}:{
  product:PreviewProduct;selection:PreviewSelection;onProduct:()=>void;onBenefits:()=>void;onChoose:()=>void;onBuy:()=>void;
}) {
  return <View style={s.productCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={onProduct} style={s.productContent}>
      <View style={s.imageWrap}><PreviewImage source={product.images[selection.mediaIndex]??product.images[0]} style={s.productImage}/>
        <Text numberOfLines={1} style={s.sold}>{product.soldLabel}</Text></View>
      <View style={s.productCopy}><Text numberOfLines={1} style={s.productTitle}>{product.title}</Text>
        <Text numberOfLines={2} style={s.delivery}>{product.delivery}</Text>
        <Text numberOfLines={1} style={s.price}>{formatPreviewPrice(product.price)}</Text>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Shopping protections" onPress={onBenefits} style={s.benefitRow}>
      <Text numberOfLines={1} style={s.benefits}>Sample protection · Returns · Service</Text><Feather name="chevron-right" size={15} color={colors.muted}/>
    </Pressable>
    <View style={s.productActions}>
      <Pressable testID="preview-chat-choose-options" accessibilityRole="button" onPress={onChoose} style={[s.productAction,s.secondary]}><Text style={s.secondaryText}>Choose options</Text></Pressable>
      <Pressable testID="preview-chat-buy" accessibilityRole="button" onPress={onBuy} style={[s.productAction,s.primary]}><Text style={s.primaryText}>Buy now</Text></Pressable>
    </View>
  </View>;
}
const shopRatingChoices=[
  {value:1,label:'Very unhappy'},
  {value:2,label:'Unhappy'},
  {value:3,label:'Neutral'},
  {value:4,label:'Happy'},
  {value:5,label:'Very happy'},
] as const;

function RatingFace({value,selected}:{value:1|2|3|4|5;selected:boolean}) {
  const shade=selected?colors.accent:'#62606A';
  const face=selected?colors.pink:'#E8E7EA';
  const heart='M0 2.3C-4-2.3-9 3.3 0 9C9 3.3 4-2.3 0 2.3Z';
  return <Svg width="100%" height="100%" viewBox="0 0 44 44" fill="none" stroke={shade} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
    <Circle cx={22} cy={22} r={19} fill={face} stroke="none"/>
    {value===1?<><Path d="m10 13 8 4m8 0 8-4M14 31q8-11 16 0M22 2v3M3 10l3 3M38 13l3-3"/><Circle cx={15.5} cy={21} r={1.6} fill={shade} stroke="none"/><Circle cx={28.5} cy={21} r={1.6} fill={shade} stroke="none"/></>:
    value===2?<><Path d="m11 16 7-3m8 0 7 3M16 31q6-8 12 0"/><Circle cx={15} cy={21} r={1.8} fill={shade} stroke="none"/><Circle cx={29} cy={21} r={1.8} fill={shade} stroke="none"/><Path d="M11 25q-5 6 0 7 5-1 0-7ZM33 25q-5 6 0 7 5-1 0-7Z" fill={selected?'#EFB4DE':'#BBBCC5'} stroke="none"/></>:
    value===3?<><Path d="M11 19q4-4 8 0m6 0q4-4 8 0M17 29h10"/><Circle cx={15} cy={22} r={1.4} fill={shade} stroke="none"/><Circle cx={29} cy={22} r={1.4} fill={shade} stroke="none"/></>:
    value===4?<><Path d="M10 19q5-8 10 0m4 0q5-8 10 0M14 26q8 12 16 0"/><Path d="M5 8v6M2 11h6M38 4v6M35 7h6"/></>:
    <><Path d={heart} transform="translate(15 14) scale(.9)" fill={shade} stroke="none"/><Path d={heart} transform="translate(29 14) scale(.9)" fill={shade} stroke="none"/><Path d="M13 26h18q-9 14-18 0Z" fill={shade} stroke="none"/><Path d="M16 27h12" stroke="#FFF"/></>}
  </Svg>;
}
function InlineShopRating({rating,onRate,disabled}:{rating:PreviewShopRating;onRate:(value:1|2|3|4|5)=>void;disabled:boolean}){
  return <View testID="preview-chat-inline-rating" style={s.ratingCard}>
    <Text style={s.ratingTitle}>How satisfied are you with this shop's service?</Text>
    <View style={s.ratingChoices}>
      {shopRatingChoices.map(choice=>{
        const selected=rating.value===choice.value;
        return <Pressable key={choice.value} testID={'preview-chat-rating-'+choice.value} accessibilityRole="button"
          accessibilityLabel={choice.label} accessibilityState={{selected,disabled:disabled||rating.value!==null}}
          disabled={disabled||rating.value!==null} onPress={()=>onRate(choice.value)} style={s.ratingOption}>
          <View style={s.ratingFace}><RatingFace value={choice.value} selected={selected}/></View>
          <Text style={[s.ratingLabel,selected&&{color:colors.accent}]}>{choice.label}</Text>
        </Pressable>;
      })}
    </View>
    {rating.value!==null?<Text accessibilityLiveRegion="polite" style={s.ratingThanks}>Thank you for your feedback.</Text>:null}
  </View>;
}
function ComposerActionPanel({onOpen,page,onPage}:{
  onOpen:(page:ChatAttachmentPage)=>void;page:number;onPage:(page:number)=>void;
}) {
  const {width,height}=useWindowDimensions();
  const ref=useRef<ScrollView>(null);
  const tileSize=Math.min(58,Math.max(42,(width-48)/4-8),height<500?42:58);
  const rowHeight=tileSize+29;
  return <View testID="preview-chat-action-panel" style={s.actionPanel}>
    <ScrollView ref={ref} horizontal pagingEnabled snapToInterval={width} decelerationRate="fast" showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" onMomentumScrollEnd={e=>onPage(Math.max(0,Math.min(1,Math.round(e.nativeEvent.contentOffset.x/Math.max(1,width)))))}
      onScroll={e=>onPage(Math.max(0,Math.min(1,Math.round(e.nativeEvent.contentOffset.x/Math.max(1,width)))))} scrollEventThrottle={32}
      style={{height:rowHeight*2}} accessibilityLabel="Communication action pages">
      {actionPages.map((items,index)=><View key={index} style={[s.actionPage,{width,height:rowHeight*2}]}>
        {items.map(item=><Pressable key={item.page} testID={'preview-chat-action-'+item.page} accessibilityRole="button" accessibilityLabel={item.label}
          onPress={()=>onOpen(item.page)} style={[s.actionItem,{height:rowHeight}]}>
          <View style={[s.actionTile,{width:tileSize,height:tileSize}]}><ComposerIcon name={item.icon} size={24}/></View>
          <Text numberOfLines={2} style={s.actionLabel}>{item.label}</Text>
        </Pressable>)}
      </View>)}
    </ScrollView>
    <View style={s.pageDots}>{[0,1].map(index=><Pressable key={index} testID={'preview-chat-action-page-'+index} accessibilityRole="button" accessibilityLabel={'Action page '+(index+1)}
      accessibilityState={{selected:page===index}} onPress={()=>{onPage(index);ref.current?.scrollTo({x:index*width,animated:true});}} style={s.dotTarget}>
      <View style={[s.pageDot,page===index&&{backgroundColor:colors.accent}]}/>
    </Pressable>)}</View>
  </View>;
}

/** Extension of the existing General design-preview chat route only. Every message,
 * rating, attachment and preference is fictional and scoped to the preview session. */
export function PreviewSellerChatScreen({product,context='product',active=true,following=false,onBack,onShop,onProduct,
  session:sharedSession,onAction:sharedAction,onGlobal:sharedGlobal,selectionFor,onSelect,onBuy,onExitHome,onOpenSaved,onOpenSellerChat,recentProductIds=[],cart=[],savedIds=[]}:Props) {
  const insets=useSafeAreaInsets();
  const {height}=useWindowDimensions();
  const [localSession,setLocalSession]=useState(createPreviewChatSession);
  const session=sharedSession??localSession;
  const action=useCallback((sellerId:string,value:PreviewChatAction)=>{
    if(sharedAction)sharedAction(sellerId,value);
    else setLocalSession(previous=>updatePreviewChatSession(previous,sellerId,value));
  },[sharedAction]);
  const global=useCallback((value:PreviewChatGlobalAction)=>{
    if(sharedGlobal)sharedGlobal(value);
    else setLocalSession(previous=>updatePreviewChatGlobal(previous,value));
  },[sharedGlobal]);
  useEffect(()=>{
    if(sharedSession)return;
    const due=nextPreviewChatReply(localSession);
    if(due===null)return;
    const timer=setTimeout(()=>setLocalSession(previous=>advancePreviewChatReplies(previous,Date.now())),Math.max(0,due-Date.now()));
    return()=>clearTimeout(timer);
  },[sharedSession,localSession]);
  const thread=getPreviewChatThread(session,product.sellerId);
  const [pending,setPending]=useState(context === 'product');
  const pendingRef=useRef(context === 'product');
  const [panel,setPanel]=useState(false);
  const [panelPage,setPanelPage]=useState(0);
  const [surface,setSurface]=useState<ComposerSurface>(null);
  const [emojiTab,setEmojiTab]=useState<EmojiTab>('emoji');
  const [recentEmojis,setRecentEmojis]=useState<string[]>(['😅','🥺','😂','😭']);
  const [favoriteEmojis,setFavoriteEmojis]=useState<string[]>([]);
  const [emojiDownloaded,setEmojiDownloaded]=useState(false);
  const [attachments,setAttachments]=useState<ChatAttachmentPage[]>([]);
  const [messageMenu,setMessageMenu]=useState<PreviewChatMessage|null>(null);
  const [keyboardOpen,setKeyboardOpen]=useState(false);
  const [layers,setLayers]=useState<Layer[]>([]);
  const nextLayer=useRef(0);
  const [closing,setClosing]=useState<number|null>(null);
  const closingRef=useRef<number|null>(null);
  const [dialog,setDialog]=useState<'clear'|'blacklist'|null>(null);
  const [settingsMenu,setSettingsMenu]=useState(false);
  const [optionSheet,setOptionSheet]=useState<OptionSheet|null>(null);
  const [quickMenu,setQuickMenu]=useState<ChatQuickMenuPage|null>(null);
  const [viewState,setViewState]=useState<ChatViewState>('ready');
  const [reducedMotion,setReducedMotion]=useState(false);
  const [banner,setBanner]=useState('');
  const [notice,setNotice]=useState('');
  const [timeLabel]=useState(()=>new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));
  const scroll=useRef<ScrollView>(null);
  const input=useRef<TextInput>(null);
  const messageOffsets=useRef<Record<number,number>>({});
  const scrollPending=useRef(false);
  const userScrolling=useRef(false);
  const previousUnread=useRef(thread.unread);
  const top=layers[layers.length-1];
  const rating=merchantChatRating(product);
  const currentSelection=(item:PreviewProduct)=>selectionFor?.(item.id)??initialPreviewSelection(item);
  const ownAction=(value:PreviewChatAction)=>action(product.sellerId,value);

  useEffect(()=>{
    let alive=true;
    AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(alive)setReducedMotion(value);}).catch(()=>undefined);
    const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);
    return()=>{alive=false;listener.remove();};
  },[]);
  useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',()=>{if(active&&!top&&input.current?.isFocused()){setKeyboardOpen(true);setPanel(false);setSurface(null);}});
    const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOpen(false));
    return()=>{show.remove();hide.remove();};
  },[active,top]);
  useEffect(()=>{
    const newMessage=thread.unread>previousUnread.current;
    previousUnread.current=thread.unread;
    if(!active||!top||!newMessage||thread.muted||thread.blocked||!session.receiveInApp)return;
    const latest=[...thread.messages].reverse().find(message=>message.from==='seller');
    if(latest&&latest.kind!=='product')setBanner(latest.text);
  },[active,top,thread.unread,thread.messages,thread.muted,thread.blocked,session.receiveInApp]);
  useEffect(()=>{
    if(!banner)return;
    const timer=setTimeout(()=>setBanner(''),3200);return()=>clearTimeout(timer);
  },[banner]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),2600);return()=>clearTimeout(timer);
  },[notice]);
  const hideKeyboard=()=>{input.current?.blur();Keyboard.dismiss();setKeyboardOpen(false);};
  const closeInputs=()=>{hideKeyboard();setPanel(false);setSurface(null);};
  const openAttachment=(page:ChatAttachmentPage)=>{
    hideKeyboard();
    if(page==='products')setSurface(null);
    setAttachments(previous=>[...previous,page]);
  };
  const closeAttachment=()=>setAttachments(previous=>previous.slice(0,-1));
  const toggleSurface=(next:Exclude<ComposerSurface,null>)=>{
    if(thread.blocked||viewState!=='ready')return;
    if(surface===next){setSurface(null);requestAnimationFrame(()=>input.current?.focus());return;}
    hideKeyboard();setPanel(false);setSurface(next);
  };
  const openPage=(page:ChatPage)=>{
    if(closingRef.current!==null)return;
    closeInputs();setSettingsMenu(false);
    setLayers(previous=>[...previous,{id:++nextLayer.current,page}]);
  };
  const exitLayer=useCallback((id:number)=>{
    setLayers(previous=>previous[previous.length-1]?.id===id?previous.slice(0,-1):previous);
    setClosing(null);closingRef.current=null;
  },[]);
  const dismissDialog=()=>{
    setDialog(null);
  };
  const returnToThread=()=>{
    closingRef.current=null;setClosing(null);setLayers([]);setAttachments([]);setMessageMenu(null);setSettingsMenu(false);setBanner('');setDialog(null);
  };
  const handleBack=()=>{
    if(quickMenu){setQuickMenu(quickMenu==='menu'?null:'menu');return true;}
    if(settingsMenu){setSettingsMenu(false);return true;}
    if(closingRef.current!==null)return true;
    if(dialog){dismissDialog();return true;}
    if(optionSheet){setOptionSheet(null);return true;}
    if(messageMenu){setMessageMenu(null);return true;}
    if(attachments.length){closeAttachment();return true;}
    if(top){Keyboard.dismiss();closingRef.current=top.id;setClosing(top.id);return true;}
    if(surface){setSurface(null);return true;}
    if(panel){setPanel(false);return true;}
    if(keyboardOpen){hideKeyboard();return true;}
    return false;
  };
  usePreviewOverlayBack(handleBack);
  const back=()=>{if(!handleBack())onBack();};
  const scrollLatest=()=>{
    scrollPending.current=true;
    requestAnimationFrame(()=>scroll.current?.scrollToEnd({animated:!reducedMotion}));
  };
  const jumpLatest=()=>{userScrolling.current=false;ownAction({type:'read'});setBanner('');scrollLatest();};
  const jumpMessage=(id:number)=>{
    returnToThread();
    ownAction({type:'read'});
    requestAnimationFrame(()=>scroll.current?.scrollTo({y:Math.max(0,(messageOffsets.current[id]??0)-8),animated:!reducedMotion}));
  };
  const dismissPending=()=>{pendingRef.current=false;setPending(false);};
  const sendProduct=(id:string,selection?:PreviewSelection)=>{
    if(thread.blocked||viewState!=='ready')return;
    const item=getPreviewProduct(id);if(!item)return;
    ownAction({type:'sendProduct',productId:id,selection:normalizePreviewSelection(item,selection??currentSelection(item)),now:Date.now()});
    returnToThread();closeInputs();scrollLatest();
  };
  const sendPending=()=>{
    if(!pendingRef.current||thread.blocked||viewState!=='ready')return;
    dismissPending();sendProduct(product.id);
  };
  const sendSample=(text:string,media?:PreviewChatMedia)=>{
    if(thread.blocked||viewState!=='ready')return;
    ownAction({type:'sendSample',value:text,media,now:Date.now()});
    returnToThread();closeInputs();scrollLatest();
  };
  const sendContact=(id:string)=>{
    if(thread.blocked||viewState!=='ready')return;
    ownAction({type:'sendContact',contactId:id,now:Date.now()});returnToThread();closeInputs();scrollLatest();
  };
  const sendText=()=>{
    if(!thread.draft.trim()||thread.blocked||viewState!=='ready')return;
    if(!canShareConversationText(thread.draft.trim())){setNotice(WANTISS_LINK_NOTICE);return;}
    ownAction({type:'sendText',value:thread.draft,now:Date.now()});
    scrollLatest();
  };
  const compose=(text:string)=>{
    if(thread.blocked)return;
    ownAction({type:'draft',value:text});returnToThread();setPanel(false);setSurface(null);
    requestAnimationFrame(()=>input.current?.focus());
  };
  const openOptions=(item:PreviewProduct,intent:OptionSheet['intent'])=>{
    if(intent==='share')hideKeyboard();else closeInputs();
    setOptionSheet({product:item,intent,selection:normalizePreviewSelection(item,currentSelection(item))});
  };
  const applyOptions=()=>{
    if(!optionSheet)return;
    const {product:item,intent,selection}=optionSheet;
    const normalized=normalizePreviewSelection(item,selection);
    setOptionSheet(null);onSelect?.(item.id,normalized);
    if(intent==='buy'){if(onBuy)onBuy(item.id,normalized);else onProduct(item.id);}
    else if(intent!=='share')setNotice('Sample selection updated');
  };
  const openQuickMenu=()=>{closeInputs();setSettingsMenu(false);setQuickMenu('menu');};
  const activateQuickAction=(key:QuickMenuAction)=>{
    if(key==='home'&&onExitHome){setQuickMenu(null);onExitHome();return;}
    if(key==='saved'&&onOpenSaved){setQuickMenu(null);onOpenSaved();return;}
    if(key==='orders'){setQuickMenu(null);openAttachment('orders');return;}
    setQuickMenu(key);
  };
  const openQuickSeller=(sellerId:string)=>{
    setQuickMenu(null);
    if(sellerId===product.sellerId){returnToThread();jumpLatest();}
    else onOpenSellerChat?.(sellerId);
  };
  const canCompose=!thread.blocked&&viewState==='ready';
  const layerVisible=layers.length>0||dialog!==null||optionSheet!==null||quickMenu!==null||attachments.length>0||messageMenu!==null||settingsMenu;
  const regular=!panel&&!keyboardOpen&&!surface;
  const messages=thread.messages;
  const rateShopAvailable=canRatePreviewShop(thread);
  const requestShopRating=()=>{
    if(!rateShopAvailable||!canCompose)return;
    if(thread.shopRating){
      const y=ratingOffset.current;
      if(y!==null)scroll.current?.scrollTo({y:Math.max(0,y-8),animated:!reducedMotion});
      else scrollLatest();
      return;
    }
    ownAction({type:'requestShopRating',now:Date.now()});jumpLatest();
  };
  const ratingOffset=useRef<number|null>(null);
  const stateMessage=viewState==='offline'?'You are viewing an offline design state.':viewState==='error'?'Sample conversation could not load.':'No messages in this sample state.';

  return <View style={s.screen} testID="preview-seller-chat-screen">
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={s.screen}
      accessibilityElementsHidden={layerVisible} importantForAccessibility={layerVisible?'no-hide-descendants':'auto'} pointerEvents={layerVisible?'none':'auto'}>
      <ChatHeader title={product.sellerName} leading={<ChatMerchantMark name={product.sellerName} size={32}/>} subtitle={<ShopConversationSubtitle rating={rating} online={!thread.blocked&&viewState!=='offline'} label={thread.blocked?'Blocked':viewState==='offline'?'Offline':'Online'}/>} onBack={back}
        onTitlePress={()=>{closeInputs();onShop(product.sellerId);}} onQuickMenu={openQuickMenu}>
        <Pressable testID="preview-chat-search" accessibilityRole="button" accessibilityLabel="Search this conversation" onPress={()=>openPage('search')} style={s.iconButton}><ConversationThinIcon name="search" size={22}/></Pressable>
        <Pressable testID="preview-chat-info" accessibilityRole="button" accessibilityLabel="Conversation settings"
          accessibilityHint="Long press for design state previews" onPress={()=>{hideKeyboard();setSettingsMenu(true);}} onLongPress={()=>openPage('states')}
          style={s.iconButton} hitSlop={3}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink}
            strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Path d="M3 5h10m4 0h4M3 12h3m4 0h11M3 19h7m4 0h7"/>
            <Rect x={13} y={2.5} width={4} height={5} rx={1.2}/>
            <Rect x={6} y={9.5} width={4} height={5} rx={1.2}/>
            <Rect x={10} y={16.5} width={4} height={5} rx={1.2}/>
          </Svg>
        </Pressable>
      </ChatHeader>
      <Text style={s.demo}>{context === 'shop' ? 'SHOP SUPPORT' : 'PRODUCT INQUIRY'} · Design preview</Text>
      <View style={s.timeline}>
        {viewState==='ready'?<ScrollView ref={scroll} style={s.timeline} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={s.messageContent} onScrollBeginDrag={()=>{userScrolling.current=true;scrollPending.current=false;}}
          onMomentumScrollEnd={()=>{userScrolling.current=false;}}
          onScroll={e=>{const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;
            if(userScrolling.current&&thread.unread>0&&contentOffset.y+layoutMeasurement.height>=contentSize.height-24){
              ownAction({type:'read'});userScrolling.current=false;
            }
          }} scrollEventThrottle={32} onContentSizeChange={()=>{if(scrollPending.current){scrollPending.current=false;scroll.current?.scrollToEnd({animated:!reducedMotion});}}}>
          {messages.length?<Text style={s.timestamp}>{timeLabel}</Text>:null}
          {messages.map(message=>{
            const item=message.kind==='product'?getPreviewProduct(message.productId):undefined;
            const mine=message.from==='buyer';
            return <React.Fragment key={message.id}>{message.kind==='recalled'?<View style={s.recalled}><Text style={s.recalledText}>{message.text}</Text></View>:<View onLayout={e=>{messageOffsets.current[message.id]=e.nativeEvent.layout.y;}} style={[s.messageRow,mine&&s.mineRow]}>
              {!mine?<ChatMerchantMark name={product.sellerName} size={34}/>:null}
              <View style={s.messageColumn}>
                {!mine?<Text numberOfLines={1} style={s.sender}>{product.sellerName}</Text>:null}
                {item?<Pressable onLongPress={()=>setMessageMenu(message)} delayLongPress={350} accessibilityLabel={'Shared '+item.title}><ProductMessage product={item} selection={message.kind==='product'?(message.selection??currentSelection(item)):currentSelection(item)}
                  onProduct={()=>{closeInputs();onProduct(item.id);}} onBenefits={()=>openPage('benefits')}
                  onChoose={()=>openOptions(item,'choose')} onBuy={()=>openOptions(item,'buy')}/></Pressable>
                  :message.kind==='contact'?<Pressable accessibilityLabel={message.contact.name+' sample Wantiss contact card'} onPress={()=>setNotice('Sample contact · No live account opened')} onLongPress={()=>setMessageMenu(message)} style={[s.bubble,{minWidth:160}]}><ContactCard contact={message.contact}/></Pressable>:<Pressable onLongPress={()=>setMessageMenu(message)} delayLongPress={350} style={[s.bubble,mine&&s.ownBubble]}>{message.kind==='sample'?<Feather name="paperclip" size={14} color={colors.accent}/>:null}{message.kind==='sample'&&message.media?.source?<PreviewImage source={message.media.source} style={{width:100,height:100,borderRadius:5}}/>:null}<Text style={s.bubbleText}>{message.kind==='product'?'Sample product unavailable':message.text}</Text></Pressable>}
                {mine?<Text style={s.readLabel}>{thread.replyStage>0?'Read · Sample':'Sent · Sample'}</Text>:null}
              </View>
              {mine?<View style={s.buyerAvatar}><Feather name="user" size={19} color={colors.muted}/></View>:null}
            </View>}
            {thread.shopRating?.afterMessageId===message.id?<View onLayout={e=>{ratingOffset.current=e.nativeEvent.layout.y;}} style={s.ratingEntry}>
              <Text style={s.timestamp}>{new Date(thread.shopRating.requestedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</Text>
              <InlineShopRating rating={thread.shopRating} disabled={thread.blocked} onRate={value=>ownAction({type:'rateShop',value})}/>
            </View>:null}</React.Fragment>;
          })}
          {thread.blocked?<Text style={s.blockNotice}>This shop is blocked in this preview. Remove it from the blacklist in conversation settings to continue.</Text>:null}
        </ScrollView>:<View style={s.state}>
          {viewState==='loading'?<><ActivityIndicator color={colors.accent}/><Text style={s.stateText}>Loading sample conversation…</Text></>:<>
            <Feather name={viewState==='offline'?'wifi-off':viewState==='error'?'alert-circle':'message-circle'} size={34} color={colors.accent}/>
            <Text style={s.stateText}>{stateMessage}</Text></>}
          <Pressable accessibilityRole="button" onPress={()=>setViewState('ready')} style={s.retry}><Text style={s.secondaryText}>{viewState==='loading'?'Show sample':'Return to conversation'}</Text></Pressable>
        </View>}
        {thread.unread>0&&viewState==='ready'&&!panel&&!keyboardOpen&&!surface?<Pressable testID="preview-chat-new-messages" accessibilityRole="button" accessibilityLabel={thread.unread+' new sample messages'}
          onPress={jumpLatest} style={s.unread}><Feather name="chevrons-down" size={20} color={colors.accent}/><Text style={s.unreadText}>{thread.unread} new message{thread.unread===1?'':'s'}</Text></Pressable>:null}
      </View>
      {notice?<Text style={s.notice} accessibilityLiveRegion="polite">{notice}</Text>:null}
      {pending&&regular&&viewState==='ready'?<View style={s.pending} testID="preview-chat-pending-product">
        <Pressable accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={()=>onProduct(product.id)}>
          <PreviewImage source={product.images[currentSelection(product).mediaIndex]??product.images[0]} style={s.pendingImage}/>
        </Pressable>
        <View style={s.pendingCopy}><Text numberOfLines={1} style={s.productTitle}>{product.title}</Text><View style={s.pendingBottom}>
          <Text style={s.pendingPrice}>{formatPreviewPrice(product.price)}</Text>
          <Pressable testID="preview-chat-send-product" accessibilityRole="button" disabled={!canCompose} accessibilityState={{disabled:!canCompose}} onPress={sendPending} style={[s.sendProduct,!canCompose&&s.disabled]}><Text style={s.primaryText}>Send product</Text></Pressable>
        </View></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss product context" onPress={dismissPending} hitSlop={7} style={s.pendingClose}><Feather name="x" size={17} color={colors.muted}/></Pressable>
      </View>:null}
      {regular&&rateShopAvailable&&canCompose?<View style={s.shortcuts}>
        <Pressable testID="preview-chat-rate" accessibilityRole="button" accessibilityLabel="Rate shop" onPress={requestShopRating} style={s.shortcut}>
          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"><Circle cx={12} cy={12} r={9}/><Path d="M8 14q4 5 8 0"/><Circle cx={9} cy={9} r={.7} fill={colors.accent} stroke="none"/><Circle cx={15} cy={9} r={.7} fill={colors.accent} stroke="none"/></Svg>
          <Text style={s.shortcutText}>Rate shop</Text>
        </Pressable>
      </View>:null}
      <View style={[s.composer,{paddingBottom:panel||keyboardOpen||surface?8:Math.max(10,insets.bottom)}]}>
        <Pressable testID="preview-chat-voice-toggle" accessibilityRole="button" accessibilityLabel={surface==='voice'?'Switch to keyboard':'Voice input'} onPress={()=>toggleSurface('voice')} style={s.iconButton}><ComposerIcon name={surface==='voice'?'keyboard':'mic'}/></Pressable>
        <View style={s.inputWrap}><TextInput ref={input} testID="preview-chat-draft" accessibilityLabel="Draft a message to the seller" editable={canCompose}
          style={s.input} placeholder={thread.blocked?'Shop blocked':'Message…'} placeholderTextColor={colors.muted} value={thread.draft}
          onChangeText={value=>ownAction({type:'draft',value})} multiline maxLength={400} onFocus={()=>{setPanel(false);setSurface(null);setKeyboardOpen(true);}} onBlur={()=>setKeyboardOpen(false)}/>
          <Pressable testID="preview-chat-emoji-toggle" accessibilityRole="button" accessibilityLabel={surface==='emoji'?'Switch to keyboard':'Emoji'} onPress={()=>toggleSurface('emoji')} style={s.inputAction}><ComposerIcon name={surface==='emoji'?'keyboard':'smile'} size={21}/></Pressable>
        </View>
        {thread.draft.trim()&&canCompose&&surface!=='emoji'?<Pressable testID="preview-chat-send" accessibilityRole="button" accessibilityLabel="Preview sending message" onPress={sendText} style={s.iconButton}><ComposerIcon name="send" size={21} color={colors.accent}/></Pressable>:null}
        <Pressable accessibilityRole="button" accessibilityLabel="Select sample products" testID="preview-chat-product-picker" onPress={()=>{if(canCompose)openAttachment('products');}} style={s.iconButton}><ComposerIcon name="shopping-bag" size={22}/></Pressable>
        <Pressable testID="preview-chat-more" accessibilityRole="button" accessibilityLabel={panel?'Close additional actions':'More communication actions'} accessibilityState={{expanded:panel}}
          onPress={()=>{if(!canCompose)return;hideKeyboard();setSurface(null);if(!panel)setPanelPage(0);setPanel(value=>!value);}} style={s.iconButton}><ComposerIcon name={panel?'x-circle':'plus-circle'} size={23}/></Pressable>
      </View>
      {surface==='voice'?<View style={{paddingBottom:Math.max(8,insets.bottom)}}><VoiceComposer disabled={!canCompose} onText={text=>ownAction({type:'draft',value:(thread.draft+' '+text).trim()})} onVoice={sendSample}/></View>:null}
      {surface==='emoji'?<View style={{paddingBottom:Math.max(8,insets.bottom)}}><EmojiComposer tab={emojiTab} onTab={setEmojiTab} draft={thread.draft} recent={recentEmojis} favorites={favoriteEmojis} disabled={!canCompose}
        onEmoji={emoji=>{ownAction({type:'draft',value:thread.draft+emoji});setRecentEmojis(previous=>[emoji,...previous.filter(value=>value!==emoji)].slice(0,8));}}
        onBackspace={()=>ownAction({type:'draft',value:Array.from(thread.draft).slice(0,-1).join('')})} onSend={sendText} onSticker={emoji=>sendSample('Sample sticker · '+emoji)} onOpen={openAttachment}/></View>:null}
      {panel?<View style={{paddingBottom:Math.max(8,insets.bottom)}}><ComposerActionPanel onOpen={openAttachment} page={panelPage} onPage={setPanelPage}/></View>:null}
    </KeyboardAvoidingView>
    {layers.map((layer,index)=><ChatLayer key={layer.id} layer={layer} active={index===layers.length-1&&!dialog&&!optionSheet&&!quickMenu&&!attachments.length&&!messageMenu} closing={closing===layer.id} onExited={exitLayer} reducedMotion={reducedMotion}>
      <PreviewChatSubscreen page={layer.page} product={product} session={session} following={following} onBack={back} onOpen={openPage}
        onClear={()=>setDialog('clear')} onAction={action} onGlobal={global} onJump={jumpMessage} onProduct={onProduct}
        onState={state=>{returnToThread();setViewState(state);}} onQuickMenu={openQuickMenu}/>
    </ChatLayer>)}
    {attachments.map((page,index)=><View key={page+'-'+index} pointerEvents={index===attachments.length-1&&!optionSheet&&!quickMenu?'auto':'none'} accessibilityElementsHidden={index!==attachments.length-1||!!optionSheet||!!quickMenu}
      importantForAccessibility={index===attachments.length-1&&!optionSheet&&!quickMenu?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{zIndex:24}]}>
      <ChatAttachmentDestination page={page} product={product} recentIds={recentProductIds} cart={cart} savedIds={savedIds} purchasedIds={[]}
        reducedMotion={reducedMotion} selectionFor={id=>{const item=getPreviewProduct(id);return item?currentSelection(item):initialPreviewSelection(product);}}
        onClose={closeAttachment} onOpen={openAttachment} onProduct={onProduct} onChoose={item=>openOptions(item,'share')} onSendProduct={sendProduct} onSendSample={sendSample} onSendContact={sendContact}
        onHelp={()=>{setAttachments([]);setQuickMenu('help');}} favoriteEmojis={favoriteEmojis} onFavoriteEmoji={emoji=>setFavoriteEmojis(previous=>previous.includes(emoji)?previous.filter(value=>value!==emoji):[...previous,emoji])}
        emojiDownloaded={emojiDownloaded} onDownloadEmoji={()=>setEmojiDownloaded(true)}/>
    </View>)}
    {messageMenu?<View style={[s.overlay,{padding:22}]} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message actions" onPress={()=>setMessageMenu(null)} style={StyleSheet.absoluteFill}/>
      <View style={s.messageMenu}><Pressable accessibilityRole="button" onPress={()=>{const text=messageMenu.kind==='product'?(getPreviewProduct(messageMenu.productId)?.title??'Product'):messageMenu.text;setMessageMenu(null);compose('Re: '+text.slice(0,150)+' ');}} style={s.menuAction}><ComposerIcon name="corner-up-left" color="#FFF"/><Text style={s.menuText}>Reply</Text></Pressable>
        {messageMenu.from==='buyer'?<Pressable testID="preview-chat-recall" accessibilityRole="button" onPress={()=>{ownAction({type:'recall',id:messageMenu.id});setMessageMenu(null);}} style={s.menuAction}><ComposerIcon name="repeat" color="#FFF"/><Text style={s.menuText}>Recall</Text></Pressable>:null}
      </View>
    </View>:null}
    {banner&&top&&!dialog&&!optionSheet&&!quickMenu&&active?<View style={[s.banner,{top:insets.top+52}]}><ChatMerchantMark name={product.sellerName} size={40}/>
      <View style={s.bannerCopy}><Text numberOfLines={1} style={s.productTitle}>{product.sellerName} · Sample</Text><Text numberOfLines={2} style={s.bubbleText}>{banner}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Reply to sample notification" onPress={()=>{returnToThread();jumpLatest();}} style={s.retry}><Text style={s.secondaryText}>Reply</Text></Pressable>
    </View>:null}
    {settingsMenu&&active?<ConversationSettingsDropdown shop pinned={thread.pinned} muted={thread.muted} blocked={thread.blocked}
      onClose={()=>setSettingsMenu(false)} onProducts={()=>openPage('sharedProducts')} onMedia={()=>openPage('media')}
      onPin={()=>ownAction({type:'toggle',key:'pinned'})} onMute={()=>ownAction({type:'toggle',key:'muted'})}
      onClear={()=>setDialog('clear')} onBlock={()=>{if(thread.blocked)ownAction({type:'toggle',key:'blocked'});else setDialog('blacklist');}}/>:null}
    {quickMenu&&active?<PreviewChatQuickMenu page={quickMenu} session={session} sellerId={product.sellerId} reducedMotion={reducedMotion}
      onAction={activateQuickAction} onSeller={openQuickSeller} onBack={()=>setQuickMenu('menu')} onClose={()=>setQuickMenu(null)}/>:null}
    {dialog?<View accessibilityViewIsModal style={s.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss dialog" style={StyleSheet.absoluteFill} onPress={dismissDialog}/>
      <View style={s.dialog}>
        <Text accessibilityRole="header" style={[s.dialogTitle,{fontWeight:'500'}]}>{dialog==='blacklist'?'Add to blacklist?':'Clear chat history?'}</Text>
        <Text style={s.dialogText}>{dialog==='blacklist'?'This shop will be blocked in this design preview. You can remove it from the blacklist at any time.':'This clears the local sample thread. No real conversation or account data is affected.'}</Text>
        <View style={s.productActions}><Pressable accessibilityRole="button" style={[s.productAction,s.secondary]} onPress={dismissDialog}><Text style={s.secondaryText}>Cancel</Text></Pressable><Pressable testID={dialog==='blacklist'?'preview-chat-confirm-blacklist':'preview-chat-confirm-clear'} accessibilityRole="button" style={[s.productAction,s.primary]} onPress={()=>{if(dialog==='blacklist')ownAction({type:'toggle',key:'blocked'});else ownAction({type:'clear'});setDialog(null);}}><Text style={s.primaryText}>{dialog==='blacklist'?'Add':'Clear'}</Text></Pressable></View>
      </View>
    </View>:null}
    {optionSheet?<View accessibilityViewIsModal style={[s.overlay,s.sheetOverlay]}><Pressable accessibilityRole="button" accessibilityLabel="Close product options" onPress={()=>setOptionSheet(null)} style={StyleSheet.absoluteFill}/>
      <View style={[s.optionSheet,{paddingBottom:Math.max(12,insets.bottom),maxHeight:height*0.83}]} testID="preview-chat-option-sheet">
        <View style={s.sheetHandle}/><View style={s.optionHeader}><Text style={s.dialogTitle}>{optionSheet.intent==='buy'?'Choose before buying':'Product options'}</Text><ChatIcon name="x" label="Close" onPress={()=>setOptionSheet(null)}/></View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={s.optionContent}>
          <View style={s.productContent}><PreviewImage source={optionSheet.product.images[optionSheet.selection.mediaIndex]??optionSheet.product.images[0]} style={s.pendingImage}/><View style={s.productCopy}><Text numberOfLines={2} style={s.productTitle}>{optionSheet.product.title}</Text><Text style={s.price}>{formatPreviewPrice(optionSheet.product.price)}</Text></View></View>
          {optionSheet.product.options.map(option=><View key={option.id}><Text style={s.optionLabel}>{option.label}</Text><View style={s.optionValues}>{option.values.map((value,index)=>{
            const selected=optionSheet.selection.options[option.id]===value;
            return <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={()=>setOptionSheet(previous=>previous?{...previous,selection:{...previous.selection,options:{...previous.selection.options,[option.id]:value},mediaIndex:option.id.toLowerCase().includes('color')?Math.min(index,previous.product.images.length-1):previous.selection.mediaIndex}}:null)}
              style={[s.optionChip,selected&&s.optionSelected]}><Text style={[s.optionText,selected&&{color:colors.accent}]}>{value}</Text></Pressable>;
          })}</View></View>)}
          <View style={s.quantity}><Text style={s.optionLabel}>Quantity</Text><View style={s.productActions}>
            <ChatIcon name="minus" label="Decrease quantity" onPress={()=>setOptionSheet(previous=>previous?{...previous,selection:{...previous.selection,quantity:Math.max(1,previous.selection.quantity-1)}}:null)}/>
            <Text style={s.optionLabel}>{optionSheet.selection.quantity}</Text><ChatIcon name="plus" label="Increase quantity" onPress={()=>setOptionSheet(previous=>previous?{...previous,selection:{...previous.selection,quantity:Math.min(99,previous.selection.quantity+1)}}:null)}/>
          </View></View>
        </ScrollView>
        <Pressable testID="preview-chat-confirm-options" accessibilityRole="button" onPress={applyOptions} style={[s.dialogButton,s.primary]}><Text style={s.primaryText}>{optionSheet.intent==='buy'?'Continue to purchase preview':'Keep selection'}</Text></Pressable>
      </View>
    </View>:null}
  </View>;
}
const s=StyleSheet.create({
  screen:conversationVisuals.canvas,demo:{fontSize:9,color:colors.muted,textAlign:'center',paddingVertical:4},
  timeline:{flex:1},messageContent:{paddingHorizontal:12,paddingTop:5,paddingBottom:32,gap:13},timestamp:{textAlign:'center',fontSize:11,color:colors.muted,paddingBottom:2},
  messageRow:{flexDirection:'row',alignItems:'flex-start',gap:8},mineRow:{justifyContent:'flex-end'},
  messageColumn:{maxWidth:'76%',minWidth:0,alignItems:'flex-start'},sender:{fontSize:10,color:colors.muted,marginBottom:4},
  bubble:{paddingHorizontal:12,paddingVertical:10,backgroundColor:'#FFF',borderRadius:8,maxWidth:'100%',flexDirection:'row',alignItems:'center',gap:6},
  ownBubble:{backgroundColor:colors.pink,alignSelf:'flex-end'},bubbleText:{fontSize:14,lineHeight:20,color:colors.ink,flexShrink:1},
  buyerAvatar:{width:31,height:31,borderRadius:16,backgroundColor:'#EADFE6',alignItems:'center',justifyContent:'center'},readLabel:{fontSize:9,color:colors.muted,alignSelf:'flex-end',marginTop:3},
  productCard:{backgroundColor:'#FFF',borderRadius:9,padding:11,width:280,maxWidth:'100%',gap:9},productContent:{flexDirection:'row',alignItems:'flex-start',gap:9},
  imageWrap:{position:'relative'},productImage:{width:84,height:84,borderRadius:6},sold:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'rgba(40,29,37,.60)',color:'#FFF',fontSize:9,textAlign:'center',paddingVertical:3,borderBottomLeftRadius:6,borderBottomRightRadius:6,overflow:'hidden'},
  productCopy:{flex:1,minWidth:0,gap:5,minHeight:74},productTitle:{fontSize:14,lineHeight:19,fontWeight:'500',color:colors.ink},delivery:{fontSize:11,color:colors.green,lineHeight:15},price:{color:colors.accent,fontSize:18,fontWeight:'600',marginTop:'auto'},
  benefitRow:{flexDirection:'row',alignItems:'center',gap:3,minHeight:20},benefits:{fontSize:10,color:colors.muted,flex:1},
  productActions:{flexDirection:'row',alignItems:'center',gap:7},productAction:{flex:1,minHeight:36,borderRadius:6,justifyContent:'center',alignItems:'center',paddingHorizontal:4,paddingVertical:6},
  primary:{backgroundColor:colors.accent},secondary:{backgroundColor:colors.pink},primaryText:{color:'#FFF',fontSize:12,fontWeight:'600',textAlign:'center'},secondaryText:{color:colors.accent,fontSize:12,fontWeight:'500',textAlign:'center'},
  pending:{flexDirection:'row',marginHorizontal:10,marginBottom:8,padding:9,backgroundColor:'#FFF',borderRadius:7,gap:9,alignItems:'center'},
  pendingImage:{width:62,height:62,borderRadius:5},pendingCopy:{flex:1,minWidth:0,alignSelf:'stretch',justifyContent:'space-between',paddingRight:19},
  pendingBottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:4,marginRight:-19},
  pendingPrice:{fontSize:15,fontWeight:'500',color:colors.accent,flexShrink:1},sendProduct:{minHeight:31,justifyContent:'center',backgroundColor:colors.accent,borderRadius:6,paddingHorizontal:10},pendingClose:{position:'absolute',right:8,top:9},
  unread:{position:'absolute',right:9,bottom:9,flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#FFF',borderRadius:20,paddingHorizontal:9,paddingVertical:6},
  unreadText:{fontSize:13,color:colors.accent,fontWeight:'500'},shortcuts:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingBottom:7,gap:7},
  ratingEntry:{gap:12},ratingCard:{backgroundColor:'#FFF',borderRadius:13,paddingHorizontal:12,paddingVertical:16,gap:14},
  ratingTitle:{fontSize:14,lineHeight:20,color:colors.ink,fontWeight:'500'},ratingChoices:{flexDirection:'row',alignItems:'flex-start'},
  ratingOption:{flex:1,minWidth:0,alignItems:'center',gap:7,paddingHorizontal:1,minHeight:64},ratingFace:{width:'82%',maxWidth:48,aspectRatio:1},
  ratingLabel:{fontSize:10,lineHeight:13,color:colors.ink,textAlign:'center',fontWeight:'400'},ratingThanks:{fontSize:11,color:colors.muted,textAlign:'center'},
  shortcut:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#FFF',paddingHorizontal:9,minHeight:31,borderRadius:6},shortcutText:{fontSize:12,color:colors.ink},
  composer:conversationVisuals.composer,iconButton:conversationVisuals.iconButton,
  inputWrap:conversationVisuals.inputWrap,input:conversationVisuals.input,inputAction:conversationVisuals.inputAction,
  recalled:{alignSelf:'center',backgroundColor:'#FFF',borderRadius:5,paddingHorizontal:9,paddingVertical:5},recalledText:{fontSize:11,color:colors.muted},messageMenu:{backgroundColor:'#302B32',borderRadius:6,padding:12,flexDirection:'row',gap:24,alignSelf:'center'},menuAction:{alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:4},menuText:{color:'#FFF',fontSize:11},
  actionPanel:{paddingTop:7},actionPage:{flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start'},actionItem:{width:'25%',alignItems:'center',gap:5,paddingTop:3,paddingHorizontal:3},actionTile:{backgroundColor:'#FFF',borderRadius:8,alignItems:'center',justifyContent:'center'},actionLabel:{fontSize:11,lineHeight:13,color:colors.muted,textAlign:'center'},
  pageDots:{flexDirection:'row',justifyContent:'center',alignItems:'center'},dotTarget:{width:30,height:25,alignItems:'center',justifyContent:'center'},pageDot:{height:7,width:7,borderRadius:4,backgroundColor:'#C5BCC3'},
  overlay:{...StyleSheet.absoluteFill,zIndex:30,backgroundColor:'rgba(35,24,34,.44)',justifyContent:'center',padding:30},dialog:{backgroundColor:'#FFF',borderRadius:11,padding:21,gap:16},
  dialogTitle:{fontSize:17,fontWeight:'600',color:colors.ink,lineHeight:22},dialogText:{fontSize:14,lineHeight:21,color:colors.muted},dialogButton:{minHeight:44,borderRadius:7,alignItems:'center',justifyContent:'center',paddingHorizontal:10},
  banner:{position:'absolute',left:7,right:7,zIndex:20,backgroundColor:'#FFF',padding:10,borderRadius:9,flexDirection:'row',alignItems:'center',gap:8,shadowColor:'#302631',shadowOpacity:.12,shadowRadius:10,elevation:4},
  bannerCopy:{flex:1,minWidth:0},notice:{fontSize:11,color:colors.accent,textAlign:'center',padding:6},blockNotice:{textAlign:'center',fontSize:12,color:colors.muted,padding:12,lineHeight:18},
  state:{flex:1,alignItems:'center',justifyContent:'center',gap:12,padding:25},stateText:{color:colors.muted,fontSize:13,textAlign:'center'},retry:{minHeight:36,borderRadius:7,backgroundColor:colors.pink,paddingHorizontal:11,alignItems:'center',justifyContent:'center'},disabled:{opacity:.5},
  sheetOverlay:{justifyContent:'flex-end',padding:0},optionSheet:{backgroundColor:'#FFF',borderTopLeftRadius:15,borderTopRightRadius:15,paddingHorizontal:16,paddingTop:10,gap:10},sheetHandle:{width:34,height:4,borderRadius:2,backgroundColor:colors.line,alignSelf:'center'},
  optionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},optionContent:{gap:16,paddingBottom:9},optionLabel:{fontSize:13,fontWeight:'500',color:colors.ink},optionValues:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:8},
  optionChip:{minHeight:33,paddingHorizontal:11,paddingVertical:6,borderRadius:6,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,backgroundColor:'#FFF',justifyContent:'center'},optionSelected:{borderColor:colors.accent,backgroundColor:colors.pink},optionText:{fontSize:12,color:colors.ink},quantity:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
});
