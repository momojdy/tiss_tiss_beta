import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from './stayzNavigationTypes';
import {StayzSheet} from './stayzSheet';
import {StayzRow} from './stayzRow';
import {StayzButton} from './stayzButton';
import {useStayzHost} from './stayzHostContext';
import {useStayzSettings} from './stayzSettingsContext';
import {useStayzTheme} from './stayzThemeContext';

export function StayzQuickMenu(){
 const [open,setOpen]=useState(false);
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const host=useStayzHost(),settings=useStayzSettings(),{colors}=useStayzTheme();
 const activate=(action:()=>void)=>{setOpen(false);action();};
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel="Open Stayz quick menu" accessibilityState={{expanded:open}} hitSlop={8} onPress={()=>setOpen(true)} style={{width:44,height:40,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3}}>
   {[5,7,10].map(size=><View key={size} style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.text}}/>)}
  </Pressable>
  <StayzSheet visible={open} title="Stayz" onClose={()=>setOpen(false)}>
   <StayzRow icon="home-outline" label="Wantiss Home" onPress={()=>activate(host.onExitToWantiss)} labelKey="stayz.QuickMenu.label.34d3b4ad73b2"/>
   <StayzRow icon="chatbubble-outline" label="Messages" onPress={()=>activate(()=>nav.navigate('Tabs',{screen:'Messages'}))} labelKey="stayz.QuickMenu.label.04d7b4833927"/>
   <StayzRow icon="notifications-outline" label="Notifications" onPress={()=>activate(()=>nav.navigate('Notifications'))} labelKey="stayz.QuickMenu.label.788011833a5a"/>
   <StayzRow icon="wallet-outline" label="Wallet" onPress={()=>activate(host.onOpenWallet)} labelKey="stayz.QuickMenu.label.d1c9a01d57e9"/>
   <StayzRow icon="heart-outline" label="Saved" onPress={()=>activate(()=>nav.navigate('Tabs',{screen:'Saved'}))} labelKey="stayz.QuickMenu.label.b5c120b316c2"/>
   <StayzRow icon="calendar-outline" label="My stays" onPress={()=>activate(()=>nav.navigate('Tabs',{screen:'Stays'}))} labelKey="stayz.QuickMenu.label.352b4708745d"/>
   <StayzRow icon="help-circle-outline" label="Help and feedback" onPress={()=>activate(()=>nav.navigate('Help'))} labelKey="stayz.QuickMenu.label.71d1ee581af2"/>
   <StayzRow icon="briefcase-outline" label="Business Space" onPress={()=>activate(host.onListProperty)} labelKey="stayz.QuickMenu.label.4c6e42ad0de6"/>
   <StayzRow icon={settings.dark?'sunny-outline':'moon-outline'} label="Dark mode" value={settings.dark?'On':'Off'} onPress={()=>activate(()=>settings.setDark(!settings.dark))} labelKey="stayz.QuickMenu.label.9b7878aef90b"/>
   <StayzButton title="Cancel" kind="secondary" onPress={()=>setOpen(false)} cmsKey="stayz.QuickMenu.title.19766ed6ccb2"/>
  </StayzSheet>
 </>;
}
