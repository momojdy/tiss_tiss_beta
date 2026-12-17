import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useMainStyles } from '../../shared/appearance/mainStyles';

export function MainSettingsHeader({ title, onBack, backLabel = 'Back', right, titleLines = 1 }: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  right?: ReactNode;
  titleLines?: 1 | 2;
}) {
  const styles = useMainStyles(lightStyles);

  return (
    <View testID="main-settings-header" style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} hitSlop={5} style={styles.back}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={styles.title.color}
          strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
          <Path d="m15 5-7 7 7 7" />
        </Svg>
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={titleLines} style={styles.title}>{title}</Text>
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
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F0EDF0',
  },
  back: { width: 38, height: 38, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  title: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    paddingTop: 7,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600',
    color: '#1E1B3A',
    textAlignVertical: 'center',
  },
});
