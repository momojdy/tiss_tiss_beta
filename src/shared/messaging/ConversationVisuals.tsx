import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
export const conversationPalette={canvas:'#F6F0F3',incoming:'#FFFFFF',outgoing:'#FBE8EF',ink:'#302631',muted:'#827783',accent:'#BF008E',online:'#16A34A'} as const;
export const darkConversationPalette={canvas:'#17131B',header:'#221C27',incoming:'#2D2533',outgoing:'#50324D',composer:'#221C27',input:'#302838',ink:'#F5EFF6',muted:'#B7ABB9',accent:'#F485D2',online:'#86C9AE',line:'#3C3341'} as const;
export function ConversationPresence({online=false,label,preview=false,showPreviewLabel=true,dark=false}:{online?:boolean;label:string;preview?:boolean;showPreviewLabel?:boolean;dark?:boolean}){
 return <View style={s.presence} accessible accessibilityLabel={label+(preview?', sample status':'')}>
  {online?<View style={s.dot}/>:null}
  <Text numberOfLines={1} style={[s.label,online&&s.online,dark&&{color:online?darkConversationPalette.online:darkConversationPalette.muted}]}>{label}{preview&&showPreviewLabel?' · Sample':''}</Text>
 </View>;
}
export const conversationVisuals=StyleSheet.create({
 canvas:{flex:1,backgroundColor:conversationPalette.canvas},
 row:{flexDirection:'row',alignItems:'flex-start',gap:8},
 mine:{justifyContent:'flex-end'},
 column:{maxWidth:'76%',minWidth:0,alignItems:'flex-start'},
 ownColumn:{alignItems:'flex-end'},
 bubble:{paddingHorizontal:12,paddingVertical:10,backgroundColor:conversationPalette.incoming,borderRadius:8,maxWidth:'100%'},
 ownBubble:{backgroundColor:conversationPalette.outgoing,alignSelf:'flex-end'},
 text:{fontSize:14,lineHeight:20,color:conversationPalette.ink},
 sender:{fontSize:10,color:conversationPalette.muted,marginBottom:4},
 timestamp:{fontSize:9,color:conversationPalette.muted},
 avatar:{width:31,height:31,borderRadius:16,backgroundColor:'#EADFE6',alignItems:'center',justifyContent:'center'},
 composer:{flexDirection:'row',alignItems:'center',paddingHorizontal:5,paddingTop:3,gap:3,backgroundColor:conversationPalette.canvas},
 iconButton:{width:36,height:42,alignItems:'center',justifyContent:'center'},
 inputWrap:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',backgroundColor:'#FFF',borderRadius:7},
 input:{flex:1,minHeight:37,maxHeight:95,paddingHorizontal:9,paddingVertical:8,fontSize:14,color:conversationPalette.ink},
 inputAction:{width:34,height:38,justifyContent:'center',alignItems:'center'},
});
const s=StyleSheet.create({presence:{flexDirection:'row',alignItems:'center',gap:4,minWidth:0,flexShrink:1},dot:{width:6,height:6,borderRadius:3,backgroundColor:'#22C55E',flexShrink:0},label:{fontSize:10,lineHeight:15,color:conversationPalette.muted,flexShrink:1,fontWeight:'400'},online:{color:conversationPalette.online}});

// Explicit roles prevent the canvas and outgoing bubble mapping to the same pink token.
export function conversationStylesFor(dark:boolean):typeof conversationVisuals{
 if(!dark)return conversationVisuals;
 const p=darkConversationPalette;
 return {...conversationVisuals,canvas:{...conversationVisuals.canvas,backgroundColor:p.canvas},bubble:{...conversationVisuals.bubble,backgroundColor:p.incoming},ownBubble:{...conversationVisuals.ownBubble,backgroundColor:p.outgoing},composer:{...conversationVisuals.composer,backgroundColor:p.composer},inputWrap:{...conversationVisuals.inputWrap,backgroundColor:p.input},input:{...conversationVisuals.input,color:p.ink},avatar:{...conversationVisuals.avatar,backgroundColor:p.incoming},sender:{...conversationVisuals.sender,color:p.muted},timestamp:{...conversationVisuals.timestamp,color:p.muted},text:{...conversationVisuals.text,color:p.ink}};
}
