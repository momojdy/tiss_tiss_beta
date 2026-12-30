import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text } from '../../components/frenzies/FrenziesText';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '../../components/frenzies/FrenziesLineIcon';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';

const tx = (size: number, family: string, color: string = colors.textPrimary) => ({ fontFamily: family, fontSize: size, lineHeight: size * 1.21, color, includeFontPadding: false });

export default function FrenziesStreakShieldScreen({ onBack, onGetShield }: { onBack?: () => void; onGetShield?: () => void }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  return (
    <View style={styles.safe}>
      <FrenziesPage
        header={<FrenziesHeader title={tr('Streak Shield')} onBack={onBack} showPoints={false} />}
        contentStyle={styles.content}
      >
        <View style={styles.hero}>
          <View style={styles.iconWrap}><MaterialCommunityIcons name="shield-check-outline" size={38} color={colors.textPrimary} /></View>
          <Text style={tx(24, fonts.bold, theme.textPrimary)}>{tr('Protect your streak')}</Text>
          <Text style={[tx(14, fonts.regular, theme.textSecondary), styles.heroText]}>{tr('A Streak Shield protects your current win streak when you lose a match.')}</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.smallIcon}><MaterialCommunityIcons name="shield-check" size={22} color={colors.textPrimary} /></View>
            <View style={styles.copy}>
              <Text style={tx(16, fonts.bold, theme.textPrimary)}>{tr('Streak Shield')}</Text>
              <Text style={[tx(12, fonts.regular, theme.textSecondary), { marginTop: 4 }]}>{tr('Protection for one eligible loss.')}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          {['Your current streak is protected from one loss.','The shield is consumed when it saves your streak.','Shields cannot protect consecutive losses. After a shield saves your streak, your next match must be played without a shield.'].map((item) => (
            <View key={item} style={styles.point}>
              <MaterialCommunityIcons name="check-circle-outline" size={19} color={colors.streak.flameBadgeBg} />
              <Text style={[tx(13, fonts.regular, theme.textPrimary), { marginLeft: 9, flex: 1 }]}>{tr(item)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.info}>
          <Text style={tx(15, fonts.bold, theme.textPrimary)}>{tr('How it works')}</Text>
          <Text style={[tx(13, fonts.regular, theme.textSecondary), { marginTop: 7 }]}>{tr('Activate your shield before a match. If you lose, the shield protects your current streak instead of resetting it. A shield cannot be used on consecutive matches: after one saves your streak, the next match cannot use another shield.')}</Text>
        </View>
        <Pressable onPress={onGetShield} style={styles.cta}><Text style={tx(15, fonts.bold)}>{tr('Get Streak Shield')}</Text></Pressable>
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
  info: { paddingHorizontal: 2, paddingTop: 22, paddingBottom: 18 },
  cta: { height: 48, borderRadius: 14, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  card: { ...lightStyles.card, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  divider: { ...lightStyles.divider, backgroundColor: night.rankings.rowBorder },
};
