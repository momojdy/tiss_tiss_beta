import React, {useMemo, useState, type ReactNode} from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions} from 'react-native';
import {Feather, Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {QUICK_MENU_DOT_SIZES} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import QRCode from 'react-native-qrcode-svg';
import {ConversationActionRow,ConversationGallery,ConversationSettingsRow,type GalleryItem} from '../../../../shared/messaging/ConversationSettingsContent';
import {conversationLinks} from '../../../../shared/messaging/conversationSharing';
import {ConversationPresence} from '../../../../shared/messaging/ConversationVisuals';
import {colors} from './PreviewPrimitives';
import {getPreviewProduct, selectPreviewProducts} from './previewCatalog';
import {previewShopCredibility} from './previewProductEnrichment';
import type {PreviewProduct} from './previewTypes';
import {getPreviewChatThread, previewBlockedSellers, previewCategoryEnabled, type ChatCategory, type PreviewChatAction, type PreviewChatGlobalAction, type PreviewChatSession} from './previewSellerChatModel';

export type ChatPage = 'info' | 'impression' | 'rating' | 'card' | 'global' | 'blacklist' |
  'shopOrders' | 'shopMarketing' | 'media' | 'sharedProducts' | 'search' | 'credentials' | 'share' | 'benefits' |
  'states';
export type ChatViewState = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

type IconName = React.ComponentProps<typeof Feather>['name'];
export function ChatIcon({name, label, onPress, testID, color = colors.ink}: {
  name: IconName; label: string; onPress: () => void; testID?: string; color?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID} hitSlop={3} style={s.iconButton}>
    <Feather name={name} size={20} color={color}/>
  </Pressable>;
}
export function ChatHeader({title, onBack, children, subtitle, onTitlePress, onQuickMenu, leading, titleAccessibilityLabel}: {title: string; onBack: () => void; children?: ReactNode; subtitle?: ReactNode; onTitlePress?:()=>void; onQuickMenu?:()=>void; leading?:ReactNode; titleAccessibilityLabel?:string}) {
  const insets = useSafeAreaInsets();
  return <View style={[s.header,{paddingTop:insets.top}]}>
    <View style={s.headerRow}>
      <ChatIcon name="chevron-left" label="Go back" onPress={onBack} testID="preview-chat-back"/>
      {onTitlePress?<Pressable testID="preview-chat-open-shop" accessibilityRole="button" accessibilityLabel={titleAccessibilityLabel??('Visit '+title+' shop')} onPress={onTitlePress} style={[s.grow,s.identity]}>
        {leading}<View style={s.grow}><Text numberOfLines={1} style={s.headerTitle}>{title}</Text>{subtitle}</View>
      </Pressable>:<View style={[s.grow,s.identity]}>{leading}<View style={s.grow}><Text numberOfLines={1} accessibilityRole="header" style={s.headerTitle}>{title}</Text>{subtitle}</View></View>}
      {children}
      {onQuickMenu?<Pressable testID="preview-chat-quick-menu" accessibilityRole="button" accessibilityLabel="Open Wantiss quick menu" onPress={onQuickMenu} hitSlop={3} style={s.headerDots}>
        {QUICK_MENU_DOT_SIZES.map(size => <View key={size} pointerEvents="none" accessible={false} style={{width:size,height:size,borderRadius:size/2,backgroundColor:'#000'}}/>)}
      </Pressable>:null}
    </View>
  </View>;
}
export function ChatMerchantMark({name, size = 38}: {name: string; size?: number}) {
  return <View accessible accessibilityLabel={name + ' sample shop'} style={[s.mark,{width:size,height:size,borderRadius:size >= 60 ? size/2 : 6}]}>
    <Text numberOfLines={1} style={[s.markText,{fontSize:size * 0.36}]}>{name.slice(0,1).toUpperCase()}</Text>
  </View>;
}
export function ChatStars({rating, size=12, showNumber=true, compact=false}: {rating:number; size?:number; showNumber?:boolean; compact?:boolean}) {
  return <View style={s.stars} accessible accessibilityLabel={rating.toFixed(1)+' out of 5, sample rating'}>
    {compact?<Ionicons name="star" color={colors.accent} size={size}/>: [1,2,3,4,5].map(n=><Ionicons key={n} name={rating>=n?'star':rating>=n-.5?'star-half':'star-outline'} color={colors.accent} size={size}/>)}
    {showNumber?<Text numberOfLines={1} style={s.ratingText}>{rating.toFixed(1)}</Text>:null}
  </View>;
}
/** Keep the numeric rating and presence together, even in a narrow chat header. */
export function ShopConversationSubtitle({rating,online,label}:{rating:number;online:boolean;label:string}){
  const [availableWidth,setAvailableWidth]=useState(0);
  const {fontScale}=useWindowDimensions();
  const compact=availableWidth<150*Math.max(1,fontScale);
  return <View testID="shop-conversation-rating-presence" onLayout={event=>setAvailableWidth(event.nativeEvent.layout.width)} style={s.shopSubtitle}>
    <View style={{flexShrink:0}}><ChatStars rating={rating} compact={compact}/></View>
    <ConversationPresence online={online} label={label} preview showPreviewLabel={false}/>
  </View>;
}
function Section({children}: {children:ReactNode}) {return <View style={s.section}>{children}</View>;}
function Caption({children}: {children:ReactNode}) {return <Text style={s.caption}>{children}</Text>;}
function Row({title, description, value, onPress, testID, children}: {
  title:string; description?:string; value?:string; onPress?:()=>void; testID?:string; children?:ReactNode;
}) {
  const content=<><View style={s.grow}><Text style={s.rowTitle}>{title}</Text>{description?<Text style={s.description}>{description}</Text>:null}</View>
    {value?<Text numberOfLines={1} style={s.value}>{value}</Text>:null}{children}
    {onPress?<Feather name="chevron-right" size={15} color={colors.muted}/>:null}</>;
  return onPress?<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.row}>{content}</Pressable>
    :<View testID={testID} style={s.row}>{content}</View>;
}
function Toggle({title, description, enabled, change, manage, disabled=false, testID}: {
  title:string; description?:string; enabled:boolean; change:()=>void; manage?:()=>void; disabled?:boolean; testID:string;
}) {
  return <View style={s.row}><View style={s.grow}><Text style={s.rowTitle}>{title}</Text>
    {description?<Text style={s.description}>{description}</Text>:null}
    {manage?<Pressable accessibilityRole="button" accessibilityLabel={'Manage '+title.toLowerCase()+' by shop'} onPress={manage} style={s.manage}><Text style={s.link}>Manage by shop ›</Text></Pressable>:null}
    </View>
    <Switch testID={testID} accessibilityLabel={title} disabled={disabled} value={enabled} onValueChange={change}
      trackColor={{false:'#E3DEE2',true:colors.accent}} thumbColor="#FFFFFF" ios_backgroundColor="#E3DEE2"/>
  </View>;
}
function Action({label,onPress, testID}: {label:string;onPress:()=>void;testID?:string}) {
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={s.primary}><Text style={s.primaryText}>{label}</Text></Pressable>;
}
function Empty({title,message,icon='inbox'}:{title:string;message:string;icon?:IconName}) {
  return <View style={s.empty}><View style={s.emptyIcon}><Feather name={icon} size={34} color={colors.accent}/></View><Text style={s.emptyTitle}>{title}</Text><Text style={s.emptyMessage}>{message}</Text></View>;
}
const orderCopy='Order fulfillment and after-sales messages, such as address confirmation, refunds, replacement notices and shipment updates.';
const marketingCopy='New arrivals, shop activities, member benefits, payment reminders and related product recommendations.';
const pages: Record<ChatPage,string> = {
  info:'Conversation settings', impression:'Shop impression', rating:'Experience rating rules', card:'Shop business card',
  global:'Shop customer-service messages', blacklist:'Shop blacklist', shopOrders:'Order service by shop',
  shopMarketing:'Marketing by shop', media:'Shared media', sharedProducts:'Shared products', search:'Search chat history', credentials:'Shop qualifications', share:'Share shop information',
  benefits:'Shopping protections',
  states:'Preview states',
};
export function merchantChatRating(product:PreviewProduct):number {
  const items=selectPreviewProducts({sellerId:product.sellerId});
  return items.length ? items.reduce((sum,item)=>sum+item.rating,0)/items.length : product.rating;
}
type Props = {
  page:ChatPage; product:PreviewProduct; session:PreviewChatSession; following:boolean;
  onBack:()=>void; onOpen:(page:ChatPage)=>void; onClear:()=>void; onQuickMenu:()=>void;
  onAction:(sellerId:string,action:PreviewChatAction)=>void; onGlobal:(action:PreviewChatGlobalAction)=>void;
  onJump:(id:number)=>void; onProduct:(id:string)=>void; onState:(state:ChatViewState)=>void;
};
export function PreviewChatSubscreen({page, product, session, following, onBack, onOpen, onClear, onAction, onGlobal, onJump,onProduct,onState,onQuickMenu}:Props) {
  const insets=useSafeAreaInsets();
  const thread=getPreviewChatThread(session,product.sellerId);
  const own=useMemo(()=>selectPreviewProducts({sellerId:product.sellerId}),[product.sellerId]);
  const credibility=useMemo(()=>previewShopCredibility(product.sellerId,own,following),[product.sellerId,own,following]);
  const rating=merchantChatRating(product);
  const [query,setQuery]=useState('');
  const toggle=(key:'pinned'|'muted'|'blocked'|ChatCategory)=>onAction(product.sellerId,{type:'toggle',key});
  const sellerIds=[...new Set([product.sellerId,...Object.keys(session.threads)])];
  const sellerName=(id:string)=>id===product.sellerId?product.sellerName:selectPreviewProducts({sellerId:id})[0]?.sellerName??'Sample shop';
  const blockedIds=previewBlockedSellers(session);
  const messageName=(message:typeof thread.messages[number])=>message.kind==='product'?getPreviewProduct(message.productId)?.title??'Sample product':message.text;
  const media=useMemo(()=>thread.messages.flatMap((message):GalleryItem[]=>{
    if(message.kind==='recalled')return [];
    const messageId=String(message.id);
    if(message.kind==='product'){const item=getPreviewProduct(message.productId);return item?[{id:messageId,kind:'product',messageId,title:item.title,source:item.images[message.selection?.mediaIndex??0]??item.images[0],reference:item.id}]:[];}
    const entries:GalleryItem[]=message.kind==='sample'&&message.media?[{id:messageId,kind:message.media.kind,messageId,title:message.media.title,source:message.media.source}]:[];
    if(message.kind==='text')conversationLinks(message.text).forEach((link,i)=>entries.push({id:messageId+'-'+i,kind:'link',messageId,title:link,reference:link}));
    return entries;
  }),[thread.messages]);
  let content:ReactNode;
  switch(page){
    case 'info':
      content=<><Section>
        <Pressable accessibilityRole="button" accessibilityLabel="Open shop impression" testID="preview-chat-impression" onPress={()=>onOpen('impression')} style={s.merchantRow}>
          <ChatMerchantMark name={product.sellerName} size={64}/><View style={s.grow}><Text numberOfLines={2} style={s.merchantName}>{product.sellerName}</Text><Text style={s.description}>Sample shop</Text></View><Feather name="chevron-right" size={17} color={colors.muted}/>
        </Pressable>
        <ConversationActionRow pinned={thread.pinned} muted={thread.muted} onProducts={()=>onOpen('sharedProducts')} onMedia={()=>onOpen('media')} onPin={()=>toggle('pinned')} onMute={()=>toggle('muted')}/>
      </Section><Section><Caption>Choose which types of messages to receive</Caption>
        <Toggle title="Order service" description={orderCopy} enabled={thread.orders} change={()=>toggle('orders')} testID="preview-chat-orders-toggle"/>
        <Toggle title="Marketing activities" description={marketingCopy} enabled={thread.marketing} change={()=>toggle('marketing')} testID="preview-chat-marketing-toggle"/>
        <Row title="Manage all shop customer-service messages" value="Settings" onPress={()=>onOpen('global')} testID="preview-chat-global"/>
      </Section><View testID="conversation-bottom-settings" style={s.bottomSettings}><Section>
        <ConversationSettingsRow title="Clear chat history" onPress={onClear}/>
        <ConversationSettingsRow title={thread.blocked?'Unblock contact':'Block contact'} destructive={!thread.blocked} onPress={()=>toggle('blocked')}/>
      </Section></View></>;break;
    case 'impression':
      content=<><Section>
        <View style={s.merchantRow}><ChatMerchantMark name={product.sellerName} size={64}/><View style={s.grow}><Text style={s.merchantName}>{product.sellerName}</Text><Text style={s.smallBadge}>SAMPLE SHOP</Text><Text style={s.description}>{credibility.followers.toLocaleString('en-PH')} followers · Sample data</Text></View></View>
        <Pressable testID="preview-chat-rating-rules" accessibilityRole="button" accessibilityLabel="Experience rating rules" onPress={()=>onOpen('rating')} style={s.experience}><View style={s.grow}><View style={s.inline}><Text style={s.accent}>Overall experience</Text><ChatStars rating={rating} showNumber={false}/></View><Text style={s.description}>Explore how item quality, delivery and service could be presented together in Wantiss. All values are illustrative.</Text></View><Feather name="chevron-right" size={16} color={colors.muted}/></Pressable>
      </Section><Section>
        {[{name:'Item quality',value:rating},{name:'Delivery speed',value:4.6},{name:'Service protection',value:4.9}].map(metric=><View key={metric.name} style={s.metric}><Text numberOfLines={2} style={s.metricLabel}>{metric.name}</Text><View style={s.track}><View style={[s.fill,{width:`${Math.min(100,metric.value*20)}%`}]}/></View><Text style={s.metricValue}>{metric.value.toFixed(1)}</Text><Text style={s.accent}>{metric.value>=4.8?'High':'Medium'}</Text></View>)}
      </Section><Caption>Basic information</Caption><View style={s.basic}>
        <Row title="Shop name" value={product.sellerName}/>
        <Row title="Buyer protection" value="Illustrative"/>
        <Row title="Qualifications" onPress={()=>onOpen('credentials')}/>
        <Row title="Shop business card" testID="preview-chat-business-card" onPress={()=>onOpen('card')}/>
      </View></>;break;
    case 'rating':
      content=<View style={s.article}><Text style={s.articleTitle}>Understanding the experience rating</Text><Text style={s.description}>Design example of the rating explanation shown in the reference. This is not an approved Wantiss rating policy.</Text>
        <View style={s.ratingHero}><Text style={s.articleTitle}>Overall experience</Text><ChatStars rating={rating} size={25}/><View style={s.metric}><Text style={s.metricLabel}>Item quality</Text><View style={s.track}><View style={[s.fill,{width:`${rating*20}%`}]}/></View><Text style={s.metricValue}>{rating.toFixed(1)}</Text></View></View>
        <Text style={s.articleTitle}>How stars are displayed</Text>
        {[['4.8–5.0',5],['4.5–4.7',4.5],['4.0–4.4',4],['3.5–3.9',3.5],['3.0–3.4',3]].map(([band,stars])=><View key={String(band)} style={s.row}><Text style={s.rowTitle}>{band}</Text><View style={s.grow}/><ChatStars rating={Number(stars)}/></View>)}
        <Text style={s.articleTitle}>When is a rating available?</Text><Text style={s.description}>A future scoring system needs sufficient genuine transaction and review evidence. No score should be invented for an unrated real merchant.</Text>
        <Text style={s.articleTitle}>How often is it updated?</Text><Text style={s.description}>The reference explains a daily update. Wantiss's production calculation, timing and eligibility remain undecided.</Text></View>;break;
    case 'card':
      content=<View style={s.cardPage}><View style={s.cardBand}/><View style={s.cardIdentity}><ChatMerchantMark name={product.sellerName} size={96}/><Text style={s.cardName}>{product.sellerName}</Text></View>
        <View style={s.qr}><QRCode value={'wantiss-preview:shop:'+encodeURIComponent(product.sellerId)} size={156} color={colors.accent} backgroundColor="#FFFFFF"/></View><Text style={s.description}>Sample shop code · Not a live link</Text></View>;break;
    case 'global':
      content=<><Caption>Current message reception</Caption><Section><View style={s.reception}><View style={s.phone}><Feather name="smartphone" color={colors.accent} size={37}/></View><View style={s.grow}><Text style={s.merchantName}>Receive in Wantiss</Text><Text style={s.description}>Notifications through the message inbox</Text></View><Switch accessibilityLabel="Receive in Wantiss" testID="preview-chat-receive" value={session.receiveInApp} onValueChange={()=>onGlobal({type:'toggle',key:'receiveInApp'})} trackColor={{false:'#E3DEE2',true:colors.accent}} thumbColor="#fff"/></View></Section>
        <Caption>Choose message types</Caption><Section>
          <Row title="Customer-service replies" value="Received by default"/>
          <Toggle title="Order service" description={orderCopy} enabled={session.orders} change={()=>onGlobal({type:'toggle',key:'orders'})} manage={()=>onOpen('shopOrders')} testID="preview-chat-global-orders"/>
          <Toggle title="Marketing activities" description={marketingCopy} enabled={session.marketing} change={()=>onGlobal({type:'toggle',key:'marketing'})} manage={()=>onOpen('shopMarketing')} testID="preview-chat-global-marketing"/>
        </Section><Caption>More settings</Caption><Section><Row title="Shop blacklist" onPress={()=>onOpen('blacklist')} testID="preview-chat-blacklist"/></Section></>;break;
    case 'blacklist':
      content=blockedIds.length?<Section>{blockedIds.map(id=><Row key={id} title={sellerName(id)} description="Blocked in this preview"><Pressable accessibilityRole="button" accessibilityLabel={'Unblock '+sellerName(id)} onPress={()=>onAction(id,{type:'toggle',key:'blocked'})} style={s.manage}><Text style={s.link}>Unblock</Text></Pressable></Row>)}</Section>
        :<Empty title="No shops in your blacklist" message="Shops you block in this preview will appear here." icon="shield"/>;break;
    case 'shopOrders': case 'shopMarketing':{
      const category=page==='shopOrders'?'orders':'marketing';
      content=<><Caption>{session[category]?'Manage preferences for each sample shop.':'Globally paused. Your individual shop preferences are retained.'}</Caption><Section>{sellerIds.map(id=><Toggle key={id} title={sellerName(id)} description={previewCategoryEnabled(session,id,category)?'Receiving sample messages':'Not receiving this category'} enabled={getPreviewChatThread(session,id)[category]} change={()=>onAction(id,{type:'toggle',key:category})} testID={'preview-chat-category-'+id}/>)}</Section></>;break;
    }
    case 'media': case 'sharedProducts':
      content=<ConversationGallery items={media} products={page==='sharedProducts'} preview onSelect={item=>{if(item.kind==='product'&&item.reference)onProduct(item.reference);else onJump(Number(item.messageId));}}/>;break;
    case 'search':{
      const matches=query.trim()?thread.messages.filter(message=>messageName(message).toLowerCase().includes(query.trim().toLowerCase())):[];
      content=<><View style={s.search}><Feather name="search" size={17} color={colors.muted}/><TextInput accessibilityLabel="Search chat history" testID="preview-chat-history-query" autoCapitalize="none" value={query} onChangeText={setQuery} placeholder="Search this conversation" autoFocus placeholderTextColor={colors.muted} style={s.searchInput}/></View>
        {matches.length?<Section>{matches.map(message=><Row key={message.id} title={messageName(message)} description={message.from==='seller'?product.sellerName:'You'} onPress={()=>onJump(message.id)}/>)}</Section>:<Empty title={query.trim()?'No matching messages':'Search this conversation'} message={query.trim()?'Try another word.':'Find sample messages and shared products.'} icon="search"/>}</>;break;
    }
    case 'states':
      content=<><Caption>Development-only visual checks for this conversation</Caption><Section>{(['ready','loading','empty','error','offline'] as const).map(state=><Row key={state} title={state[0].toUpperCase()+state.slice(1)} onPress={()=>onState(state)}/>)}</Section></>;break;
    default:{
      const info:Partial<Record<ChatPage,{title:string;body:string;icon:IconName}>>={
        credentials:{title:'Sample qualifications',body:'This merchant is fictional. No business license, certification or verified status is asserted.',icon:'shield'},
        share:{title:'Share shop information',body:'Sharing and external links are not connected in this local design.',icon:'share-2'},
        benefits:{title:'Shopping protection',body:'Illustrative service and return details. Actual protections will be defined by each Wantiss feature.',icon:'shield'},
      };
      const item=info[page]??{title:pages[page],body:'Design preview only.',icon:'info' as const};
      content=<Empty title={item.title} message={item.body} icon={item.icon}/>;break;
    }
  }
  const more=page==='impression'||page==='rating'||page==='card';
  return <View testID={'preview-chat-page-'+page} style={[s.screen,page==='card'&&{backgroundColor:'#FFF'}]}>
    <ChatHeader title={pages[page]} onBack={onBack} onQuickMenu={onQuickMenu}>
      {more?<ChatIcon name="share-2" label={page==='rating'?'Share rating explanation':'Share shop information'} onPress={()=>onOpen('share')}/>:null}
    </ChatHeader>
    <ScrollView style={s.grow} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:Math.max(insets.bottom,16)+8,flexGrow:1}}>
      {content}
    </ScrollView>
    <Text style={[s.previewFoot,{paddingBottom:Math.max(insets.bottom,7)}]}>Design preview · Sample data</Text>
  </View>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#F5F2F4'},grow:{flex:1,minWidth:0},
  header:{backgroundColor:'#FFF'},headerRow:{minHeight:48,flexDirection:'row',alignItems:'center',paddingHorizontal:6,gap:3},
  iconButton:{width:42,minHeight:42,alignItems:'center',justifyContent:'center'},
  headerDots:{width:49,height:42,borderRadius:22,backgroundColor:'transparent',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3},
  identity:{flexDirection:'row',alignItems:'center',gap:8},headerTitle:{color:colors.ink,fontSize:16,fontWeight:'500',lineHeight:22},
  mark:{backgroundColor:colors.pink,justifyContent:'center',alignItems:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  markText:{color:colors.accent,fontWeight:'500'},stars:{flexDirection:'row',alignItems:'center',gap:2},ratingText:{color:colors.accent,fontSize:11,fontWeight:'500',marginLeft:2},
  shopSubtitle:{flexDirection:'row',alignItems:'center',flexWrap:'nowrap',gap:5,minWidth:0},bottomSettings:{marginTop:'auto',paddingTop:8},
  section:{backgroundColor:'#FFF',marginBottom:8},caption:{paddingHorizontal:16,paddingVertical:10,color:colors.muted,fontSize:12,lineHeight:17},
  row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,paddingHorizontal:16,borderBottomColor:colors.line,borderBottomWidth:StyleSheet.hairlineWidth},
  rowTitle:{color:colors.ink,fontSize:14,lineHeight:19,fontWeight:'400'},description:{color:colors.muted,fontSize:12,lineHeight:18,marginTop:4},
  value:{color:colors.muted,fontSize:12,maxWidth:'48%'},manage:{minHeight:34,justifyContent:'center',alignSelf:'flex-start'},link:{color:colors.accent,fontSize:12,fontWeight:'500'},
  merchantRow:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:15,gap:12,borderBottomColor:colors.line,borderBottomWidth:StyleSheet.hairlineWidth},
  merchantName:{color:colors.ink,fontSize:15,fontWeight:'400',lineHeight:21},smallBadge:{alignSelf:'flex-start',fontSize:9,color:colors.accent,backgroundColor:colors.pink,paddingHorizontal:5,paddingVertical:2,borderRadius:4,marginTop:5},
  experience:{flexDirection:'row',alignItems:'center',gap:10,padding:16},inline:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},accent:{color:colors.accent,fontSize:12,fontWeight:'500'},
  metric:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,paddingVertical:13},metricLabel:{fontSize:12,color:colors.ink,width:100},track:{height:10,backgroundColor:'#EFE7EC',borderRadius:5,overflow:'hidden',flex:1,minWidth:20},
  fill:{height:'100%',backgroundColor:colors.accent,borderRadius:5},metricValue:{fontSize:14,color:colors.accent,fontWeight:'500'},basic:{marginHorizontal:12,backgroundColor:'#FFF',borderRadius:9,overflow:'hidden'},
  article:{backgroundColor:'#FFF',padding:16,gap:13,flexGrow:1},articleTitle:{fontSize:16,fontWeight:'500',color:colors.ink,lineHeight:22},ratingHero:{backgroundColor:colors.pink,borderRadius:9,padding:20,alignItems:'center',gap:9},
  cardPage:{alignItems:'center',flex:1,backgroundColor:'#FFF'},cardBand:{height:116,width:'100%',backgroundColor:colors.accent},cardIdentity:{alignItems:'center',marginTop:-48,gap:13,paddingHorizontal:16},cardName:{fontSize:16,fontWeight:'500',color:colors.ink,textAlign:'center'},qr:{padding:16,borderRadius:16,backgroundColor:'#FFF',borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,marginTop:72,marginBottom:12},
  reception:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:18,gap:12},phone:{width:44,height:66,alignItems:'center',justifyContent:'center',backgroundColor:colors.pink,borderRadius:8},
  empty:{alignItems:'center',justifyContent:'center',flex:1,padding:32,minHeight:280,gap:9},emptyIcon:{width:76,height:76,backgroundColor:colors.pink,borderRadius:38,alignItems:'center',justifyContent:'center'},emptyTitle:{color:colors.ink,fontSize:15,fontWeight:'500',textAlign:'center'},emptyMessage:{fontSize:12,lineHeight:18,color:colors.muted,textAlign:'center',maxWidth:290},
  search:{margin:12,backgroundColor:'#FFF',borderRadius:8,flexDirection:'row',alignItems:'center',paddingHorizontal:12,gap:8},searchInput:{flex:1,minHeight:43,color:colors.ink,fontSize:14},
  primary:{minHeight:43,backgroundColor:colors.accent,borderRadius:7,alignItems:'center',justifyContent:'center',paddingHorizontal:14},primaryText:{color:'#FFF',fontSize:13,fontWeight:'500'},
  productPhoto:{width:56,height:56,borderRadius:5},samplePhoto:{width:180,aspectRatio:1,borderRadius:7,alignSelf:'center'},
  emojiGrid:{flexDirection:'row',flexWrap:'wrap',padding:14},emoji:{width:'25%',minHeight:54,alignItems:'center',justifyContent:'center'},emojiText:{fontSize:25},
  previewFoot:{textAlign:'center',fontSize:10,color:colors.muted,paddingTop:5,backgroundColor:'#F5F2F4'},
});
