import React from 'react';
import {ActivityIndicator,Modal,Pressable,Text,View,StyleSheet} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ComposerIcon} from '../../screens/Main/home/discovery/PreviewChatComposerExtras';
import {SERVICE_SATISFACTION} from './messageInteractions';
type Tone={ink:string;muted:string;surface:string;accent:string};
type Translate=(text:string)=>string;
export function MessageActionMenu({tone,translate,onClose,onReply,onCopy,onRecall}:{tone:Tone;translate:Translate;onClose:()=>void;onReply:()=>void;onCopy?:()=>void;onRecall?:()=>void}){
 const insets=useSafeAreaInsets();
 const actions=[{label:'Reply',icon:'corner-up-left',run:onReply},{label:'Copy',icon:'clipboard',run:onCopy},{label:'Recall',icon:'repeat',run:onRecall}] as const;
 return <Modal transparent visible animationType="none" onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(24,17,29,0.36)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={translate('Cancel')} style={StyleSheet.absoluteFill} onPress={onClose}/>
   <View accessibilityViewIsModal style={{margin:10,padding:12,paddingBottom:Math.max(12,insets.bottom),borderRadius:18,backgroundColor:tone.surface,gap:6}}>
    <View style={{flexDirection:'row',justifyContent:'center'}}>
     {actions.filter(action=>action.run).map(action=><Pressable key={action.label} accessibilityRole="button" testID={'chat-action-'+action.label.toLowerCase()} onPress={()=>{onClose();action.run?.();}} style={{flex:1,minHeight:64,alignItems:'center',justifyContent:'center',gap:6}}>
      <ComposerIcon name={action.icon} color={tone.ink} size={23}/><Text style={{color:tone.ink,fontSize:13,fontWeight:'400'}}>{translate(action.label)}</Text>
     </Pressable>)}
    </View>
    <Pressable accessibilityRole="button" onPress={onClose} style={{minHeight:42,justifyContent:'center',alignItems:'center'}}><Text style={{color:tone.muted,fontSize:14,fontWeight:'400'}}>{translate('Cancel')}</Text></Pressable>
   </View>
  </View>
 </Modal>;
}
export function QuotePreview({tone,translate,name,body,onDismiss,onJump}:{tone:Tone;translate:Translate;name?:string;body:string;onDismiss?:()=>void;onJump?:()=>void}){
 return <View style={{flexDirection:'row',alignItems:'center',gap:5,borderRadius:9,backgroundColor:tone.surface,paddingHorizontal:10,paddingVertical:7,minWidth:0}}>
  <View style={{width:2,alignSelf:'stretch',borderRadius:1,backgroundColor:tone.accent}}/>
  <Pressable disabled={!onJump} accessibilityRole={onJump?'button':undefined} accessibilityLabel={onJump?translate('Jump to original message'):undefined} onPress={onJump} style={{flex:1,minWidth:0}}>
   {name?<Text numberOfLines={1} style={{color:tone.ink,fontSize:12,fontWeight:'400'}}>{name}</Text>:null}
   <Text numberOfLines={2} style={{color:tone.muted,fontSize:12,lineHeight:17,fontWeight:'400'}}>{body}</Text>
  </Pressable>
  {onDismiss?<Pressable accessibilityRole="button" accessibilityLabel={translate('Cancel reply')} onPress={onDismiss} testID="chat-cancel-reply" style={{width:32,height:34,alignItems:'center',justifyContent:'center'}}><ComposerIcon name="x" color={tone.muted} size={17}/></Pressable>:onJump?<Pressable accessibilityRole="button" accessibilityLabel={translate('Jump to original message')} onPress={onJump} hitSlop={6}><ComposerIcon name="arrow-up" size={16} color={tone.muted}/></Pressable>:null}
 </View>;
}
export function RecalledMessage({mine,tone,translate}:{mine:boolean;tone:Tone;translate:Translate}){
 return <View style={{alignSelf:'center',paddingHorizontal:10,paddingVertical:5,borderRadius:7,backgroundColor:tone.surface}}><Text style={{color:tone.muted,fontSize:12,fontWeight:'400',textAlign:'center'}}>{translate(mine?'You recalled a message':'A message was recalled')}</Text></View>;
}
function SatisfactionFace({score,color}:{score:number;color:string}){
 const mouth=['M8 16q4-5 8 0','M8.5 15q3.5-3 7 0','M8.5 14.5h7','M8 14q4 5 8 0','M8 13.5q4 7 8 0Z'][score-1];
 return <Svg width={29} height={29} viewBox="0 0 24 24" stroke={color} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
  <Circle cx={12} cy={12} r={9.5}/><Path d={score===1?'M7.5 8l3 1.5M16.5 8l-3 1.5':'M8.5 9.5h.1M15.4 9.5h.1'}/><Path d={mouth}/>
 </Svg>;
}
export function ServiceSatisfaction({tone,translate,score,busy,onRate,editing,onEdit,error,onRetry}:{tone:Tone;translate:Translate;score:number|null;busy:boolean;onRate:(score:number)=>void;editing:boolean;onEdit:()=>void;error?:string;onRetry?:()=>void}){
 if(error)return <Pressable accessibilityRole="button" onPress={onRetry} style={{padding:10,alignSelf:'center'}}><Text style={{color:tone.muted,fontSize:12}}>{translate(error)} · {translate('Retry')}</Text></Pressable>;
 if(score!==null&&!editing)return <Pressable accessibilityRole="button" accessibilityLabel={translate('Change service rating')} onPress={onEdit} style={{alignSelf:'center',padding:9,flexDirection:'row',alignItems:'center',gap:6}}><SatisfactionFace score={score} color={tone.accent}/><Text style={{color:tone.muted,fontSize:12}}>{translate('Service rated')} · {translate(SERVICE_SATISFACTION[score-1])}</Text><Text style={{color:tone.accent,fontSize:12}}>{translate('Change')}</Text></Pressable>;
 return <View testID="shop-service-satisfaction" style={{borderRadius:12,padding:10,gap:9,backgroundColor:tone.surface}}>
  <Text style={{color:tone.ink,fontSize:13,fontWeight:'400',textAlign:'center'}}>{translate('How was the shop’s service?')}</Text>
  <View style={{flexDirection:'row',alignItems:'flex-start',gap:2}}>{SERVICE_SATISFACTION.map((label,i)=><Pressable key={label} testID={'shop-service-rating-'+(i+1)} accessibilityRole="button" accessibilityLabel={translate(label)} accessibilityState={{selected:score===i+1,disabled:busy}} disabled={busy} onPress={()=>onRate(i+1)} style={{flex:1,minHeight:65,alignItems:'center',gap:5,opacity:busy?0.65:1}}>
   <SatisfactionFace score={i+1} color={score===i+1?tone.accent:tone.muted}/><Text style={{fontSize:10,lineHeight:13,fontWeight:'400',color:score===i+1?tone.accent:tone.muted,textAlign:'center'}}>{translate(label)}</Text>
  </Pressable>)}</View>
  {busy?<ActivityIndicator size="small" color={tone.accent}/>:null}
 </View>;
}
