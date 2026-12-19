import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Share,Text,TextInput,View} from 'react-native';
import {Image} from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import {Feather} from '@expo/vector-icons';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {fetchPublishedWantissContent} from '../../../lib/wantissCms';
import {GUIDE_DEFAULTS,mergeGuideCopy,SHOPPING_GUIDE_KEY,guideCmsLocale,guideShareText,guideAdvice,type GuideCopy,type GuideLocale} from '../../../lib/shoppingGuideContent';
import {readGuideFriends,shareGuideWithFriend,submitShoppingFeedback,submitSearchSupport,type GuideFriend} from '../../../lib/shoppingGuideActions';
import {SEARCH_REASONS,searchRecommendationCopy,searchPersonalization,submitSearchRecommendationFeedback,type SearchFeedbackReason} from '../../../lib/searchRecommendation';
import {generalOperationId,type GeneralProduct} from '../../../lib/generalCommerce';
import {useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA,F_INTER} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

export function useShoppingGuideCopy(){
 const {locale}=useWantissLanguage();
 const [published,setPublished]=useState<{locale:GuideLocale;copy:GuideCopy}>();
 useEffect(()=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);
  fetchPublishedWantissContent(guideCmsLocale(locale),controller.signal).then(result=>{
   if(controller.signal.aborted)return;
   const row=result.content.find(item=>item.content_key===SHOPPING_GUIDE_KEY&&item.locale===guideCmsLocale(locale));
   setPublished({locale,copy:mergeGuideCopy(locale,row?.payload)});
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);controller.abort();};
 },[locale]);
 return published?.locale===locale?published.copy:GUIDE_DEFAULTS[locale];
}
const palette=(dark:boolean)=>({canvas:dark?MAIN_DARK.background:'#fff',card:dark?MAIN_DARK.surface:'#fff',ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#746E78',accent:dark?MAIN_DARK.accent:MAGENTA,soft:dark?MAIN_DARK.raised:'#F5F1F5',line:dark?MAIN_DARK.line:'#EDE8ED',note:dark?MAIN_DARK.raised:'#FCF5F8'});
type Palette=ReturnType<typeof palette>;
const bodyStyle={fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:19} as const;
function MiniProduct({product,marketId,onPress,c,copy}:{product:GeneralProduct;marketId:string;onPress:()=>void;c:Palette;copy:GuideCopy}){
 const cover=useGeneralCover(marketId,product.id)?.url;
 if(!cover)return null;
 return <Pressable testID="shopping-guide-example" accessibilityRole="button" accessibilityLabel={copy.viewProduct+' '+product.title} onPress={onPress} style={{flex:1,minWidth:0,maxWidth:'33.33%'}}>
  <Image source={{uri:cover}} contentFit="cover" recyclingKey={product.id} style={{width:'100%',aspectRatio:1,borderRadius:6,backgroundColor:c.soft}}/>
 </Pressable>;
}
export function ShoppingGuide({copy,query,dark,marketId,products,onProduct,onSearch,related,expanded,hideFooter=false,onRefine,onToggle,onClose,onShare,onFeedback}:{copy:GuideCopy;query:string;dark:boolean;marketId?:string;products:GeneralProduct[];onProduct?:(p:GeneralProduct)=>void;onSearch?:(q:string)=>void;related:string[];expanded:boolean;hideFooter?:boolean;onRefine?:(q:string)=>void;onToggle:()=>void;onClose:()=>void;onShare:()=>void;onFeedback:(helpful?:boolean)=>void}){
 const c=palette(dark);
 const visible=products.filter((p,index)=>p.skus.some(s=>s.available)&&products.findIndex(row=>row.id===p.id)===index);
 const groups=[visible.slice(0,3),visible.slice(3,6)];
 const advice=guideAdvice(copy,query,visible.map(p=>p.category??''));
 const action=(label:string,icon:React.ComponentProps<typeof Feather>['name'],press:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={{flexDirection:'row',gap:5,alignItems:'center',minHeight:34,paddingHorizontal:8,borderWidth:.5,borderColor:c.line,borderRadius:7}}><Feather name={icon} color={c.muted} size={15}/><Text style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:c.ink}}>{label}</Text></Pressable>;
 const productLinks=(entries:GeneralProduct[])=>onProduct&&entries.length>0?<Text style={[bodyStyle,{color:c.muted}]}>{entries.map((product,i)=><React.Fragment key={product.id}>{i?' · ':''}<Text accessibilityRole="link" onPress={()=>onProduct(product)} style={{color:c.accent,fontWeight:'400'}}>{product.title}</Text></React.Fragment>)}</Text>:null;
 const photos=(entries:GeneralProduct[])=>marketId&&onProduct&&entries.length>0?<View style={{flexDirection:'row',gap:6}}>{entries.map(product=><MiniProduct key={product.id} product={product} marketId={marketId} c={c} copy={copy} onPress={()=>onProduct(product)}/>)}</View>:null;
 const footer=<View style={{flexDirection:'row',alignItems:'center',minHeight:34}}>
   <View style={{width:36}}/><Pressable testID="guide-expand-collapse" accessibilityRole="button" accessibilityLabel={expanded?copy.collapse:copy.expand} onPress={onToggle} style={{flex:1,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:4,minHeight:34}}><Text style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:c.muted}}>{expanded?copy.collapse:copy.expand}</Text><Feather name={expanded?'chevron-up':'chevron-down'} color={c.muted} size={14}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={{width:36,minHeight:34,alignItems:'center',justifyContent:'center'}}><Feather name="x" size={17} color={c.muted}/></Pressable>
  </View>;
 if(!expanded)return <View testID="wantiss-shopping-guide" accessibilityLabel={copy.title+" · "+query} style={{backgroundColor:c.card,borderRadius:9,paddingHorizontal:12,paddingTop:11,gap:6}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:5}}><Feather name="book-open" size={14} color={c.accent}/><Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.muted}}>{copy.title}</Text></View>
  <Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:c.ink}}>{advice[0][0]}</Text>
  <Text numberOfLines={3} style={[bodyStyle,{color:c.ink}]}>{advice[0][1]}</Text>
  {photos(groups[0])}
  {footer}
 </View>;
 return <View testID="wantiss-shopping-guide" accessibilityLabel={copy.title+" · "+query} style={{backgroundColor:c.card,borderRadius:9,paddingHorizontal:13,paddingTop:12,paddingBottom:8,gap:15}}>
  <View style={{gap:7}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Feather name="book-open" size={14} color={c.accent}/><Text style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:c.muted}}>{copy.title}</Text></View>
  </View>
  {([[advice[0][0],advice[0][1],'search'],[advice[1][0],advice[1][1],'check-circle'],[copy.orderTitle,copy.orderBody,'shopping-bag']] as const).map(([title,body,icon],index)=><View key={icon} style={{gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Feather name={icon} color={c.accent} size={15}/><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:19,color:c.ink,flex:1}}>{title}</Text></View>
    <View style={{paddingLeft:10,marginLeft:7,gap:8}}>
     <Text style={[bodyStyle,{color:c.ink}]}>{body}</Text>
     {index<2?productLinks(groups[index]):null}
     {index<2?photos(groups[index]):null}
    </View>
   </View>)}
  <View style={{backgroundColor:c.note,borderRadius:7,padding:12,gap:6}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Feather name="shield" size={16} color={c.accent}/><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:c.ink,flex:1}}>{copy.tipTitle}</Text></View>
   <Text style={[bodyStyle,{color:c.ink}]}>{copy.tipBody}</Text>
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,justifyContent:'space-between'}}>{action(copy.share,'share-2',onShare)}{action(copy.helpful,'thumbs-up',()=>onFeedback(true))}{action(copy.notHelpful,'thumbs-down',()=>onFeedback(false))}</View>
  {related.length>0&&(onSearch||onRefine)?<View style={{gap:8}}><Text style={{fontFamily:F_INTER,fontWeight:'400',fontSize:12,color:c.ink}}>{copy.more}</Text><View style={{alignItems:'flex-start',gap:6}}>{related.slice(0,5).map(label=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={()=>onSearch?onSearch(label):onRefine?.(label)} style={{backgroundColor:c.soft,borderRadius:6,paddingVertical:8,paddingHorizontal:10,maxWidth:'100%'}}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:c.ink}}>{label}</Text></Pressable>)}</View></View>:null}
  {!hideFooter?footer:null}
 </View>;
}

