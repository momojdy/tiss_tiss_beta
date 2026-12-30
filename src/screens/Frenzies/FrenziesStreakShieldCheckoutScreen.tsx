import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text } from '../../components/frenzies/FrenziesText';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '../../components/frenzies/FrenziesLineIcon';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';

const tx = (size: number, family: string, color: string = colors.textPrimary) => ({
  fontFamily: family, fontSize: size, lineHeight: size * 1.21, color, includeFontPadding: false,
});

type Method = 'card' | 'wallet' | 'moncash' | 'natcash' | 'apple' | 'google' | 'paypal';

function MethodRow({ method, title, subtitle, selected, onPress, logo, compact, logoOnly }: {
  method: Method; title: string; subtitle?: string; selected: boolean; onPress: () => void; logo?: React.ReactNode; compact?: boolean; logoOnly?: boolean;
}) {
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  if (logoOnly) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={styles.logoOnlyPressable}>
        <View style={[styles.walletLogoTile, selected && styles.walletLogoSelected]}>
          {logo}
          {selected && (
            <View style={styles.logoCheck}>
              <MaterialCommunityIcons name="check" size={12} color={colors.white} />
            </View>
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} style={[styles.methodRow, selected && styles.methodSelected]}>
      <View style={styles.methodCopy}>
        <Text style={tx(14, fonts.semibold, theme.textPrimary)}>{title}</Text>
        {!!subtitle && <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 3 }]}>{subtitle}</Text>}
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioDot} />}
      </View>
    </Pressable>
  );
}

