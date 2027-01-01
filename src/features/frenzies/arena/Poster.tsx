import React from 'react';
import Svg, { G, Path, Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
export const paint = ['#ff711c', '#67206f'];
export function Puck({ x, y, side }: { x: number; y: number; side: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Circle cy={5} r={21} fill="#240b36" opacity=".24" />
      <Circle cy={3} r={20} fill={side ? '#380f47' : '#c04207'} />
      <Circle r={20} fill={paint[side]} />
      <Circle r={17} stroke="#fff" opacity=".43" strokeWidth=".8" fill="none" />
      <Path d="M-9 6L3 -6 M-2 6L10 -6" stroke="#fff6e7" strokeWidth="2.4" />
    </G>
  );
}
export default function Poster() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 150 200" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="boutSky" x2="0" y2="1">
          <Stop stopColor="#73caff" />
          <Stop offset=".34" stopColor="#fff2d7" />
          <Stop offset="1" stopColor="#56305e" />
        </LinearGradient>
        <LinearGradient id="boutFloor" x2="0" y2="1">
          <Stop stopColor="#88427a" />
          <Stop offset="1" stopColor="#320c3c" />
        </LinearGradient>
      </Defs>
      <Rect x="-90" width="330" height="200" fill="url(#boutSky)" />
      <Circle cx="106" cy="31" r="18" fill="#fff6cd" />
      {Array.from({ length: 15 }, (_, i) => (
        <G key={i} transform={`translate(${i * 22 - 90} ${21 + ((i * 13) % 26)})`}>
          <Rect width="23" height="54" fill={['#da756c', '#faab77', '#a8566a'][i % 3]} />
          <Rect x="2" y="-5" width="9" height="5" fill="#b56c69" />
          <Path d="M4 6v5m5 -5v5m7 -5v5M4 16v5m5 -5v5m7 -5v5" stroke="#85405b" strokeWidth="3" />
        </G>
      ))}
      <Path d="M-90 40L240 52V200H-90Z" fill="url(#boutFloor)" />
      <Path
        d="M-35 60L14 42 8 55 50 45 64 54 99 44 87 59 142 45 128 60 200 47 130 74 108 61 78 68 70 57 32 75Z"
        fill="#fa7738"
      />
      <Path d="M-90 42L109 68  -90 194Z" fill="#e79865" />
      <Path d="M-90 38L109 64 -90 186Z" fill="#cf92de" stroke="#ffe6ce" strokeWidth="2" />
      <Path d="M-50 52L90 66 -50 153Z" fill="#ae63c8" stroke="#ffead7" strokeWidth="1" />
      <Path d="M-15 51L43 72 -15 60M-10 63L40 78 -10 71" fill="white" opacity=".8" />
      <G transform="translate(53 77) rotate(21) scale(1.55 .96)">
        <Puck x={0} y={0} side={0} />
      </G>
      <G transform="translate(111 92) rotate(49) scale(1.18 .82)">
        <Puck x={0} y={0} side={1} />
      </G>
      <Path d="M82 65l-4 -10m8 12 4 -12m1 16 10 -7" stroke="#ffefbb" strokeWidth="2" />
    </Svg>
  );
}
