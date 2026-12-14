import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GlassBubble } from './GlassBubble';

export function WishRecognitionMark({ kind, count, tint, dark, floating = false }: {
  kind: 'received' | 'granted'; count?: string; tint: string; dark: boolean; floating?: boolean;
}) {
  const size = floating ? 30 : 36;
  const scale = size / 44;
  const countLength = count?.length ?? 0;
  const countWidth = countLength > 2 ? countLength * 8 : 14;
  const countLeft = countLength > 2 ? 25 : 23;
  const width = floating ? size : Math.max(size, (countLeft + countWidth + 2) * scale);

  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ width, height: size }}>
    {floating ? <GlassBubble tint={tint} dark={dark} round /> : null}
    <Svg width={size} height={size} viewBox="0 0 44 44" fill="none" stroke={tint}
      strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M10 19h13v4H10zM11 23v8h11v-8M16.5 19v12M16.5 19C8 19 10 12 13 15l3.5 4c8.5 0 6.5-7 3.5-4l-3.5 4" />
      <Path d={kind === 'received' ? 'M30 10v11m-3.5-3.5L30 21l3.5-3.5' : 'M30 21V10m-3.5 3.5L30 10l3.5 3.5'} />
      {floating ? <Path d="M26.5 27h7M30 23.5v7" testID="floating-gift-plus" /> : null}
    </Svg>
    {!floating ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} maxFontSizeMultiplier={1.15}
      style={[styles.count, { color: tint, left: countLeft * scale, top: 22 * scale, width: countWidth * scale,
        fontSize: (countLength > 2 ? 11 : 13) * scale, lineHeight: 14 * scale }]}>{count ?? '—'}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  count: { position: 'absolute', textAlign: 'center', includeFontPadding: false, fontVariant: ['tabular-nums'] },
});
