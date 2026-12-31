import React from 'react';
import { Image, View } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
const sheet = require('./arena.png');
// Native asset sheet: 1023px illustrated table followed by the 694px cover.
export function Art({ cover = false }: { cover?: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <Image
        resizeMode="stretch"
        source={sheet}
        style={{
          position: 'absolute',
          height: '100%',
          width: cover ? '248%' : '168%',
          ...(cover ? { right: 0 } : { left: 0 }),
        }}
      />
    </View>
  );
}
export function Back() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Path
        d="M11 1H89Q99 1 99 11V32Q73 41 99 60V89Q99 99 89 99H11Q1 99 1 89V11Q1 1 11 1"
        fill="#381075"
        stroke="#efb657"
        strokeWidth="2"
      />
      <Path
        d="M6 6H94V29M94 64V94H6V6L94 94M94 6L6 94M50 6V94M6 50H84M6 50Q50 50 50 6Q50 50 85 50Q50 50 50 94Q50 50 6 50M6 6Q6 50 50 50Q6 50 6 94Q50 94 50 50Q50 94 94 94M94 6Q50 6 50 50Q50 6 6 6"
        fill="none"
        stroke="#ffd986"
        strokeWidth=".65"
      />
    </Svg>
  );
}
export function Avatar({ self }: { self: boolean }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 40 40">
      <Circle cx="20" cy="20" r="19" fill={self ? '#cc8af7' : '#ffe399'} stroke="white" />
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
