import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { G, Path, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';

export const paint = ['#ff6517', '#692477'];
export function PuckDefs() {
  return (
    <Defs>
      {paint.map((color, i) => (
        <LinearGradient id={'puck' + i} key={color} x1="0%" x2="70%" y1="0%" y2="100%">
          <Stop stopColor={i ? '#ad54a7' : '#ffa64b'} />
          <Stop offset=".48" stopColor={color} />
          <Stop offset="1" stopColor={i ? '#561861' : '#f45306'} />
        </LinearGradient>
      ))}
    </Defs>
  );
}
export function Puck({ x, y, side, zoom = 1 }: { x: number; y: number; side: number; zoom?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${zoom})`}>
      <Ellipse cx={2} cy={10} rx={21} ry={17} fill="#21042f" opacity=".22" />
      <Ellipse cy={8} rx={20} ry={17} fill="#21042f" opacity=".32" />
      <Path d="M-20 -2h40v7a20 16 0 1 1 -40 0Z" fill={side ? '#320c40' : '#b5360a'} />
      <Ellipse
        cy={-2}
        rx={20}
        ry={16.8}
        fill={'url(#puck' + side + ')'}
        stroke={side ? '#50104c' : '#ef580c'}
        strokeWidth=".7"
      />
      <Ellipse cy={-2} rx={17} ry={14} stroke={side ? '#48114f' : '#da4808'} strokeWidth="1.1" fill="none" />
      <Path d="M-17 -2a17 14 0 0 1 34 0" stroke="#fff4df" opacity=".35" fill="none" />
      <Path d="M-8 4L3 -8 M-2 4L9 -8" stroke="#fff6e7" strokeWidth="2.2" />
    </G>
  );
}
export default function Poster() {
  return (
    <Image
      source={require('./rooftop.jpg')}
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      resizeMode="cover"
    />
  );
}
