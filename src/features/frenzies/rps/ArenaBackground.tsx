import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

// The rays and diagonal share the countdown's center at every aspect ratio.
const point = (angle: number) => {
  const radians = angle * Math.PI / 180;
  return `${177 + 320 * Math.cos(radians)} ${228 + 320 * Math.sin(radians)}`;
};
const rays = Array.from({ length: 12 }, (_, i) =>
  `M177 228L${point(i * 30 + 9)}L${point(i * 30 + 22)}Z`
).join(' ');

export default React.memo(function ArenaBackground({ dark }: { dark: boolean }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="100%" viewBox="0 0 354 456" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="rpsCourt" x1="30%" y1="0%" x2="70%" y2="100%">
            <Stop offset="0" stopColor={dark ? '#483324' : '#FFE3BE'} />
            <Stop offset=".5" stopColor={dark ? '#352C24' : '#FFF1DC'} />
            <Stop offset=".5" stopColor={dark ? '#213728' : '#EAF7DB'} />
            <Stop offset="1" stopColor={dark ? '#193D26' : '#CDEEB7'} />
          </LinearGradient>
          <RadialGradient id="rpsLight" cx="50%" cy="50%" rx="74%" ry="49%">
            <Stop offset="0" stopColor="white" stopOpacity={dark ? .075 : .25} />
            <Stop offset="1" stopColor="white" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="354" height="456" fill="url(#rpsCourt)" />
        <Path d={rays} fill="url(#rpsLight)" />
        <Path d="M0 319.2L354 136.8" stroke="white" strokeOpacity={dark ? .22 : .84} />
      </Svg>
    </View>
  );
});
