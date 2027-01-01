import { useFrenziesTheme } from '../flow/useTheme';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle, Ellipse, Defs, RadialGradient, Stop } from 'react-native-svg';

const stadium = require('./stadium.png');
const sheet = require('./players.png');
export function Stadium({ poster = false, card = false }: { poster?: boolean; card?: boolean }) {
  const { dark } = useFrenziesTheme();
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#021c17' }]}
    >
      {poster ? (
        <Image
          source={card ? require('./card.jpg') : require('./poster.png')}
          resizeMode="cover"
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Image
          source={stadium}
          resizeMode="stretch"
          style={{ position: 'absolute', width: '100%', height: '100%' }}
        />
      )}
      {card ? (
        <LinearGradient
          colors={['#021c1700', '#021c17bc', '#011710eb']}
          style={{ position: 'absolute', bottom: 0, width: '100%', height: '54%' }}
        />
      ) : !poster ? (
        <LinearGradient
          colors={dark
            ? ['#061f19', '#0e16496b', '#06283545', '#061f19']
            : ['#f5faf3', '#f5faf300', '#f5faf300', '#f5faf3']}
          locations={[0, 0.2, 0.79, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}
// Frame bounds in the original atlas. The horizontal dive spans two columns.
export function Player({
  amber,
  keeper = false,
  frame = 0,
  size,
  flip = false,
}: {
  amber: boolean;
  keeper?: boolean;
  frame?: number;
  size: number;
  flip?: boolean;
}) {
  const [x, width] = keeper
    ? [
        [0, 311],
        [316, 300],
        [625, 280],
        [904, 350],
      ][frame]
    : [
        [2, 310],
        [316, 310],
        [628, 310],
        [941, 312],
      ][frame];
  const y = (keeper ? 627 : 0) + (amber ? 314 : 0);
  const scale = size / 313;
  return (
    <View
      pointerEvents="none"
      style={{
        width: width * scale,
        height: size,
        overflow: 'hidden',
        transform: [{ scaleX: flip ? -1 : 1 }],
      }}
    >
      <Image
        source={sheet}
        fadeDuration={0}
        style={{
          position: 'absolute',
          width: 1254 * scale,
          height: 1254 * scale,
          left: -x * scale,
          top: -y * scale,
        }}
      />
    </View>
  );
}
export function GroundShadow({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.16} viewBox="0 0 100 16">
      <Defs>
        <RadialGradient id="ground" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#001711" stopOpacity={0.85} />
          <Stop offset="1" stopColor="#001711" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50" cy="8" rx="50" ry="8" fill="url(#ground)" />
    </Svg>
  );
}
export function Ball({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <RadialGradient id="leather" cx="34%" cy="24%" rx="76%" ry="76%">
          <Stop offset="0" stopColor="#fff" />
          <Stop offset=".67" stopColor="#f9f1d6" />
          <Stop offset="1" stopColor="#82968b" />
        </RadialGradient>
      </Defs>
      <Circle cx={20} cy={20} r={19} fill="url(#leather)" />
      <Path d="M4 25Q18 45 37 19Q38 36 20 39Q8 39 4 25" fill="#b6b3a6" />
      <Path
        d="M19 10L28 16 25 26 14 26 11 16ZM12 3Q19-1 27 3L19 6ZM2 14L7 16 5 25 1 23ZM38 14L33 16 35 25 39 23ZM9 31L16 35 16 38 8 34ZM24 35L31 31 32 34 24 38Z"
        fill="#17243a"
      />
      <Path d="M19 4V12M6 17L13 18M27 18L34 17M15 24L11 33M24 24L28 33" stroke="#17243a" />
    </Svg>
  );
}
