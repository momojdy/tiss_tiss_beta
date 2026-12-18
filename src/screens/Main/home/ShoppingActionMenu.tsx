import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useShoppingStorefrontTheme} from './discovery/PreviewStorefrontScreen';

export function ShoppingActionMenu({actions,onClose}:{actions:{label:string;icon:React.ComponentProps<typeof MaterialCommunityIcons>['name'];onPress:()=>void}[];onClose:()=>void}){
 const {styles,colors}=useShoppingStorefrontTheme();
 const insets=useSafeAreaInsets();
 return <View style={[StyleSheet.absoluteFill,{justifyContent:'flex-end',zIndex:30}]} accessibilityViewIsModal>
  <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} style={styles.scrim}/>
  <View style={[styles.sheet,{paddingBottom:Math.max(insets.bottom,12)}]}>
   <View style={styles.sheetHandle}/>
   <View style={styles.menuGrid}>{actions.map(action=><Pressable key={action.label} accessibilityRole="button"
    style={styles.menuItem} onPress={()=>{onClose();action.onPress();}}>
    <View style={styles.menuIcon}><MaterialCommunityIcons name={action.icon} size={20} color={colors.ink}/></View>
    <Text style={styles.menuText}>{action.label}</Text>
   </Pressable>)}</View>
   <Pressable accessibilityRole="button" style={styles.cancel} onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></Pressable>
  </View>
 </View>;
}
