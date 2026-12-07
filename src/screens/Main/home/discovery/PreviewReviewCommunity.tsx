import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import {Feather} from '@expo/vector-icons';
import Svg, {Path} from 'react-native-svg';
import {QUICK_MENU_DOT_SIZES} from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, PreviewImage} from './PreviewPrimitives';
import {INITIAL_BUYER_QUESTION} from './previewProductDisclosureModel';
import {previewSuggestedQuestions, type PreviewReview} from './previewProductEnrichment';
import {type PreviewProduct} from './previewTypes';

// WT-TAOBAO-001: all records and actions in this module are design fixtures.
// Never connect this module to a commerce, reporting, moderation or messaging API.
import {reviewFacetGroups, matchesFacet, type ReviewFacets} from './previewReviewCommunityModel';
export {applyReviewFacets, reviewFollowUp, type ReviewFacets} from './previewReviewCommunityModel';
const COMMON='common';
const iconColor=colors.muted;
// Match the approved thin product chrome and the 100dp Wantiss page header.
const HEADER_ICON_PATHS = {
  'chevron-left':'m15 5-7 7 7 7',
  x:'M6 6l12 12M18 6 6 18',
  search:'M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
} as const;
function IconButton({name,label,onPress,testID}:{name:keyof typeof HEADER_ICON_PATHS;label:string;onPress:()=>void;testID?:string}) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={5} style={name==='chevron-left'?s.headerBack:name==='x'?s.icon:s.headerAction}><Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={HEADER_ICON_PATHS[name]}/></Svg></Pressable>;
}
function TextButton({label,onPress,testID,accent=false}:{label:string;onPress:()=>void;testID?:string;accent?:boolean}) {
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[s.textButton,accent&&s.tinted]}><Text style={[s.small,accent&&s.accent]}>{label}</Text></Pressable>;
}
function Header({title,onBack,right,titleContent}:{title?:string;onBack:()=>void;right?:React.ReactNode;titleContent?:React.ReactNode}) {
  return <View testID="preview-community-page-header" style={s.header}><IconButton name="chevron-left" label="Back" onPress={onBack}/>{titleContent??<Text numberOfLines={1} accessibilityRole="header" style={[s.headerTitle,s.grow]}>{title}</Text>}{right}</View>;
}
function Dots({onPress}:{onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel="More options" testID="preview-community-overflow" onPress={onPress} style={s.dots}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}</Pressable>;
}
/** 13.5–19.9s: nested filter sheet; horizontal review rail remains mounted. */
export function PreviewAdvancedReviewFilters({product,rows,committed,onApply,onClose,bottomInset}:{product:PreviewProduct;rows:readonly PreviewReview[];committed:ReviewFacets;onApply:(value:ReviewFacets)=>void;onClose:()=>void;bottomInset:number}) {
  const groups=reviewFacetGroups(product);
  const [draft,setDraft]=useState<ReviewFacets>(committed);
  const [active,setActive]=useState(COMMON);
  const [viewport,setViewport]=useState(0);
  const offsets=useRef<Record<string,number>>({});
  const scroll=useRef<ScrollView>(null);
  const toggle=(key:string,value:string)=>setDraft(current=>({...current,[key]:(current[key]??[]).includes(value)?(current[key]??[]).filter(item=>item!==value):[...(current[key]??[]),value]}));
  return <View style={s.layer} accessibilityViewIsModal testID="preview-review-all-filters">
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss all filters" onPress={onClose} style={s.backdrop}/>
    <View style={[s.sheet,{height:'80%',paddingBottom:Math.max(bottomInset,8)}]}>
      <View style={s.centerHeader}><Text style={s.heading}>All filters</Text><View style={s.close}><IconButton name="x" label="Close filters" onPress={onClose}/></View></View>
      <View style={s.filterBody}>
        <ScrollView style={s.rail} showsVerticalScrollIndicator={false}>{groups.map(group=><Pressable key={group.key} accessibilityRole="button" accessibilityState={{selected:active===group.key}} onPress={()=>{setActive(group.key);scroll.current?.scrollTo({y:offsets.current[group.key]??0,animated:true});}} style={[s.railItem,active===group.key&&s.railActive]}><Text style={[s.small,active===group.key&&s.accent]}>{group.label}</Text></Pressable>)}</ScrollView>
        <ScrollView ref={scroll} style={s.grow} onLayout={event=>setViewport(event.nativeEvent.layout.height)} contentContainerStyle={{padding:12,paddingBottom:Math.max(110,viewport)}} onScroll={event=>{const y=event.nativeEvent.contentOffset.y;let key=COMMON;for(const group of groups) if((offsets.current[group.key]??Infinity)<=y+24) key=group.key;setActive(key);}} scrollEventThrottle={64}>
          {groups.map(group=><View key={group.key} onLayout={event=>{offsets.current[group.key]=event.nativeEvent.layout.y;}} style={s.facet}><Text style={s.medium}>{group.label}</Text><View style={s.choices}>{group.values.map(value=>{const selected=(draft[group.key]??[]).includes(value);const count=rows.filter(row=>matchesFacet(row,product,group.key,value)).length;return <Pressable key={value} testID={'preview-review-facet-'+group.key+'-'+value} accessibilityRole="button" accessibilityState={{selected}} onPress={()=>toggle(group.key,value)} style={[s.choice,selected&&s.choiceSelected]}><Text style={[s.small,selected&&s.accent]}>{value} {count}</Text></Pressable>;})}</View></View>)}
        </ScrollView>
      </View>
      <View style={s.buttons}><Pressable testID="preview-review-clear-all-filters" accessibilityRole="button" onPress={()=>setDraft({})} style={[s.cta,s.tinted]}><Text style={s.accent}>Clear selections</Text></Pressable><Pressable testID="preview-review-confirm-all-filters" accessibilityRole="button" onPress={()=>onApply(draft)} style={[s.cta,s.primary]}><Text style={s.white}>Confirm</Text></Pressable></View>
    </View>
  </View>;
}
/** 27–30s: contextual report sheet; reason selection is proposed preview behavior. */
export function PreviewReviewReport({review,onClose,bottomInset}:{review:PreviewReview;onClose:()=>void;bottomInset:number}) {
  const [report,setReport]=useState(false);
  const [reason,setReason]=useState('');
  const [done,setDone]=useState(false);
  return <View style={s.layer} accessibilityViewIsModal testID="preview-review-report-sheet"><Pressable accessibilityRole="button" accessibilityLabel="Dismiss review actions" onPress={onClose} style={s.backdrop}/>
    <View style={[s.sheet,{paddingBottom:Math.max(bottomInset,12)}]}>
      <View style={s.centerHeader}><Text style={s.small}>{report?'Report review':'Published '+review.age+' · Sample'}</Text><View style={s.close}><IconButton name="x" label="Close review actions" onPress={onClose}/></View></View>
      {done?<Text style={s.notice}>Sample report recorded locally. Nothing was submitted.</Text>:report?<View style={{padding:12,gap:5}}>{['Misleading content','Inappropriate content','Spam','Other'].map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:reason===value}} onPress={()=>setReason(value)} style={s.listRow}><Text style={s.copy}>{value}</Text><Feather name={reason===value?'check-circle':'circle'} size={17} color={colors.accent}/></Pressable>)}<Pressable accessibilityRole="button" disabled={!reason} onPress={()=>setDone(true)} style={[s.cta,s.primary,{flex:0,opacity:reason?1:0.5}]}><Text style={s.white}>Submit sample report</Text></Pressable></View>:<Pressable testID="preview-review-report-action" accessibilityRole="button" onPress={()=>setReport(true)} style={[s.listRow,{paddingHorizontal:16}]}><Feather name="alert-triangle" size={17} color={colors.ink}/><Text style={[s.copy,s.grow]}>Report this review</Text></Pressable>}
      <Pressable accessibilityRole="button" onPress={onClose} style={[s.cta,s.neutral,{flex:0,margin:12}]}><Text style={s.copy}>Return</Text></Pressable>
    </View></View>;
}
export type CommunityActivity={followed:string[];answered:Record<string,string>};
const EMPTY_ACTIVITY:CommunityActivity={followed:[],answered:{}};
const TABS=['Awaiting answers','Asked','Followed','Answered'] as const;
type Tab=typeof TABS[number];
type Route='questions'|'personal'|'rules'|'detail';
export type CommunityMenuAction='Home'|'Messages'|'Cart'|'Orders'|'Account'|'History'|'Support'|'Feedback'|'Report';
const MENU:ReadonlyArray<[CommunityMenuAction,React.ComponentProps<typeof Feather>['name']]>=[['Messages','message-circle'],['Home','home'],['Account','user'],['Cart','shopping-cart'],['Orders','clipboard'],['History','clock'],['Support','headphones'],['Feedback','edit-3'],['Report','alert-triangle']];
type Question={id:string;question:string;answer:string};
function sampleQuestions(product:PreviewProduct):Question[] {
  return [{id:'sample-1',...INITIAL_BUYER_QUESTION},{id:'sample-2',question:product.category==='Style'?'Is it true to size?':'How is the quality?',answer:product.category==='Style'?'The size I chose fits well.':'Yes, it matches the description.'}];
}
const RULES=[
  ['Community purpose','Ask useful questions about the product and share honest experiences. This is a design preview; no questions or answers are sent.'],
  ['Authentic participation','Buyer labels represent sample purchased-buyer experiences. Production verification must be based on actual eligible orders.'],
  ['Respect other members','Do not publish insults, harassment, discriminatory content, personal information or unrelated promotions.'],
  ['Accurate information','Do not mislead other shoppers, impersonate buyers, manipulate ratings or offer incentives for positive feedback.'],
  ['Reporting and moderation','Report inappropriate or misleading content for review. Merchants should not be able to suppress legitimate criticism.'],
  ['Privacy','Do not disclose personal contact, payment or private order details in public questions or reviews.'],
  ['Policy changes','Final policy wording, eligibility and enforcement will be approved before a real community is connected.']
];
/** 35–64s: full-screen Q&A stack, with its parent review scroll kept mounted by the host. */
export function PreviewBuyerCommunity({product,questions,onAsk,initialQuestion,onClose,registerBack,onAdd,onBuy,onNavigate,onContactShop,reducedMotion,activity,onActivityChange}:{product:PreviewProduct;questions:readonly string[];onAsk:(text:string)=>void;initialQuestion:string;onClose:()=>void;registerBack:(handler:(()=>boolean)|null)=>void;onAdd:()=>void;onBuy:()=>void;onNavigate:(action:CommunityMenuAction)=>boolean;onContactShop?:()=>void;reducedMotion:boolean;activity?:CommunityActivity;onActivityChange?:(value:CommunityActivity)=>void}) {
  const insets=useSafeAreaInsets();
  const {width}=useWindowDimensions();
  const entry=useRef(new Animated.Value(reducedMotion?0:1)).current;
  useEffect(()=>{if(reducedMotion){entry.setValue(0);return;}const motion=Animated.timing(entry,{toValue:0,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:true});motion.start();return()=>motion.stop();},[entry,reducedMotion]);
  const [route,setRoute]=useState<Route>('questions');
  const [rulesReturn,setRulesReturn]=useState<Route>('personal');
  const childEntry=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(route==='questions'||reducedMotion){childEntry.setValue(0);return;}childEntry.setValue(1);const animation=Animated.timing(childEntry,{toValue:0,duration:230,easing:Easing.out(Easing.cubic),useNativeDriver:true});animation.start();return()=>animation.stop();},[route,childEntry,reducedMotion]);
  const [tab,setTab]=useState<Tab>('Awaiting answers');
  const [accountMode,setAccountMode]=useState<'reviews'|'questions'>('questions');
  const [trust,setTrust]=useState(!initialQuestion);
  const [menu,setMenu]=useState(false);
  const [menuInfo,setMenuInfo]=useState<CommunityMenuAction|null>(null);
  const [composer,setComposer]=useState(!!initialQuestion);
  const [message,setMessage]=useState(initialQuestion);
  const [searching,setSearching]=useState(false);
  const [query,setQuery]=useState('');
  const [suggestionIndex,setSuggestionIndex]=useState(0);
  const [stripIndex,setStripIndex]=useState(0);
  const [detail,setDetail]=useState<Question|null>(null);
  const [localActivity,setLocalActivity]=useState<CommunityActivity>(EMPTY_ACTIVITY);
  const currentActivity=activity??localActivity;
  const {followed,answered}=currentActivity;
  const changeActivity=(value:CommunityActivity)=>{setLocalActivity(value);onActivityChange?.(value);};
  const setFollowed=(updater:(value:string[])=>string[])=>changeActivity({...currentActivity,followed:updater(followed)});
  const setAnswered=(updater:(value:Record<string,string>)=>Record<string,string>)=>changeActivity({...currentActivity,answered:updater(answered)});
  const [answerDraft,setAnswerDraft]=useState('');
  const [returnTo,setReturnTo]=useState<Route>('questions');
  const rows=[...sampleQuestions(product),...questions.map((question,index)=>({id:'local-'+index,question,answer:''}))];
  const suggestions=[...previewSuggestedQuestions(product),'How is the packaging?','Would you recommend it?','Does it match the description?'];
  const displayedSuggestions=Array.from({length:Math.min(3,suggestions.length)},(_,index)=>suggestions[(suggestionIndex+index)%suggestions.length]);
  useEffect(()=>{if(reducedMotion||route!=='questions')return;const timer=setInterval(()=>setStripIndex(value=>(value+1)%3),3800);return()=>clearInterval(timer);},[reducedMotion,route]);
  const back=useCallback(()=>{
    Keyboard.dismiss();
    if(menuInfo){setMenuInfo(null);return true;}
    if(menu){setMenu(false);return true;}
    if(trust){setTrust(false);return true;}
    if(composer){setComposer(false);return true;}
    if(route==='rules'){setRoute(rulesReturn);return true;}
    if(route==='detail'){setRoute(returnTo);return true;}
    if(route==='personal'){setRoute('questions');return true;}
    if(searching){setSearching(false);setQuery('');return true;}
    onClose();return true;
  },[menuInfo,menu,trust,composer,route,rulesReturn,returnTo,searching,onClose]);
  useEffect(()=>{registerBack(back);return()=>registerBack(null);},[back,registerBack]);
  const openRules=(origin:Route)=>{setTrust(false);setRulesReturn(origin);setRoute('rules');};
  const openComposer=(text='')=>{setMessage(text);setComposer(true);};
  const openDetail=(row:Question)=>{setDetail(row);setReturnTo(route);setAnswerDraft('');setRoute('detail');};
  const post=()=>{const value=message.trim();if(!value)return;onAsk(value);setMessage('');setComposer(false);Keyboard.dismiss();};
  const shown=rows.filter(row=>!query.trim()||(row.question+' '+row.answer).toLowerCase().includes(query.trim().toLowerCase()));
  const activityRows=tab==='Asked'?rows.filter(row=>row.id.startsWith('local-')):tab==='Followed'?rows.filter(row=>followed.includes(row.id)):tab==='Answered'?rows.filter(row=>!!answered[row.id]):[];
  const emptyLabel=tab==='Awaiting answers'?'No questions awaiting your answer':tab==='Asked'?'No questions asked yet':tab==='Followed'?'No followed questions yet':'No answered questions yet';
  const questionRow=(row:Question)=><Pressable key={row.id} testID={'preview-community-question-'+row.id} accessibilityRole="button" onPress={()=>openDetail(row)} style={s.questionRow}><View style={s.questionLine}><View style={s.questionIcon}><Text style={s.whiteSmall}>Q</Text></View><Text style={[s.medium,s.grow]}>{row.question}</Text></View><View style={[s.questionLine,{paddingTop:8}]}><Feather name="user" size={15} color={iconColor}/><Text style={[s.small,s.grow]}>{row.answer?'Sample buyer · '+row.answer:'Awaiting a reply · Local preview'}</Text></View></Pressable>;
  const navigate=(action:CommunityMenuAction)=>{if(action==='Messages'){setMenuInfo(action);return;}if(onNavigate(action)){setMenu(false);}else setMenuInfo(action);};
  return <Animated.View style={[s.full,{transform:[{translateX:entry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-buyer-community" accessibilityViewIsModal>
    <View pointerEvents={route==='questions'?'auto':'none'} accessibilityElementsHidden={route!=='questions'} importantForAccessibility={route==='questions'?'auto':'no-hide-descendants'} style={s.grow}>
      <Header title="Ask buyers" onBack={back} right={<><IconButton name="search" label="Search questions" onPress={()=>setSearching(value=>!value)}/><IconButton name="user" label="My questions" testID="preview-community-personal" onPress={()=>{setAccountMode('questions');setRoute('personal');}}/><Dots onPress={()=>setMenu(true)}/></>}/>
      {searching?<TextInput accessibilityLabel="Search questions" placeholder="Search questions" value={query} onChangeText={setQuery} style={[s.input,{marginHorizontal:12,marginBottom:6}]}/>:null}
      <Pressable accessibilityRole="button" accessibilityLabel="About buyer questions" onPress={()=>setTrust(true)} style={s.productStrip}><View style={s.grow}><Text style={s.small}>Sample purchaser answers · <Feather name="info" size={12}/></Text><Text style={[s.small,s.accent]}>Help keep questions useful and honest</Text></View><View style={{alignItems:'flex-end',maxWidth:100}}><Text numberOfLines={1} style={s.small}>{['Product details','Buyer protection','Sample returns'][stripIndex]}</Text><Text numberOfLines={1} style={[s.small,s.accent]}>{product.title}</Text></View><PreviewImage source={product.images[0]} style={s.productImage}/></Pressable>
      <ScrollView style={s.grow} contentContainerStyle={{paddingHorizontal:16,paddingBottom:18}} keyboardShouldPersistTaps="handled">
        {shown.map(questionRow)}
        {shown.length===0?<Text style={s.notice}>No matching questions. Try another search.</Text>:null}
        <View style={s.dividerLine}><View style={s.line}/><Text style={s.small}>Still have a question? Ask directly</Text><View style={s.line}/></View>
        <View style={s.listRow}><Text style={[s.medium,s.grow]}>Questions you may want to ask</Text><TextButton label="Refresh" onPress={()=>setSuggestionIndex(value=>(value+3)%suggestions.length)}/></View>
        {displayedSuggestions.map((value,index)=><View key={value} style={s.listRow}><Text style={[s.copy,s.grow]}>{value}</Text><TextButton testID={'preview-community-suggestion-'+index} label="Ask" onPress={()=>openComposer(value)}/></View>)}
        <View style={s.customQuestionRow}>
          <Pressable testID="preview-community-custom-question" accessibilityRole="button" onPress={()=>openComposer()} style={s.customQuestion}><Text numberOfLines={1} style={[s.small,s.grow]}>Ask your own question</Text><Text style={[s.small,s.accent]}>Ask</Text></Pressable>
          {onContactShop?<Pressable testID="preview-questions-contact-shop" accessibilityRole="button" onPress={onContactShop} style={s.contactShop}><Text numberOfLines={1} style={[s.small,s.accent]}>Contact shop</Text></Pressable>:null}
        </View>
        <Text style={[s.small,{marginTop:12}]}>Design preview · No real questions or answers</Text>
      </ScrollView>
      <View style={[s.buttons,{paddingBottom:Math.max(insets.bottom,8)}]}><Pressable testID="preview-community-ask" accessibilityRole="button" onPress={()=>openComposer()} style={[s.cta,s.tinted,{flex:1.2}]}><Text style={s.accent}>Ask</Text></Pressable><Pressable accessibilityRole="button" onPress={onAdd} style={[s.cta,{backgroundColor:colors.gold}]}><Text style={s.white}>Add to cart</Text></Pressable><Pressable accessibilityRole="button" onPress={onBuy} style={[s.cta,s.primary]}><Text style={s.white}>Buy now</Text></Pressable></View>
    </View>
    {(route==='personal'||(route==='rules'&&rulesReturn==='personal')||(route==='detail'&&returnTo==='personal'))?<Animated.View pointerEvents={route==='personal'?'auto':'none'} accessibilityElementsHidden={route!=='personal'} importantForAccessibility={route==='personal'?'auto':'no-hide-descendants'} style={[s.childScreen,route==='personal'&&{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-community-personal-screen"><Header onBack={back} titleContent={<View style={s.headerTabs}><Pressable accessibilityRole="tab" accessibilityState={{selected:accountMode==='reviews'}} onPress={()=>setAccountMode('reviews')}><Text style={[s.headerTitle,accountMode!=='reviews'&&s.headerInactive]}>Reviews</Text></Pressable><Pressable accessibilityRole="tab" accessibilityState={{selected:accountMode==='questions'}} onPress={()=>setAccountMode('questions')}><Text style={[s.headerTitle,accountMode!=='questions'&&s.headerInactive]}>Q&A</Text></Pressable></View>} right={<><Pressable accessibilityRole="button" testID="preview-community-rules" onPress={()=>openRules('personal')} style={s.headerRule}><Text style={s.small}>Rules</Text></Pressable><Dots onPress={()=>setMenu(true)}/></>}/>
      {accountMode==='questions'?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabScroller} contentContainerStyle={s.tabRow}>{TABS.map(value=><Pressable key={value} testID={'preview-community-tab-'+value} accessibilityRole="tab" accessibilityState={{selected:tab===value}} onPress={()=>setTab(value)} style={s.tab}><Text numberOfLines={1} style={tab===value?s.medium:s.small}>{value}</Text></Pressable>)}</ScrollView>:null}
      <ScrollView style={s.grow} contentContainerStyle={{paddingHorizontal:16,paddingBottom:insets.bottom+12}}>{accountMode==='questions'&&activityRows.length?activityRows.map(questionRow):<View style={s.empty}><View style={s.emptyArt}><Feather name="message-circle" size={37} color="#C5BBC9"/><View style={s.spark}><Feather name="star" size={15} color={colors.gold}/></View></View><Text style={s.small}>{accountMode==='reviews'? 'No personal reviews in this preview':emptyLabel}</Text></View>}</ScrollView>
    </Animated.View>:null}
    {route==='rules'?<Animated.View style={[s.childScreen,{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-community-rules-screen"><Header title="Community rules" onBack={back} right={<Dots onPress={()=>setMenu(true)}/>}/><ScrollView contentContainerStyle={{padding:16,paddingBottom:insets.bottom+16}}><Text style={s.heading}>Buyer Q&A community guidelines</Text><Text style={[s.small,{marginVertical:10}]}>Wantiss · Design preview policy</Text>{RULES.map(([title,body],index)=><View key={title} style={{marginBottom:18}}><Text style={s.medium}>{index+1}. {title}</Text><Text style={[s.copy,{marginTop:6}]}>{body}</Text></View>)}</ScrollView></Animated.View>:null}
    {route==='detail'&&detail?<Animated.View style={[s.childScreen,{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]}><Header title="Question" onBack={back} right={<Dots onPress={()=>setMenu(true)}/>}/><ScrollView contentContainerStyle={{padding:16}} keyboardShouldPersistTaps="handled"><Text style={s.heading}>{detail.question}</Text><TextButton label={followed.includes(detail.id)?'Following':'Follow question'} onPress={()=>setFollowed(value=>value.includes(detail.id)?value.filter(id=>id!==detail.id):[...value,detail.id])}/><Text style={s.medium}>Buyer answers</Text><Text style={s.copy}>{detail.answer||'No answers yet'}</Text>{answered[detail.id]?<Text style={s.copy}>Your sample answer · {answered[detail.id]}</Text>:null}<TextInput value={answerDraft} onChangeText={setAnswerDraft} placeholder="Write a sample answer" style={[s.input,{marginTop:16}]} maxLength={240}/><TextButton label="Post sample answer" accent onPress={()=>{if(answerDraft.trim()){setAnswered(value=>({...value,[detail.id]:answerDraft.trim()}));setAnswerDraft('');Keyboard.dismiss();}}}/></ScrollView></Animated.View>:null}
    {composer&&!trust?<KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.layer} accessibilityViewIsModal><Pressable style={s.backdrop} accessibilityRole="button" accessibilityLabel="Dismiss question composer" onPress={()=>setComposer(false)}/><View style={[s.sheet,{padding:14,paddingBottom:Math.max(insets.bottom,14)}]}><View style={s.listRow}><Text style={[s.heading,s.grow]}>Ask buyers</Text><IconButton name="x" label="Close composer" onPress={()=>setComposer(false)}/></View><TextInput testID="preview-question-message" accessibilityLabel="Your question" multiline value={message} onChangeText={setMessage} maxLength={240} placeholder="What would you like to know?" style={[s.input,{minHeight:88,textAlignVertical:'top'}]}/><Text style={s.small}>{message.length}/240 · Sample question only</Text><Pressable testID="preview-question-submit" accessibilityRole="button" disabled={!message.trim()} onPress={post} style={[s.cta,s.primary,{flex:0,marginTop:12,opacity:message.trim()?1:0.5}]}><Text style={s.white}>Post</Text></Pressable></View></KeyboardAvoidingView>:null}
    {trust?<View style={[s.layer,s.center]} accessibilityViewIsModal testID="preview-community-trust"><Pressable accessibilityRole="button" accessibilityLabel="Dismiss trust announcement" onPress={()=>setTrust(false)} style={s.backdrop}/><View style={s.trustCard}><View style={s.trustHeading}><Text style={[s.heading,s.accent,{fontSize:22,textAlign:'center'}]}>Ask buyers</Text><Text style={[s.medium,{textAlign:'center'}]}>Authentic conversations</Text></View>{[['Authentic','Real purchaser provenance is the intended design.'],['Careful','Community moderation is planned.'],['Objective','Independent feedback, not seller-controlled reviews.'],['Transparent','Customers can report misleading content.']].map(([title,body])=><View key={title} style={[s.questionLine,{marginBottom:12}]}><Feather name="check-circle" color={colors.green} size={17}/><Text style={[s.small,s.grow]}><Text style={s.medium}>{title} · </Text>{body}</Text></View>)}<Pressable accessibilityRole="button" onPress={()=>openRules('questions')} style={[s.cta,s.primary,{flex:0}]}><Text style={s.white}>View details</Text></Pressable></View><Pressable accessibilityRole="button" accessibilityLabel="Close trust announcement" onPress={()=>setTrust(false)} style={s.trustClose}><Feather name="x" size={23} color="#fff"/></Pressable></View>:null}
    {menu?<View style={s.layer} accessibilityViewIsModal testID="preview-community-menu"><Pressable style={s.backdrop} accessibilityRole="button" accessibilityLabel="Dismiss menu" onPress={()=>{setMenuInfo(null);setMenu(false);}}/><View style={[s.sheet,{padding:12,paddingBottom:Math.max(insets.bottom,12)}]}>{menuInfo?<><Text style={s.heading}>{menuInfo}</Text><Text style={s.notice}>This destination is represented for design only. No live account operation is connected.</Text>{menuInfo==='Messages'?<Pressable accessibilityRole="button" onPress={()=>{if(onNavigate('Messages')){setMenuInfo(null);setMenu(false);}}} style={[s.listRow,{paddingHorizontal:12}]}><Feather name="message-circle" size={18} color={colors.accent}/><Text style={[s.copy,s.grow]}>{product.sellerName} · Sample conversation</Text><Feather name="chevron-right" size={17} color={colors.muted}/></Pressable>:null}<TextButton label="Back to shortcuts" onPress={()=>setMenuInfo(null)}/></>:<><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12}}>{MENU.slice(0,6).map(([label,icon])=><Pressable key={label} accessibilityRole="button" onPress={()=>navigate(label)} style={s.shortcut}><View style={s.shortcutIcon}><Feather name={icon} size={22} color={colors.ink}/></View><Text style={s.small}>{label}</Text></Pressable>)}</ScrollView><View style={[s.choices,{marginTop:12}]}>{MENU.slice(6).map(([label,icon])=><Pressable key={label} accessibilityRole="button" onPress={()=>navigate(label)} style={s.shortcut}><View style={s.shortcutIcon}><Feather name={icon} size={22} color={colors.ink}/></View><Text style={s.small}>{label}</Text></Pressable>)}</View></>}<Pressable accessibilityRole="button" onPress={()=>{setMenuInfo(null);setMenu(false);}} style={[s.cta,s.neutral,{flex:0,marginTop:18}]}><Text style={s.copy}>Cancel</Text></Pressable></View></View>:null}
  </Animated.View>;
}
const s=StyleSheet.create({
  layer:{position:'absolute',top:0,left:0,right:0,bottom:0,zIndex:60,elevation:16,justifyContent:'flex-end'},backdrop:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(33,19,30,0.46)'},
  sheet:{backgroundColor:colors.surface,borderTopLeftRadius:9,borderTopRightRadius:9,overflow:'hidden'},full:{position:'absolute',top:0,left:0,right:0,bottom:0,zIndex:70,elevation:18,backgroundColor:colors.surface},grow:{flex:1,minWidth:0,minHeight:0},
  childScreen:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:colors.surface,zIndex:2},
  header:{height:100,paddingHorizontal:18,paddingBottom:12,flexDirection:'row',alignItems:'flex-end',backgroundColor:colors.surface},headerBack:{width:38,height:38,marginRight:8,flexShrink:0,alignItems:'center',justifyContent:'center'},headerAction:{width:32,height:38,flexShrink:0,alignItems:'center',justifyContent:'center'},headerTitle:{fontSize:17,lineHeight:23,fontWeight:'600',color:colors.ink,height:38,textAlignVertical:'center',paddingTop:7},headerTabs:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8},headerInactive:{fontSize:11,lineHeight:16,fontWeight:'400',color:colors.muted,paddingTop:10.5},headerRule:{height:38,paddingHorizontal:5,alignItems:'center',justifyContent:'center'},centerHeader:{height:48,alignItems:'center',justifyContent:'center'},close:{position:'absolute',right:8,top:4},icon:{width:40,height:40,alignItems:'center',justifyContent:'center'},dots:{width:49,height:42,borderRadius:22,backgroundColor:colors.soft,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,flexShrink:0,marginLeft:3},
  copy:{fontSize:13,lineHeight:19,color:colors.ink},small:{fontSize:11,lineHeight:16,color:colors.muted},medium:{fontSize:13,lineHeight:19,fontWeight:'500',color:colors.ink},heading:{fontSize:17,lineHeight:23,fontWeight:'600',color:colors.ink},accent:{color:colors.accent,fontWeight:'500'},white:{color:'#fff',fontSize:13,fontWeight:'500',textAlign:'center'},whiteSmall:{color:'#fff',fontSize:11,fontWeight:'500'},
  textButton:{minHeight:34,minWidth:46,paddingHorizontal:9,alignItems:'center',justifyContent:'center',borderRadius:5,backgroundColor:colors.soft},tinted:{backgroundColor:colors.blush},primary:{backgroundColor:colors.accent},neutral:{backgroundColor:colors.soft},buttons:{flexDirection:'row',gap:6,paddingHorizontal:10,paddingTop:8,paddingBottom:8,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line,backgroundColor:colors.surface},
  cta:{flex:1,minHeight:42,borderRadius:6,paddingHorizontal:6,alignItems:'center',justifyContent:'center'},filterBody:{flex:1,flexDirection:'row',minHeight:0},rail:{width:84,flexGrow:0,backgroundColor:colors.soft},railItem:{minHeight:46,paddingHorizontal:9,justifyContent:'center'},railActive:{backgroundColor:colors.surface},facet:{marginBottom:18,gap:10},choices:{flexDirection:'row',flexWrap:'wrap',gap:6},choice:{minHeight:36,borderRadius:5,paddingHorizontal:9,paddingVertical:7,justifyContent:'center',backgroundColor:colors.soft,borderWidth:StyleSheet.hairlineWidth,borderColor:'transparent'},choiceSelected:{backgroundColor:colors.blush,borderColor:colors.accent},
  customQuestionRow:{flexDirection:'row',alignItems:'center',gap:6,marginTop:8},customQuestion:{flex:1,minWidth:0,minHeight:32,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,borderRadius:5,backgroundColor:colors.soft},contactShop:{minHeight:32,paddingHorizontal:8,alignItems:'center',justifyContent:'center',borderRadius:5,backgroundColor:colors.soft},
  listRow:{minHeight:46,flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},notice:{padding:16,color:colors.muted,fontSize:12,lineHeight:18},productStrip:{flexDirection:'row',alignItems:'center',gap:8,padding:12,borderBottomWidth:6,borderColor:colors.soft},productImage:{width:42,height:42,borderRadius:4},
  questionRow:{paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},questionLine:{flexDirection:'row',alignItems:'center',gap:8},questionIcon:{width:21,height:21,borderRadius:11,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'},dividerLine:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:18},line:{height:StyleSheet.hairlineWidth,backgroundColor:colors.line,flex:1},input:{borderRadius:5,backgroundColor:colors.soft,padding:10,color:colors.ink,fontSize:13,minHeight:40},tabScroller:{flexGrow:0,flexShrink:0},tabRow:{flexGrow:1,flexDirection:'row',paddingHorizontal:6,minHeight:44},tab:{flexGrow:1,flexShrink:0,alignItems:'center',justifyContent:'center',paddingHorizontal:8},empty:{alignItems:'center',paddingTop:110,gap:12},emptyArt:{width:83,height:65,borderRadius:42,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},spark:{position:'absolute',left:5,top:4},center:{justifyContent:'center',alignItems:'center'},trustCard:{width:'80%',maxWidth:360,backgroundColor:colors.surface,borderRadius:6,padding:15,gap:3},trustHeading:{backgroundColor:colors.cream,margin:-15,marginBottom:15,padding:20,gap:5},trustClose:{marginTop:16,width:38,height:38,borderRadius:19,backgroundColor:'rgba(255,255,255,0.24)',alignItems:'center',justifyContent:'center'},shortcut:{minWidth:54,alignItems:'center',gap:5},shortcutIcon:{width:46,height:46,borderRadius:23,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'}
});
