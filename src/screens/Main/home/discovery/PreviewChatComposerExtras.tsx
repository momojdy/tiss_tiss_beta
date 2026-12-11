import React,{useEffect,useRef,useState} from 'react';
import {Animated,PanResponder,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import Svg,{Path,Rect,Circle} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ConversationContactPicker} from '../../../../shared/messaging/ConversationContactPicker';
import {SAMPLE_WANTISS_FRIENDS,findSampleWantissFriend} from '../../../../shared/messaging/conversationContacts';
import {PreviewImage,colors} from './PreviewPrimitives';
import {getPreviewProduct,selectPreviewProducts,PREVIEW_PRODUCTS} from './previewCatalog';
import {formatPreviewPrice,type PreviewProduct,type PreviewCartLine,type PreviewSelection} from './previewTypes';

export type ChatAttachmentPage='camera'|'album'|'orders'|'products'|'priceProtection'|'ticket'|'payment'|'files'|'location'|'contact'|'emojiManager'|'emojiAdd'|'priceRules';
export type ComposerSurface='voice'|'emoji'|null;
export type ChatComposerIconName='mic'|'keyboard'|'smile'|'shopping-bag'|'plus-circle'|'x-circle'|'send'|'camera'|'image'|'clipboard'|'shield'|'pie-chart'|'credit-card'|'folder'|'map-pin'|'user'|'heart'|'settings'|'gif'|'backspace'|'x'|'chevron-left'|'repeat'|'file'|'search'|'plus'|'minus'|'eye'|'car'|'baby'|'paw'|'headphones'|'download'|'arrow-up'|'corner-up-left'|'trash';
const paths:Record<ChatComposerIconName,string>={
 mic:'M9 11V5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
 keyboard:'M3 5h18v14H3zM6 8h.5M10 8h.5M14 8h.5M18 8h.5M6 12h.5M10 12h.5M14 12h.5M18 12h.5M8 16h8',
 smile:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 14q4 5 8 0M9 9h.1M15 9h.1',
 'shopping-bag':'M5 8h14l2 12H3zM8 9V6a4 4 0 0 1 8 0v3',
 'plus-circle':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12h8M12 8v8',
 'x-circle':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9l6 6m0-6-6 6',
 send:'M3 4 21 12 3 20l4-8zM7 12h14',
 camera:'M3 7h5l2-3h4l2 3h5v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
 image:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 9h.1',
 clipboard:'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 11h8M8 15h8',
 shield:'m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6',
 'pie-chart':'M11 3a9 9 0 1 0 10 10H11zM14 3v7h7a8 8 0 0 0-7-7Z',
 'credit-card':'M3 5h18v14H3zM3 10h18M6 15h5',
 folder:'M3 5h7l2 3h9v12H3z',
 'map-pin':'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
 user:'M4 21v-2a8 5 0 0 1 16 0v2M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
 heart:'M12 21 4.5 13.5C-1 7 6 1 12 8c6-7 13-1 7.5 5.5Z',
 settings:'M3 5h10m4 0h4M3 12h3m4 0h11M3 19h7m4 0h7M13 3h4v4h-4zM6 10h4v4H6zM10 17h4v4h-4z',
 gif:'M2 5h20v14H2zM8 9H5v6h3v-3H7M11 9v6M19 9h-5v6m0-3h4',
 backspace:'M8 5h13v14H8l-6-7zM11 9l6 6m0-6-6 6',
 x:'m6 6 12 12M18 6 6 18','chevron-left':'m15 4-8 8 8 8',
 repeat:'M3 8h16l-3-3M21 16H5l3 3M19 8l-3 3M5 16l3-3',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8',
 search:'M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',eye:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
 car:'m5 9 2-5h10l2 5 2 3v6H3v-6zM3 12h18M6 15h.5M17 15h.5M6 18v3M18 18v3',
 baby:'M12 3c-2 3 1 5 3 3M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 11h.1M16 11h.1M9 15q3 3 6 0',
 paw:'M5 14c-4-2-4-8 0-8s4 6 0 8ZM10 9c-4-2-3-7 0-7s4 5 0 7ZM15 9c-4-2-3-7 0-7s4 5 0 7ZM20 14c-4-2-4-8 0-8s4 6 0 8ZM7 20q-3-5 5-9 8 4 5 9-5-3-10 0Z',
 headphones:'M3 13v-2a9 9 0 0 1 18 0v7c0 2-3 3-6 3M3 12h3v7H3zM18 12h3v7h-3z',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 'arrow-up':'M12 20V4m-6 6 6-6 6 6','corner-up-left':'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v4',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
};
export function ComposerIcon({name,size=22,color=colors.ink}:{name:ChatComposerIconName;size?:number;color?:string}){
 return <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth={1.25} fill="none" strokeLinecap="round" strokeLinejoin="round"><Path d={paths[name]}/></Svg>;
}
function IconButton({name,label,onPress,testID}:{name:ChatComposerIconName;label:string;onPress:()=>void;testID?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID} onPress={onPress} style={s.icon}><ComposerIcon name={name} size={20}/></Pressable>;
}
const EMOJIS=Array.from('😀😃😄😁😆😅😂🤣😊🙂🙃😉😍😘😗😋😛😜🤪🤔🤫🤭😴😎🥳😇😌😐😑😒🙄😔😟😢😭😤😠😡😳😱😨😰😬🤗🤩😏😮😯😲🤯🥺🙁☹😕🤐🤨😶😵🤠🤓🧐😷🤒🤕🤧🤥😈👻💀🤖😺😸😻😹😿🙀👍👎👏🙌🙏👋🤝💪✌👌🤞💗💖💕💓💝💔✨🎉🎁🔥⭐🌟🌈🌸🌹🌻🍀🍎🍓🍉🍰☕🐱🐶🐻🐼🐰🦊🐯🐸');
const STICKERS=[{symbol:'🥱',label:'Bored'},{symbol:'👋',label:'Hello'},{symbol:'🙌',label:'Bye'},{symbol:'💗',label:'Love'},{symbol:'😂',label:'Funny'},{symbol:'🐱',label:'Cute'},{symbol:'🎉',label:'Celebrate'},{symbol:'🙏',label:'Thanks'}];
export function VoiceComposer({onText,onVoice,disabled,liveUnavailable=false,dark=false}:{dark?:boolean;onText:(text:string)=>void;onVoice:(text:string)=>void;disabled:boolean;liveUnavailable?:boolean}){
 const s=dark?darkComposerStyles:lightComposerStyles;
 const colors=dark?darkComposerColors:lightComposerColors;
 const [mode,setMode]=useState<'text'|'voice'>('text'),[holding,setHolding]=useState(false);
 const started=useRef<number|null>(null);
 const finish=()=>{const time=started.current;started.current=null;setHolding(false);if(time===null||Date.now()-time<350||disabled||liveUnavailable)return;if(mode==='text')onText('Hello, I would like to know more about this product.');else onVoice('Sample voice message · 0:'+String(Math.min(59,Math.max(1,Math.round((Date.now()-time)/1000)))).padStart(2,'0'));};
 return <View testID="preview-chat-voice-panel" style={s.voice}>
  <Pressable accessibilityRole="button" testID="preview-chat-voice-mode" onPress={()=>{started.current=null;setHolding(false);setMode(v=>v==='text'?'voice':'text');}} style={s.voiceSwitch}><ComposerIcon name="repeat" size={15} color={colors.ink}/><Text style={s.muted}>Switch to {mode==='text'?'voice message':'speech to text'}</Text></Pressable>
  <View style={s.voiceCenter}><Pressable accessibilityRole="button" accessibilityLabel={mode==='text'?'Hold to convert speech to text':'Hold to send voice'} accessibilityHint={liveUnavailable?'Voice input is not connected':'Simulated; microphone is not accessed'} disabled={disabled||liveUnavailable} testID="preview-chat-voice-hold" onPressIn={()=>{started.current=Date.now();setHolding(true);}} onPressOut={finish} style={[s.voiceMic,holding&&{backgroundColor:colors.pink}]}><ComposerIcon name="mic" size={34} color={colors.accent}/><Text style={s.voiceBadge}>{mode==='text'?'Aa':')))'}</Text></Pressable>
   <Text style={s.text}>{liveUnavailable?'Voice input is not connected yet':holding?'Listening · Sample only':mode==='text'?'Hold to speak, convert to text':'Hold to speak, send voice'}</Text></View>
 </View>;
}
export type EmojiTab='emoji'|'gif'|'favorites';
export function EmojiComposer({tab,onTab,draft,recent,favorites,onEmoji,onBackspace,onSend,onSticker,onOpen,disabled,nativeOnly=false,dark=false}:{dark?:boolean;tab:EmojiTab;onTab:(tab:EmojiTab)=>void;draft:string;recent:readonly string[];favorites:readonly string[];onEmoji:(emoji:string)=>void;onBackspace:()=>void;onSend:()=>void;onSticker:(emoji:string)=>void;onOpen:(page:ChatAttachmentPage)=>void;disabled:boolean;nativeOnly?:boolean}){
 const s=dark?darkComposerStyles:lightComposerStyles;
 const colors=dark?darkComposerColors:lightComposerColors;
 const [filter,setFilter]=useState('');
 const [stickerQuery,setStickerQuery]=useState('');
 const tags=['Bored','Hello','Bye','Love'];
 const stickerResults=STICKERS.filter(item=>!filter||item.label===filter||item.label.toLowerCase().includes(filter.toLowerCase()));
 const emojiCell=(emoji:string,index:number,sticker=false)=><Pressable key={emoji+'-'+index} accessibilityRole="button" accessibilityLabel={(sticker?'Send sticker ':'Add emoji ')+emoji} disabled={disabled} onPress={()=>sticker?onSticker(emoji):onEmoji(emoji)} style={sticker?s.sticker:s.emojiCell}><Text style={{fontSize:sticker?33:24}}>{emoji}</Text></Pressable>;
 const tabs:readonly {name:ChatComposerIconName;label:string;tab?:EmojiTab;page?:ChatAttachmentPage}[]=[{name:'plus-circle',label:'Add emoji',page:'emojiAdd'},{name:'smile',label:'Emoji',tab:'emoji'},{name:'gif',label:'GIFs and stickers',tab:'gif'},{name:'heart',label:'Favorites',tab:'favorites'},{name:'settings',label:'My emojis',page:'emojiManager'}];
 return <View testID="preview-chat-emoji-panel" style={s.emojiPanel}>
  <ScrollView keyboardShouldPersistTaps="handled" style={s.flex} contentContainerStyle={s.emojiBody} showsVerticalScrollIndicator={false}>
   {tab==='emoji'?<><Text style={s.muted}>Recently used</Text><View style={s.emojiGrid}>{recent.map((emoji,i)=>emojiCell(emoji,i))}</View><Text style={s.muted}>All emojis</Text><View style={s.emojiGrid}>{EMOJIS.map((emoji,i)=>emojiCell(emoji,i))}</View></>:null}
   {tab==='gif'?<><View style={s.stickerSearch}><ComposerIcon name="search" size={15} color={colors.muted}/><TextInput accessibilityLabel="Search sample stickers" placeholder="Search stickers" value={stickerQuery} onChangeText={setStickerQuery} onSubmitEditing={()=>setFilter(stickerQuery.trim())} returnKeyType="search" style={s.stickerInput}/></View><View style={s.tags}>{tags.map(tag=><Pressable key={tag} accessibilityRole="button" accessibilityState={{selected:filter===tag}} onPress={()=>setFilter(v=>v===tag?'':tag)} style={[s.tag,filter===tag&&{backgroundColor:colors.pink}]}><Text style={s.muted}>{tag}</Text></Pressable>)}</View><View style={s.emojiGrid}>{stickerResults.map((item,i)=>emojiCell(item.symbol,i,true))}</View>{!stickerResults.length?<Text style={s.muted}>No sample stickers found.</Text>:null}</>:null}
   {tab==='favorites'?<><Text style={s.muted}>Add individual emojis</Text><View style={s.emojiGrid}><Pressable accessibilityRole="button" accessibilityLabel="Add favorite emoji" onPress={()=>onOpen('emojiAdd')} style={s.addEmoji}><ComposerIcon name="plus" size={26} color={colors.muted}/></Pressable>{favorites.map((emoji,i)=>emojiCell(emoji,i))}</View></>:null}
  </ScrollView>
  {tab==='emoji'?<View style={s.emojiSend}><Pressable accessibilityRole="button" accessibilityLabel="Delete last character" disabled={!draft||disabled} onPress={onBackspace} style={s.erase}><ComposerIcon name="backspace" size={19} color={colors.ink}/></Pressable><Pressable testID="preview-chat-emoji-send" accessibilityRole="button" disabled={!draft.trim()||disabled} onPress={onSend} style={[s.send,!draft.trim()&&{opacity:.5}]}><Text style={s.white}>Send</Text></Pressable></View>:null}
  <View style={s.emojiTabs}>{tabs.filter(item=>!nativeOnly||item.tab==='emoji').map(item=><Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:item.tab===tab}} onPress={()=>item.tab?onTab(item.tab):item.page&&onOpen(item.page)} style={[s.emojiTab,item.tab===tab&&{backgroundColor:colors.soft}]}><ComposerIcon name={item.name} size={19} color={colors.ink}/></Pressable>)}</View>
 </View>;
}
const sheetPages:readonly ChatAttachmentPage[]=['products','orders','payment','contact','camera','album','emojiAdd'];
export const isChatAttachmentSheet=(page:ChatAttachmentPage)=>sheetPages.includes(page);
export const PRODUCT_SHARE_TABS=['Browse','Cart','Saved','Purchased'] as const;
type ShareTab=typeof PRODUCT_SHARE_TABS[number];
function Empty({icon,title,body,action,onAction}:{icon:ChatComposerIconName;title:string;body?:string;action?:string;onAction?:()=>void}){
 return <View style={s.empty}><View style={s.emptyArt}><ComposerIcon name={icon} size={44} color={colors.accent}/></View><Text style={s.emptyTitle}>{title}</Text>{body?<Text style={s.emptyCopy}>{body}</Text>:null}{action&&onAction?<Pressable accessibilityRole="button" onPress={onAction} style={s.outline}><Text style={s.text}>{action}</Text></Pressable>:null}</View>;
}
function LocationPreview({onConfirm}:{onConfirm:(text:string)=>void}){
 const [pan,setPan]=useState({x:0,y:0}),[scale,setScale]=useState(1);
 const start=useRef({x:0,y:0,scale:1,distance:0});
 const live=useRef({pan,scale});live.current={pan,scale};
 const responder=useRef(PanResponder.create({onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,
 onPanResponderGrant:e=>{const touches=e.nativeEvent.touches;start.current={...live.current.pan,scale:live.current.scale,distance:touches.length>1?Math.hypot(touches[0].pageX-touches[1].pageX,touches[0].pageY-touches[1].pageY):0};},
 onPanResponderMove:(e,g)=>{const t=e.nativeEvent.touches;if(t.length>1){const d=Math.hypot(t[0].pageX-t[1].pageX,t[0].pageY-t[1].pageY);if(!start.current.distance){start.current.distance=d;start.current.scale=live.current.scale;}setScale(Math.min(2.5,Math.max(.8,start.current.scale*d/Math.max(1,start.current.distance))));}else setPan({x:Math.max(-160,Math.min(160,start.current.x+g.dx)),y:Math.max(-200,Math.min(200,start.current.y+g.dy))});}})).current;
 return <View style={s.map} testID="preview-chat-location-map">
  <View style={StyleSheet.absoluteFill} {...responder.panHandlers}><View style={[StyleSheet.absoluteFill,{transform:[{translateX:pan.x},{translateY:pan.y},{scale}]}]}><Svg width="100%" height="100%" viewBox="0 0 360 660" preserveAspectRatio="xMidYMid slice"><Rect width="360" height="660" fill="#EFEAE1"/><Path d="M-30 150 390 90M-30 290 400 360M-20 510 390 450M65-20 155 700M255-20 225 700M-10 630 390 570M-20 40 380 210M320-20 380 700" stroke="#D7D1C9" strokeWidth={12} fill="none"/><Path d="M-30 150 390 90M-30 290 400 360M-20 510 390 450M65-20 155 700M255-20 225 700M-10 630 390 570M-20 40 380 210M320-20 380 700" stroke="#FFF" strokeWidth={8} fill="none"/><Path d="M0 420q50-40 90 10t90 12l-10 60-80 22L0 510Z" fill="#DDE6D2"/><Path d="M330 290h50v160h-55Z" fill="#CDE7EC"/></Svg></View></View>
  <View pointerEvents="none" style={s.mapPin}><ComposerIcon name="map-pin" color={colors.accent} size={40}/><Text style={s.mapLabel}>Sample location</Text></View>
  <View style={s.zoom}><IconButton name="plus" label="Zoom in" onPress={()=>setScale(v=>Math.min(2.5,v+.25))}/><IconButton name="minus" label="Zoom out" onPress={()=>setScale(v=>Math.max(.8,v-.25))}/></View>
  <View style={s.mapFooter}><Text style={s.muted}>Fictional map · No GPS or address accessed</Text><Pressable accessibilityRole="button" onPress={()=>onConfirm('Sample location · Selected map point')} style={s.primary}><Text style={s.white}>Confirm</Text></Pressable></View>
 </View>;
}
type AttachmentProps={
 page:ChatAttachmentPage;product:PreviewProduct;recentIds:readonly string[];cart:readonly PreviewCartLine[];savedIds:readonly string[];purchasedIds:readonly string[];
 reducedMotion:boolean;selectionFor:(id:string)=>PreviewSelection;onClose:()=>void;onOpen:(page:ChatAttachmentPage)=>void;
 onProduct:(id:string)=>void;onChoose:(item:PreviewProduct)=>void;onSendProduct:(id:string,selection?:PreviewSelection)=>void;
 onSendSample:(text:string,media?:import('./previewSellerChatModel').PreviewChatMedia)=>void;onSendContact:(id:string)=>void;onHelp:()=>void;favoriteEmojis:readonly string[];onFavoriteEmoji:(emoji:string)=>void;emojiDownloaded:boolean;onDownloadEmoji:()=>void;
};
export function ChatAttachmentDestination({page,product,recentIds,cart,savedIds,purchasedIds,reducedMotion,selectionFor,onClose,onOpen,onProduct,onChoose,onSendProduct,onSendSample,onSendContact,onHelp,favoriteEmojis,onFavoriteEmoji,emojiDownloaded,onDownloadEmoji}:AttachmentProps){
 const {height}=useWindowDimensions(),insets=useSafeAreaInsets();
 const sheet=isChatAttachmentSheet(page),[tab,setTab]=useState<ShareTab>('Browse');
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(true);
 const motion=useRef(new Animated.Value(reducedMotion?0:1)).current;
 useEffect(()=>{if(reducedMotion){motion.setValue(0);return;}const a=Animated.timing(motion,{toValue:0,duration:260,useNativeDriver:true});a.start();return()=>a.stop();},[motion,reducedMotion]);
 useEffect(()=>{const t=setTimeout(()=>setLoading(false),220);return()=>clearTimeout(t);},[]);
 const ids=(values:readonly string[])=>[...new Set(values)].map(id=>getPreviewProduct(id)).filter((item):item is PreviewProduct=>!!item);
 const own=selectPreviewProducts({sellerId:product.sellerId});
 const browsing=ids([product.id,...recentIds]);
 const purchased=ids(purchasedIds.length?purchasedIds:PREVIEW_PRODUCTS.filter(item=>item.sellerId!==product.sellerId).slice(0,5).map(item=>item.id));
 const list=tab==='Cart'?ids(cart.map(line=>line.productId)):tab==='Saved'?ids(savedIds):tab==='Purchased'?purchased:browsing;
 const row=(item:PreviewProduct,allowOptions:boolean)=>{
  const cartLine=tab==='Cart'?cart.find(line=>line.productId===item.id):undefined;
  const selection=cartLine?{...selectionFor(item.id),options:cartLine.options,quantity:cartLine.quantity}:selectionFor(item.id);
  return <View key={item.id} style={s.productRow}><Pressable accessibilityRole="button" accessibilityLabel={'View '+item.title} onPress={()=>onProduct(item.id)}><PreviewImage source={item.images[selection.mediaIndex]??item.images[0]} style={s.productImage}/></Pressable><View style={s.flex}><Pressable accessibilityRole="button" onPress={()=>onProduct(item.id)} style={s.productTop}><Text numberOfLines={2} style={[s.productTitle,s.flex]}>{item.title}</Text><Text style={s.price}>{formatPreviewPrice(item.price)}</Text></Pressable><Text numberOfLines={1} style={s.productMeta}>{tab==='Cart'?Object.values(selection.options).join(' · '):item.sellerName}</Text><View style={s.rowActions}>{allowOptions&&item.options.length?<Pressable accessibilityRole="button" accessibilityLabel={'Choose options for '+item.title} onPress={()=>onChoose(item)} style={s.smallButton}><Text style={s.textSmall}>Choose options</Text></Pressable>:null}<Pressable accessibilityRole="button" accessibilityLabel={'Send '+item.title} onPress={()=>onSendProduct(item.id,selection)} style={s.smallButton}><Text style={s.textSmall}>Send</Text></Pressable></View></View></View>;
 };
 const titles:Record<ChatAttachmentPage,string>={products:'Send products',orders:'Choose an order',payment:'Request payment',contact:'Share a contact card',camera:'Camera',album:'Photo album',files:'Files',location:'Location',priceProtection:'Price protection center',priceRules:'Price protection rules',ticket:'Service progress',emojiManager:'My emojis',emojiAdd:'Add emoji'};
 let content:React.ReactNode;
 if(page==='products')content=<><View style={s.productTabs}>{PRODUCT_SHARE_TABS.map(value=><Pressable key={value} testID={'preview-chat-share-tab-'+value} accessibilityRole="tab" accessibilityState={{selected:tab===value}} onPress={()=>setTab(value)} style={s.productTab}><Text style={[s.tabText,tab===value&&s.activeTab]}>{value}</Text></Pressable>)}</View><ScrollView style={s.flex} key={tab} contentContainerStyle={s.productList}>{tab==='Purchased'?<Text style={s.muted}>Sample purchase history · No real orders</Text>:null}{list.map(item=>row(item,tab==='Browse'||tab==='Saved'))}{tab==='Browse'?<><Text style={s.sectionTitle}>Other products in this shop</Text>{own.filter(item=>!browsing.some(v=>v.id===item.id)).map(item=>row(item,true))}</>:null}{!list.length&&tab!=='Browse'?<Empty icon="shopping-bag" title={tab==='Cart'?'Your cart is empty':'No saved products'} body="Products you add in this design preview will appear here."/>:null}</ScrollView></>;
 else if(page==='orders')content=<Empty icon="file" title="No orders" body="You haven't purchased any items from this shop in this preview." />;
 else if(page==='payment')content=<Empty icon="credit-card" title="No orders eligible for payment" body="Design preview · No payment request or Wallet transaction is created." />;
 else if(page==='priceProtection')content=<><View style={s.priceBanner}><Text style={s.bannerCopy}>Price protection for eligible orders would be shown here. This is a design example, not an active guarantee.</Text></View><View style={s.sectionRow}><Text style={s.sectionTitle}>Price protection orders</Text><Pressable accessibilityRole="button" onPress={()=>onOpen('priceRules')}><Text style={s.muted}>ⓘ Rules</Text></Pressable></View><Empty icon="search" title="No records" body="No sample orders eligible for price protection."/><View style={s.bottom}><Pressable accessibilityRole="button" onPress={()=>setNotice('No eligible orders in this preview.')} style={s.primary}><Text style={s.white}>Check price protection</Text></Pressable></View></>;
 else if(page==='priceRules')content=<ScrollView contentContainerStyle={s.body}><Text style={s.sectionTitle}>Price protection</Text><Text style={s.text}>Eligibility, time windows and refunds require a separate approved Wantiss policy. No claim or financial guarantee is available in this design.</Text></ScrollView>;
 else if(page==='ticket')content=<Empty icon="headphones" title="Nothing needs your attention" body="No open sample service requests." action="More services" onAction={onHelp}/>;
 else if(page==='files')content=<><View style={s.fileSearch}><ComposerIcon name="search" size={16}/><Text style={s.muted}>Sample documents</Text></View><ScrollView contentContainerStyle={s.fileGrid}>{['Product information.pdf','Size guide.pdf','Sample receipt.pdf','Product details.txt','Delivery information.pdf','Sample image.jpg'].map(name=><Pressable key={name} accessibilityRole="button" onPress={()=>onSendSample('Sample file · '+name,{kind:'file',title:name})} style={s.fileItem}><ComposerIcon name="file" size={36} color={colors.accent}/><Text numberOfLines={2} style={s.textSmall}>{name}</Text></Pressable>)}</ScrollView><Text style={s.footer}>No device files are accessed.</Text></>;
 else if(page==='location')content=<LocationPreview onConfirm={onSendSample}/>;
 else if(page==='contact')content=<><Text style={s.footer}>Design preview · Sample Wantiss friends</Text><ConversationContactPicker friends={SAMPLE_WANTISS_FRIENDS} onSelect={id=>{if(findSampleWantissFriend(id))onSendContact(id);}}/></>;
 else if(page==='emojiManager')content=emojiDownloaded?<><Text style={s.footer}>Sample emoji pack</Text><ScrollView contentContainerStyle={s.emojiGrid}>{EMOJIS.slice(0,24).map((emoji,i)=><View key={i} style={s.emojiCell}><Text style={{fontSize:24}}>{emoji}</Text></View>)}</ScrollView></>:<Empty icon="smile" title="Your emojis are not ready yet" body="Try the sample emoji pack." action="Download" onAction={onDownloadEmoji}/>;
 else if(page==='emojiAdd')content=<ScrollView contentContainerStyle={s.emojiBody}><Text style={s.muted}>Choose an emoji for Favorites</Text><View style={s.emojiGrid}>{EMOJIS.slice(0,48).map((emoji,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={'Favorite '+emoji} onPress={()=>onFavoriteEmoji(emoji)} style={[s.emojiCell,favoriteEmojis.includes(emoji)&&{backgroundColor:colors.pink}]}><Text style={{fontSize:24}}>{emoji}</Text></Pressable>)}</View></ScrollView>;
 else content=<ScrollView contentContainerStyle={s.body}><Text style={s.muted}>Sample attachment · No camera or library access</Text><View style={s.emojiGrid}>{product.images.slice(0,8).map((source,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={'Send sample photo '+(i+1)} onPress={()=>onSendSample('Sample photo '+(i+1)+' · '+product.title,{kind:'photo',title:'Sample photo '+(i+1),source})} style={s.photo}><PreviewImage source={source} style={s.photoImage}/></Pressable>)}</View></ScrollView>;
 return <View testID={'preview-chat-attachment-'+page} accessibilityViewIsModal style={[StyleSheet.absoluteFill,s.destination,sheet&&s.shade]}>
  {sheet?<Pressable accessibilityRole="button" accessibilityLabel="Dismiss attachment sheet" style={StyleSheet.absoluteFill} onPress={onClose}/>:null}
  <Animated.View style={[s.destinationBody,sheet?{height:height*.8,borderTopLeftRadius:10,borderTopRightRadius:10,paddingBottom:Math.max(8,insets.bottom),transform:[{translateY:motion.interpolate({inputRange:[0,1],outputRange:[0,height]})}]}:{paddingTop:insets.top,paddingBottom:insets.bottom,flex:1,transform:[{translateX:motion.interpolate({inputRange:[0,1],outputRange:[0,340]})}]}]}>
   <View style={s.header}>{!sheet?<IconButton name="chevron-left" label="Back" onPress={onClose}/>:<View style={s.icon}/>}<Text numberOfLines={1} accessibilityRole="header" style={s.headerTitle}>{titles[page]}</Text>{sheet?<IconButton name="x" label="Close" onPress={onClose}/>:<View style={s.icon}/>}</View>
   {loading&&['orders','payment','ticket','priceProtection'].includes(page)?<View style={s.empty}><Text style={s.muted}>Loading…</Text></View>:content}
   {notice?<Text accessibilityLiveRegion="polite" style={s.footer}>{notice}</Text>:null}
  </Animated.View>
 </View>;
}

const lightComposerStyles=StyleSheet.create({
 flex:{flex:1,minWidth:0,minHeight:0},icon:{width:42,height:42,alignItems:'center',justifyContent:'center'},text:{fontSize:13,lineHeight:19,color:colors.ink,fontWeight:'400'},textSmall:{fontSize:11,lineHeight:15,color:colors.ink,fontWeight:'400'},muted:{fontSize:11,lineHeight:16,color:colors.muted},accent:{fontSize:12,color:colors.accent},white:{fontSize:13,color:'#FFF',fontWeight:'500'},
 voice:{height:232,paddingHorizontal:16,paddingTop:12},voiceSwitch:{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',gap:7,paddingVertical:6},voiceCenter:{flex:1,alignItems:'center',justifyContent:'center',gap:16},voiceMic:{width:80,height:80,borderRadius:40,backgroundColor:'#FFF',alignItems:'center',justifyContent:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line},voiceBadge:{position:'absolute',right:15,bottom:17,fontSize:10,color:colors.accent},
 emojiPanel:{height:238},emojiBody:{paddingHorizontal:10,paddingTop:8,paddingBottom:4,gap:6},emojiGrid:{flexDirection:'row',flexWrap:'wrap'},emojiCell:{width:'12.5%',minHeight:37,alignItems:'center',justifyContent:'center',borderRadius:4},sticker:{width:'25%',height:65,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:'#F6F0F3',borderRadius:6},emojiSend:{flexDirection:'row',justifyContent:'flex-end',gap:7,paddingHorizontal:12,paddingVertical:3},erase:{backgroundColor:'#FFF',borderRadius:18,width:49,height:32,alignItems:'center',justifyContent:'center'},send:{backgroundColor:colors.accent,borderRadius:18,paddingHorizontal:18,height:32,justifyContent:'center'},emojiTabs:{height:44,flexDirection:'row',alignItems:'center',backgroundColor:'#FFF',paddingHorizontal:8,gap:5},emojiTab:{width:38,height:36,alignItems:'center',justifyContent:'center',borderRadius:4},stickerSearch:{height:32,backgroundColor:colors.surface,borderRadius:6,flexDirection:'row',alignItems:'center',paddingHorizontal:10,gap:6},stickerInput:{flex:1,fontSize:12,color:colors.ink,paddingVertical:0},tags:{flexDirection:'row',gap:7},tag:{backgroundColor:colors.soft,borderRadius:15,paddingHorizontal:11,paddingVertical:6},addEmoji:{height:65,width:65,borderRadius:8,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,borderStyle:'dashed',alignItems:'center',justifyContent:'center',marginRight:6},
 destination:{zIndex:24,backgroundColor:'#FFF',justifyContent:'flex-end'},shade:{backgroundColor:'rgba(20,16,21,.48)'},destinationBody:{backgroundColor:'#FFF',overflow:'hidden'},header:{height:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},headerTitle:{flex:1,fontSize:15,lineHeight:20,fontWeight:'500',color:colors.ink,textAlign:'center'},productTabs:{flexDirection:'row',paddingHorizontal:10,height:40},productTab:{flex:1,alignItems:'center',justifyContent:'center'},tabText:{color:colors.muted,fontSize:12,fontWeight:'400'},activeTab:{color:colors.ink,fontWeight:'500'},productList:{paddingHorizontal:12,paddingBottom:12,gap:8},productRow:{flexDirection:'row',alignItems:'flex-start',gap:9,paddingVertical:6},productImage:{width:82,height:82,borderRadius:5},productTop:{flexDirection:'row',gap:6,alignItems:'flex-start'},productTitle:{fontSize:12,lineHeight:17,fontWeight:'500',color:colors.ink},price:{fontSize:13,lineHeight:18,fontWeight:'500',color:colors.ink},productMeta:{fontSize:10,color:colors.muted,marginTop:3},rowActions:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:4,marginTop:6},smallButton:{minHeight:29,paddingHorizontal:9,borderRadius:5,backgroundColor:colors.soft,justifyContent:'center'},sectionTitle:{fontSize:13,fontWeight:'500',color:colors.ink},sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingHorizontal:10,paddingVertical:9},
 empty:{flex:1,minHeight:160,alignItems:'center',justifyContent:'center',padding:24,gap:9},emptyArt:{width:83,height:83,borderRadius:42,backgroundColor:colors.pink,alignItems:'center',justifyContent:'center',marginBottom:7},emptyTitle:{fontSize:14,color:colors.ink,fontWeight:'500',textAlign:'center'},emptyCopy:{fontSize:12,color:colors.muted,lineHeight:18,textAlign:'center'},outline:{minHeight:30,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,borderRadius:14,paddingHorizontal:12,alignItems:'center',justifyContent:'center'},primary:{backgroundColor:colors.accent,minHeight:40,borderRadius:5,alignItems:'center',justifyContent:'center',paddingHorizontal:14},body:{padding:14,gap:12},bottom:{paddingHorizontal:12,paddingVertical:10},priceBanner:{marginHorizontal:5,backgroundColor:colors.pink,padding:14,borderRadius:5},bannerCopy:{fontSize:12,lineHeight:17,color:colors.accent},footer:{padding:10,textAlign:'center',color:colors.muted,fontSize:11,lineHeight:15},
 profileList:{backgroundColor:colors.soft,padding:7,gap:8,paddingBottom:12},profileCard:{padding:10,backgroundColor:'#FFF',borderRadius:9},profileIcon:{width:43,height:43,borderRadius:22,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},fileSearch:{flexDirection:'row',alignItems:'center',backgroundColor:colors.soft,borderRadius:8,margin:12,padding:10,gap:8},fileGrid:{flexDirection:'row',flexWrap:'wrap',padding:8},fileItem:{width:'33.333%',alignItems:'center',gap:8,padding:9,minHeight:108},photo:{width:'33.333%',padding:3},photoImage:{width:'100%',aspectRatio:1,borderRadius:5},
 map:{flex:1,backgroundColor:'#EFEAE1',overflow:'hidden'},mapPin:{position:'absolute',top:'44%',left:0,right:0,alignItems:'center'},mapLabel:{backgroundColor:'#FFF',padding:6,borderRadius:5,fontSize:11,color:colors.ink},zoom:{position:'absolute',right:12,bottom:105,backgroundColor:'#FFF',borderRadius:6},mapFooter:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'#FFF',padding:10,gap:6},
});

const s=lightComposerStyles;
const lightComposerColors=colors;
const darkComposerColors={...colors,ink:'#F5EFF6',muted:'#B7ABB9',accent:'#F485D2',pink:'#50324D',soft:'#302838',surface:'#221C27'};
const darkComposerStyles={...s,voice:{...s.voice,backgroundColor:'#221C27'},emojiPanel:{...s.emojiPanel,backgroundColor:'#221C27'},voiceMic:{...s.voiceMic,backgroundColor:'#302838',borderColor:'#3C3341'},voiceBadge:{...s.voiceBadge,color:'#F485D2'},text:{...s.text,color:'#F5EFF6'},muted:{...s.muted,color:'#B7ABB9'},emojiTabs:{...s.emojiTabs,backgroundColor:'#221C27'},erase:{...s.erase,backgroundColor:'#302838'},send:{...s.send,backgroundColor:'#F485D2'},white:{...s.white,color:'#17131B'},stickerSearch:{...s.stickerSearch,backgroundColor:'#302838'},stickerInput:{...s.stickerInput,color:'#F5EFF6'},tag:{...s.tag,backgroundColor:'#302838'},sticker:{...s.sticker,backgroundColor:'#302838',borderColor:'#3C3341'}};
