import React,{useState,type ReactNode} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from './PreviewPrimitives';
import {FollowingAvatar,FollowingIcon} from './PreviewFollowingPost';
import type {FollowingFeedback,FollowingPost} from './previewFollowingModel';
import type {PreviewProduct} from './previewTypes';
import {F_INTER} from '../homeConstants';

/** Contextual publication menu, NOT the global Wantiss feature Quick Menu.
 * F0870 / F1255: creator and merchant variants, with no mutation on dismissal. */
export function FollowingPanel({title,children,onClose,reducedMotion=false,testID}:{title:string;children:ReactNode;onClose:()=>void;reducedMotion?:boolean;testID:string}){
 const insets=useSafeAreaInsets();
 return <Modal visible transparent animationType={reducedMotion?'none':'slide'} statusBarTranslucent onRequestClose={onClose}>
  <KeyboardAvoidingView style={s.layer} behavior={Platform.OS==='ios'?'padding':undefined}>
   <Pressable accessibilityRole="button" accessibilityLabel="Dismiss sheet" onPress={onClose} style={s.backdrop}/>
   <View testID={testID} accessibilityViewIsModal style={[s.sheet,{paddingBottom:Math.max(18,insets.bottom+8)}]}>
    <View style={s.heading}><View style={{width:36}}/><Text accessibilityRole="header" style={s.headingText}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" testID={testID+'-close'} onPress={onClose} style={s.close}><FollowingIcon name="close" color={colors.ink} size={20}/></Pressable></View>
    {children}
   </View>
  </KeyboardAvoidingView>
 </Modal>;
}
export function PreviewFollowingActionsSheet({post,following,special,onClose,onSpecial,onFeedback,onFollow,reducedMotion}:{post:FollowingPost;following:boolean;special:boolean;onClose:()=>void;onSpecial:()=>void;onFeedback:(reason:FollowingFeedback)=>void;onFollow:()=>void;reducedMotion:boolean}){
 const merchant=post.kind==='merchant';
 const reasons:readonly [FollowingFeedback,string][]=[['seen','Seen / purchased'],['quality','Poor image or video quality'],['author',merchant?'Do not show this shop':'Do not show this account'],...(merchant?[['collection','Not interested in this collection'] as [FollowingFeedback,string]]:[])];
 return <FollowingPanel title="More actions" onClose={onClose} reducedMotion={reducedMotion} testID={'following-actions-'+(merchant?'merchant':'creator')}>
  <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={{maxHeight:360}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:42,gap:9}}>
   {merchant&&following?<Pressable testID="following-special-action" accessibilityRole="button" accessibilityState={{selected:special}} onPress={onSpecial} style={s.actionRow}><FollowingIcon name="star" color={special?colors.accent:colors.ink}/><Text style={s.actionText}>{special?'Remove special follow':'Set as special follow'}</Text></Pressable>:null}
   <View style={s.actionRow}><FollowingIcon name="feedback" color={colors.ink}/><Text style={s.actionText}>Not interested in this content</Text></View>
   <View style={s.reasons}>{reasons.map(([id,label])=><Pressable key={id} accessibilityRole="button" accessibilityLabel={label} testID={'following-feedback-'+id} onPress={()=>onFeedback(id)} style={s.reason}><Text style={s.reasonText}>{label}</Text></Pressable>)}</View>
   <Pressable testID="following-relation-action" accessibilityRole="button" onPress={onFollow} style={[s.actionRow,{marginTop:6}]}><FollowingIcon name={following?'unfollow':'heart'} color={colors.ink}/><Text style={s.actionText}>{following?'Unfollow':'Follow'}</Text></Pressable>
  </ScrollView>
 </FollowingPanel>;
}
export function PreviewFollowingComments({post,comments,onAdd,onClose,reducedMotion}:{post:FollowingPost;comments:readonly string[];onAdd:(value:string)=>void;onClose:()=>void;reducedMotion:boolean}){
 const [draft,setDraft]=useState('');
 return <FollowingPanel title="Comments" onClose={onClose} reducedMotion={reducedMotion} testID="following-comment-sheet">
  <ScrollView style={{maxHeight:300,minHeight:100}} contentContainerStyle={{padding:16,gap:13}} keyboardShouldPersistTaps="handled">
   <Text style={s.hint}>Sample publication · {post.comments+comments.length} illustrative comments. No message is sent.</Text>
   {post.comment?<View style={s.comment}><Text style={s.hint}>Sample buyer</Text><Text style={s.actionText}>{post.comment}</Text></View>:null}
   {comments.map((value,index)=><View key={index} style={s.comment}><Text style={s.hint}>You · Preview</Text><Text style={s.actionText}>{value}</Text></View>)}
   {!post.comment&&!comments.length?<Text style={[s.hint,{textAlign:'center',padding:20}]}>No sample comments yet</Text>:null}
  </ScrollView>
  <View style={s.composer}><TextInput accessibilityLabel="Write a sample comment" testID="following-comment-input" value={draft} onChangeText={setDraft} placeholder="Write a comment" placeholderTextColor={colors.muted} style={s.input} maxLength={200}/><Pressable testID="following-comment-send" accessibilityRole="button" disabled={!draft.trim()} accessibilityState={{disabled:!draft.trim()}} onPress={()=>{onAdd(draft);setDraft('');}} style={[s.send,!draft.trim()&&{opacity:.35}]}><Text style={s.sendText}>Send</Text></Pressable></View>
 </FollowingPanel>;
}
export function PreviewFollowingCategories({categories,selected,onSelect,onClose,reducedMotion}:{categories:readonly string[];selected:string;onSelect:(value:string)=>void;onClose:()=>void;reducedMotion:boolean}){
 return <FollowingPanel title="Categories" onClose={onClose} reducedMotion={reducedMotion} testID="following-category-sheet">
  <ScrollView style={{maxHeight:350}} contentContainerStyle={{padding:16,gap:8}}>
   <View style={s.reasons}>{['All',...categories].map(category=><Pressable key={category} accessibilityRole="button" accessibilityState={{selected:category===selected}} testID={'following-category-'+category} onPress={()=>onSelect(category)} style={[s.reason,category===selected&&{backgroundColor:colors.blush}]}><Text style={[s.reasonText,category===selected&&{color:colors.accent}]}>{category}</Text></Pressable>)}</View>
  </ScrollView>
 </FollowingPanel>;
}
export function PreviewFollowedShops({shops,onClose,onChoose,onUnfollow,reducedMotion}:{shops:readonly PreviewProduct[];onClose:()=>void;onChoose:(id:string)=>void;onUnfollow:(id:string)=>void;reducedMotion:boolean}){
 return <FollowingPanel title="Followed shops" onClose={onClose} reducedMotion={reducedMotion} testID="following-shops-sheet">
  <ScrollView style={{maxHeight:390}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:16}}>
   {!shops.length?<Text style={[s.hint,{paddingVertical:28,textAlign:'center'}]}>No followed shops yet.</Text>:shops.map(shop=><View key={shop.sellerId} style={s.shopRow}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Show updates from '+shop.sellerName} onPress={()=>onChoose(shop.sellerId)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:9,minHeight:48}}>
     <FollowingAvatar product={shop} size={36}/><Text numberOfLines={1} style={[s.actionText,{flex:1}]}>{shop.sellerName}</Text><FollowingIcon name="chevron" size={15}/>
    </Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Unfollow '+shop.sellerName} onPress={()=>onUnfollow(shop.sellerId)} style={{paddingHorizontal:8,paddingVertical:14}}><Text style={[s.hint,{color:colors.accent}]}>Unfollow</Text></Pressable>
   </View>)}
  </ScrollView>
 </FollowingPanel>;
}
const s=StyleSheet.create({
 layer:{flex:1,justifyContent:'flex-end'},
 backdrop:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(20,15,20,.52)'},
 sheet:{backgroundColor:colors.surface,borderTopLeftRadius:14,borderTopRightRadius:14,maxHeight:'85%'},
 heading:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12},
 headingText:{fontFamily:F_INTER,fontSize:16,fontWeight:'500',color:colors.ink},
 close:{width:36,height:36,borderRadius:7,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},
 actionRow:{minHeight:43,flexDirection:'row',alignItems:'center',gap:8},
 actionText:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:colors.ink,lineHeight:19},
 reasons:{flexDirection:'row',flexWrap:'wrap',gap:8},
 reason:{width:'48.6%',minHeight:36,alignItems:'center',justifyContent:'center',backgroundColor:'#F5F2F5',padding:8,borderRadius:5},
 reasonText:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:colors.ink,textAlign:'center'},
 hint:{fontFamily:F_INTER,fontSize:11,lineHeight:16,color:colors.muted,fontWeight:'400'},
 comment:{borderBottomWidth:.5,borderColor:colors.line,paddingBottom:10,gap:4},
 composer:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingTop:8,gap:8,borderTopWidth:.5,borderColor:colors.line},
 input:{flex:1,minHeight:42,borderRadius:8,borderWidth:.5,borderColor:colors.line,paddingHorizontal:10,fontFamily:F_INTER,color:colors.ink,fontSize:13},
 send:{paddingHorizontal:16,minHeight:42,justifyContent:'center',backgroundColor:colors.accent,borderRadius:8},
 sendText:{fontFamily:F_INTER,color:'#fff',fontSize:12,fontWeight:'400'},
 shopRow:{flexDirection:'row',alignItems:'center',borderBottomWidth:.5,borderColor:colors.line,gap:5},
});