export function GuideFeedback({copy,dark,owner,helpful,marketId,sessionId,onPersonalizationChange,onBack}:{copy:GuideCopy;dark:boolean;owner?:string;helpful?:boolean;marketId?:string;sessionId?:string;onPersonalizationChange?:()=>void;onBack:()=>void}){
 const c=palette(dark),[rating,setRating]=useState(0),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState(false);
 const id=useRef(generalOperationId()),lock=useRef(false),submitted=useRef(false);
 const {locale}=useWantissLanguage(),labels=searchRecommendationCopy(locale);
 const [reason,setReason]=useState<SearchFeedbackReason>(),[enabled,setEnabled]=useState<boolean>(),[privacyBusy,setPrivacyBusy]=useState(false),[privacyError,setPrivacyError]=useState(false),[already,setAlready]=useState(false);
 const scoped=!!marketId&&!!sessionId&&enabled!==false;
 useEffect(()=>{if(!marketId||!owner)return;let live=true;searchPersonalization(marketId).then(value=>{if(live)setEnabled(value);}).catch(()=>{if(live)setPrivacyError(true);});return()=>{live=false;};},[marketId,owner]);
 const changePrivacy=async(action:'enable'|'disable'|'reset')=>{if(!marketId||privacyBusy||busy||submitted.current)return;setPrivacyBusy(true);setPrivacyError(false);
  try{setEnabled(await searchPersonalization(marketId,action));onPersonalizationChange?.();}catch{setPrivacyError(true);}finally{setPrivacyBusy(false);}
 };
 const canSubmit=!!owner&&!!rating&&(!scoped||!!reason)&&!busy&&!privacyBusy&&!done;

 const submit=async()=>{if(!canSubmit||!owner||lock.current)return;lock.current=true;submitted.current=true;setBusy(true);setError(false);
  try{
   if(scoped&&marketId&&sessionId&&reason)await submitSearchRecommendationFeedback(marketId,sessionId,id.current,rating,reason,helpful);
   if(!scoped||comment.trim()||helpful!==undefined)await submitShoppingFeedback(owner,id.current,rating,helpful,comment);
   setDone(true);
  }catch(error){if((error as {message?:string})?.message?.includes('SEARCH_ALREADY_RATED'))setAlready(true);else setError(true);}finally{lock.current=false;setBusy(false);}
 };
 return <View style={{flex:1,backgroundColor:c.canvas,padding:14,gap:15}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={copy.back} onPress={onBack}><Feather name="arrow-left" size={23} color={c.accent}/></Pressable><Text style={{fontSize:15,fontFamily:F_INTER,fontWeight:'400',color:c.ink,flex:1}}>{copy.surveyTitle}</Text></View>
  {done?<View style={{flex:1,alignItems:'center',justifyContent:'center',gap:12}}><Feather name="check-circle" size={42} color={c.accent}/><Text style={{fontSize:14,color:c.ink,textAlign:'center'}}>{copy.thanks}</Text><Pressable onPress={onBack}><Text style={{color:c.accent}}>{copy.back}</Text></Pressable></View>:<>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:20,paddingTop:9}}>
   <Text style={{fontSize:15,fontWeight:'400',color:c.ink}}><Text style={{color:c.accent}}>* </Text>{copy.question}</Text>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}>{[1,2,3,4,5].map(value=><Pressable key={value} accessibilityRole="button" accessibilityLabel={String(value)+' / 5'} accessibilityState={{selected:rating===value}} disabled={busy||submitted.current} onPress={()=>setRating(value)} style={{padding:7}}><Feather name="star" size={30} color={value<=rating?c.accent:c.muted} style={{opacity:value<=rating?1:0.55}}/></Pressable>)}</View>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:c.muted,fontSize:11.5}}>{copy.low}</Text><Text style={{color:c.muted,fontSize:11.5}}>{copy.high}</Text></View>
   {scoped?<View style={{gap:9}}><Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:c.ink}}>{labels.reason}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{SEARCH_REASONS.map(value=><Pressable accessibilityRole="radio" accessibilityState={{selected:reason===value}} key={value} disabled={busy||submitted.current} onPress={()=>setReason(value)} style={{borderWidth:.5,borderColor:reason===value?c.accent:c.line,backgroundColor:c.soft,borderRadius:7,paddingHorizontal:9,paddingVertical:7}}><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:reason===value?c.accent:c.ink}}>{labels[value]}</Text></Pressable>)}</View></View>:null}
   <TextInput editable={!busy&&!submitted.current} multiline maxLength={1000} value={comment} onChangeText={setComment} placeholder={copy.comment} placeholderTextColor={c.muted} style={{minHeight:95,textAlignVertical:'top',backgroundColor:c.soft,color:c.ink,fontSize:13,borderRadius:10,padding:12}}/>
   {marketId?<View style={{gap:10,borderTopWidth:.3,borderTopColor:c.line,paddingTop:13}}><Pressable accessibilityRole="switch" accessibilityLabel={labels.personalization} accessibilityState={{checked:enabled===true,disabled:privacyBusy||enabled===undefined||submitted.current}} disabled={privacyBusy||enabled===undefined||submitted.current} onPress={()=>void changePrivacy(enabled?'disable':'enable')} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:c.ink}}>{labels.personalization}</Text><View style={{width:34,height:20,borderRadius:10,backgroundColor:enabled?c.accent:c.line,padding:2,alignItems:enabled?'flex-end':'flex-start'}}><View style={{height:16,width:16,borderRadius:8,backgroundColor:'#fff'}}/></View></Pressable>
    <Pressable accessibilityRole="button" disabled={privacyBusy||enabled===undefined||submitted.current} onPress={()=>Alert.alert(labels.resetConfirm,undefined,[{text:labels.cancel,style:'cancel'},{text:labels.reset,onPress:()=>void changePrivacy('reset')}])}><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:c.accent}}>{labels.reset}</Text></Pressable>
    {privacyError?<Pressable onPress={()=>{setPrivacyError(false);void searchPersonalization(marketId).then(setEnabled).catch(()=>setPrivacyError(true));}}><Text style={{fontSize:12,color:c.accent}}>{copy.retry}</Text></Pressable>:null}</View>:null}
   {already?<Text style={{fontFamily:F_INTER,fontSize:12,color:c.muted}}>{labels.already}</Text>:null}
   {error?<Text accessibilityLiveRegion="polite" style={{color:c.accent,fontSize:12}}>{copy.failed}</Text>:null}
  </ScrollView>
  <Pressable accessibilityRole="button" disabled={!canSubmit||already} onPress={()=>void submit()} style={{padding:14,borderRadius:11,backgroundColor:c.accent,opacity:!canSubmit||already?0.45:1,alignItems:'center'}}>{busy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontWeight:'400',fontSize:14}}>{copy.submit}</Text>}</Pressable>
  </>}
 </View>;
}

