import { useMeCopy } from './useMeCopy';
import {useMainStyles} from '../../shared/appearance/mainStyles';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
const ASSETS = 'https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/';
type Props = { onPressFarm?: () => void; onPressEarnPoints?: () => void; onPressCheckIn?: () => void; onPressPlayWin?: () => void; onPressSubscriptions?: () => void };
export default function MeServicesRow({ onPressFarm, onPressEarnPoints, onPressCheckIn, onPressPlayWin, onPressSubscriptions }: Props) {const t = useMeCopy();const styles = useMeStyles();
  const items = [
    { image: `${ASSETS}MainMeWantissFarm.PNG`, label: 'Wantiss Farm', onPress: onPressFarm },
    { image: `${ASSETS}MainMeEarnPoints.PNG`, label: 'Earn Points', onPress: onPressEarnPoints },
    { image: `${ASSETS}MainMeCheckInRewards.PNG`, label: 'Check-in Rewards', onPress: onPressCheckIn },
    { image: `${ASSETS}MainMePlay-win.PNG`, label: 'Play & Win', onPress: onPressPlayWin },
    { image: `${ASSETS}MainMeSubs.PNG`, label: 'Subscriptions', onPress: onPressSubscriptions },
  ];
  return <View style={styles.container}><View style={styles.row}>{items.map(item => <Pressable key={item.label} style={styles.item} onPress={item.onPress} hitSlop={5}><Image source={{ uri: item.image }} style={styles.asset} resizeMode="contain" /><Text style={styles.label} numberOfLines={2}>{t(item.label)}</Text></Pressable>)}</View></View>;
}
const useMeStyles=()=>useMainStyles(styles);
const styles = StyleSheet.create({ container: { marginTop: 14, paddingHorizontal: 12 }, row: { flexDirection: 'row', marginTop: 5 }, item: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' }, asset: { width: 54, height: 46 }, label: { marginTop: 3, minHeight: 25, fontSize: 10, lineHeight: 12, color: '#3A2A35', fontWeight: '400', textAlign: 'center' } });