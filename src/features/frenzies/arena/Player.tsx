import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fonts } from '../../../theme/frenziesFonts';
import { paint } from './Poster';

export function Player({
  name,
  count,
  local = false,
  dark,
  small,
  children,
}: {
  name: string;
  count: number;
  local?: boolean;
  dark: boolean;
  small: boolean;
  children: React.ReactNode;
}) {
  const size = small ? 33 : 50;
  const ink = dark ? '#fff8ee' : '#301938';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 15,
        paddingVertical: small ? 4 : 9,
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 50 50">
        <Circle cx={25} cy={25} r={25} fill={local ? '#dfb6eb' : '#f3c3d4'} />
        <Path d="M9 43Q12 35 21 34L30 33Q38 36 41 44Q25 56 9 43" fill={local ? '#643184' : '#fe7229'} />
        <Path
          d="M18 24L18 35Q24 42 31 36L29 32Q37 32 36 27L39 26L35 21Q35 10 23 11Q9 14 18 24"
          fill="#e88548"
        />
        <Path
          d="M18 31Q7 34 10 25Q3 20 12 15Q11 8 18 9Q22 2 27 8Q37 6 35 14Q33 18 29 15Q27 20 22 18L20 23Q15 19 16 25L20 27Z"
          fill="#351238"
        />
        <Path d="M29 20l4 -1m-2 2v2m1 5q2 1 4 -1" stroke="#441637" fill="none" strokeWidth="1.3" />
        {!local && <Path d="M10 19Q7 3 23 5Q31 5 34 11Q47 8 42 13L34 14Z" fill="#ff7021" />}
      </Svg>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontSize: 16, fontFamily: fonts.semibold, color: ink, flexShrink: 1 }}
      >
        {name}
      </Text>
      <View
        accessibilityLabel={String(count)}
        style={{ flexDirection: 'row', gap: 5, flex: 1, minWidth: 52 }}
      >
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: paint[local ? 0 : 1],
              opacity: i < count ? 1 : 0.14,
            }}
          />
        ))}
      </View>
      <View
        style={{
          borderLeftColor: dark ? '#ffffff42' : '#36114444',
          borderLeftWidth: 1,
          paddingLeft: 14,
          maxWidth: '40%',
        }}
      >
        {children}
      </View>
    </View>
  );
}
