import React, { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Game } from './useMatch';

import { GestureDetector, type LegacyPanGesture } from 'react-native-gesture-handler';
import { orient, rotate } from './walls';

function Pawn({
  at,
  size,
  color,
  delay,
  reduced,
}: {
  at: number;
  size: number;
  color: string;
  delay: number;
  reduced: boolean;
}) {
  const x = (at % 9) * size,
    y = Math.floor(at / 9) * size;
  const [pos] = useState(() => new Animated.ValueXY({ x, y }));
  const [hop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      pos.setValue({ x, y });
      hop.setValue(0);
      return;
    }
    const motion = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(pos, { toValue: { x, y }, duration: 270, useNativeDriver: true }),
        Animated.sequence(
          [1.16, 1].map((toValue) =>
            Animated.timing(hop, { toValue: toValue - 1, duration: 135, useNativeDriver: true }),
          ),
        ),
      ]),
    ]);
    motion.start();
    return () => motion.stop();
  }, [pos, x, y, reduced, delay, hop]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        transform: [...pos.getTranslateTransform(), { scale: Animated.add(1, hop) }],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Defs>
          <RadialGradient id={'orb' + color.slice(1)} cx="30%" cy="20%" r="80%">
            <Stop offset="0" stopColor="#ffffff" />
            <Stop offset=".38" stopColor={color} />
            <Stop offset="1" stopColor="#10101a" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="20" cy="35" rx="16" ry="5" fill="#000" opacity=".2" />
        <Ellipse cx="20" cy="32" rx="14" ry="5" fill={color} />
        <Path d="M13 13Q15 22 7 29C4 36 36 36 33 29Q25 22 27 13" fill={color} />
        <Path
          d="M13 13Q15 22 7 29C4 36 36 36 33 29Q25 22 27 13"
          fill={'url(#orb' + color.slice(1) + ')'}
          opacity=".42"
        />
        <Circle cx="20" cy="11" r="10" fill={color} />
        <Circle cx="20" cy="11" r="10" fill={'url(#orb' + color.slice(1) + ')'} opacity=".45" />
      </Svg>
    </Animated.View>
  );
}
function Rail({
  code,
  s,
  color,
  reduced,
  preview = false,
}: {
  code: number;
  s: number;
  color: string;
  reduced: boolean;
  preview?: boolean;
}) {
  const horizontal = code < 200;
  const a = code % 100;
  const w = horizontal ? 1.9 * s : 0.21 * s,
    h = horizontal ? 0.21 * s : 1.9 * s;
  const [scale] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    const motion = Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 7,
    });
    motion.start();
    return () => motion.stop();
  }, [scale, reduced]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: ((a % 9) + 1) * s - w / 2,
        top: (Math.floor(a / 9) + 1) * s - h / 2,
        width: w,
        height: h,
        borderRadius: 4,
        backgroundColor: color,
        borderBottomWidth: 2,
        borderBottomColor: '#54250055',
        opacity: preview ? 0.78 : 1,
        transform: [{ scale }],
      }}
    />
  );
}

type Props = {
  game: Game;
  size: number;
  dark: boolean;
  reduced: boolean;
  wall: number | null;
  enabled: boolean;
  gridRef: React.RefObject<View | null>;
  drag: LegacyPanGesture;
  invalid: boolean;
  choose: (v: number) => void;
};
export default React.memo(function Board({
  game: g,
  size,
  dark,
  reduced,
  wall,
  enabled,
  gridRef,
  drag,
  invalid,
  choose,
}: Props) {
  const s = (size - 12) / 9;
  const accent = dark ? '#bcf34d' : '#159762';
  return (
    <View
      style={{
        width: size,
        height: size,
        padding: 6,
        borderRadius: 20,
        backgroundColor: dark ? '#101d15' : '#dae4da',
        shadowColor: '#091f16',
        shadowOffset: { width: 0, height: 7 },
        shadowRadius: 9,
        shadowOpacity: 0.23,
        elevation: 5,
      }}
    >
      <GestureDetector gesture={drag} touchAction={wall === null ? 'pan-y' : 'none'}>
        <View ref={gridRef} collapsable={false} testID="korido-grid" style={{ flex: 1 }}>
          {Array.from({ length: 81 }, (_, i) => {
            const v = orient(i, g.side);
            const legal = wall === null && g.options.includes(v);
            return (
              <Pressable
                key={i}
                testID={'cell-' + i}
                accessibilityRole="button"
                accessibilityLabel={String.fromCharCode(65 + (i % 9)) + (9 - Math.floor(i / 9))}
                disabled={!enabled || !legal}
                onPress={() => choose(v)}
                style={{
                  position: 'absolute',
                  alignItems: 'center',
                  justifyContent: 'center',
                  left: (i % 9) * s + 2,
                  top: Math.floor(i / 9) * s + 2,
                  width: s - 4,
                  height: s - 4,
                  borderRadius: 6,
                  borderBottomWidth: 1,
                  borderBottomColor: dark ? '#182c20' : '#bdcbbd',
                  backgroundColor:
                    i < 9
                      ? dark
                        ? '#476137'
                        : '#b9dfc7'
                      : legal
                        ? dark
                          ? '#456239'
                          : '#c6e4d1'
                        : dark
                          ? '#304637'
                          : '#fafbf6',
                }}
              >
                {i < 9 && !legal && (
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderTopWidth: 1,
                      borderLeftWidth: 1,
                      borderColor: dark ? '#accc83' : '#66947a',
                      transform: [{ rotate: '45deg' }],
                    }}
                  />
                )}
                {legal && g.repeatLoss?.includes(v) ? (
                  <Svg width={18} height={18} viewBox="0 0 18 18">
                    <Circle cx={9} cy={9} r={9} fill="#be2131" />
                    <Path d="M9 4v6M9 13v.3" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
                  </Svg>
                ) : legal && (
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent }} />
                )}
              </Pressable>
            );
          })}
          {g.walls.map((v) => (
            <Rail
              key={v}
              s={s}
              code={orient(v, g.side)}
              reduced={reduced}
              color={dark ? '#f4d191' : '#ffaf16'}
            />
          ))}
          {g.pos.map((v, i) => (
            <Pawn
              key={i}
              at={orient(v, g.side)}
              size={s}
              reduced={reduced}
              delay={g.bot && i === 1 ? 300 : 0}
              color={i + 1 === g.side ? (dark ? '#bcf34d' : '#ee3748') : dark ? '#ff8053' : '#353a46'}
            />
          ))}
          {wall !== null &&
            Array.from({ length: 64 }, (_, i) => {
              const x = i % 8,
                y = Math.floor(i / 8);
              return (
                <Pressable
                  key={i}
                  disabled={!enabled}
                  testID={'anchor-' + i}
                  accessibilityRole="button"
                  accessibilityLabel={String.fromCharCode(65 + x) + (8 - y)}
                  onPress={() => {
                    const target = (wall >= 200 ? 200 : 100) + 9 * y + x;
                    choose(target === wall ? rotate(wall) : target);
                  }}
                  style={{
                    position: 'absolute',
                    left: (x + 0.5) * s,
                    top: (y + 0.5) * s,
                    width: s,
                    height: s,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: accent }} />
                </Pressable>
              );
            })}
          {wall !== null && wall > 0 && (
            <Rail
              s={s}
              code={wall}
              reduced
              preview
              color={invalid ? '#ef5b61' : dark ? '#baff41' : '#1475dc'}
            />
          )}
        </View>
      </GestureDetector>
    </View>
  );
});
