import { Portrait, useMatchPlayers } from '../MatchUI';
import React from 'react';
import { View, Text } from 'react-native';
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
  const players = useMatchPlayers();
  const player = players?.[local ? 'self' : 'other'] ?? { name };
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
      <Portrait player={player} size={small ? 30 : 34} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontSize: 14, fontFamily: fonts.medium, color: ink, flexShrink: 1 }}
      >
        {player.name}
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
          borderLeftWidth: 0,
          paddingLeft: 14,
          maxWidth: '40%',
        }}
      >
        {children}
      </View>
    </View>
  );
}
