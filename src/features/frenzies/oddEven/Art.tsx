import { useFrenziesTheme } from '../flow/useTheme';
import React from 'react';
import { Image, View } from 'react-native';
import Svg, { Path, Rect, Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
const sheet = require('./arena.png');
// Only the left panel of the source sheet is used during play.
export const tableRatio = 1020 / 916;

function NumberCover({ portrait }: { portrait: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', inset: 0, backgroundColor: '#ffcd56' }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={portrait ? '0 0 150 200' : '0 0 150 130'}
        preserveAspectRatio="xMidYMid meet"
      >
        <Defs>
          <LinearGradient id="parity" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#7536c6" />
            <Stop offset="1" stopColor="#a973ef" />
          </LinearGradient>
          <LinearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#ffedcd" stopOpacity="0" />
            <Stop offset="0.52" stopColor="#ffedcd" stopOpacity="0.93" />
            <Stop offset="1" stopColor="#ffe0af" />
          </LinearGradient>
        </Defs>
        <Path d="M-300 -50H450V220H-300Z" fill="#ffca53" />
        <Path d="M118 -50H450V220H-48Z" fill="url(#parity)" />
        <Path fill="#ffae31" d="M0 39L30 54 0 49ZM46 15L51 30 56 30ZM3 88L22 79 25 84Z" />
        <Path
          fill="#ffd967"
          d="M133 93L144 88 142 94Z"
        />
        <G transform="rotate(-14 50 70)">
          <Rect x="25" y="36" width="51" height="70" rx="8" fill="#582496" />
          <Rect x="25" y="33" width="51" height="70" rx="8" fill="#7138be" />
          <Path
            fill="#fff5dd"
            d="M38 50H63V56L55 64C70 67 66 88 50 88Q40 88 35 81L41 76Q44 80 50 80C58 80 59 70 51 70H45V65L53 58H38Z"
          />
          {[34, 43, 52].map((x) => (
            <Circle key={x} cx={x} cy="95" r="2.3" fill="#ffd663" />
          ))}
        </G>
        <G transform="rotate(13 99 69)">
          <Rect x="74" y="35" width="51" height="70" rx="8" fill="#ffad35" />
          <Rect x="74" y="32" width="51" height="70" rx="8" fill="#fff6df" />
          <Path
            fill="#eb781c"
            d="M85 56Q90 48 100 48C114 48 118 61 109 70L100 78H114V86H86V79L102 64C108 57 98 52 91 61Z"
          />
          {[107, 116].map((x) => (
            <Circle key={x} cx={x} cy="94" r="2.3" fill="#8546cb" />
          ))}
        </G>
        {portrait && <Rect y="96" width="150" height="104" fill="url(#fade)" />}
      </Svg>
    </View>
  );
}

export function Art({ cover = false, portrait = false }: { cover?: boolean; portrait?: boolean }) {
  const { dark } = useFrenziesTheme();
  if (cover) return <NumberCover portrait={portrait} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <Image
        source={sheet}
        resizeMode="contain"
        style={{ width: `${(1717 / 1020) * 100}%`, height: '100%' }}
      />
      {dark && <View style={{ position: 'absolute', inset: 0, backgroundColor: '#21033952' }} />}
    </View>
  );
}
export function Back() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Path
        d="M11 1H89Q99 1 99 11V32Q73 41 99 60V89Q99 99 89 99H11Q1 99 1 89V11Q1 1 11 1"
        fill="#381075"
      />
      <Path d="M49 22L71 50L49 78L27 50Z" fill="#6937ac" />
      <Path d="M53 31L37 53H47L43 69L61 45H51Z" fill="#ffe396" />
    </Svg>
  );
}
export function Avatar({ self }: { self: boolean }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 40 40">
      <Circle cx="20" cy="20" r="19" fill={self ? '#cc8af7' : '#ffe399'} />
      <Rect x="8" y="6" width="24" height={self ? 26 : 17} fill="#29163a" rx="10" />
      <Path d="M7 34Q20 18 33 34Q20 44 7 34" fill={self ? '#8920cc' : '#e88c00'} />
      <Rect x="12" y="11" width="16" height="18" rx="8" fill="#d8854c" />
      <Path d="M10 19Q10 4 24 7Q33 7 29 19L23 12Q20 16 10 19" fill="#25142e" />
      <Path
        d="M16 19v2M24 19v2M18 24q2 2 4 0"
        stroke="#34172a"
        strokeLinecap="round"
        strokeWidth="1.5"
        fill="none"
      />
    </Svg>
  );
}
