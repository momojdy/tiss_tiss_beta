import { WalletPageHeader } from './WalletPageHeader';
import {useWalletTheme,walletForeground} from '../../shared/appearance/walletStyles';
import {featureOrigin,originIndicator,contrastInk,type Feature} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

const SAGE_TINT = '#DCE8D2';
const OLIVE = '#1A2517';
const BADGE = '#C2148A';

type IconName = 'bell-outline' | 'help-circle-outline' | 'qrcode-scan';

function HeaderIconButton({ icon, onPress, badgeCount = 0, badgeColor = BADGE, label }: {
  icon: IconName; onPress: () => void; badgeCount?: number; badgeColor?: string; label: string;
}) {
  const {styles,dark}=useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.iconButton}>
      <View style={styles.iconStack}>
        <MaterialCommunityIcons name={icon} size={20} color={walletForeground(OLIVE,dark)} />
        {badgeCount > 0 && (
          <View style={[styles.badge, {backgroundColor: badgeColor}]}>
            <Text style={[styles.badgeText, {color: contrastInk(badgeColor)}]}>{badgeCount >= 100 ? '99+' : String(badgeCount)}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export default function WalletHeader({ onBack, onNotificationsPress, onHelpPress, onScanPress }: {
  onBack: () => void; onNotificationsPress?: () => void; onHelpPress?: () => void; onScanPress?: () => void;
}) {
  const {styles,dark}=useStyles();
  const palette=usePaletteDocument(), mode=dark?'dark':'light';
  const [unread, setUnread] = useState<{count:number;origin?:Feature}>({count:0});
  const badgeColor=originIndicator(palette,unread.origin,mode,'notificationIndicator',BADGE);

  useEffect(() => {
    let active = true;
    const fetchUnreadCount = async () => {
      try {
        const { count, data, error } = await supabase.from('wallet_notifications')
          .select('metadata', { count: 'exact' })
          .eq('read', false);
        if (!error && active) {
          const origins=new Set((data??[]).map(row=> {
            const raw=row.metadata?.feature_name??row.metadata?.source_feature;
            return raw ? featureOrigin(raw) : 'wallet';
          }));
          const origin = count===data?.length && origins.size===1 ? [...origins][0] : undefined;
          setUnread({count:count??0,origin});
        }
      } catch {}
    };
    fetchUnreadCount();
    return () => { active = false; };
  }, []);

  return (
    <WalletPageHeader title="Wallet" onBack={onBack} right={
      <View style={styles.rightSide}>
        <HeaderIconButton icon="qrcode-scan" label="Scan Help Pay QR" onPress={onScanPress ?? (() => {})} />
        <HeaderIconButton icon="bell-outline" label="Notifications" badgeCount={unread.count} badgeColor={badgeColor} onPress={onNotificationsPress ?? (() => {})} />
        <HeaderIconButton icon="help-circle-outline" label="Help" onPress={onHelpPress ?? (() => {})} />
      </View>
    } />
  );
}

const useStyles=()=>useWalletTheme(styles);
const styles = StyleSheet.create({
  rightSide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconButton: { width: 36, height: 36, borderRadius: 12, backgroundColor: SAGE_TINT, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  iconStack: { position: 'relative', width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 15, minHeight: 15, paddingHorizontal: 3, paddingVertical: 1, borderRadius: 8, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '500', lineHeight: 8, textAlign: 'center' },
});
