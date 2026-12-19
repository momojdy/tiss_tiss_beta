import { useMeCopy } from './useMeCopy';
import {useMainAppearance} from '../../shared/appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../../shared/appearance/mainStyles';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {MeActionIcon} from './MeActionIcon';

type Props = { onPressExpress?: () => void; onPressFavorites?: () => void; onPressFollowedShops?: () => void; onPressBrowsingHistory?: () => void };

export default function MeQuickLinksRow({ onPressExpress, onPressFavorites, onPressFollowedShops, onPressBrowsingHistory }: Props) {const {dark}=useMainAppearance();const t = useMeCopy();const styles = useMeStyles();
  const items = [
    { icon: 'favorites' as const, label: 'Favorites', onPress: onPressFavorites },
    { icon: 'followed-shops' as const, label: 'Followed Shops', onPress: onPressFollowedShops },
    { icon: 'footprints' as const, label: 'Footprints', onPress: onPressBrowsingHistory },
  ];
  return <View style={styles.container}><Pressable style={styles.item} onPress={onPressExpress} hitSlop={6}><MeActionIcon name="express" size={22} color={dark?MAIN_DARK.ink:'#25232A'}/><Text style={styles.label} adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={2}>{t("Express")}</Text></Pressable>{items.map(item => <Pressable key={item.label} style={styles.item} onPress={item.onPress} hitSlop={6}><MeActionIcon name={item.icon} size={22} color={dark?MAIN_DARK.ink:'#25232A'}/><Text style={styles.label} adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={2}>{t(item.label)}</Text></Pressable>)}</View>;
}
const useMeStyles=()=>useMainStyles(styles);
const styles=StyleSheet.create({container:{flexDirection:'row',marginTop:16,paddingHorizontal:8},item:{flex:1,alignItems:'center',justifyContent:'center'},label:{marginTop:6,fontSize:10.5,lineHeight:13,color:'#1C1C1C',fontWeight:'400',textAlign:'center'}});