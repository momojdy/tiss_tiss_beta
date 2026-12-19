import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useRef,useState,type ReactNode} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors,PreviewImage} from './PreviewPrimitives';
import {FollowingAvatar,FollowingIcon} from './PreviewFollowingPost';
import {followingCommentRows,followingProducts,type FollowingFeedback,type FollowingPost,type FollowingCommentRow} from './previewFollowingModel';
import type {PreviewProduct} from './previewTypes';
import {F_INTER} from '../homeConstants';

/** Contextual publication menu, NOT the global Wantiss feature Quick Menu.
 * F0870 / F1255: creator and merchant variants, with no mutation on dismissal. */
export function FollowingPanel({title,children,onClose,reducedMotion=false,testID,commentsLayout=false,strongTypography=false}:{title:string;children:ReactNode;onClose:()=>void;reducedMotion?:boolean;testID:string;commentsLayout?:boolean;strongTypography?:boolean}){
 const {styles:s,colors}=useTheme();
 const insets=useSafeAreaInsets();
 return <Modal visible transparent animationType={reducedMotion?'none':'slide'} statusBarTranslucent onRequestClose={onClose}>
  <KeyboardAvoidingView style={s.layer} behavior={Platform.OS==='ios'?'padding':undefined}>
   <Pressable accessibilityRole="button" accessibilityLabel="Dismiss sheet" onPress={onClose} style={s.backdrop}/>
   <View testID={testID} accessibilityViewIsModal style={[s.sheet,commentsLayout&&s.commentsSheet,{paddingBottom:Math.max(commentsLayout?8:18,insets.bottom+8)}]}>
    <View style={[s.heading,commentsLayout&&s.commentsHeading]}><View style={{width:36}}/><Text accessibilityRole="header" style={[s.headingText,commentsLayout&&s.commentsHeadingText,strongTypography&&s.strongHeading]}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" testID={testID+'-close'} onPress={onClose} style={[s.close,commentsLayout&&s.commentsClose]}><FollowingIcon name="close" color={colors.ink} size={commentsLayout?24:20}/></Pressable></View>
    {children}
   </View>
  </KeyboardAvoidingView>
 </Modal>;
}
export function PreviewFollowingActionsSheet({post,following,special,onClose,onSpecial,onFeedback,onFollow,reducedMotion,onReport,onWithdraw,own=false,strongTypography=false}:{post:FollowingPost;following:boolean;special:boolean;onClose:()=>void;onSpecial:()=>void;onFeedback:(reason:FollowingFeedback)=>void;onFollow:()=>void;reducedMotion:boolean;onReport?:()=>void;onWithdraw?:()=>void;own?:boolean;strongTypography?:boolean}){
 const {styles:s,colors}=useTheme();
 const merchant=post.kind==='merchant';
 const reasons:readonly [FollowingFeedback,string][]=[['seen','Seen / purchased'],['quality','Poor image or video quality'],['author',merchant?'Do not show this shop':'Do not show this account'],...(merchant?[['collection','Not interested in this collection'] as [FollowingFeedback,string]]:[])];
 return <FollowingPanel strongTypography={strongTypography} title="More actions" onClose={onClose} reducedMotion={reducedMotion} testID={'following-actions-'+(merchant?'merchant':'creator')}>
  <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={{maxHeight:360}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:42,gap:9}}>
   {merchant&&following?<Pressable testID="following-special-action" accessibilityRole="button" accessibilityState={{selected:special}} onPress={onSpecial} style={s.actionRow}><FollowingIcon name="star" color={special?colors.accent:colors.ink}/><Text style={[s.actionText,strongTypography&&s.strongAction]}>{special?'Remove special follow':'Set as special follow'}</Text></Pressable>:null}
   <View style={s.actionRow}><FollowingIcon name="feedback" color={colors.ink}/><Text style={[s.actionText,strongTypography&&s.strongAction]}>Not interested in this content</Text></View>
   <View style={s.reasons}>{reasons.map(([id,label])=><Pressable key={id} accessibilityRole="button" accessibilityLabel={label} testID={'following-feedback-'+id} onPress={()=>onFeedback(id)} style={s.reason}><Text style={[s.reasonText,strongTypography&&s.strongAction]}>{label}</Text></Pressable>)}</View>
   {!own?<Pressable testID="following-relation-action" accessibilityRole="button" onPress={onFollow} style={[s.actionRow,{marginTop:6}]}><FollowingIcon name={following?'unfollow':'heart'} color={colors.ink}/><Text style={[s.actionText,strongTypography&&s.strongAction]}>{following?'Unfollow':'Follow'}</Text></Pressable>:null}{onReport?<Pressable accessibilityRole="button" onPress={onReport} style={s.actionRow}><FollowingIcon name="feedback"/><Text style={[s.actionText,strongTypography&&s.strongAction]}>Report publication</Text></Pressable>:null}{onWithdraw?<Pressable accessibilityRole="button" onPress={onWithdraw} style={s.actionRow}><FollowingIcon name="close"/><Text style={s.actionText}>Withdraw publication</Text></Pressable>:null}
  </ScrollView>
 </FollowingPanel>;
}
function CommentAvatar({author,index=0,size=37}:{author:string;index?:number;size?:number}){
 const {styles:s,colors}=useTheme();
 const anonymous=author==='Anonymous buyer',initials=anonymous?'?':author==='You'?'Y':author.startsWith('Sample buyer ')?author.replace('Sample buyer ',''):author.split(/\s+/).slice(0,2).map(part=>part[0]).join('');
 return <View accessible={false} style={[s.commentAvatar,{width:size,height:size,borderRadius:size/2,backgroundColor:anonymous?colors.soft:index%2===0?colors.blush:colors.cream}]}>
  <Text style={[s.avatarInitials,{color:anonymous?colors.muted:colors.accent}]}>{initials}</Text>
 </View>;
}
export function PreviewFollowingComments({post,comments,likedIds=[],replyTargets={},onAdd,onLike,onClose,reducedMotion,liveRows,liveProducts,onReport,onDelete,onMore,hasMore,busy=false,strongTypography=false}:{post:FollowingPost;comments:readonly string[];likedIds?:readonly string[];replyTargets?:Readonly<Record<string,string>>;onAdd:(value:string,replyTo?:string)=>void|Promise<boolean>;onLike?:(id:string)=>void;onClose:()=>void;reducedMotion:boolean;liveRows?:readonly FollowingCommentRow[];liveProducts?:readonly PreviewProduct[];onReport?:(id:string)=>void;onDelete?:(id:string)=>void;onMore?:()=>void;hasMore?:boolean;busy?:boolean;strongTypography?:boolean}){
 const {styles:s,colors}=useTheme();
 const [draft,setDraft]=useState(''),[reply,setReply]=useState<{id:string;author:string}|null>(null),[expandedPhoto,setExpandedPhoto]=useState<string|null>(null);
 const input=useRef<TextInput>(null),list=useRef<ScrollView>(null),scrollAfterSend=useRef(false);
 const rows=liveRows??followingCommentRows(post,comments,replyTargets),products=liveProducts??followingProducts(post);
 const send=()=>{if(!draft.trim()||busy)return;scrollAfterSend.current=true;const result=onAdd(draft,reply?.id);if(result){void result.then(ok=>{if(ok){setDraft('');setReply(null);}});return;}setDraft('');setReply(null);};
 return <FollowingPanel strongTypography={strongTypography} title={'Comments ('+rows.length+')'} onClose={onClose} reducedMotion={reducedMotion} commentsLayout testID="following-comment-sheet">
  <ScrollView ref={list} testID="following-comment-list" style={s.commentList} contentContainerStyle={[s.commentContent,!rows.length&&s.commentContentEmpty]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onContentSizeChange={()=>{if(scrollAfterSend.current){scrollAfterSend.current=false;list.current?.scrollToEnd({animated:!reducedMotion});}}}>
   {!rows.length?<View testID="following-comments-empty" style={s.emptyComments}>
    <View style={s.emptyIcon}><FollowingIcon name="comment" color={colors.lavender} size={31}/></View>
    <Text style={s.emptyTitle}>No comments yet</Text><Text style={s.emptyCopy}>Be the first to share your thoughts.</Text>
   </View>:rows.map((row,index)=>{
    const product=row.photo?products.find(item=>item.id===row.photo?.productId):undefined,photo=product&&row.photo?product.images[row.photo.imageIndex]:undefined;
    const liked=likedIds.includes(row.id),large=expandedPhoto===row.id;
    return <View key={row.id} testID={'following-comment-row-'+row.id} style={s.commentRow}>
     <CommentAvatar author={row.author} index={index}/>
     <View style={s.commentBody}>
      <View style={s.commentIdentity}><Text numberOfLines={1} style={[s.commentAuthor,strongTypography&&s.strongAction]}>{row.author}</Text>{row.purchased?<View style={s.purchaseTag}><Text numberOfLines={1} style={s.purchaseText}>Purchased{row.variant?' · '+row.variant:''}</Text></View>:null}</View>
      <Text style={s.commentMessage}>{photo?<Text style={s.commentReference}>@Photo 1 </Text>:null}{row.replyTo?<Text style={s.commentReference}>@{row.replyTo} </Text>:null}{row.text}</Text>
      {photo?<Pressable accessibilityRole="button" accessibilityLabel={large?'Reduce photo':'Enlarge photo'} accessibilityState={{expanded:large}} onPress={()=>setExpandedPhoto(large?null:row.id)} style={[s.commentPhoto,large&&s.commentPhotoLarge]}><PreviewImage source={photo} style={{width:'100%',height:'100%'}}/></Pressable>:null}
      <View style={s.commentMetaRow}><Text style={s.commentMeta}>{row.date}</Text><Pressable testID={'following-comment-reply-'+row.id} accessibilityRole="button" accessibilityLabel={'Reply to '+row.author} onPress={()=>{setReply({id:row.id,author:row.author});input.current?.focus();}} style={s.replyButton}><Text style={[s.commentMeta,{color:colors.muted}]}>Reply</Text></Pressable><View style={{flex:1}}/><Pressable testID={'following-comment-like-'+row.id} accessibilityRole="button" accessibilityLabel={liked?'Unlike comment':'Like comment'} accessibilityState={{selected:liked}} onPress={()=>onLike?.(row.id)} style={s.commentLike}><FollowingIcon name="heart" size={22} color={liked?colors.accent:'#A9A4A9'} filled={liked}/></Pressable></View>
     </View>
    </View>;
   })}
  </ScrollView>
  <View style={s.commentComposer}>
   {reply?<View style={s.replyContext}><Text numberOfLines={1} style={s.commentMeta}>Replying to {reply.author}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cancel reply" onPress={()=>setReply(null)} style={{padding:5}}><FollowingIcon name="close" size={15}/></Pressable></View>:null}
   <View style={s.composerRow}><CommentAvatar author="You" size={32}/><TextInput ref={input} accessibilityLabel="Write a comment" testID="following-comment-input" editable={!busy} value={draft} onChangeText={setDraft} placeholder={reply?'Write a reply…':'Share your thoughts…'} placeholderTextColor="#A29CA2" style={s.commentInput} maxLength={200} returnKeyType="send" onSubmitEditing={send}/>
    {draft.trim()?<Pressable testID="following-comment-send" accessibilityRole="button" accessibilityLabel="Send comment" onPress={send} style={s.commentSend}><Text style={[s.commentSendText,strongTypography&&s.strongAction]}>Send</Text></Pressable>:null}
   </View>
  </View>
 </FollowingPanel>;
}
export function PreviewFollowingCategories({categories,selected,onSelect,onClose,reducedMotion,strongTypography=false}:{categories:readonly string[];selected:string;onSelect:(value:string)=>void;onClose:()=>void;reducedMotion:boolean;strongTypography?:boolean}){
 const {styles:s,colors}=useTheme();
 return <FollowingPanel strongTypography={strongTypography} title="Categories" onClose={onClose} reducedMotion={reducedMotion} testID="following-category-sheet">
  <ScrollView style={{maxHeight:350}} contentContainerStyle={{padding:16,gap:8}}>
   <View style={s.reasons}>{['All',...categories].map(category=><Pressable key={category} accessibilityRole="button" accessibilityState={{selected:category===selected}} testID={'following-category-'+category} onPress={()=>onSelect(category)} style={[s.reason,category===selected&&{backgroundColor:colors.blush}]}><Text style={[s.reasonText,strongTypography&&s.strongAction,category===selected&&{color:colors.accent}]}>{category}</Text></Pressable>)}</View>
  </ScrollView>
 </FollowingPanel>;
}
export function PreviewFollowedShops({shops,onClose,onChoose,onUnfollow,reducedMotion,logos}:{shops:readonly PreviewProduct[];onClose:()=>void;onChoose:(id:string)=>void;onUnfollow:(id:string)=>void;reducedMotion:boolean;logos?:Readonly<Record<string,string|null>>}){
 const {styles:s,colors}=useTheme();
 return <FollowingPanel title="Followed shops" onClose={onClose} reducedMotion={reducedMotion} testID="following-shops-sheet">
  <ScrollView style={{maxHeight:390}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:16}}>
   {!shops.length?<Text style={[s.hint,{paddingVertical:28,textAlign:'center'}]}>No followed shops yet.</Text>:shops.map(shop=><View key={shop.sellerId} style={s.shopRow}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Show updates from '+shop.sellerName} onPress={()=>onChoose(shop.sellerId)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:9,minHeight:48}}>
     <FollowingAvatar product={shop} size={36} identity={logos?{name:shop.sellerName,uri:logos[shop.sellerId]}:undefined}/><Text numberOfLines={1} style={[s.actionText,{flex:1}]}>{shop.sellerName}</Text><FollowingIcon name="chevron" size={15}/>
    </Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Unfollow '+shop.sellerName} onPress={()=>onUnfollow(shop.sellerId)} style={{paddingHorizontal:8,paddingVertical:14}}><Text style={[s.hint,{color:colors.accent}]}>Unfollow</Text></Pressable>
   </View>)}
  </ScrollView>
 </FollowingPanel>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 layer:{flex:1,justifyContent:'flex-end'},
 backdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(20,15,20,.52)'},
 sheet:{backgroundColor:colors.surface,borderTopLeftRadius:14,borderTopRightRadius:14,maxHeight:'85%'},
 heading:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12},
 strongHeading:{fontFamily:F_INTER,fontWeight:'900',fontSize:18},strongAction:{fontFamily:F_INTER,fontWeight:'800'},
 headingText:{fontFamily:F_INTER,fontSize:16,fontWeight:'500',color:colors.ink},
 close:{width:36,height:36,borderRadius:7,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},
 actionRow:{minHeight:43,flexDirection:'row',alignItems:'center',gap:8},
 actionText:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:colors.ink,lineHeight:19},
 reasons:{flexDirection:'row',flexWrap:'wrap',gap:8},
 reason:{width:'48.6%',minHeight:36,alignItems:'center',justifyContent:'center',backgroundColor:'#F5F2F5',padding:8,borderRadius:5},
 reasonText:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:colors.ink,textAlign:'center'},
 hint:{fontFamily:F_INTER,fontSize:11,lineHeight:16,color:colors.muted,fontWeight:'400'},
 commentsSheet:{height:'68%',maxHeight:'90%',borderTopLeftRadius:11,borderTopRightRadius:11},
 commentsHeading:{minHeight:52,borderBottomWidth:.5,borderBottomColor:colors.line,paddingHorizontal:16},
 commentsHeadingText:{fontWeight:'400',fontSize:17},
 commentsClose:{backgroundColor:'transparent'},
 commentList:{flex:1,minHeight:0},
 commentContent:{paddingHorizontal:19,paddingTop:17,paddingBottom:12,gap:16},
 commentContentEmpty:{flexGrow:1,justifyContent:'center'},
 emptyComments:{alignItems:'center',gap:8,padding:24},
 emptyIcon:{width:58,height:58,borderRadius:29,alignItems:'center',justifyContent:'center',backgroundColor:colors.soft,marginBottom:3},
 emptyTitle:{fontFamily:F_INTER,fontSize:15,color:colors.ink,fontWeight:'400'},
 emptyCopy:{fontFamily:F_INTER,fontSize:12,color:colors.muted,textAlign:'center',lineHeight:18},
 commentRow:{flexDirection:'row',gap:9,alignItems:'flex-start'},
 commentAvatar:{alignItems:'center',justifyContent:'center',overflow:'hidden',borderWidth:.5,borderColor:colors.line},
 avatarInitials:{fontFamily:F_INTER,fontSize:11,fontWeight:'400'},
 commentBody:{flex:1,minWidth:0,gap:7},
 commentIdentity:{flexDirection:'row',alignItems:'center',gap:5,minWidth:0},
 commentAuthor:{fontFamily:F_INTER,fontSize:12.5,color:'#999399',maxWidth:'45%',flexShrink:1,fontWeight:'400'},
 purchaseTag:{flexShrink:1,minWidth:0,backgroundColor:colors.soft,borderRadius:3,paddingHorizontal:4,paddingVertical:1},
 purchaseText:{fontFamily:F_INTER,fontSize:10,color:colors.muted,fontWeight:'400'},
 commentMessage:{fontFamily:F_INTER,fontSize:14.5,lineHeight:21,color:colors.ink,fontWeight:'400'},
 commentReference:{color:colors.accent},
 commentPhoto:{width:104,height:104,borderRadius:7,overflow:'hidden',alignSelf:'flex-start'},
 commentPhotoLarge:{width:'100%',height:210},
 commentMetaRow:{flexDirection:'row',alignItems:'center',gap:11,minHeight:29},
 commentMeta:{fontFamily:F_INTER,fontSize:11.5,color:'#918A94',fontWeight:'400'},
 replyButton:{minHeight:36,justifyContent:'center',paddingHorizontal:3},
 commentLike:{minWidth:36,minHeight:36,alignItems:'center',justifyContent:'center'},
 commentComposer:{paddingHorizontal:15,paddingTop:8,borderTopWidth:.5,borderTopColor:colors.line,backgroundColor:colors.surface},
 composerRow:{flexDirection:'row',alignItems:'center',gap:8},
 replyContext:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingLeft:40},
 commentInput:{flex:1,minHeight:39,borderRadius:20,backgroundColor:'#F6F4F6',paddingHorizontal:14,paddingVertical:8,fontFamily:F_INTER,color:colors.ink,fontSize:13,fontWeight:'400'},
 commentSend:{minHeight:39,paddingHorizontal:8,justifyContent:'center'},
 commentSendText:{fontFamily:F_INTER,fontSize:13,color:colors.accent,fontWeight:'400'},
 shopRow:{flexDirection:'row',alignItems:'center',borderBottomWidth:.5,borderColor:colors.line,gap:5},
});