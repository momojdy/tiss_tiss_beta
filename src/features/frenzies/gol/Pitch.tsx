import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View, Image } from 'react-native';

import { Player, Ball, GroundShadow } from './Art';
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
  // Inner edges in the 1024 x 1536 stadium painting. Grid, glove reach,
  // net reaction and ball all use this same projection.
  const left = (w * 54) / 1024,
    gw = w - 2 * left;
  const top = (h * 473) / 1536,
    gh = (h * 374) / 1536,
    foot = top + gh;
  const dx = (((target % 3) - 1) * gw) / 3;
  const dy = top + gh * (target < 3 ? 0.25 : 0.75) - h * 0.795;
  const dir = saved ? target : (defense ?? 1);
  const across = (dir % 3) - 1;
  const keeperSize = gh * 0.84,
    strikerSize = Math.min(h * 0.39, w * 0.54);
  const move = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange });
  const kx = across * (gw / 3 - keeperSize * (dir < 3 ? 0.32 : 0.45));
  const ky = dir < 3 ? gh * 0.02 : 0;
  const keeperX = Animated.add(
    Animated.multiply(idle, 5),
    move([0, 0.48, 0.79, 1], [0, 0, kx, kx]),
  );
  const reach = diving ? (across === 0 ? (dir < 3 ? 1 : 0) : dir < 3 ? 2 : 3) : 0;
  return (
    <>
      {motion && !saved && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left, top, width: gw, height: gh, overflow: 'hidden' }}
        >
          <Animated.View
            style={{
              flex: 1,
              transform: [{ scale: move([0, 0.8, 0.86, 0.93, 1], [1, 1, 1.06, 1.015, 1]) }],
            }}
          >
            <Image
              source={require('./stadium.png')}
              resizeMode="stretch"
              style={{ position: 'absolute', width: w, height: h, left: -left, top: -top }}
            />
          </Animated.View>
        </View>
      )}
      {visible && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top, left, width: gw, height: gh }}
        >
          {coverage.map((_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: ((i % 3) * gw) / 3,
                top: i < 3 ? 0 : gh / 2,
                width: gw / 3,
                height: gh / 2,
                borderRightWidth: i % 3 === 2 ? 0 : 1,
                borderBottomWidth: i < 3 ? 1 : 0,
                borderColor: '#ffffffe0',
                backgroundColor: marked.includes(i)
                  ? '#b7f33766'
                  : shot === i && !round
                    ? '#beff427a'
                    : 'transparent',
              }}
            />
          ))}
        </View>
      )}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: foot - keeperSize * 0.083,
          left: (w - keeperSize) / 2,
          transform: [{ translateX: keeperX }],
        }}
      >
        <GroundShadow width={keeperSize} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (w - keeperSize) / 2,
          width: keeperSize,
          alignItems: 'center',
          top: foot - keeperSize * 0.956,
          transform: [
            { translateX: keeperX },
            {
              translateY: move(
                [0, 0.48, 0.72, 0.85, 1],
                [0, 0, ky - gh * 0.05, ky, ky + gh * 0.05],
              ),
            },
          ],
        }}
      >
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
          style={{ position: 'absolute', bottom: -strikerSize * 0.045, left: strikerSize * 0.1 }}
        >
          <GroundShadow width={strikerSize * 0.87} />
        </View>
        <Player amber={shoot ? amber : !amber} size={strikerSize} frame={frame} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: w * 0.45,
          top: h * 0.795 + w * 0.022,
          opacity: move([0, 0.47, 0.55, 1], [1, 1, 0, 0]),
        }}
      >
        <GroundShadow width={w * 0.1} />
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
          left,
          width: gw,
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
