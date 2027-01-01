import React from 'react';
import { Text } from 'react-native';
import { fonts } from '../../theme/frenziesFonts';
import { useFrenziesCopy } from './useFrenziesCopy';

export const missRule = 'Miss 2 in a row or 3 in total and you forfeit.';

type Props = {
  game: { side: number; strikes?: number[]; phase: string };
  grace?: boolean;
  submitted?: boolean;
};

export default function MissWarning({ game, grace, submitted }: Props) {
  const { tr } = useFrenziesCopy();
  const { strikes, side, phase } = game;
  if (!strikes || ['finished', 'cancelled', 'waiting'].includes(phase)) return null;
  const missed = strikes[side - 1] > 0;
  const lastChance = strikes[side + 1] >= 2;
  const label =
    missed && grace && !submitted
      ? '15 extra seconds. Miss again and you forfeit.'
      : strikes[4] && !submitted
        ? 'Both missed. Another double miss refunds both stakes.'
        : lastChance
          ? '2 misses. One more and you forfeit.'
          : missed && !submitted
            ? 'You missed a turn. Miss again and you forfeit.'
            : strikes[2 - side] > 0
              ? 'Opponent missed a turn.'
              : null;
  if (!label) return null;
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={{ textAlign: 'center', fontFamily: fonts.medium, fontSize: 12, color: '#622d09',
        backgroundColor: '#fff0ce', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10,
        overflow: 'hidden', marginHorizontal: 8 }}
    >
      {tr(label)}
    </Text>
  );
}
