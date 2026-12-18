import React,{useEffect,useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {answerGeneralQuestion,askGeneralQuestion,generalOperationId,readGeneralCommunity,readGeneralReviewable,submitGeneralReview,type GeneralCommunity,type GeneralReviewable} from '../../../lib/generalCommerce';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors as palette} from './discovery/PreviewPrimitives';

export function GeneralCommunitySheet({marketId,productId,mode,onClose,onChanged}:{marketId:string;productId:string;mode:'reviews'|'questions';onClose:()=>void;onChanged:(data:GeneralCommunity)=>void}){
 const {colors}=useCommerceTheme({},palette),insets=useSafeAreaInsets();
 const [page,setPage]=useState<GeneralCommunity>(),[orders,setOrders]=useState<GeneralReviewable[]>([]),[offset,setOffset]=useState(0),[attempt,setAttempt]=useState(0);
 const [target,setTarget]=useState<GeneralReviewable>(),[answer,setAnswer]=useState<string|null>(null),[body,setBody]=useState(''),[rating,setRating]=useState(0),[sellerRating,setSellerRating]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const operation=useRef<{body:string;target:string;id:string}|undefined>(undefined),lock=useRef(false);
 useEffect(()=>{
  let active=true;
  readGeneralCommunity(marketId,productId,offset).then(v=>{if(active){setPage(v);if(offset===0)onChanged(v);}}).catch(()=>{if(active)setError('Could not load feedback.');});
  if(mode==='reviews')readGeneralReviewable(marketId,productId).then(v=>{if(active)setOrders(v);}).catch(()=>{if(active)setError('Could not check purchases.');});
  return()=>{active=false;};
 },[marketId,productId,mode,offset,attempt,onChanged]);
 const run=async()=>{
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   if(mode==='reviews'){
    if(!target||rating<1)throw Error('Select a purchase and rating');
    await submitGeneralReview(target.order_id,target.sku_id,rating,body,sellerRating||null);
   }else{
    const value=body.trim(),key=answer??productId;
    if(operation.current?.body!==value||operation.current.target!==key)operation.current={body:value,target:key,id:generalOperationId()};
    if(answer)await answerGeneralQuestion(answer,operation.current.id,value);
    else await askGeneralQuestion(marketId,productId,operation.current.id,value);
   }
   operation.current=undefined;setBody('');setTarget(undefined);setAnswer(null);setRating(0);setSellerRating(0);setNotice('Submitted for review.');setOffset(0);setAttempt(v=>v+1);
  }catch{setError('Unable to submit. A verified purchase or seller access may be required.');}
  finally{lock.current=false;setBusy(false);}
 };
 const text={color:colors.ink,fontSize:15};
 const muted={color:colors.muted,fontSize:13};
 const action=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={{minHeight:44,justifyContent:'center',opacity:disabled?0.5:1}}><Text style={{...text,color:colors.accent}}>{label}</Text></Pressable>;
 const divider={borderBottomWidth:.5,borderBottomColor:colors.line,paddingVertical:12,gap:5};
 const stars=(current:number,set:(n:number)=>void)=><View style={{flexDirection:'row',gap:12}}>{[1,2,3,4,5].map(n=><Pressable key={n} accessibilityRole="radio" accessibilityLabel={String(n)+' stars'} accessibilityState={{checked:current===n}} onPress={()=>set(n)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:colors.accent,fontSize:24}}>{n<=current?'★':'☆'}</Text></Pressable>)}</View>;
 return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:colors.surface,paddingTop:insets.top}}>
   <View style={{paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:.5,borderBottomColor:colors.line}}><Text style={{...text,fontSize:19}}>{mode==='reviews'?'Customer reviews':'Product questions'}</Text>{action('Close',onClose)}</View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:insets.bottom+24,gap:12}}>
    {error?<View><Text accessibilityRole="alert" style={muted}>{error}</Text>{action('Retry',()=>setAttempt(v=>v+1))}</View>:null}
    {notice?<Text accessibilityRole="alert" style={muted}>{notice}</Text>:null}
    {!page?<Text style={muted}>Loading…</Text>:mode==='reviews'?<>
     <Text style={text}>{page.rating===null?'No ratings yet':page.rating.toFixed(1)+' / 5'} · {page.review_count} reviews</Text>
     <Text style={muted}>Shop rating: {page.seller_rating===null?'Not rated':page.seller_rating.toFixed(1)+' / 5'} ({page.seller_rating_count})</Text>
     {page.reviews.map(r=><View key={r.id} style={divider}><Text style={text}>{'★'.repeat(r.rating)} · Verified purchase</Text><Text style={muted}>{new Date(r.created_at).toLocaleDateString()}{r.own&&r.state!=='approved'?' · '+r.state:''}</Text>{r.body?<Text style={text}>{r.body}</Text>:null}</View>)}
     {orders.length?<><Text style={text}>Review a delivered purchase</Text>{orders.map(o=><Pressable key={o.order_id+o.sku_id} accessibilityRole="radio" accessibilityState={{checked:target?.order_id===o.order_id&&target.sku_id===o.sku_id}} onPress={()=>setTarget(o)} style={divider}><Text style={{...text,color:target?.order_id===o.order_id&&target.sku_id===o.sku_id?colors.accent:colors.ink}}>{o.sku_name} · {new Date(o.delivered_at).toLocaleDateString()}</Text></Pressable>)}
      {target?<><Text style={muted}>Product rating</Text>{stars(rating,setRating)}<Text style={muted}>Seller rating (optional)</Text>{stars(sellerRating,setSellerRating)}</>:null}</>:null}
    </>:<>
     {!page.questions.length?<Text style={muted}>No questions yet.</Text>:null}
     {page.questions.map(q=><View key={q.id} style={divider}><Text style={text}>{q.body}</Text>{q.own&&q.state!=='approved'?<Text style={muted}>{q.state}</Text>:null}
      {q.answers.map(a=><View key={a.id} style={{paddingStart:12,gap:4}}><Text style={muted}>{a.author_kind==='seller'?'Seller':'Verified buyer'}{a.own&&a.state!=='approved'?' · '+a.state:''}</Text><Text style={text}>{a.body}</Text></View>)}
      {q.state==='approved'?action('Answer',()=>{setAnswer(q.id);setBody('');}):null}</View>)}
     <Text style={text}>{answer?'Write an answer':'Ask a question'}</Text>{answer?action('Ask a new question instead',()=>{setAnswer(null);setBody('');}):null}
    </>}
    {page&&(mode==='reviews'?page.reviews.length:page.questions.length)===20?action('Next page',()=>setOffset(v=>v+20)):null}
    {offset>0?action('Previous page',()=>setOffset(v=>Math.max(0,v-20))):null}
    {(mode==='questions'||target)?<><TextInput accessibilityLabel={mode==='reviews'?'Review':'Question or answer'} multiline value={body} onChangeText={setBody} maxLength={mode==='reviews'?2000:1000} placeholder={mode==='reviews'?'Share your experience (optional)':'Type here'} placeholderTextColor={colors.muted} style={{...text,backgroundColor:colors.soft,borderRadius:8,minHeight:84,padding:12,textAlignVertical:'top'}}/>
     {action(busy?'Submitting…':'Submit',()=>void run(),busy||(mode==='reviews'?rating<1:body.trim().length<(answer?2:3)))}</>:null}
   </ScrollView>
  </View>
 </Modal>;
}
