import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text } from '../../components/frenzies/FrenziesText';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '../../components/frenzies/FrenziesLineIcon';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';

const PACKAGES = [
  { quantity: 1, badge: '', price: 0.25 },
  { quantity: 5, badge: 'Best value', price: 1.00 },
  { quantity: 10, badge: 'Save 30%', price: 1.75 },
  { quantity: 25, badge: 'Save 36%', price: 4.00 },
];

const tx = (size: number, family: string, color: string = colors.textPrimary) => ({ fontFamily: family, fontSize: size, lineHeight: size * 1.21, color, includeFontPadding: false });

export default function FrenziesGetStreakShieldScreen({ onBack, onCheckout }: { onBack?: () => void; onCheckout?: (quantity: number, total: number) => void }) {
  const { tr, usd, shields } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const [selectedQuantity, setSelectedQuantity] = useState(5);
  const selectedPackage = PACKAGES.find((pkg) => pkg.quantity === selectedQuantity) ?? PACKAGES[1];
  return (
    <View style={styles.safe}>
      <FrenziesPage
        header={<FrenziesHeader title={tr('Get Streak Shield')} onBack={onBack} showPoints={false} />}
        contentStyle={styles.content}
      >
        <View style={styles.hero}>
          <View style={styles.iconWrap}><MaterialCommunityIcons name="shield-check-outline" size={40} color={colors.textPrimary} /></View>
          <Text style={tx(24, fonts.bold, theme.textPrimary)}>{tr('Keep your streak safe')}</Text>
          <Text style={[tx(14, fonts.regular, theme.textSecondary), styles.heroText]}>{tr('Get a Streak Shield and protect your current win streak from one loss.')}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.smallIcon}><MaterialCommunityIcons name="shield-check" size={23} color={colors.textPrimary} /></View>
            <View style={styles.copy}>
              <Text style={tx(17, fonts.bold, theme.textPrimary)}>{tr('1 Streak Shield')}</Text>
              <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 4 }]}>{tr('Ready to activate before a match.')}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          {['Protects one current win streak loss.','Consumed only when it saves your streak.','Your streak continues after the shield is used.'].map((item) => (
            <View key={item} style={styles.point}>
              <MaterialCommunityIcons name="check-circle-outline" size={19} color={colors.streak.flameBadgeBg} />
              <Text style={[tx(13, fonts.regular, theme.textPrimary), { marginLeft: 9, flex: 1 }]}>{tr(item)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={tx(18, fonts.bold, theme.textPrimary)}>{tr('Choose a package')}</Text>
          <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 4 }]}>{tr('Example prices only. Purchases are unavailable.')}</Text>
        </View>
        <View style={styles.packages}>
          {PACKAGES.map((pkg) => (
            <Pressable key={pkg.quantity} onPress={() => setSelectedQuantity(pkg.quantity)} style={[styles.package, pkg.quantity === 5 && styles.packageFeatured, selectedQuantity === pkg.quantity && styles.packageSelected]}>
              <View style={styles.packageIcon}><MaterialCommunityIcons name="shield-check" size={21} color={colors.textPrimary} /></View>
              <View style={styles.packageCopy}>
                <Text style={tx(16, fonts.bold, theme.textPrimary)}>{shields(pkg.quantity)}</Text>
                <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 3 }]}>{tr('{price} total', { price: usd(pkg.price, 2) })}</Text>
              </View>
              {pkg.badge ? <View style={styles.badge}><Text style={tx(10, fonts.bold, colors.textPrimary)}>{tr(pkg.badge)}</Text></View> : null}
            </Pressable>
          ))}
        </View>
        <View style={styles.ruleCard}>
          <View style={styles.ruleTitleRow}><MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.streak.flameBadgeBg} /><Text style={[tx(15, fonts.bold), { marginLeft: 8, flex: 1 }]}>{tr('Important: shields cannot be used consecutively')}</Text></View>
          <Text style={[tx(13, fonts.regular, colors.textSecondary), { marginTop: 8 }]}>{tr('A shield can protect one loss and keep your streak alive. After a shield is used, your next match must be played without a shield. You can use another shield again after that match.')}</Text>
        </View>

        <Pressable onPress={() => onCheckout?.(selectedPackage.quantity, selectedPackage.price)} style={styles.cta}>
          <Text style={tx(15, fonts.bold)}>{tr('Get {package}', { package: shields(selectedPackage.quantity) })}</Text>
        </Pressable>
      </FrenziesPage>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { paddingHorizontal: 18, paddingBottom: 40 },
  hero: { alignItems: 'center', paddingTop: 15, paddingBottom: 22 },
  iconWrap: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  heroText: { textAlign: 'center', marginTop: 8, maxWidth: 320, lineHeight: 20 },
  card: { backgroundColor: colors.white, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rankings.cardBorder, padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  smallIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginLeft: 12 },
  divider: { height: 1, backgroundColor: colors.rankings.rowBorder, marginVertical: 16 },
  point: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  sectionHeader: { marginTop: 22, marginBottom: 12 },
  packages: { gap: 10 },
  package: { minHeight: 72, backgroundColor: colors.white, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rankings.cardBorder, padding: 13, flexDirection: 'row', alignItems: 'center' },
  packageFeatured: {},
  packageSelected: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.streak.flameBadgeBg },
  packageIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
  packageCopy: { flex: 1, marginLeft: 11 },
  badge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.streak.shieldPill },
  ruleCard: { marginTop: 14, backgroundColor: colors.streak.shieldPill, borderRadius: 16, padding: 15 },
  ruleTitleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  cta: { height: 50, marginTop: 18, borderRadius: 14, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  card: { ...lightStyles.card, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  package: { ...lightStyles.package, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  divider: { ...lightStyles.divider, backgroundColor: night.rankings.rowBorder },
};
