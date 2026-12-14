import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export function GlassBubble({ tint, dark, round = false, compact = false }: {
  tint: string; dark: boolean; round?: boolean; compact?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const body = `bubble-body-${id}`;
  const rim = `bubble-rim-${id}`;
  const radius = compact ? 13 : 20;

  return <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox={round ? '0 0 44 44' : undefined}>
      <Defs>
        {round ? <RadialGradient id={body} cx="33%" cy="28%" rx="75%" ry="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.15 : 0.5} />
          <Stop offset="0.5" stopColor={tint} stopOpacity={dark ? 0.16 : 0.09} />
          <Stop offset="1" stopColor={tint} stopOpacity={dark ? 0.36 : 0.27} />
        </RadialGradient> : null}
        <LinearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={tint} stopOpacity={dark ? 0.58 : 0.5} />
          <Stop offset="0.55" stopColor={tint} stopOpacity={0.24} />
          <Stop offset="1" stopColor="#F6D7A8" stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      {round ? <Circle cx="22" cy="22" r="21" fill={`url(#${body})`} stroke={`url(#${rim})`} strokeWidth="1.2" /> :
        <Rect x="1%" y="2%" width="98%" height="96%" rx={radius} fill="none" stroke={`url(#${rim})`} strokeWidth="1.2" />}
      <Path d={round ? 'M6.5 18 Q9 10 17 6.8' : compact ? 'M4 12 Q6 6 12 4' : 'M5 16 Q8 8 17 5'}
        fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth="1.6" strokeLinecap="round" />
      {round ? <Path d="M28 39 Q34 37 38 31.5" fill="none" stroke="#F6D7A8" strokeOpacity={0.7} strokeWidth="1.2" strokeLinecap="round" /> : null}
    </Svg>
  </View>;
}
