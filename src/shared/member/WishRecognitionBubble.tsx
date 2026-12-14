import { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

export function WishRecognitionBubble({ kind, count, tint, dark, size = 44 }: {
  kind: 'received' | 'granted'; count: string; tint: string; dark: boolean; size?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const body = `bubble-body-${id}`;
  const rim = `bubble-rim-${id}`;
  const scale = size / 44;

  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Defs>
        <RadialGradient id={body} cx="33%" cy="28%" rx="75%" ry="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.15 : 0.5} />
          <Stop offset="0.5" stopColor={tint} stopOpacity={dark ? 0.16 : 0.09} />
          <Stop offset="1" stopColor={tint} stopOpacity={dark ? 0.36 : 0.27} />
        </RadialGradient>
        <LinearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <Stop offset="0.55" stopColor={tint} stopOpacity={0.3} />
          <Stop offset="1" stopColor="#F6D7A8" stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      <Circle cx="22" cy="22" r="21" fill={`url(#${body})`} stroke={`url(#${rim})`} strokeWidth="1.2" />
      <Path d="M6.5 18 Q9 10 17 6.8" fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth="1.7" strokeLinecap="round" />
      <Path d="M28 39 Q34 37 38 31.5" fill="none" stroke="#F6D7A8" strokeOpacity={0.7} strokeWidth="1.2" strokeLinecap="round" />
      <Path d="M10 19h13v4H10zM11 23v8h11v-8M16.5 19v12M16.5 19C8 19 10 12 13 15l3.5 4c8.5 0 6.5-7 3.5-4l-3.5 4"
        fill="none" stroke={tint} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={kind === 'received' ? 'M30 10v11m-3.5-3.5L30 21l3.5-3.5' : 'M30 21V10m-3.5 3.5L30 10l3.5 3.5'}
        fill="none" stroke={tint} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} maxFontSizeMultiplier={1.15}
      style={[styles.count, { color: tint, left: 23 * scale, top: 22 * scale, width: 14 * scale,
        fontSize: 11 * scale, lineHeight: 13 * scale }]}>{count}</Text>
  </View>;
}

const styles = StyleSheet.create({
  count: { position: 'absolute', textAlign: 'center', includeFontPadding: false, fontVariant: ['tabular-nums'] },
});
