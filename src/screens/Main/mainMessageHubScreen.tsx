import {useCommerceTheme} from '../../shared/appearance/commerceStyles';
import {useFeaturePalette} from '../../shared/featurePalette/useFeaturePalette';
import React, { useState, useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {MessageHeaderIcon} from '../../shared/messaging/MessageHeaderIcon';
import MessagesScreen from './mainMessagesScreen';
import NotificationsScreen from './mainNotificationsScreen';
import type {QuickMenuAction,QuickMenuInbox} from '../../shared/quickMenu/menuContract';

const MAGENTA = '#BF008E';
export default function MessageHubScreen({ initialTab = 'messages', onBack, onMessagesPress, onNotificationsPress, unreadMessages, unreadNotifications, onNotificationNavigate, onOpenShop, onOpenHelpPay, onUniversalAction, onOpenGoodiesRoute, inbox }: {
  initialTab?: 'messages' | 'notifications';
  onBack: () => void;
  onMessagesPress: () => void;
  onNotificationsPress: () => void;
  unreadMessages: number;
  unreadNotifications: number;
  onNotificationNavigate?: (screen: string, conversationId?: string) => void;
  onOpenShop?: (storeId:string)=>void;
  onOpenHelpPay?: (requestId:string,conversationId?:string)=>void;
  onUniversalAction?: (action:QuickMenuAction,conversationId:string)=>void;
  onOpenGoodiesRoute?: (route:string,conversationId:string)=>void;
  inbox?: QuickMenuInbox;
}) {
  const {styles:s,colors,dark}=useMessageTheme();
  const MAGENTA=colors.accent;
  const palette=useFeaturePalette('general',dark);
  const active=dark?colors.accent:palette.selectedIndicator??palette.accent;
  const inactive=dark?colors.muted:palette.unselectedIndicator??palette.secondary;
  const [tab, setTab] = useState(initialTab);
  const [detailOpen,setDetailOpen] = useState(false);
  const [actions,setActions] = useState<{contacts:()=>void;search:()=>void;menu:()=>void}|null>(null);
  const receiveActions = useCallback((next:{contacts:()=>void;search:()=>void;menu:()=>void})=>setActions(next),[]);
  return <View style={s.root}>
    {!(tab==='messages'&&detailOpen)&&<View style={s.header} testID="activity-compact-header">
      <Pressable onPress={onBack} hitSlop={6} style={s.back} accessibilityRole="button" accessibilityLabel="Back"><MessageHeaderIcon name="back" size={20} color={colors.ink}/></Pressable>
      <View style={s.tabs} accessibilityRole="tablist">
        <Pressable testID="activity-messages-tab" accessibilityRole="tab" accessibilityLabel={'Messages'+(unreadMessages>0?', '+unreadMessages+' unread':'')} aria-selected={tab==='messages'} accessibilityState={{selected:tab==='messages'}} onPress={()=>setTab('messages')} style={[s.tab,tab==='messages'&&[s.selected,active?{borderBottomColor:active}:null]]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.tabText,tab==='messages'&&s.selectedText,{color:tab==='messages'?(active??MAGENTA):(inactive??'#827783')}]}>Messages</Text>
          {unreadMessages>0?<Text style={[s.unread,{color:active??MAGENTA}]}>{unreadMessages>99?'99+':unreadMessages}</Text>:null}
        </Pressable>
        <Pressable testID="activity-notifications-tab" accessibilityRole="tab" accessibilityLabel={'Notifications'+(unreadNotifications>0?', '+unreadNotifications+' unread':'')} aria-selected={tab==='notifications'} accessibilityState={{selected:tab==='notifications'}} onPress={()=>{setActions(null);setTab('notifications');}} style={[s.tab,tab==='notifications'&&[s.selected,active?{borderBottomColor:active}:null]]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.tabText,tab==='notifications'&&s.selectedText,{color:tab==='notifications'?(active??MAGENTA):(inactive??'#827783')}]}>Notifications</Text>
          {unreadNotifications>0?<Text style={[s.unread,{color:active??MAGENTA}]}>{unreadNotifications>99?'99+':unreadNotifications}</Text>:null}
        </Pressable>
      </View>
      {tab==='messages'&&<View style={s.actions}>
        <View pointerEvents="none" style={[s.actionPill,{backgroundColor:dark?'#302838':'#F6F0F3'}]}/>
        <Pressable testID="activity-contacts" accessibilityRole="button" accessibilityLabel="Contacts" disabled={!actions} onPress={actions?.contacts} style={s.action}><MessageHeaderIcon name="contacts" size={22} color={colors.ink}/></Pressable>
        <Pressable testID="activity-search" accessibilityRole="button" accessibilityLabel="Search conversations" disabled={!actions} onPress={actions?.search} style={s.action}><MessageHeaderIcon name="search" size={23} color={colors.ink}/></Pressable>
        <Pressable testID="activity-actions" accessibilityRole="button" accessibilityLabel="Message actions" disabled={!actions} onPress={actions?.menu} style={s.action}><MessageHeaderIcon name="plus" size={24} color={colors.ink}/></Pressable>
      </View>}
    </View>}
    <View style={s.content}>
      {tab==='messages'
        ? <MessagesScreen embedded onOpenShop={onOpenShop} onOpenHelpPay={onOpenHelpPay} onUniversalAction={onUniversalAction} onOpenGoodiesRoute={onOpenGoodiesRoute} inbox={inbox} onDetailChange={setDetailOpen} onHeaderActions={receiveActions} onBack={onMessagesPress} />
        : <NotificationsScreen embedded onBack={onNotificationsPress} onNavigate={onNotificationNavigate || ((screen)=>{if(screen==='messages')onMessagesPress();else onNotificationsPress();})}/>}
    </View>
  </View>;
}
const lightMessagingPalette={ink:'#302631',muted:'#827783',accent:MAGENTA};
const useMessageTheme=()=>useCommerceTheme(s,lightMessagingPalette);
const s=StyleSheet.create({
  root:{flex:1,backgroundColor:'#FFFFFF'},
  header:{height:100,paddingHorizontal:8,paddingBottom:0,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'flex-end',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9',gap:3},
  back:{width:32,height:46,alignItems:'center',justifyContent:'center'},
  tabs:{flex:1,minWidth:0,flexDirection:'row',alignItems:'stretch',gap:2},
  tab:{flex:1,minWidth:0,height:46,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2,borderBottomWidth:2,borderBottomColor:'transparent'},
  selected:{borderBottomColor:MAGENTA},
  tabText:{flexShrink:1,fontSize:14,fontWeight:'500',color:'#827783'},
  selectedText:{color:MAGENTA,fontWeight:'600'},
  unread:{fontSize:9,fontWeight:'500'},
  actions:{flexDirection:'row',alignItems:'center',position:'relative'},
  actionPill:{position:'absolute',top:6,bottom:6,left:0,right:0,borderRadius:12},
  action:{width:32,height:46,alignItems:'center',justifyContent:'center'},
  content:{flex:1}
});
