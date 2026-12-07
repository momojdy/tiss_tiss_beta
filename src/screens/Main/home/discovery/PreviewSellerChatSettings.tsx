import React, {useMemo, useState, type ReactNode} from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import {Feather, Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {QUICK_MENU_DOT_SIZES} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import QRCode from 'react-native-qrcode-svg';
import {colors, PreviewImage} from './PreviewPrimitives';
import {getPreviewProduct, selectPreviewProducts} from './previewCatalog';
import {previewShopCredibility} from './previewProductEnrichment';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';
import {getPreviewChatThread, previewBlockedSellers, previewCategoryEnabled, type ChatCategory, type PreviewChatAction, type PreviewChatGlobalAction, type PreviewChatSession} from './previewSellerChatModel';

export type ChatPage = 'info' | 'impression' | 'rating' | 'card' | 'global' | 'blacklist' |
  'shopOrders' | 'shopMarketing' | 'search' | 'credentials' | 'share' | 'benefits' |
  'rate' | 'selfService' | 'camera' | 'album' | 'orders' | 'products' | 'priceProtection' |
  'ticket' | 'payment' | 'files' | 'location' | 'profile' | 'emoji' | 'voice' | 'states';
export type ChatViewState = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

type IconName = React.ComponentProps<typeof Feather>['name'];
export function ChatIcon({name, label, onPress, testID, color = colors.ink}: {
  name: IconName; label: string; onPress: () => void; testID?: string; color?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID} hitSlop={3} style={s.iconButton}>
    <Feather name={name} size={20} color={color}/>
  </Pressable>;
}
/** Use Wantiss's unequal dots for contextual overflow without changing its route. */
export function ChatOverflowButton({label,onPress,onLongPress,testID,width=42}: {
  label:string;onPress:()=>void;onLongPress?:()=>void;testID?:string;width?:number;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityHint={onLongPress?'Long press for design state previews':undefined}
    testID={testID} onPress={onPress} onLongPress={onLongPress} hitSlop={3}
    style={[s.iconButton,{width,borderRadius:22,flexDirection:'row',gap:3}]}>
    {QUICK_MENU_DOT_SIZES.map(size => <View key={size} pointerEvents="none" accessible={false}
      style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}
  </Pressable>;
}
export function ChatHeader({title, onBack, children, subtitle, onTitlePress, trailingSpace=0}: {title: string; onBack: () => void; children?: ReactNode; subtitle?: ReactNode; onTitlePress?:()=>void; trailingSpace?:number}) {
  const insets = useSafeAreaInsets();
  return <View style={[s.header,{paddingTop:insets.top}]}>
    <View style={s.headerRow}>
      <ChatIcon name="chevron-left" label="Go back" onPress={onBack} testID="preview-chat-back"/>
      {onTitlePress?<Pressable testID="preview-chat-open-shop" accessibilityRole="button" accessibilityLabel={'Visit '+title+' shop'} onPress={onTitlePress} style={s.grow}>
        <Text numberOfLines={1} style={s.headerTitle}>{title}</Text>{subtitle}
      </Pressable>:<View style={s.grow}><Text numberOfLines={1} accessibilityRole="header" style={s.headerTitle}>{title}</Text>{subtitle}</View>}
      {children}
      {trailingSpace>0?<View pointerEvents="none" style={{width:trailingSpace}}/>:null}
    </View>
  </View>;
}
export function ChatMerchantMark({name, size = 38}: {name: string; size?: number}) {
  return <View accessible accessibilityLabel={name + ' sample shop'} style={[s.mark,{width:size,height:size,borderRadius:size >= 60 ? size/2 : 6}]}>
    <Text numberOfLines={1} style={[s.markText,{fontSize:size * 0.36}]}>{name.slice(0,1).toUpperCase()}</Text>
  </View>;
}
export function ChatStars({rating, size=12, showNumber=true}: {rating:number; size?:number; showNumber?:boolean}) {
  return <View style={s.stars} accessible accessibilityLabel={rating.toFixed(1)+' out of 5, sample rating'}>
    {[1,2,3,4,5].map(n=><Ionicons key={n} name={rating>=n?'star':rating>=n-.5?'star-half':'star-outline'} color={colors.accent} size={size}/>)}
    {showNumber?<Text style={s.ratingText}>{rating.toFixed(1)}</Text>:null}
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
  info:'Conversation information', impression:'Shop impression', rating:'Experience rating rules', card:'Shop business card',
  global:'Shop customer-service messages', blacklist:'Shop blacklist', shopOrders:'Order service by shop',
  shopMarketing:'Marketing by shop', search:'Search chat history', credentials:'Shop qualifications', share:'Share shop information',
  benefits:'Shopping protections', rate:'Rate customer service', selfService:'Self-service',
  camera:'Camera', album:'Photo album', orders:'Orders', products:'Products', priceProtection:'Price protection',
  ticket:'Ticket progress', payment:'Payments', files:'Files', location:'Location', profile:'Profile',
  emoji:'Emoji', voice:'Voice message', states:'Preview states',
};
export function merchantChatRating(product:PreviewProduct):number {
  const items=selectPreviewProducts({sellerId:product.sellerId});
  return items.length ? items.reduce((sum,item)=>sum+item.rating,0)/items.length : product.rating;
}
type Props = {
  page:ChatPage; product:PreviewProduct; session:PreviewChatSession; following:boolean;
  onBack:()=>void; onOpen:(page:ChatPage)=>void; onClear:()=>void;
  onAction:(sellerId:string,action:PreviewChatAction)=>void; onGlobal:(action:PreviewChatGlobalAction)=>void;
  onJump:(id:number)=>void; onSendProduct:(id:string)=>void; onSendSample:(text:string)=>void;
  onCompose:(text:string)=>void; onState:(state:ChatViewState)=>void;
};
export function PreviewChatSubscreen({page, product, session, following, onBack, onOpen, onClear, onAction, onGlobal, onJump, onSendProduct, onSendSample,onCompose,onState}:Props) {
  const insets=useSafeAreaInsets();
  const thread=getPreviewChatThread(session,product.sellerId);
  const own=useMemo(()=>selectPreviewProducts({sellerId:product.sellerId}),[product.sellerId]);
  const credibility=useMemo(()=>previewShopCredibility(product.sellerId,own,following),[product.sellerId,own,following]);
  const rating=merchantChatRating(product);
  const [query,setQuery]=useState('');
  const [serviceRating,setServiceRating]=useState(0);
  const [submitted,setSubmitted]=useState(false);
  const toggle=(key:'pinned'|'muted'|'blocked'|ChatCategory)=>onAction(product.sellerId,{type:'toggle',key});
  const sellerIds=[...new Set([product.sellerId,...Object.keys(session.threads)])];
  const sellerName=(id:string)=>id===product.sellerId?product.sellerName:selectPreviewProducts({sellerId:id})[0]?.sellerName??'Sample shop';
  const blockedIds=previewBlockedSellers(session);
  const messageName=(message:typeof thread.messages[number])=>message.kind==='product'?getPreviewProduct(message.productId)?.title??'Sample product':message.text;
  let content:ReactNode;
  switch(page){
    case 'info':
      content=<><Section>
        <Pressable accessibilityRole="button" accessibilityLabel="Open shop impression" testID="preview-chat-impression" onPress={()=>onOpen('impression')} style={s.merchantRow}>
          <ChatMerchantMark name={product.sellerName} size={64}/><View style={s.grow}><Text numberOfLines={2} style={s.merchantName}>{product.sellerName}</Text><Text style={s.description}>Sample shop</Text></View><Feather name="chevron-right" size={17} color={colors.muted}/>
        </Pressable>
        <Row title="Search chat history" onPress={()=>onOpen('search')} testID="preview-chat-search"/>
      </Section><Section>
        <Toggle title="Pin conversation" enabled={thread.pinned} change={()=>toggle('pinned')} testID="preview-chat-pin"/>
        <Toggle title="Do not disturb" enabled={thread.muted} change={()=>toggle('muted')} testID="preview-chat-mute"/>
      </Section><Section>
        <Toggle title="Add to blacklist" description="Blocked sample shops cannot send you simulated messages." enabled={thread.blocked} change={()=>toggle('blocked')} testID="preview-chat-block"/>
        <Row title="Clear chat history" onPress={onClear} testID="preview-chat-clear"/>
      </Section><Section><Caption>Choose which types of messages to receive</Caption>
        <Toggle title="Order service" description={orderCopy} enabled={thread.orders} change={()=>toggle('orders')} testID="preview-chat-orders-toggle"/>
        <Toggle title="Marketing activities" description={marketingCopy} enabled={thread.marketing} change={()=>toggle('marketing')} testID="preview-chat-marketing-toggle"/>
        <Row title="Manage all shop customer-service messages" value="Settings" onPress={()=>onOpen('global')} testID="preview-chat-global"/>
      </Section></>;break;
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
    case 'search':{
      const matches=query.trim()?thread.messages.filter(message=>messageName(message).toLowerCase().includes(query.trim().toLowerCase())):[];
      content=<><View style={s.search}><Feather name="search" size={17} color={colors.muted}/><TextInput accessibilityLabel="Search chat history" testID="preview-chat-history-query" autoCapitalize="none" value={query} onChangeText={setQuery} placeholder="Search messages" placeholderTextColor={colors.muted} style={s.searchInput}/></View>
        {matches.length?<Section>{matches.map(message=><Row key={message.id} title={messageName(message)} description={message.from==='seller'?product.sellerName:'You'} onPress={()=>onJump(message.id)}/>)}</Section>:<Empty title={query.trim()?'No matching messages':'Search this conversation'} message={query.trim()?'Try another word.':'Find sample messages and shared products.'} icon="search"/>}</>;break;
    }
    case 'rate':
      content=<View style={s.article}><Text style={s.articleTitle}>How was your customer service?</Text><View style={s.ratingChoice}>{[1,2,3,4,5].map(n=><Pressable key={n} accessibilityRole="button" accessibilityLabel={n+' stars'} accessibilityState={{selected:n===serviceRating}} onPress={()=>{setServiceRating(n);setSubmitted(false);}} style={s.iconButton}><Ionicons name={n<=serviceRating?'star':'star-outline'} size={28} color={colors.accent}/></Pressable>)}</View>
        {submitted?<Text style={s.description}>Sample rating recorded locally. No review was published.</Text>:serviceRating?<Action label="Submit sample rating" onPress={()=>setSubmitted(true)}/>:<Text style={s.description}>Choose a star rating to preview the submission.</Text>}</View>;break;
    case 'selfService':
      content=<><Caption>Sample service topics</Caption><Section>{['Is this available?','What is the delivery time?','Can I see more photos?','Can you help with an order?','What is your shop policy?'].map(text=><Row key={text} title={text} onPress={()=>onCompose(text)}/>)}</Section><Section><Row title="Orders" onPress={()=>onOpen('orders')}/><Row title="Ticket progress" onPress={()=>onOpen('ticket')}/></Section></>;break;
    case 'products':
      content=<><Caption>Choose a sample product from this shop</Caption><Section>{own.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={'Share '+item.title} onPress={()=>onSendProduct(item.id)} style={s.merchantRow}><PreviewImage source={item.images[0]} style={s.productPhoto}/><View style={s.grow}><Text numberOfLines={2} style={s.rowTitle}>{item.title}</Text><Text style={s.accent}>{formatPreviewPrice(item.price)}</Text></View><Text style={s.link}>Send</Text></Pressable>)}</Section></>;break;
    case 'orders':
      content=<><Caption>Illustrative order picker · No real orders</Caption><Section><View style={s.merchantRow}><PreviewImage source={product.images[0]} style={s.productPhoto}/><View style={s.grow}><Text style={s.rowTitle}>{product.title}</Text><Text style={s.description}>Sample order W-001 · Preparing</Text></View><Pressable accessibilityRole="button" onPress={()=>onSendSample('Sample order W-001 · '+product.title)} style={s.manage}><Text style={s.link}>Send</Text></Pressable></View></Section></>;break;
    case 'camera': case 'album':
      content=<View style={s.article}><Text style={s.description}>Illustrative attachment chooser. No camera or device library is accessed.</Text><PreviewImage source={product.images[0]} style={s.samplePhoto}/><Action label="Send sample image" onPress={()=>onSendSample('Sample photo · '+product.title)}/></View>;break;
    case 'files':
      content=<><Caption>Sample file · No device files accessed</Caption><Section><Row title="Product-information.pdf" description="Illustrative document" onPress={()=>onSendSample('Sample file · Product-information.pdf')}/></Section></>;break;
    case 'location':
      content=<View style={s.article}><View style={s.ratingHero}><Feather name="map-pin" color={colors.accent} size={38}/><Text style={s.rowTitle}>Sample delivery area</Text><Text style={s.description}>Demo location · No GPS or personal address accessed</Text></View><Action label="Share sample location" onPress={()=>onSendSample('Sample delivery area (not a real address)')}/></View>;break;
    case 'profile':
      content=<View style={s.article}><ChatMerchantMark name="Sample buyer" size={64}/><Text style={s.merchantName}>Sample buyer</Text><Text style={s.description}>Illustrative profile · No account data shared</Text><Action label="Share sample profile" onPress={()=>onSendSample('Sample buyer profile')}/></View>;break;
    case 'emoji':
      content=<View style={s.emojiGrid}>{['🙂','😊','❤️','👍','🙌','✨','🙏','😂','😍','💗','👋','🎉'].map(emoji=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={'Add '+emoji} onPress={()=>onCompose(thread.draft+emoji)} style={s.emoji}><Text style={s.emojiText}>{emoji}</Text></Pressable>)}</View>;break;
    case 'voice':
      content=<View style={s.article}><Feather name="mic" size={34} color={colors.accent}/><Text style={s.description}>Voice-message design only. No microphone recording or transmission.</Text><Action label="Send sample voice message" onPress={()=>onSendSample('Sample voice message · 0:05')}/></View>;break;
    case 'states':
      content=<><Caption>Development-only visual checks for this conversation</Caption><Section>{(['ready','loading','empty','error','offline'] as const).map(state=><Row key={state} title={state[0].toUpperCase()+state.slice(1)} onPress={()=>onState(state)}/>)}</Section></>;break;
    default:{
      const info:Partial<Record<ChatPage,{title:string;body:string;icon:IconName}>>={
        credentials:{title:'Sample qualifications',body:'This merchant is fictional. No business license, certification or verified status is asserted.',icon:'shield'},
        share:{title:'Share shop information',body:'Sharing and external links are not connected in this local design.',icon:'share-2'},
        benefits:{title:'Shopping protection',body:'Illustrative service and return details. Actual protections will be defined by each Wantiss feature.',icon:'shield'},
        priceProtection:{title:'Price protection',body:'No price guarantee or compensation policy has been approved or activated.',icon:'shield'},
        ticket:{title:'Sample service request',body:'W-001 · In progress. This is a fictional case, not a submitted support request.',icon:'clock'},
        payment:{title:'Payment preview',body:'No Wallet access, funds transfer, payment or charge is available in this design.',icon:'credit-card'},
      };
      const item=info[page]??{title:pages[page],body:'Design preview only.',icon:'info' as const};
      content=<Empty title={item.title} message={item.body} icon={item.icon}/>;break;
    }
  }
  const more=page==='impression'||page==='rating'||page==='card';
  return <View testID={'preview-chat-page-'+page} style={[s.screen,page==='card'&&{backgroundColor:'#FFF'}]}>
    <ChatHeader title={pages[page]} onBack={onBack}>
      {page==='rating'?<ChatIcon name="share-2" label="Share rating explanation" onPress={()=>onOpen('share')}/>:null}
      {more?<ChatOverflowButton label="More shop information" onPress={()=>onOpen('share')}/>:null}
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
  headerTitle:{color:colors.ink,fontSize:16,fontWeight:'600',lineHeight:22},
  mark:{backgroundColor:colors.pink,justifyContent:'center',alignItems:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  markText:{color:colors.accent,fontWeight:'600'},stars:{flexDirection:'row',alignItems:'center',gap:2},ratingText:{color:colors.accent,fontSize:11,fontWeight:'500',marginLeft:2},
  section:{backgroundColor:'#FFF',marginBottom:8},caption:{paddingHorizontal:16,paddingVertical:10,color:colors.muted,fontSize:12,lineHeight:17},
  row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,paddingHorizontal:16,borderBottomColor:colors.line,borderBottomWidth:StyleSheet.hairlineWidth},
  rowTitle:{color:colors.ink,fontSize:14,lineHeight:19,fontWeight:'500'},description:{color:colors.muted,fontSize:12,lineHeight:18,marginTop:4},
  value:{color:colors.muted,fontSize:12,maxWidth:'48%'},manage:{minHeight:34,justifyContent:'center',alignSelf:'flex-start'},link:{color:colors.accent,fontSize:12,fontWeight:'500'},
  merchantRow:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:15,gap:12,borderBottomColor:colors.line,borderBottomWidth:StyleSheet.hairlineWidth},
  merchantName:{color:colors.ink,fontSize:15,fontWeight:'500',lineHeight:21},smallBadge:{alignSelf:'flex-start',fontSize:9,color:colors.accent,backgroundColor:colors.pink,paddingHorizontal:5,paddingVertical:2,borderRadius:4,marginTop:5},
  experience:{flexDirection:'row',alignItems:'center',gap:10,padding:16},inline:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},accent:{color:colors.accent,fontSize:12,fontWeight:'500'},
  metric:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,paddingVertical:13},metricLabel:{fontSize:12,color:colors.ink,width:100},track:{height:10,backgroundColor:'#EFE7EC',borderRadius:5,overflow:'hidden',flex:1,minWidth:20},
  fill:{height:'100%',backgroundColor:colors.accent,borderRadius:5},metricValue:{fontSize:14,color:colors.accent,fontWeight:'500'},basic:{marginHorizontal:12,backgroundColor:'#FFF',borderRadius:9,overflow:'hidden'},
  article:{backgroundColor:'#FFF',padding:16,gap:13,flexGrow:1},articleTitle:{fontSize:16,fontWeight:'600',color:colors.ink,lineHeight:22},ratingHero:{backgroundColor:colors.pink,borderRadius:9,padding:20,alignItems:'center',gap:9},
  cardPage:{alignItems:'center',flex:1,backgroundColor:'#FFF'},cardBand:{height:116,width:'100%',backgroundColor:colors.accent},cardIdentity:{alignItems:'center',marginTop:-48,gap:13,paddingHorizontal:16},cardName:{fontSize:16,fontWeight:'500',color:colors.ink,textAlign:'center'},qr:{padding:16,borderRadius:16,backgroundColor:'#FFF',borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,marginTop:72,marginBottom:12},
  reception:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:18,gap:12},phone:{width:44,height:66,alignItems:'center',justifyContent:'center',backgroundColor:colors.pink,borderRadius:8},
  empty:{alignItems:'center',justifyContent:'center',flex:1,padding:32,minHeight:280,gap:9},emptyIcon:{width:76,height:76,backgroundColor:colors.pink,borderRadius:38,alignItems:'center',justifyContent:'center'},emptyTitle:{color:colors.ink,fontSize:15,fontWeight:'500',textAlign:'center'},emptyMessage:{fontSize:12,lineHeight:18,color:colors.muted,textAlign:'center',maxWidth:290},
  search:{margin:12,backgroundColor:'#FFF',borderRadius:8,flexDirection:'row',alignItems:'center',paddingHorizontal:12,gap:8},searchInput:{flex:1,minHeight:43,color:colors.ink,fontSize:14},
  primary:{minHeight:43,backgroundColor:colors.accent,borderRadius:7,alignItems:'center',justifyContent:'center',paddingHorizontal:14},primaryText:{color:'#FFF',fontSize:13,fontWeight:'600'},ratingChoice:{flexDirection:'row',justifyContent:'center'},
  productPhoto:{width:56,height:56,borderRadius:5},samplePhoto:{width:180,aspectRatio:1,borderRadius:7,alignSelf:'center'},
  emojiGrid:{flexDirection:'row',flexWrap:'wrap',padding:14},emoji:{width:'25%',minHeight:54,alignItems:'center',justifyContent:'center'},emojiText:{fontSize:25},
  previewFoot:{textAlign:'center',fontSize:10,color:colors.muted,paddingTop:5,backgroundColor:'#F5F2F4'},
});
