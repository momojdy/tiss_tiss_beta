import { QUICK_MENU_DOT_SIZES } from '../../shared/quickMenu/FloatingQuickMenuButton';
import { WalletPageHeader } from './WalletPageHeader';
import {useWalletTheme,walletForeground} from '../../shared/appearance/walletStyles';
import {originIndicator,contrastInk,type Feature} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const SAGE_TINT = '#DCE8D2';
const OLIVE = '#1A2517';
const BADGE = '#C2148A';

type IconName = 'bell-outline' | 'qrcode-scan';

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

export default function WalletHeader({ onBack, onNotificationsPress, onQuickMenuPress, onWalletQrPress, unread }: {
  onBack: () => void; onNotificationsPress?: () => void; onQuickMenuPress?: () => void; onWalletQrPress?: () => void;
  unread: { count: number; origin?: Feature };
}) {
  const {styles,dark}=useStyles();
  const palette=usePaletteDocument(), mode=dark?'dark':'light';
  const badgeColor=originIndicator(palette,unread.origin,mode,'notificationIndicator',BADGE);

  return (
    <WalletPageHeader title="Wallet" home onBack={onBack} right={
      <View style={styles.rightSide}>
        <HeaderIconButton icon="qrcode-scan" label="My Wallet QR" onPress={onWalletQrPress ?? (() => {})} />
        <HeaderIconButton icon="bell-outline" label="Notifications" badgeCount={unread.count} badgeColor={badgeColor} onPress={onNotificationsPress ?? (() => {})} />
        {onQuickMenuPress ? (
          <Pressable testID="wallet-quick-menu" accessibilityRole="button" accessibilityLabel="Open Wantiss quick menu"
            onPress={onQuickMenuPress} style={[styles.iconButton, styles.dots]}>
            {QUICK_MENU_DOT_SIZES.map(size => (
              <View key={size} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: walletForeground(OLIVE, dark) }} />
            ))}
          </Pressable>
        ) : null}
      </View>
    } />
  );
}

const useStyles=()=>useWalletTheme(styles);
const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 3 },
  rightSide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconButton: { width: 36, height: 36, borderRadius: 12, backgroundColor: SAGE_TINT, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  iconStack: { position: 'relative', width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 15, minHeight: 15, paddingHorizontal: 3, paddingVertical: 1, borderRadius: 8, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '500', lineHeight: 8, textAlign: 'center' },
});
