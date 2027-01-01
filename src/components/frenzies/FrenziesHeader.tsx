import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { StatusBar } from 'expo-status-bar';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingQuickMenuButton } from '../../shared/quickMenu/FloatingQuickMenuButton';
import { colors, type FrenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
import { MaterialCommunityIcons } from './FrenziesLineIcon';
import { FrenziesText as Text, FrenziesTitle } from './FrenziesText';

type Props = {
  points?: number | null;
  onBack?: () => void;
  title?: string;
  demo?: boolean;
  showPoints?: boolean;
  variant?: 'home' | 'detail' | 'game';
  theme?: FrenziesPalette;
};

function headerTop(top: number) {
  return Math.max(50, top + 4);
}

// Mount only the trigger outside the home scroll view. Its center aligns with the 38-unit row.
export function FrenziesMenuButton({ onPress }: { onPress: () => void }) {
  const { tr } = useFrenziesCopy();
  const { top } = useSafeAreaInsets();
  return (
    <FloatingQuickMenuButton label={tr('Open quick menu')} top={headerTop(top) - 2} testID="frenzies-quick-menu"
      background={colors.gameCard.playBg} color={colors.pass.cta} onPress={onPress} />
  );
}

// Keep the header and stripe in the same scroll view as the body, outside its page padding.
export function FrenziesPage({ header, contentStyle, children, scrollEnabled = true }: {
  scrollEnabled?: boolean;
  header: React.ReactElement;
  contentStyle: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <ScrollView testID="frenzies-page" scrollEnabled={scrollEnabled} bounces={scrollEnabled} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
      {header}
      <View style={contentStyle}>{children}</View>
    </ScrollView>
  );
}

export default function FrenziesHeader({
  points, onBack, title = 'Frenzies', demo = false, showPoints = true,
  variant = 'detail', theme,
}: Props) {
  const { tr, number } = useFrenziesCopy();
  const { top } = useSafeAreaInsets();
  const { colors: featureColors, dark } = useFrenziesTheme();
  const palette = theme ?? featureColors;
  const { width } = useWindowDimensions();
  const home = variant === 'home';
  // 50 + 38 + 12 = 100, plus clearance for taller notches.
  const paddingTop = headerTop(top);
  return (
    <View style={{ backgroundColor: palette.pageBg }}>
      {!home && <StatusBar style={dark ? 'light' : 'dark'} />}
      <View testID="frenzies-header" style={[styles.header, { paddingTop }]}>
        <View style={[styles.row, home && styles.menuSpace]}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Go back')}
            onPress={onBack} hitSlop={5} style={styles.back}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none"
              stroke={palette.textPrimary} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
              <Path d="m15 5-7 7 7 7" />
            </Svg>
          </Pressable>
          <FrenziesTitle testID="frenzies-title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
            style={[styles.title, { color: palette.textPrimary }, width < 360 && title.length > 15 && { fontSize: 14 }]}>
            {title}
          </FrenziesTitle>
          {demo && <View style={styles.demoPill}><View style={styles.demoDot} /><Text style={styles.demoText}>{tr('PRACTICE')}</Text></View>}
          {showPoints && (
            <View testID="frenzies-points" style={[styles.pointsPill, { backgroundColor: palette.header.pillBg }]}>
              <MaterialCommunityIcons name="lightning-bolt" size={17} color={palette.header.bolt} />
              <Text style={[styles.points, { color: palette.textPrimary }]}>{number(points ?? 0)}</Text>
            </View>
          )}
        </View>
        {home && <View style={[styles.divider, { backgroundColor: palette.rankings.cardBorder }]} />}
      </View>
      {variant === 'detail' && <View testID="frenzies-stripe" style={styles.stripe} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingBottom: 12 },
  row: { minHeight: 38, flexDirection: 'row', alignItems: 'center' },
  back: { width: 38, height: 38, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minWidth: 0, marginRight: 6 },
  // Keep the floating 49 × 42 trigger out of the points pill's layout space.
  menuSpace: { paddingRight: 49 + 10 },
  divider: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  stripe: { height: 20, backgroundColor: colors.streak.shieldPill },
  demoPill: {
    minHeight: 18, paddingHorizontal: 8, borderRadius: 9,
    backgroundColor: colors.streak.shieldPill, flexDirection: 'row', alignItems: 'center',
  },
  demoDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gameCard.playBg, marginRight: 4 },
  demoText: { fontFamily: fonts.medium, fontSize: 9, lineHeight: 11, color: colors.textPrimary, includeFontPadding: false },
  pointsPill: {
    minWidth: 58, minHeight: 32, paddingHorizontal: 10, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  points: { marginLeft: 3, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 16, includeFontPadding: false },
});
