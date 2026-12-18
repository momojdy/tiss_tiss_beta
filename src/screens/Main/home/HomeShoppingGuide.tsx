import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Share,Text,TextInput,View} from 'react-native';
import {Image} from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import {Feather} from '@expo/vector-icons';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {fetchPublishedWantissContent} from '../../../lib/wantissCms';
import {GUIDE_DEFAULTS,mergeGuideCopy,SHOPPING_GUIDE_KEY,guideCmsLocale,guideShareText,type GuideCopy,type GuideLocale} from '../../../lib/shoppingGuideContent';
import {readGuideFriends,shareGuideWithFriend,submitShoppingFeedback,type GuideFriend} from '../../../lib/shoppingGuideActions';
import {generalMoney,generalOperationId,type GeneralProduct} from '../../../lib/generalCommerce';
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
const palette=(dark:boolean)=>({canvas:dark?MAIN_DARK.background:'#fff',card:dark?MAIN_DARK.surface:'#FFF9FC',ink:dark?MAIN_DARK.ink:'#281A22',muted:dark?MAIN_DARK.muted:'#746873',accent:dark?MAIN_DARK.accent:MAGENTA,soft:dark?MAIN_DARK.raised:'#F5EEF5'});
type Palette=ReturnType<typeof palette>;
const bodyStyle={fontFamily:F_INTER,fontSize:12,lineHeight:19} as const;
function MiniProduct({product,marketId,onPress,c,copy}:{product:GeneralProduct;marketId:string;onPress:()=>void;c:Palette;copy:GuideCopy}){
 const cover=useGeneralCover(marketId,product.id)?.url;
 if(!cover)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel={copy.viewProduct+' '+product.title} onPress={onPress} style={{flex:1,minWidth:0,maxWidth:'33%'}}>
  <Image source={{uri:cover}} contentFit="cover" style={{width:'100%',aspectRatio:1,borderRadius:9,backgroundColor:c.soft}}/>
  <Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,color:c.ink,marginTop:4}}>{product.title}</Text>
  <Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'600',color:c.accent}}>{generalMoney(product.price_minor,product.currency)}</Text>
 </Pressable>;
}
export function ShoppingGuide({copy,query,dark,marketId,products,onProduct,onSearch,related,expanded,onToggle,onClose,onShare,onFeedback}:{copy:GuideCopy;query:string;dark:boolean;marketId?:string;products:GeneralProduct[];onProduct?:(p:GeneralProduct)=>void;onSearch?:(q:string)=>void;related:string[];expanded:boolean;onToggle:()=>void;onClose:()=>void;onShare:()=>void;onFeedback:(helpful?:boolean)=>void}){
 const c=palette(dark);
 const visible=products.filter(p=>p.skus.some(s=>s.available));
 const groups=[visible.slice(0,3),visible.slice(3,6)];
 const action=(label:string,icon:React.ComponentProps<typeof Feather>['name'],press:()=>void)=><Pressable accessibilityRole="button" onPress={press} style={{flexDirection:'row',gap:5,alignItems:'center',paddingVertical:8,paddingHorizontal:7}}><Feather name={icon} color={c.accent} size={15}/><Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.ink}}>{label}</Text></Pressable>;
 return <View testID="wantiss-shopping-guide" style={{backgroundColor:c.card,borderRadius:15,padding:12,marginBottom:12,gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <View style={{backgroundColor:c.soft,borderRadius:10,padding:8}}><Feather name="book-open" size={18} color={c.accent}/></View>
   <View style={{flex:1}}><Text style={{fontFamily:F_INTER,fontSize:15,fontWeight:'700',color:c.ink}}>{copy.title}</Text><Text numberOfLines={1} style={{fontSize:11.5,color:c.muted}}>{query}</Text></View>
   <Pressable accessibilityRole="button" accessibilityLabel={expanded?copy.collapse:copy.expand} onPress={onToggle} hitSlop={8}><Feather name={expanded?'chevron-up':'chevron-down'} size={20} color={c.muted}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} hitSlop={8}><Feather name="x" size={19} color={c.muted}/></Pressable>
  </View>
  {expanded?<><Text style={[bodyStyle,{color:c.ink}]}>{copy.intro}</Text>
   {([[copy.findTitle,copy.findBody,'search'],[copy.chooseTitle,copy.chooseBody,'check-circle'],[copy.orderTitle,copy.orderBody,'shopping-bag']] as const).map(([title,body,icon],index)=><View key={icon} style={{gap:7}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Feather name={icon} color={c.accent} size={15}/><Text style={{fontSize:12.5,fontWeight:'700',color:c.ink,flex:1}}>{title}</Text></View>
    <Text style={[bodyStyle,{color:c.ink}]}>{body}</Text>
    {index<2&&marketId&&onProduct&&groups[index].length>0?<View style={{flexDirection:'row',gap:6}}>{groups[index].map(product=><MiniProduct key={product.id} product={product} marketId={marketId} c={c} copy={copy} onPress={()=>onProduct(product)}/>)}</View>:null}
   </View>)}
   <View style={{backgroundColor:c.soft,borderRadius:9,padding:11,gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Feather name="shield" size={15} color={c.accent}/><Text style={{fontSize:12.5,fontWeight:'700',color:c.ink,flex:1}}>{copy.tipTitle}</Text></View><Text style={[bodyStyle,{color:c.ink}]}>{copy.tipBody}</Text></View>
   <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>{action(copy.share,'share-2',onShare)}{action(copy.helpful,'thumbs-up',()=>onFeedback(true))}{action(copy.notHelpful,'thumbs-down',()=>onFeedback(false))}</View>
   {related.length&&onSearch?<View style={{gap:7}}><Text style={{fontWeight:'600',fontSize:13,color:c.ink}}>{copy.more}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{related.map(term=><Pressable key={term} onPress={()=>onSearch(term)} style={{backgroundColor:c.soft,borderRadius:8,padding:8}}><Text numberOfLines={1} style={{fontSize:11.5,color:c.accent}}>{term}</Text></Pressable>)}</View></View>:null}
   <Pressable accessibilityRole="button" onPress={onToggle} style={{alignSelf:'center',padding:6,flexDirection:'row',alignItems:'center',gap:4}}><Text style={{fontSize:11.5,color:c.muted}}>{copy.collapse}</Text><Feather name="chevron-up" color={c.muted} size={14}/></Pressable>
  </>:<Pressable accessibilityRole="button" onPress={onToggle}><Text style={{fontSize:12,color:c.accent}}>{copy.expand}</Text></Pressable>}
 </View>;
}

export function GuideFeedback({copy,dark,owner,helpful,onBack}:{copy:GuideCopy;dark:boolean;owner?:string;helpful?:boolean;onBack:()=>void}){
 const c=palette(dark),[rating,setRating]=useState(0),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState(false);
 const id=useRef(generalOperationId()),lock=useRef(false),submitted=useRef(false);
 const submit=async()=>{if(!owner||!rating||lock.current)return;lock.current=true;submitted.current=true;setBusy(true);setError(false);
  try{await submitShoppingFeedback(owner,id.current,rating,helpful,comment);setDone(true);}catch{setError(true);}finally{lock.current=false;setBusy(false);}
 };
 return <View style={{flex:1,backgroundColor:c.canvas,padding:14,gap:15}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={copy.back} onPress={onBack}><Feather name="arrow-left" size={23} color={c.accent}/></Pressable><Text style={{fontSize:17,fontWeight:'600',color:c.ink,flex:1}}>{copy.surveyTitle}</Text></View>
  {done?<View style={{flex:1,alignItems:'center',justifyContent:'center',gap:12}}><Feather name="check-circle" size={42} color={c.accent}/><Text style={{fontSize:14,color:c.ink,textAlign:'center'}}>{copy.thanks}</Text><Pressable onPress={onBack}><Text style={{color:c.accent}}>{copy.back}</Text></Pressable></View>:<>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:20,paddingTop:9}}>
   <Text style={[bodyStyle,{color:c.muted}]}>{copy.surveyIntro}</Text>
   <Text style={{fontSize:15,fontWeight:'600',color:c.ink}}><Text style={{color:c.accent}}>* </Text>{copy.question}</Text>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}>{[1,2,3,4,5].map(value=><Pressable key={value} accessibilityRole="button" accessibilityLabel={String(value)+' / 5'} accessibilityState={{selected:rating===value}} disabled={busy||submitted.current} onPress={()=>setRating(value)} style={{padding:7}}><Feather name="star" size={30} color={value<=rating?c.accent:c.muted} style={{opacity:value<=rating?1:0.55}}/></Pressable>)}</View>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:c.muted,fontSize:11.5}}>{copy.low}</Text><Text style={{color:c.muted,fontSize:11.5}}>{copy.high}</Text></View>
   <TextInput editable={!busy&&!submitted.current} multiline maxLength={1000} value={comment} onChangeText={setComment} placeholder={copy.comment} placeholderTextColor={c.muted} style={{minHeight:95,textAlignVertical:'top',backgroundColor:c.soft,color:c.ink,fontSize:13,borderRadius:10,padding:12}}/>
   {error?<Text accessibilityLiveRegion="polite" style={{color:c.accent,fontSize:12}}>{copy.failed}</Text>:null}
  </ScrollView>
  <Pressable accessibilityRole="button" disabled={!rating||busy||!owner} onPress={()=>void submit()} style={{padding:14,borderRadius:11,backgroundColor:c.accent,opacity:!rating||busy||!owner?0.45:1,alignItems:'center'}}>{busy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontWeight:'600',fontSize:14}}>{copy.submit}</Text>}</Pressable>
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
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={copy.back} onPress={onBack} disabled={busy}><Feather name="arrow-left" size={23} color={c.accent}/></Pressable><Text style={{flex:1,fontSize:16,fontWeight:'600',color:c.ink}}>{copy.share}</Text></View>
  <View style={{flexDirection:'row',gap:22,paddingVertical:12}}>{([[copy.share,'share-2',share],[copy.copy,'copy',copyText]] as const).map(([label,icon,action])=><Pressable key={icon} accessibilityRole="button" onPress={action} style={{alignItems:'center',gap:7}}><View style={{padding:15,borderRadius:26,backgroundColor:c.soft}}><Feather name={icon} size={23} color={c.accent}/></View><Text style={{fontSize:11.5,color:c.muted}}>{label}</Text></Pressable>)}</View>
  {owner?<><Text style={{fontSize:14,fontWeight:'600',color:c.ink}}>{copy.friends}</Text><TextInput value={search} onChangeText={setSearch} placeholder={copy.searchFriends} placeholderTextColor={c.muted} style={{backgroundColor:c.soft,borderRadius:10,padding:10,color:c.ink,fontSize:13}}/>
  <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled">{loading?<ActivityIndicator color={c.accent}/>:!friends.length&&!error?<Text style={{color:c.muted,fontSize:12}}>{copy.noFriends}</Text>:null}
   {friends.filter(friend=>friend.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(friend=>{const active=selected.includes(friend.id),delivered=sent.includes(friend.id);return <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityState={{checked:active||delivered,disabled:busy||delivered}} disabled={busy||delivered} onPress={()=>setSelected(previous=>active?previous.filter(id=>id!==friend.id):[...previous,friend.id])} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10}}><Feather name={active||delivered?'check-circle':'circle'} color={active||delivered?c.accent:c.muted} size={21}/>{friend.avatar?<Image source={{uri:friend.avatar}} style={{width:42,height:42,borderRadius:21}}/>:<View style={{width:42,height:42,borderRadius:21,backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}><Feather name="user" size={20} color={c.muted}/></View>}<Text numberOfLines={1} style={{fontSize:14,flex:1,color:c.ink}}>{friend.name}</Text>{delivered?<Text style={{color:c.accent,fontSize:11.5}}>{copy.sent}</Text>:null}</Pressable>;})}
   {error?<Pressable onPress={()=>setAttempt(value=>value+1)}><Text style={{color:c.accent,fontSize:12}}>{copy.failed} {copy.retry}</Text></Pressable>:null}</ScrollView>
   <Pressable accessibilityRole="button" disabled={!selected.length||busy} onPress={()=>void send()} style={{padding:14,borderRadius:11,alignItems:'center',backgroundColor:c.accent,opacity:!selected.length||busy?0.45:1}}>{busy?<ActivityIndicator color="#fff"/>:<Text style={{color:'#fff',fontWeight:'600'}}>{copy.send}{selected.length?' ('+selected.length+')':''}</Text>}</Pressable></>:null}
 </View>;
}
