import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Player, Ball } from './Art';
import type { Round } from './useMatch';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { useReducedMotion } from '../korido/Rivaj';

export const coverage = [
  [0, 1, 3],
  [0, 1, 2],
  [1, 2, 5],
  [0, 3, 4],
  [3, 4, 5],
  [2, 4, 5],
];
const mesh =
  Array.from({ length: 39 }, (_, i) => 'M' + i * 10 + ' 0v140').join('') +
  Array.from({ length: 15 }, (_, i) => 'M0 ' + i * 10 + 'h380').join('');
type Props = {
  w: number;
  h: number;
  shoot: boolean;
  amber: boolean;
  choice: number | null;
  choose: (n: number) => void;
  locked: boolean;
  round?: Round;
  slow: boolean;
};
export function Pitch({ w, h, shoot, amber, choice, choose, locked, round, slow }: Props) {
  const { tr } = useFrenziesCopy();
  const reduced = useReducedMotion();
  const [idle] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced || round) return;
    const sway = Animated.loop(
      Animated.sequence(
        [1, -1, 0].map((toValue) =>
          Animated.timing(idle, {
            toValue,
            duration: 650,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    sway.start();
    return () => sway.stop();
  }, [idle, reduced, round]);
  const [time] = useState(() => new Animated.Value(0));
  const [frame, pose] = useState(0);
  const [diving, dive] = useState(false);
  const [shown, reveal] = useState(false);
  const speed = slow ? 1.55 : 1;
  const motion = round && round.shot != null && round.defense != null && !reduced;
  useEffect(() => {
    if (!motion) return;
    const timers = [
      setTimeout(() => pose(1), 150 * speed),
      setTimeout(() => pose(2), 440 * speed),
      setTimeout(() => pose(3), 670 * speed),
      setTimeout(() => dive(true), 780 * speed),
      setTimeout(() => reveal(true), 1280 * speed),
    ];
    const anim = Animated.timing(time, {
      toValue: 1,
      duration: 1500 * speed,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      timers.forEach(clearTimeout);
      anim.stop();
    };
  }, [motion, speed, time]);
  const visible = round ? !motion || shown : true;
  const shot = round ? round.shot : shoot ? choice : null;
  const defense = round ? round.defense : shoot ? null : choice;
  const marked = defense == null ? [] : coverage[defense];
  const saved = round && round.striker !== round.point;
  const target = shot ?? 1;
  const dx = ((target % 3) - 1) * w * 0.305;
  const top = h * 0.29,
    gh = Math.min(h * 0.255, w * 0.39),
    foot = top + gh;
  const dy = top + gh * (target < 3 ? 0.25 : 0.75) - h * 0.795;
  const dir = saved ? target : (defense ?? 1);
  const across = (dir % 3) - 1;
  const keeperSize = gh * 0.87,
    strikerSize = Math.min(h * 0.39, w * 0.54);
  const move = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange });
  const kx = across * (w * 0.305 - keeperSize * 0.33);
  const ky = dir < 3 ? -gh * 0.07 : 0;
  const reach = diving ? (across === 0 ? (dir < 3 ? 1 : 0) : dir < 3 ? 2 : 3) : 0;
  return (
    <>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: foot, width: w, height: h * 0.15 }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
          <Path d="M0 0H100M0 9H100" stroke="#fff9" strokeWidth=".55" />
        </Svg>
      </View>
      <View
        style={{
          position: 'absolute',
          left: w * 0.04,
          width: w * 0.92,
          top,
          height: gh,
          backgroundColor: '#07192066',
        }}
      >
        <Animated.View
          style={{
            flex: 1,
            transform: [{ scale: move([0, 0.8, 0.88, 1], [1, 1, saved ? 1 : 1.04, 1]) }],
          }}
        >
          <Svg width="100%" height="100%" viewBox="0 0 380 140" preserveAspectRatio="none">
            <Path d={mesh} stroke="#ffffff80" strokeWidth=".8" />
            <Path d="M2 140V2H378V140" stroke="#fffbea" strokeWidth="5" fill="none" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (w - keeperSize) / 2,
          width: keeperSize,
          alignItems: 'center',
          top: foot - keeperSize,
          transform: [
            { translateX: Animated.multiply(idle, 6) },
            { translateX: move([0, 0.48, 0.79, 1], [0, 0, kx, kx]) },
            {
              translateY: move(
                [0, 0.48, 0.72, 0.85, 1],
                [0, 0, ky - gh * 0.05, ky, ky + gh * 0.05],
              ),
            },
          ],
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: -1,
            width: keeperSize * 0.76,
            height: 7,
            borderRadius: 50,
            backgroundColor: '#00140655',
          }}
        />
        <Player
          keeper
          amber={shoot ? !amber : amber}
          size={keeperSize}
          frame={reach}
          flip={across < 0}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: w * 0.18 - strikerSize / 2,
          top: h * 0.94 - strikerSize,
          transform: [
            {
              translateX: move(
                [0, 0.1, 0.46, 1],
                [0, 0, w * 0.32 - strikerSize * 0.35, w * 0.32 - strikerSize * 0.35],
              ),
            },
            { translateY: move([0, 0.1, 0.46, 1], [0, 0, -h * 0.12, -h * 0.12]) },
            { scale: move([0, 0.46, 1], [1, 0.83, 0.83]) },
          ],
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: '22%',
            bottom: 0,
            width: strikerSize * 0.65,
            height: 10,
            borderRadius: 50,
            backgroundColor: '#00140677',
          }}
        />
        <Player amber={shoot ? amber : !amber} size={strikerSize} frame={frame} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: h * 0.795 - w * 0.034,
          left: w * 0.466,
          transform: [
            { translateX: move([0, 0.47, 0.8, 1], [0, 0, dx, dx * (saved ? 0.88 : 1)]) },
            {
              translateY: move(
                [0, 0.47, 0.64, 0.8, 1],
                [0, 0, dy * 0.6, dy, dy + gh * (saved ? 0.07 : 0.1)],
              ),
            },
            { scale: move([0, 0.47, 0.8, 1], [1, 1, 0.67, 0.67]) },
            {
              rotate: time.interpolate({
                inputRange: [0, 0.47, 1],
                outputRange: ['0deg', '0deg', '490deg'],
              }),
            },
          ],
        }}
      >
        <Ball size={w * 0.068} />
      </Animated.View>
      <View
        style={{
          position: 'absolute',
          top,
          left: w * 0.04,
          width: w * 0.92,
          height: gh,
          flexDirection: 'row',
          flexWrap: 'wrap',
        }}
      >
        {coverage.map((_, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={tr('Zone {n}', { n: i + 1 })}
            accessibilityState={{ selected: visible && (marked.includes(i) || shot === i) }}
            disabled={locked || !!round}
            testID={'zone-' + i}
            onPress={() => choose(i)}
            style={{
              width: '33.333%',
              height: '50%',
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: visible ? '#ffffffce' : 'transparent',
              borderWidth: 0.75,
              backgroundColor:
                visible && marked.includes(i)
                  ? '#9ed82c8c'
                  : visible && shot === i && !round
                    ? '#b9f53699'
                    : 'transparent',
            }}
          >
            {visible && shot === i && (
              <View
                style={{
                  borderWidth: 2,
                  borderColor: 'white',
                  width: 28,
                  height: 28,
                  borderRadius: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {!motion && (
                  <View style={{ width: 6, height: 6, backgroundColor: '#fff', borderRadius: 3 }} />
                )}
              </View>
            )}
          </Pressable>
        ))}
      </View>
    </>
  );
}
