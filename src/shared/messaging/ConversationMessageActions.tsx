import React from 'react';
import {ActivityIndicator,Modal,Pressable,Text,View,StyleSheet,useWindowDimensions} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ComposerIcon} from '../../screens/Main/home/discovery/PreviewChatComposerExtras';
import {SERVICE_SATISFACTION,messagePopoverLayout,type MessageMenuAnchor} from './messageInteractions';
export type {MessageMenuAnchor} from './messageInteractions';
type Tone={ink:string;muted:string;surface:string;accent:string};
type Translate=(text:string)=>string;
function ActionGlyph({label,color}:{label:string;color:string}){
 const paths:Record<string,string>={
  Reply:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3',
  Share:'M16 4l5 5-5 5M21 9h-9a7 7 0 0 0-7 7v3',
  Report:'M12 3 22 20H2L12 3Zm0 6v5m0 3h.01',
  Delete:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  'Bulk delete':'M8 5h13M8 12h13M8 19h8M3 4l1.5 1.5L7 3M3 11l1.5 1.5L7 10M3 18l1.5 1.5L7 17',
  Copy:'M8 7h11v14H8zM5 17H3V3h12v2',
  Recall:'M4 5v6h6M4 11a8 8 0 1 1 2.5 8.5',
 };
 return <Svg width={20} height={20} viewBox="0 0 24 24" stroke={color} fill="none" strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round"><Path d={paths[label]}/></Svg>;
}
export function MessageActionMenu({tone,dark=false,translate,onClose,onReply,onCopy,onRecall,onShare,onReport,onDelete,onBulkDelete,anchor}:{tone:Tone;dark?:boolean;translate:Translate;onClose:()=>void;onReply?:()=>void;onCopy?:()=>void;onRecall?:()=>void;onShare?:()=>void;onReport?:()=>void;onDelete?:()=>void;onBulkDelete?:()=>void;anchor?:MessageMenuAnchor}){
 const insets=useSafeAreaInsets(),window=useWindowDimensions();
 const actions=[{label:'Reply',run:onReply},{label:'Share',run:onShare},{label:'Report',run:onReport},{label:'Delete',run:onDelete},{label:'Bulk delete',run:onBulkDelete},{label:'Copy',run:onCopy},{label:'Recall',run:onRecall}] as const;
 const available=actions.filter(action=>action.run);
 const l=messagePopoverLayout(window,insets,available.length,anchor);
 const background=dark?'#3B3041':tone.ink,ink=dark?tone.ink:'#FFF5FA';
 return <Modal transparent visible animationType="none" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:'transparent'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={translate('Dismiss message actions')} style={StyleSheet.absoluteFill} onPress={onClose}/>
   <View accessibilityViewIsModal testID="chat-context-popover" style={{position:'absolute',left:l.left,top:l.top,width:l.width,minHeight:l.height,padding:l.edge/2,borderRadius:9,backgroundColor:background,shadowColor:'#000',shadowOpacity:dark?0.24:0.15,shadowRadius:6,shadowOffset:{width:0,height:3},elevation:4}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-start'}}>
     {available.map(action=><Pressable key={action.label} accessibilityRole="button" accessibilityLabel={translate(action.label)} testID={'chat-action-'+action.label.toLowerCase().replace(' ','-')} onPress={()=>{onClose();action.run?.();}} style={{width:l.slot,minHeight:l.cellHeight,alignItems:'center',justifyContent:'flex-start',paddingTop:7,paddingHorizontal:2,gap:3}}>
      <ActionGlyph label={action.label} color={ink}/><Text numberOfLines={2} style={{color:ink,fontSize:11.5,lineHeight:13.5,fontWeight:'400',textAlign:'center'}}>{translate(action.label)}</Text>
     </Pressable>)}
    </View>
    {l.showPointer?<View pointerEvents="none" style={{position:'absolute',left:l.pointer-7,...(l.above?{bottom:-6}:{top:-6})}}>
     <Svg width={14} height={6} viewBox="0 0 14 6" fill={background}><Path d={l.above?'M0 0H14L7 6Z':'M0 6H14L7 0Z'}/></Svg>
    </View>:null}
   </View>
  </View>
 </Modal>;
}
export function MessageSelectionToggle({checked,tone,onPress,translate}:{checked:boolean;tone:Tone;onPress:()=>void;translate:Translate}){
 return <Pressable accessibilityRole="checkbox" accessibilityState={{checked}} accessibilityLabel={translate('Select message')} onPress={onPress} style={{width:34,minHeight:44,justifyContent:'center',alignItems:'center'}}>
  <View style={{width:20,height:20,borderRadius:10,borderWidth:1,borderColor:checked?tone.accent:tone.muted,backgroundColor:checked?tone.accent:'transparent',alignItems:'center',justifyContent:'center'}}>{checked?<Text style={{color:'#FFF',fontSize:12}}>✓</Text>:null}</View>
 </Pressable>;
}
export function MessageBulkToolbar({count,busy,tone,translate,onCancel,onDelete}:{count:number;busy:boolean;tone:Tone;translate:Translate;onCancel:()=>void;onDelete:()=>void}){
 return <View style={{paddingHorizontal:12,paddingVertical:10,backgroundColor:tone.surface,flexDirection:'row',alignItems:'center',gap:10}}>
  <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={{padding:8}}><Text style={{color:tone.muted,fontSize:14}}>{translate('Cancel')}</Text></Pressable>
  <Text style={{flex:1,color:tone.ink,fontSize:14,textAlign:'center'}}>{count} {translate('selected')}</Text>
  <Pressable accessibilityRole="button" disabled={!count||busy} onPress={onDelete} style={{flexDirection:'row',gap:4,alignItems:'center',padding:8,opacity:count&&!busy?1:0.45}}>
   {busy?<ActivityIndicator size="small" color={tone.accent}/>:<ComposerIcon name="trash" size={19} color={tone.accent}/>}<Text style={{color:tone.accent,fontSize:14}}>{translate('Delete')}</Text>
  </Pressable>
 </View>;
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