export default function FrenziesStreakShieldCheckoutScreen({
  onBack, quantity = 5, total = 1,
}: { onBack?: () => void; quantity?: number; total?: number }) {
  const { tr, usd } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const [selectedMethod, setSelectedMethod] = useState<Method>('wallet');

  return (
    <View style={styles.safe}>
      <FrenziesPage
        header={<FrenziesHeader title={tr('Checkout')} onBack={onBack} showPoints={false} />}
        contentStyle={styles.content}
      >
        <Text style={tx(24, fonts.bold, theme.textPrimary)}>{tr('Review your selection')}</Text>
        <Text style={[tx(13, fonts.regular, theme.textSecondary), { marginTop: 7 }]}>
          {tr('Payment methods are shown for reference only.')}</Text>

        <View style={styles.summary}>
          <View style={styles.icon}><MaterialCommunityIcons name="shield-check" size={25} color={colors.textPrimary} /></View>
          <View style={styles.summaryCopy}>
            <Text style={tx(17, fonts.bold, theme.textPrimary)}>{quantity === 1 ? tr('1 Streak Shield') : tr('{count} Streak Shields', { count: quantity })}</Text>
            <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 4 }]}>{tr('Virtual item for your Frenzies streak')}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={tx(15, fonts.bold, theme.textPrimary)}>{tr('Payment method')}</Text>

          <Text style={[tx(13, fonts.semibold, theme.textPrimary), { marginTop: 12 }]}>{tr('Bank card')}</Text>
          <View style={[styles.methods, styles.bankCardMethods, styles.flatMethods, { marginTop: 9 }]}>
            <MethodRow method="card" title={tr('Bank card')} selected={selectedMethod === 'card'} onPress={() => setSelectedMethod('card')} compact />
          </View>

          <Text style={[tx(13, fonts.semibold, theme.textPrimary), { marginTop: 20 }]}>{tr('Wantiss Wallet')}</Text>
          <View style={[styles.methods, styles.flatMethods, { marginTop: 9 }]}>
            <MethodRow
              method="wallet"
              title={tr('Wantiss Wallet')}
              subtitle={tr('Use your available Wallet balance')}
              selected={selectedMethod === 'wallet'}
              onPress={() => setSelectedMethod('wallet')}
              compact
            />
          </View>

          <Text style={[tx(13, fonts.semibold, theme.textPrimary), { marginTop: 20 }]}>{tr('Digital wallets')}</Text>
          <View style={{ marginTop: 9 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalMethods}>
              <MethodRow method="moncash" title="MonCash" selected={selectedMethod === 'moncash'} onPress={() => setSelectedMethod('moncash')} logo={<Text style={styles.walletLogo}>MC</Text>} logoOnly />
              <MethodRow method="natcash" title="NatCash" selected={selectedMethod === 'natcash'} onPress={() => setSelectedMethod('natcash')} logo={<Text style={styles.walletLogo}>NC</Text>} logoOnly />
              <MethodRow method="apple" title="Apple Pay" selected={selectedMethod === 'apple'} onPress={() => setSelectedMethod('apple')} logo={<Text style={styles.walletLogo}></Text>} logoOnly />
              <MethodRow method="google" title="Google Pay" selected={selectedMethod === 'google'} onPress={() => setSelectedMethod('google')} logo={<Text style={styles.walletLogo}>G</Text>} logoOnly />
              <MethodRow method="paypal" title="PayPal" selected={selectedMethod === 'paypal'} onPress={() => setSelectedMethod('paypal')} logo={<Text style={styles.walletLogo}>P</Text>} logoOnly />
            </ScrollView>
          </View>
        </View>

        <View style={styles.totalCard}>
          <View style={styles.row}><Text style={tx(13, fonts.regular, theme.textSecondary)}>{tr(quantity === 1 ? 'Streak Shield' : 'Streak Shields')}</Text><Text style={tx(14, fonts.semibold, theme.textPrimary)}>{quantity}</Text></View>
          <View style={[styles.row, { marginTop: 12 }]}><Text style={tx(13, fonts.regular, theme.textSecondary)}>{tr('Total')}</Text><Text style={tx(21, fonts.bold, theme.textPrimary)}>{usd(total, 2)}</Text></View>
        </View>

        <View style={styles.notice}>
          <MaterialCommunityIcons name="shield-alert-outline" size={20} color={colors.textPrimary} />
          <Text style={[tx(12, fonts.regular, theme.textSecondary), { flex: 1, marginLeft: 9 }]}>
            {tr('Purchases are not available yet. No payment will be taken.')}</Text>
        </View>

        <Pressable disabled accessibilityState={{ disabled: true }} style={[styles.pay, { opacity: 0.5 }]}>
          <Text style={tx(15, fonts.bold)}>{tr('Payment unavailable')}</Text>
        </Pressable>
      </FrenziesPage>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { paddingHorizontal: 18, paddingBottom: 40, paddingTop: 15 },
  summary: { marginTop: 22, backgroundColor: colors.white, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rankings.cardBorder },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
  summaryCopy: { flex: 1, marginLeft: 12 },
  section: { marginTop: 22 },
  methods: { marginTop: 10, backgroundColor: colors.white, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rankings.cardBorder, overflow: 'hidden' },
  bankCardMethods: { height: 204 },
  flatMethods: { borderWidth: 0, borderColor: 'transparent' },
  horizontalMethods: { padding: 10, gap: 14 },
  verticalMethods: { padding: 0 },
  methodRow: { minHeight: 68, paddingHorizontal: 13, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rankings.rowBorder },
  methodSelected: { backgroundColor: '#F4F8EF' },
  logoOnlyPressable: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  walletLogoTile: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#F5F6F3', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: 'transparent' },
  walletLogoSelected: { borderColor: '#B9C9AE', backgroundColor: '#F4F8EF' },
  logoCheck: { position: 'absolute', top: -4, right: -4, width: 19, height: 19, borderRadius: 10, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center' },
  walletLogo: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },

  methodCopy: { flex: 1 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: '#B8BDB5', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: colors.textPrimary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.textPrimary },
  emptyAction: { height: 46, marginTop: 8, borderRadius: 13, backgroundColor: '#F3F7EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  appleLogo: { fontSize: 25, color: colors.textPrimary, fontWeight: '500' },
  gPayLogo: { fontSize: 22, fontWeight: '700', color: '#4285F4' },
  paypalLogo: { fontSize: 22, fontWeight: '800', color: '#003087' },
  totalCard: { marginTop: 16, backgroundColor: colors.white, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rankings.cardBorder },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notice: { marginTop: 14, padding: 14, borderRadius: 15, backgroundColor: colors.streak.shieldPill, flexDirection: 'row', alignItems: 'flex-start' },
  pay: { height: 50, marginTop: 18, borderRadius: 14, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  summary: { ...lightStyles.summary, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  methods: { ...lightStyles.methods, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  totalCard: { ...lightStyles.totalCard, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  walletLogoTile: { ...lightStyles.walletLogoTile, backgroundColor: night.rankings.avatarBg },
  methodSelected: { ...lightStyles.methodSelected, backgroundColor: night.flow.selected },
  walletLogoSelected: { ...lightStyles.walletLogoSelected, backgroundColor: night.flow.selected },
  emptyAction: { ...lightStyles.emptyAction, backgroundColor: night.flow.selected },
  methodRow: { ...lightStyles.methodRow, borderBottomColor: night.rankings.rowBorder },
  walletLogo: { ...lightStyles.walletLogo, color: night.textPrimary },
  radioSelected: { ...lightStyles.radioSelected, borderColor: night.flow.action },
  radioDot: { ...lightStyles.radioDot, backgroundColor: night.flow.action },
};
