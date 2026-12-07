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
import {reviewFacetGroups, matchesFacet, communitySuggestionGroups, searchCommunityQuestions, PERSONAL_REVIEW_TABS, PERSONAL_REVIEW_EMPTY, COMMUNITY_POLICY_SECTIONS, REVIEW_POLICY_SECTIONS, type ReviewFacets} from './previewReviewCommunityModel';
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
function Dots({onPress,unread=false}:{onPress:()=>void;unread?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={unread?'More options, one sample unread message':'More options'} testID="preview-community-overflow" onPress={onPress} style={s.dots}>{QUICK_MENU_DOT_SIZES.map(size=><View key={size} style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.ink}}/>)}{unread?<View pointerEvents="none" style={s.unread}><Text style={s.whiteSmall}>1</Text></View>:null}</Pressable>;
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
type Route='questions'|'personal'|'rules'|'detail'|'search';
export type CommunityMenuAction='Home'|'Messages'|'Cart'|'Orders'|'Account'|'History'|'Saved'|'Support'|'Feedback'|'Report'|'Product';
const MENU:ReadonlyArray<[CommunityMenuAction,string]>=[['Messages','message-circle'],['Home','home'],['Account','user'],['Cart','shopping-cart'],['Orders','clipboard'],['History','clock'],['Saved','heart'],['Support','headphones'],['Feedback','edit-3'],['Report','alert-triangle']];
// Same light SVG outline treatment as Wantiss product and chat navigation.
const COMMUNITY_MENU_PATHS:Record<string,string>={
 'message-circle':'M20 11.5a8 8 0 0 1-8 8H9l-5 2v-5a8 8 0 1 1 16-5zM8 11h.1M12 11h.1M16 11h.1',
 home:'M3 10l9-7 9 7v10h-6v-7H9v7H3z',
 user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 'shopping-cart':'M2 3h3l3 13h11l3-9H6M10 21h.1M19 21h.1',
 clipboard:'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 11h8M8 15h8',
 clock:'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
 heart:'M12 21 4.5 13.5C-1 7 6 1 12 8c6-7 13-1 7.5 5.5Z',
 headphones:'M3 13v-2a9 9 0 0 1 18 0v7c0 2-3 3-6 3M3 12h3v7H3zM18 12h3v6h-3z',
 'edit-3':'M12 20H4V4h10M9 15l9-9 3 3-9 9-4 1z',
 'alert-triangle':'M12 3 2 21h20zM12 9v5M12 17h.1',
 'shopping-bag':'M5 7h14l1 14H4zM9 9V6a3 3 0 0 1 6 0v3',
};
function CommunityMenuIcon({name,size=19,color=colors.ink}:{name:string;size?:number;color?:string}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth={1.25} fill="none" strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={COMMUNITY_MENU_PATHS[name]}/></Svg>;
}
type Question={id:string;question:string;answer:string;author?:'buyer'|'merchant'};
function sampleQuestions(product:PreviewProduct):Question[] {
  return [{id:'sample-1',...INITIAL_BUYER_QUESTION,author:'merchant',answer:'Sample shop reply: '+product.title+' is shown in the product photos. Please check the available options and the product details for the exact version you are choosing. Contact our shop if you would like more information about the item before ordering.'},{id:'sample-2',question:product.category==='Style'?'Is it true to size?':'How is the quality?',answer:product.category==='Style'?'The size I chose fits well.':'Yes, it matches the description.',author:'buyer'}];
}
/** 35–64s: full-screen Q&A stack, with its parent review scroll kept mounted by the host. */
export function PreviewBuyerCommunity({product,questions,onAsk,initialQuestion,onClose,registerBack,onAdd,onBuy,onNavigate,onContactShop,reducedMotion,activity,onActivityChange}:{product:PreviewProduct;questions:readonly string[];onAsk:(text:string)=>void;initialQuestion:string;onClose:()=>void;registerBack:(handler:(()=>boolean)|null)=>void;onAdd:()=>void;onBuy:()=>void;onNavigate:(action:CommunityMenuAction)=>boolean;onContactShop?:()=>void;reducedMotion:boolean;activity?:CommunityActivity;onActivityChange?:(value:CommunityActivity)=>void}) {
  const insets=useSafeAreaInsets();
  const {width}=useWindowDimensions();
  const entry=useRef(new Animated.Value(reducedMotion?0:1)).current;
  useEffect(()=>{if(reducedMotion){entry.setValue(0);return;}const motion=Animated.timing(entry,{toValue:0,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:true});motion.start();return()=>motion.stop();},[entry,reducedMotion]);
  const [route,setRoute]=useState<Route>('questions');
  const [rulesReturn,setRulesReturn]=useState<Route>('personal');
  const [ruleKind,setRuleKind]=useState<'community'|'review'>('community');
  const [reviewTab,setReviewTab]=useState<typeof PERSONAL_REVIEW_TABS[number]>('To review');
  const [expandedAnswers,setExpandedAnswers]=useState<string[]>([]);
  const childEntry=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(route==='questions'||reducedMotion){childEntry.setValue(0);return;}childEntry.setValue(1);const animation=Animated.timing(childEntry,{toValue:0,duration:230,easing:Easing.out(Easing.cubic),useNativeDriver:true});animation.start();return()=>animation.stop();},[route,childEntry,reducedMotion]);
  const [tab,setTab]=useState<Tab>('Awaiting answers');
  const [accountMode,setAccountMode]=useState<'reviews'|'questions'>('questions');
  const [trust,setTrust]=useState(!initialQuestion);
  const [menu,setMenu]=useState(false);
  const [menuInfo,setMenuInfo]=useState<CommunityMenuAction|null>(null);
  const [composer,setComposer]=useState(!!initialQuestion);
  const [message,setMessage]=useState(initialQuestion);
  const [query,setQuery]=useState('');
  const [submittedQuery,setSubmittedQuery]=useState('');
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
  const suggestionGroups=communitySuggestionGroups(product.category,previewSuggestedQuestions(product));
  const displayedSuggestions=suggestionGroups[suggestionIndex%suggestionGroups.length]??[];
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
    if(route==='search'){setRoute('questions');setQuery('');setSubmittedQuery('');return true;}
    onClose();return true;
  },[menuInfo,menu,trust,composer,route,rulesReturn,returnTo,onClose]);
  useEffect(()=>{registerBack(back);return()=>registerBack(null);},[back,registerBack]);
  const openRules=(origin:Route,kind:'community'|'review'='community')=>{setTrust(false);setRulesReturn(origin);setRuleKind(kind);setRoute('rules');};
  const openSearch=()=>{setQuery('');setSubmittedQuery('');setRoute('search');};
  const submitSearch=()=>{setSubmittedQuery(query.trim());Keyboard.dismiss();};
  const openComposer=(text='')=>{setMessage(text);setComposer(true);};
  const openDetail=(row:Question)=>{Keyboard.dismiss();setDetail(row);setReturnTo(route);setAnswerDraft('');setRoute('detail');};
  const post=()=>{const value=message.trim();if(!value)return;onAsk(value);setMessage('');setComposer(false);Keyboard.dismiss();};
  const searchResults=searchCommunityQuestions(rows,submittedQuery);
  const activityRows=tab==='Asked'?rows.filter(row=>row.id.startsWith('local-')):tab==='Followed'?rows.filter(row=>followed.includes(row.id)):tab==='Answered'?rows.filter(row=>!!answered[row.id]):[];
  const emptyLabel=tab==='Awaiting answers'?'No questions awaiting your answer':tab==='Asked'?'No questions asked yet':tab==='Followed'?'No followed questions yet':'No answered questions yet';
  const questionRow=(row:Question)=>{
    const expanded=expandedAnswers.includes(row.id);
    const expandable=row.answer.length>100;
    return <View key={row.id} style={s.questionRow}>
      <Pressable testID={'preview-community-question-'+row.id} accessibilityRole="button" onPress={()=>openDetail(row)} style={s.questionLine}><View style={s.questionIcon}><Text style={s.whiteSmall}>Q</Text></View><Text style={[s.medium,s.grow]}>{row.question}</Text></Pressable>
      <View style={[s.questionLine,{paddingTop:8,alignItems:'flex-start'}]}><CommunityMenuIcon name={row.author==='merchant'?'shopping-bag':'user'} size={15} color={iconColor}/><View style={s.grow}><Text style={s.small} numberOfLines={expanded?undefined:2}><Text style={row.author==='merchant'?s.accent:undefined}>{row.answer?(row.author==='merchant'?'Shop · ':'Sample buyer · '):''}</Text>{row.answer||'Awaiting a reply · Local preview'}</Text>{expandable?<Pressable testID={'preview-community-expand-'+row.id} accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpandedAnswers(current=>expanded?current.filter(id=>id!==row.id):[...current,row.id])} style={s.answerExpand}><Text style={s.small}>{expanded?'Collapse':'Expand'}</Text></Pressable>:null}</View></View>
    </View>;
  };
  const navigate=(action:CommunityMenuAction)=>{if(action==='Messages'){setMenuInfo(action);return;}if(onNavigate(action)){setMenu(false);}else setMenuInfo(action);};
  return <Animated.View style={[s.full,{transform:[{translateX:entry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-buyer-community" accessibilityViewIsModal>
    <View pointerEvents={route==='questions'?'auto':'none'} accessibilityElementsHidden={route!=='questions'} importantForAccessibility={route==='questions'?'auto':'no-hide-descendants'} style={s.grow}>
      <Header title="Ask buyers" onBack={back} right={<><IconButton name="search" label="Search questions" onPress={openSearch}/><IconButton name="user" label="My questions" testID="preview-community-personal" onPress={()=>{setAccountMode('questions');setRoute('personal');}}/><Dots onPress={()=>setMenu(true)}/></>}/>
      <View style={s.productStrip}>
        <View style={s.grow}><Pressable accessibilityRole="button" accessibilityLabel="About buyer questions" onPress={()=>setTrust(true)}><Text style={s.small}>Sample purchaser answers · <Feather name="info" size={12}/></Text></Pressable><Pressable testID="preview-community-direct-rules" accessibilityRole="button" onPress={()=>openRules('questions')}><Text style={[s.small,s.accent,{marginTop:3}]}>Help keep questions useful and honest</Text></Pressable></View>
        <Pressable testID="preview-community-open-product" accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={()=>onNavigate('Product')} style={s.productLink}><View style={{alignItems:'flex-end',maxWidth:100}}><Text numberOfLines={1} style={s.small}>{['Product details','Buyer protection','Sample returns'][stripIndex]}</Text><Text numberOfLines={1} style={[s.small,s.accent]}>{product.title}</Text></View><PreviewImage source={product.images[0]} style={s.productImage}/></Pressable>
      </View>
      <ScrollView style={s.grow} contentContainerStyle={{paddingHorizontal:16,paddingBottom:18}} keyboardShouldPersistTaps="handled">
        {rows.map(questionRow)}
        <View style={s.dividerLine}><View style={s.line}/><Text style={s.small}>Still have a question? Ask directly</Text><View style={s.line}/></View>
        <View style={s.listRow}><Text style={[s.medium,s.grow]}>Questions you may want to ask</Text><Pressable testID="preview-community-refresh-suggestions" accessibilityRole="button" onPress={()=>setSuggestionIndex(value=>(value+1)%suggestionGroups.length)} style={s.refresh}><Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5"/></Svg><Text style={s.small}>Refresh</Text></Pressable></View>
        {displayedSuggestions.map((value,index)=><View key={value} style={s.listRow}><Text style={[s.copy,s.grow]}>{value}</Text><TextButton testID={'preview-community-suggestion-'+index} label="Ask" onPress={()=>openComposer(value)}/></View>)}
        <View style={s.customQuestionRow}>
          <Pressable testID="preview-community-custom-question" accessibilityRole="button" onPress={()=>openComposer()} style={s.customQuestion}><Text numberOfLines={1} style={[s.small,s.grow]}>Ask your own question</Text><Text style={[s.small,s.accent]}>Ask</Text></Pressable>
          {onContactShop?<Pressable testID="preview-questions-contact-shop" accessibilityRole="button" onPress={onContactShop} style={s.contactShop}><Text numberOfLines={1} style={[s.small,s.accent]}>Contact shop</Text></Pressable>:null}
        </View>
        <Text style={[s.small,{marginTop:12}]}>Design preview · No real questions or answers</Text>
      </ScrollView>
      <View style={[s.buttons,{paddingBottom:Math.max(insets.bottom,8)}]}><Pressable testID="preview-community-ask" accessibilityRole="button" onPress={()=>openComposer()} style={[s.cta,s.tinted,{flex:1.2}]}><Text style={s.accent}>Ask</Text></Pressable><Pressable accessibilityRole="button" onPress={onAdd} style={[s.cta,{backgroundColor:colors.gold}]}><Text style={s.white}>Add to cart</Text></Pressable><Pressable accessibilityRole="button" onPress={onBuy} style={[s.cta,s.primary]}><Text style={s.white}>Buy now</Text></Pressable></View>
    </View>
    {(route==='personal'||(route==='rules'&&rulesReturn==='personal')||(route==='detail'&&returnTo==='personal'))?<Animated.View pointerEvents={route==='personal'?'auto':'none'} accessibilityElementsHidden={route!=='personal'} importantForAccessibility={route==='personal'?'auto':'no-hide-descendants'} style={[s.childScreen,route==='personal'&&{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-community-personal-screen"><Header onBack={back} titleContent={<View style={s.headerTabs}><Pressable accessibilityRole="tab" accessibilityState={{selected:accountMode==='reviews'}} onPress={()=>setAccountMode('reviews')}><Text style={[s.headerTitle,accountMode!=='reviews'&&s.headerInactive]}>Reviews</Text></Pressable><Pressable accessibilityRole="tab" accessibilityState={{selected:accountMode==='questions'}} onPress={()=>setAccountMode('questions')}><Text style={[s.headerTitle,accountMode!=='questions'&&s.headerInactive]}>Q&A</Text></Pressable></View>} right={<><Pressable accessibilityRole="button" testID="preview-community-rules" onPress={()=>openRules('personal',accountMode==='reviews'?'review':'community')} style={s.headerRule}><Text style={s.small}>Rules</Text></Pressable><Dots onPress={()=>setMenu(true)}/></>}/>
      {accountMode==='reviews'?<View testID="preview-personal-review-stats" accessible accessibilityLabel="Sample review statistics: 8 views, 0 likes, 0 comments" style={s.reviewStats}><View style={s.reviewAvatar}><Feather name="user" size={22} color={colors.muted}/></View>{[['8','Views'],['0','Likes'],['0','Comments']].map(([value,label])=><View key={label} style={s.reviewMetric}><Text style={s.medium}>{value}</Text><Text style={s.small}>{label}</Text></View>)}</View>:null}
      {accountMode==='questions'?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabScroller} contentContainerStyle={s.tabRow}>{TABS.map(value=><Pressable key={value} testID={'preview-community-tab-'+value} accessibilityRole="tab" accessibilityState={{selected:tab===value}} onPress={()=>setTab(value)} style={s.tab}><Text numberOfLines={1} style={tab===value?s.medium:s.small}>{value}</Text></Pressable>)}</ScrollView>:null}
      {accountMode==='reviews'?<View style={s.reviewTabs}>{PERSONAL_REVIEW_TABS.map(value=><Pressable key={value} testID={'preview-personal-review-tab-'+value} accessibilityRole="tab" accessibilityState={{selected:reviewTab===value}} onPress={()=>setReviewTab(value)} style={s.tab}><Text numberOfLines={1} style={reviewTab===value?s.medium:s.small}>{value}</Text></Pressable>)}</View>:null}
      <ScrollView style={s.grow} contentContainerStyle={{paddingHorizontal:16,paddingBottom:insets.bottom+12}}>{accountMode==='questions'&&activityRows.length?activityRows.map(questionRow):<View style={s.empty}><View style={s.emptyArt}><Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="#C5BBC9" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d={accountMode==='reviews'?'M6 2h9l4 4v16H6zM15 2v5h4M9 11h7M9 15h7M9 18h5':'M20 11a8 8 0 0 1-8 8H8l-4 2v-5a8 8 0 1 1 16-5Z'}/></Svg><View style={s.spark}><Feather name="star" size={15} color={colors.gold}/></View></View><Text style={s.small}>{accountMode==='reviews'?PERSONAL_REVIEW_EMPTY[reviewTab]:emptyLabel}</Text></View>}</ScrollView>
    </Animated.View>:null}
    {route==='rules'?<Animated.View style={[s.childScreen,{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID={ruleKind==='review'?'preview-review-rules-screen':'preview-community-rules-screen'}><Header title={ruleKind==='review'?'Review rules':'Community rules'} onBack={back} right={<Dots unread onPress={()=>setMenu(true)}/>}/><ScrollView contentContainerStyle={{padding:16,paddingBottom:insets.bottom+16}}><Text style={[s.small,{marginBottom:14}]}>Wantiss · Design preview policy</Text>{(ruleKind==='review'?REVIEW_POLICY_SECTIONS:COMMUNITY_POLICY_SECTIONS).map(([title,body],index)=><View key={title} style={{marginBottom:22}}><Text style={s.medium}>{index+1}. {title}</Text><Text style={[s.copy,{marginTop:6}]}>{body}</Text></View>)}</ScrollView></Animated.View>:null}
    {route==='search'||(route==='detail'&&returnTo==='search')?<Animated.View pointerEvents={route==='search'?'auto':'none'} accessibilityElementsHidden={route!=='search'} importantForAccessibility={route==='search'?'auto':'no-hide-descendants'} style={[s.childScreen,route==='search'&&{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]} testID="preview-community-search-screen"><View style={s.header}><IconButton name="chevron-left" label="Back" onPress={back}/><View style={s.searchField}><Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round"><Path d={HEADER_ICON_PATHS.search}/></Svg><TextInput testID="preview-community-search-input" accessibilityLabel="Search questions" placeholder="Search questions" autoFocus={route==='search'} value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={submitSearch} style={s.searchInput}/><Pressable testID="preview-community-search-submit" accessibilityRole="button" onPress={submitSearch} style={s.searchSubmit}><Text style={s.whiteSmall}>Search</Text></Pressable></View></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:insets.bottom+12}}>{submittedQuery?(searchResults.length?searchResults.map(questionRow):<View style={s.empty}><Text style={s.small}>No matching questions</Text><TextButton label="Ask buyers" onPress={()=>{setRoute('questions');openComposer(submittedQuery);}}/></View>):null}</ScrollView></Animated.View>:null}
    {route==='detail'&&detail?<Animated.View style={[s.childScreen,{transform:[{translateX:childEntry.interpolate({inputRange:[0,1],outputRange:[0,width]})}]}]}><Header title="Question" onBack={back} right={<Dots onPress={()=>setMenu(true)}/>}/><ScrollView contentContainerStyle={{padding:16}} keyboardShouldPersistTaps="handled"><Text style={s.heading}>{detail.question}</Text><TextButton label={followed.includes(detail.id)?'Following':'Follow question'} onPress={()=>setFollowed(value=>value.includes(detail.id)?value.filter(id=>id!==detail.id):[...value,detail.id])}/><Text style={s.medium}>{detail.author==='merchant'?'Shop answer':'Buyer answers'}</Text><Text style={s.copy}>{detail.answer||'No answers yet'}</Text>{answered[detail.id]?<Text style={s.copy}>Your sample answer · {answered[detail.id]}</Text>:null}<TextInput value={answerDraft} onChangeText={setAnswerDraft} placeholder="Write a sample answer" style={[s.input,{marginTop:16}]} maxLength={240}/><TextButton label="Post sample answer" accent onPress={()=>{if(answerDraft.trim()){setAnswered(value=>({...value,[detail.id]:answerDraft.trim()}));setAnswerDraft('');Keyboard.dismiss();}}}/></ScrollView></Animated.View>:null}
    {composer&&!trust?<KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.layer} accessibilityViewIsModal><Pressable style={s.backdrop} accessibilityRole="button" accessibilityLabel="Dismiss question composer" onPress={()=>setComposer(false)}/><View style={[s.sheet,{padding:14,paddingBottom:Math.max(insets.bottom,14)}]}><View style={s.listRow}><Text style={[s.heading,s.grow]}>Ask buyers</Text><IconButton name="x" label="Close composer" onPress={()=>setComposer(false)}/></View><TextInput testID="preview-question-message" accessibilityLabel="Your question" multiline value={message} onChangeText={setMessage} maxLength={240} placeholder="What would you like to know?" style={[s.input,{minHeight:88,textAlignVertical:'top'}]}/><Text style={s.small}>{message.length}/240 · Sample question only</Text><Pressable testID="preview-question-submit" accessibilityRole="button" disabled={!message.trim()} onPress={post} style={[s.cta,s.primary,{flex:0,marginTop:12,opacity:message.trim()?1:0.5}]}><Text style={s.white}>Post</Text></Pressable></View></KeyboardAvoidingView>:null}
    {trust?<View style={[s.layer,s.center]} accessibilityViewIsModal testID="preview-community-trust"><Pressable accessibilityRole="button" accessibilityLabel="Dismiss trust announcement" onPress={()=>setTrust(false)} style={s.backdrop}/><View style={s.trustCard}><View style={s.trustHeading}><Text style={[s.heading,s.accent,{fontSize:22,textAlign:'center'}]}>Ask buyers</Text><Text style={[s.medium,{textAlign:'center'}]}>Authentic conversations</Text></View>{[['Authentic','Real purchaser provenance is the intended design.'],['Careful','Community moderation is planned.'],['Objective','Independent feedback, not seller-controlled reviews.'],['Transparent','Customers can report misleading content.']].map(([title,body])=><View key={title} style={[s.questionLine,{marginBottom:12}]}><Feather name="check-circle" color={colors.green} size={17}/><Text style={[s.small,s.grow]}><Text style={s.medium}>{title} · </Text>{body}</Text></View>)}<Pressable accessibilityRole="button" onPress={()=>openRules('questions')} style={[s.cta,s.primary,{flex:0}]}><Text style={s.white}>View details</Text></Pressable></View><Pressable accessibilityRole="button" accessibilityLabel="Close trust announcement" onPress={()=>setTrust(false)} style={s.trustClose}><Feather name="x" size={23} color="#fff"/></Pressable></View>:null}
    {menu?<View style={s.layer} accessibilityViewIsModal testID="preview-community-menu"><Pressable style={s.backdrop} accessibilityRole="button" accessibilityLabel="Dismiss menu" onPress={()=>{setMenuInfo(null);setMenu(false);}}/><View style={[s.sheet,{padding:12,paddingBottom:Math.max(insets.bottom,12)}]}>{menuInfo?<><Text style={s.heading}>{menuInfo}</Text><Text style={s.notice}>This destination is represented for design only. No live account operation is connected.</Text>{menuInfo==='Messages'?<Pressable accessibilityRole="button" onPress={()=>{if(onNavigate('Messages')){setMenuInfo(null);setMenu(false);}}} style={[s.listRow,{paddingHorizontal:12}]}><Feather name="message-circle" size={18} color={colors.accent}/><Text style={[s.copy,s.grow]}>{product.sellerName} · Sample conversation</Text><Feather name="chevron-right" size={17} color={colors.muted}/></Pressable>:null}<TextButton label="Back to shortcuts" onPress={()=>setMenuInfo(null)}/></>:<>{[MENU.slice(0,5),MENU.slice(5,10)].map((items,index)=><View key={index} style={s.menuRow}>{items.map(([label,icon])=><Pressable key={label} testID={'preview-community-menu-'+label} accessibilityRole="button" onPress={()=>navigate(label)} style={s.shortcut}><View style={s.shortcutIcon}><CommunityMenuIcon name={icon}/>{label==='Messages'?<View style={s.unread}><Text style={s.whiteSmall}>1</Text></View>:null}</View><Text numberOfLines={2} style={[s.small,{textAlign:'center'}]}>{label}</Text></Pressable>)}</View>)}</>}<Pressable accessibilityRole="button" onPress={()=>{setMenuInfo(null);setMenu(false);}} style={[s.cta,s.neutral,{flex:0,marginTop:18}]}><Text style={s.copy}>Cancel</Text></Pressable></View></View>:null}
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
  answerExpand:{alignSelf:'flex-end',paddingVertical:3},productLink:{flexDirection:'row',alignItems:'center',gap:6},refresh:{minHeight:32,flexDirection:'row',alignItems:'center',gap:4},reviewStats:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:12,borderBottomWidth:4,borderColor:colors.soft},reviewAvatar:{width:38,height:38,borderRadius:19,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',marginRight:10},reviewMetric:{flex:1,alignItems:'center',gap:4,borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:colors.line},reviewTabs:{flexDirection:'row',minHeight:44,paddingHorizontal:6},searchField:{flex:1,minWidth:0,height:36,marginBottom:1,flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.soft,borderRadius:5,paddingHorizontal:7},searchInput:{flex:1,minWidth:0,fontSize:13,color:colors.ink,paddingVertical:0},searchSubmit:{paddingHorizontal:10,height:28,borderRadius:4,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'},menuRow:{flexDirection:'row',justifyContent:'space-between',marginVertical:8,gap:3},unread:{position:'absolute',right:-3,top:-3,borderRadius:9,minWidth:17,height:17,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'},
  customQuestionRow:{flexDirection:'row',alignItems:'center',gap:6,marginTop:8},customQuestion:{flex:1,minWidth:0,minHeight:32,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,borderRadius:5,backgroundColor:colors.soft},contactShop:{minHeight:32,paddingHorizontal:8,alignItems:'center',justifyContent:'center',borderRadius:5,backgroundColor:colors.soft},
  listRow:{minHeight:46,flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},notice:{padding:16,color:colors.muted,fontSize:12,lineHeight:18},productStrip:{flexDirection:'row',alignItems:'center',gap:8,padding:12,borderBottomWidth:6,borderColor:colors.soft},productImage:{width:42,height:42,borderRadius:4},
  questionRow:{paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},questionLine:{flexDirection:'row',alignItems:'center',gap:8},questionIcon:{width:21,height:21,borderRadius:11,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'},dividerLine:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:18},line:{height:StyleSheet.hairlineWidth,backgroundColor:colors.line,flex:1},input:{borderRadius:5,backgroundColor:colors.soft,padding:10,color:colors.ink,fontSize:13,minHeight:40},tabScroller:{flexGrow:0,flexShrink:0},tabRow:{flexGrow:1,flexDirection:'row',paddingHorizontal:6,minHeight:44},tab:{flexGrow:1,flexShrink:0,alignItems:'center',justifyContent:'center',paddingHorizontal:8},empty:{alignItems:'center',paddingTop:110,gap:12},emptyArt:{width:83,height:65,borderRadius:42,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},spark:{position:'absolute',left:5,top:4},center:{justifyContent:'center',alignItems:'center'},trustCard:{width:'80%',maxWidth:360,backgroundColor:colors.surface,borderRadius:6,padding:15,gap:3},trustHeading:{backgroundColor:colors.cream,margin:-15,marginBottom:15,padding:20,gap:5},trustClose:{marginTop:16,width:38,height:38,borderRadius:19,backgroundColor:'rgba(255,255,255,0.24)',alignItems:'center',justifyContent:'center'},shortcut:{flex:1,minWidth:0,alignItems:'center',gap:5},shortcutIcon:{width:46,height:46,borderRadius:23,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'}
});
