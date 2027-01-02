import React, { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { fonts } from '../../../theme/frenziesFonts';
import type { Draw } from '../../../services/koridoPractice';
import { useFrenziesCopy } from '../useFrenziesCopy';

type Props = {
  names?: [string, string];
  chooseOrder?: boolean;
  draw: Draw;
  width: number;
  bot: boolean;
  dark: boolean;
  reduced: boolean;
  disabled: boolean;
  choose: (slot: number) => void;
};

const playerTint = '#cef478';
const opponentTint = '#ffbf92';
const faceInk = '#15362c';

function Card({
  value,
  reduced,
  owner,
  tint,
  compact,
}: {
  value?: number;
  reduced: boolean;
  owner: string;
  tint: string;
  compact: boolean;
}) {
  const [flip] = useState(() => new Animated.Value(0));
  const { tr } = useFrenziesCopy();
  useEffect(() => {
    if (!value) return;
    const animation = Animated.timing(flip, {
      toValue: 1,
      duration: reduced ? 0 : 490,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [value, reduced, flip]);
  const face = (front: boolean) => ({
    position: 'absolute' as const,
    inset: 0,
    borderRadius: 7,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: front ? tint : '#115444',
    backfaceVisibility: 'hidden' as const,
    transform: [
      { perspective: 630 },
      {
        rotateY: flip.interpolate({
          inputRange: [0, 1],
          outputRange: front ? ['-180deg', '0deg'] : ['0deg', '180deg'],
        }),
      },
    ],
  });
  return (
    <>
      <Animated.View style={face(false)}>
        <Svg width="100%" height="100%" viewBox="0 0 60 90">
          <Rect
            x={4}
            y={4}
            width={52}
            height={82}
            rx={5}
            fill="none"
            stroke="#abe5bd"
            opacity={0.7}
          />
          <Path
            d="M5 33L30 8 55 33M5 57L30 82 55 57M5 40L30 15 55 40M5 50L30 75 55 50"
            stroke="#79bf9f"
            fill="none"
            strokeWidth={0.8}
          />
          <Path d="M30 24L48 45 30 66 12 45Z" stroke="#d8f6a9" strokeWidth={2} fill="#093e35" />
          <Circle cx={30} cy={40} r={5} fill="#ffe398" />
          <Path fill="#ffe398" d="M27 44H33L35 50H37V53H23V50H25Z" />
        </Svg>
      </Animated.View>
      {value != null && (
        <Animated.View style={face(true)}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontFamily: fonts.medium,
              color: faceInk,
              fontSize: compact ? Math.min(9, 48 / owner.length) : 11,
              maxWidth: '94%',
            }}
          >
            {owner}
          </Text>
          {value === 14 && (
            <Svg viewBox="0 0 30 22" width={compact ? 16 : 25} height={compact ? 12 : 20}>
              <Path fill="#805000" d="M1 2L9 10 15 0 21 10 29 2 25 18H5ZM5 20H25V22H5Z" />
            </Svg>
          )}
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              fontFamily: fonts.semibold,
              fontSize: value === 14 ? 11 : compact ? 18 : 23,
              color: '#184337',
            }}
          >
            {value === 14 ? tr('Joker') : value}
          </Text>
        </Animated.View>
      )}
    </>
  );
}

export default function OpeningDraw({ names, chooseOrder, draw, width, bot, dark, reduced, disabled, choose }: Props) {
  const { tr } = useFrenziesCopy();
  const { count, mine, other, mineValue, otherValue } = draw;
  const revealed = otherValue != null && mineValue != null;
  const cols = count <= 7 ? count : Math.ceil(count / 2);
  const gap = 5;
  const w = Math.floor((width - 30 - gap * (cols - 1)) / cols);
  const color = dark ? '#f0fff0' : '#103e36';
  const rank = (v?: number) => (v === 14 ? tr('Joker') : (v ?? '—'));
  const local = names?.[0] ?? tr('You');
  const rival = names?.[1] ?? tr(bot ? 'Computer' : 'Opponent');
  const heading = revealed
    ? mineValue === otherValue
      ? tr('Same card. Draw again!')
      : mineValue > otherValue
        ? tr(chooseOrder ? 'Choose your turn' : 'You go first')
        : tr(chooseOrder ? '{name} chooses the order' : '{name} goes first', { name: rival })
    : mine != null
      ? tr('Waiting for opponent')
      : tr('Who goes first?');
  return (
    <View style={{ width, flex: 1, justifyContent: 'space-evenly', alignItems: 'center' }}>
      <View
        accessibilityLiveRegion="polite"
        style={{ alignItems: 'center', gap: 5, paddingHorizontal: 10 }}
      >
        <Text style={{ fontSize: 19, fontFamily: fonts.semibold, color, textAlign: 'center' }}>
          {heading}
        </Text>
        <Text style={{ fontSize: 13, fontFamily: fonts.regular, color, textAlign: 'center' }}>
          {revealed
            ? tr('Opening draw')
            : mine != null
              ? tr('Move locked')
              : count === 14
                ? tr('Joker beats every number.')
                : tr(chooseOrder ? 'High card chooses the order.' : 'Pick a card. Higher number starts.')}
        </Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap,
          width: cols * w + (cols - 1) * gap,
          marginVertical: 12,
        }}
      >
        {Array.from({ length: count }, (_, i) => {
          const selected = i === mine || i === other;
          const shared = revealed && mine === other;
          const owner = shared ? tr('Both') : i === mine ? local : rival;
          const tint = shared ? '#ffdf83' : i === mine ? playerTint : opponentTint;
          const value = i === mine ? mineValue : i === other ? otherValue : undefined;
          return (
            <Pressable
              key={i}
              testID={'draw-card-' + i}
              accessibilityRole="button"
              accessibilityLabel={
                value != null ? owner + ', ' + rank(value) : tr('Card {n}', { n: i + 1 })
              }
              accessibilityState={{ selected: i === mine }}
              disabled={disabled || mine != null}
              onPress={() => choose(i)}
              style={({ pressed }) => ({
                width: w,
                height: w * 1.5,
                opacity: revealed && !selected ? 0.62 : 1,
                transform: [
                  { translateY: selected || pressed ? -6 : count === 5 ? (i - 2) ** 2 * 2 : 0 },
                  { rotate: count === 5 ? (((i - 2) * 4 + 'deg') as `${number}deg`) : '0deg' },
                ],
              })}
            >
              <Card value={value} owner={owner} tint={tint} compact={w < 56} reduced={reduced} />
            </Pressable>
          );
        })}
      </View>
      <View
        style={{
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'center',
          width: width < 260 ? '98%' : '86%',
          maxWidth: 320,
          paddingHorizontal: 12,
        }}
      >
        {[local, rival].map((name, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              backgroundColor: revealed
                ? mine === other
                  ? '#ffdf83'
                  : i
                    ? opponentTint
                    : playerTint
                : dark
                  ? '#092c25dd'
                  : '#ffffffc9',
              padding: 9,
              borderRadius: 14,
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Text
              numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.regular, fontSize: 12, color: revealed ? faceInk : color }}
            >
              {name}
            </Text>
            <Text
              style={{
                fontFamily: fonts.semibold,
                fontSize: 16,
                color: revealed ? faceInk : color,
              }}
            >
              {rank(i ? otherValue : mineValue)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
