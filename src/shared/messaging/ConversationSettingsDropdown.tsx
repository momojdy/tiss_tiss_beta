import React from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';

type Key='products'|'media'|'pin'|'mute'|'clear'|'block'|'members';
const paths:Record<Key,string>={
 products:'M5 8h14l2 12H3zM8 9V6a4 4 0 0 1 8 0v3',
 media:'M3 5h15v14H3zM6 16l4-5 3 3 2-2 3 3M12 9h.1M7 2h14v14',
 pin:'m9 3 12 12-3 1-4-2-4 4-4-4 4-4-2-4zM8 16l-5 5',
 mute:'M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9ZM10 21h4',
 clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 block:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM6 6l12 12',
 members:'M4 20v-3a5 4 0 0 1 10 0v3M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 6a3 3 0 0 1 0 6M16 15a4 4 0 0 1 4 4v1',
};
export function ConversationSettingsDropdown({shop=false,pinned,muted,blocked,busy=false,canBlock=true,onClose,onProducts,onMedia,onPin,onMute,onClear,onBlock,onMembers}:{
 shop?:boolean;pinned:boolean;muted:boolean;blocked:boolean;busy?:boolean;canBlock?:boolean;
 onClose:()=>void;onProducts:()=>void;onMedia:()=>void;onPin:()=>void;onMute:()=>void;onClear:()=>void;onBlock:()=>void;onMembers?:()=>void;
}){
 const insets=useSafeAreaInsets(),{width}=useWindowDimensions();
 const items:{key:Key;label:string;run:()=>void;disabled?:boolean;selected?:boolean}[]=[
  {key:'products',label:'Shared products',run:onProducts},
  {key:'media',label:'Shared media',run:onMedia},
  {key:'pin',label:pinned?'Unpin conversation':'Pin conversation',run:onPin,disabled:busy,selected:pinned},
  {key:'mute',label:muted?'Unmute conversation':'Mute conversation',run:onMute,disabled:busy,selected:muted},
  ...(onMembers?[{key:'members' as const,label:'Group members',run:onMembers}]:[]),
  {key:'clear',label:'Clear chat history',run:onClear,disabled:busy},
  ...(canBlock?[{key:'block' as const,label:shop?(blocked?'Remove from blacklist':'Add to blacklist'):(blocked?'Unblock messages':'Block messages'),run:onBlock,disabled:busy,selected:blocked}]:[]),
 ];
 return <View style={s.layer} accessibilityViewIsModal testID="conversation-settings-dropdown">
  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss conversation settings" style={StyleSheet.absoluteFill} onPress={onClose}/>
  <View style={[s.menu,{top:insets.top+48,right:12,maxWidth:width-24}]}>
   {items.map(item=><Pressable key={item.key} testID={'conversation-menu-'+item.key} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{disabled:!!item.disabled,selected:!!item.selected}} disabled={item.disabled} onPress={()=>{onClose();item.run();}} style={[s.row,item.key==='clear'&&s.separator,item.disabled&&{opacity:.45}]}>
    <Svg accessible={false} width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="#FFF" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"><Path d={paths[item.key]}/>{item.key==='mute'&&muted?<Path d="M3 3l18 18"/>:null}</Svg>
    <Text style={s.label}>{item.label}</Text>
   </Pressable>)}
  </View>
 </View>;
}
const s=StyleSheet.create({layer:{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:60,elevation:12},menu:{position:'absolute',width:218,backgroundColor:'#292630',borderRadius:8,paddingVertical:4,shadowColor:'#000',shadowOpacity:.12,shadowRadius:7,shadowOffset:{width:0,height:3},elevation:5},row:{minHeight:42,flexDirection:'row',alignItems:'center',paddingHorizontal:13,paddingVertical:9,gap:11},label:{color:'#FFF',fontSize:13,lineHeight:18,fontWeight:'400',flex:1},separator:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,.14)'}});