export function GuideShare({copy,query,dark,owner,onBack}:{copy:GuideCopy;query:string;dark:boolean;owner?:string;onBack:()=>void}){
 const c=palette(dark),[friends,setFriends]=useState<GuideFriend[]>([]),[search,setSearch]=useState(''),[selected,setSelected]=useState<string[]>([]),[sent,setSent]=useState<string[]>([]),[loading,setLoading]=useState(!!owner),[busy,setBusy]=useState(false),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const lock=useRef(false),messageIds=useRef(new Map<string,string>()),message=guideShareText(copy,query);
 useEffect(()=>{if(!owner)return;let live=true;setLoading(true);setError(false);readGuideFriends(owner).then(rows=>{if(live)setFriends(rows);}).catch(()=>{if(live)setError(true);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[owner,attempt]);
 const share=()=>void Share.share({message}).catch(()=>Alert.alert(copy.failed));
 const copyText=()=>void Clipboard.setStringAsync(message).then(ok=>{if(ok)Alert.alert(copy.copied);else Alert.alert(copy.failed);}).catch(()=>Alert.alert(copy.failed));
 const send=async()=>{if(!owner||lock.current)return;lock.current=true;setBusy(true);setError(false);for(const id of selected.filter(id=>!sent.includes(id))){const friend=friends.find(row=>row.id===id);if(!friend)continue;try{const messageId=messageIds.current.get(id)??generalOperationId();messageIds.current.set(id,messageId);await shareGuideWithFriend(owner,friend,message,messageId);setSent(previous=>[...previous,id]);setSelected(previous=>previous.filter(value=>value!==id));}catch{setError(true);}}setBusy(false);lock.current=false;};
 return <View style={{flex:1,backgroundColor:c.canvas,padding:14,gap:13}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={copy.back} onPress={onBack} disabled={busy}><Feather name="arrow-left" size={23} color={c.accent}/></Pressable><Text style={{flex:1,fontSize:14,fontFamily:F_INTER,fontWeight:'400',color:c.ink}}>{copy.share}</Text></View>
  <View style={{flexDirection:'row',gap:22,paddingVertical:12}}>{([[copy.share,'share-2',share],[copy.copy,'copy',copyText]] as const).map(([label,icon,action])=><Pressable key={icon} accessibilityRole="button" onPress={action} style={{alignItems:'center',gap:7}}><View style={{padding:15,borderRadius:26,backgroundColor:c.soft}}><Feather name={icon} size={23} color={c.accent}/></View><Text style={{fontSize:11.5,color:c.muted}}>{label}</Text></Pressable>)}</View>
  {owner?<><Text style={{fontSize:14,fontWeight:'400',color:c.ink}}>{copy.friends}</Text><TextInput value={search} onChangeText={setSearch} placeholder={copy.searchFriends} placeholderTextColor={c.muted} style={{backgroundColor:c.soft,borderRadius:10,padding:10,color:c.ink,fontSize:13}}/>
  <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled">{loading?<ActivityIndicator color={c.accent}/>:!friends.length&&!error?<Text style={{color:c.muted,fontSize:12}}>{copy.noFriends}</Text>:null}
   {friends.filter(friend=>friend.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(friend=>{const active=selected.includes(friend.id),delivered=sent.includes(friend.id);return <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityState={{checked:active||delivered,disabled:busy||delivered}} disabled={busy||delivered} onPress={()=>setSelected(previous=>active?previous.filter(id=>id!==friend.id):[...previous,friend.id])} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10}}><Feather name={active||delivered?'check-circle':'circle'} color={active||delivered?c.accent:c.muted} size={21}/>{friend.avatar?<Image source={{uri:friend.avatar}} style={{width:42,height:42,borderRadius:21}}/>:<View style={{width:42,height:42,borderRadius:21,backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}><Feather name="user" size={20} color={c.muted}/></View>}<Text numberOfLines={1} style={{fontSize:14,flex:1,color:c.ink}}>{friend.name}</Text>{delivered?<Text style={{color:c.accent,fontSize:11.5}}>{copy.sent}</Text>:null}</Pressable>;})}
   {error?<Pressable onPress={()=>setAttempt(value=>value+1)}><Text style={{color:c.accent,fontSize:12}}>{copy.failed} {copy.retry}</Text></Pressable>:null}</ScrollView>
   <Pressable accessibilityRole="button" disabled={!selected.length||busy} onPress={()=>void send()} style={{padding:14,borderRadius:11,alignItems:'center',backgroundColor:c.accent,opacity:!selected.length||busy?0.45:1}}>{busy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontWeight:'400'}}>{copy.send}{selected.length?' ('+selected.length+')':''}</Text>}</Pressable></>:null}
 </View>;
}

export function SearchSupportForm({copy,dark,owner,query,kind,title,onBack}:{copy:GuideCopy;dark:boolean;owner:string;query:string;kind:'support'|'report';title:string;onBack:()=>void}){
 const c=palette(dark),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false),[done,setDone]=useState(false);
 const lock=useRef(false),attempt=useRef<string|undefined>(undefined),frozen=useRef(false);
 const submit=async()=>{if(lock.current||!comment.trim())return;lock.current=true;frozen.current=true;setBusy(true);setError(false);
  try{const id=attempt.current??generalOperationId();attempt.current=id;await submitSearchSupport(owner,id,kind,query,comment);setDone(true);}catch{setError(true);}finally{lock.current=false;setBusy(false);}
 };
 return <View style={{flex:1,backgroundColor:c.canvas,padding:14,gap:14}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={copy.back} disabled={busy} onPress={onBack}><Feather name="arrow-left" size={23} color={c.accent}/></Pressable><Text style={{fontFamily:F_INTER,fontSize:15,color:c.ink}}>{title}</Text></View>
  {done?<Text style={[bodyStyle,{color:c.ink}]}>{copy.thanks}</Text>:<><Text style={[bodyStyle,{color:c.muted}]}>{query}</Text><TextInput multiline maxLength={1000} editable={!busy&&!frozen.current} value={comment} onChangeText={setComment} placeholder={copy.supportComment} placeholderTextColor={c.muted} style={{minHeight:120,color:c.ink,backgroundColor:c.soft,padding:12,borderRadius:8,fontSize:12,textAlignVertical:'top'}}/>{error?<Text style={[bodyStyle,{color:c.accent}]}>{copy.failed}</Text>:null}<Pressable accessibilityRole="button" disabled={!comment.trim()||busy} onPress={()=>void submit()} style={{backgroundColor:c.accent,borderRadius:8,alignItems:'center',padding:12,opacity:!comment.trim()||busy?.5:1}}>{busy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontSize:12}}>{copy.submit}</Text>}</Pressable></>}
 </View>;
}
