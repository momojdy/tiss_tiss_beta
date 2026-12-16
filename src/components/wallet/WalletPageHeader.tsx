import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

export function WalletPageHeader({ title, onBack, backLabel = 'Back', right, divider = false }: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  divider?: boolean;
}) {
  const { styles } = useWalletTheme(lightStyles);

  return (
    <View testID="wallet-page-header" style={[styles.header, divider && styles.divider]}>
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} disabled={!onBack} onPress={onBack} hitSlop={5} style={styles.back}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={styles.title.color}
          strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
          <Path d="m15 5-7 7 7 7" />
        </Svg>
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Text>
      {right}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  header: {
    height: 100,
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#F5F8F3',
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E4EAE1',
  },
  back: {
    width: 38, height: 38, marginRight: 8, borderRadius: 12, backgroundColor: '#DCE8D2',
    alignItems: 'center', justifyContent: 'center',
  },
  title: {
    flex: 1, minWidth: 0, minHeight: 38, paddingTop: 7, fontSize: 17, lineHeight: 23,
    fontWeight: '600', color: '#1A2517', textAlignVertical: 'center',
  },
});
