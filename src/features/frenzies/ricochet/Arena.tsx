import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Svg, { G, Circle, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../useFrenziesCopy';
import type { Game, Shot, Payload, Command } from '../../../services/ricochetPractice';
import { Crystal } from './Lagoon';
import { aim, guide, nearest, opposite, spot } from './physics';

type Props = {
  g: Game;
  width: number;
  end: React.RefObject<number>;
  send: (cmd: Command, v?: Payload) => Promise<unknown>;
  busy: boolean;
  reduced: boolean;
};
const fill = StyleSheet.absoluteFill;
const pool = 'M20 4H280L296 20V380L280 396H20L4 380V20Z';

const Water = React.memo(function Water({ reduced }: { reduced: boolean }) {
  const [drift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const sway = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(drift, {
            toValue,
            duration: 3900,
            useNativeDriver: true,
            isInteraction: false,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
      ),
    );
    sway.start();
    return () => sway.stop();
  }, [drift, reduced]);
  return (
    <View style={fill}>
      <Svg width="100%" height="100%" viewBox="0 0 300 400">
        <Defs>
          <LinearGradient id="lagoon" x2="0" y2="1">
            <Stop stopColor="#02494c" />
            <Stop offset=".5" stopColor="#057074" />
            <Stop offset="1" stopColor="#005052" />
          </LinearGradient>
        </Defs>
        <Path d={pool} fill="url(#lagoon)" />
      </Svg>
      <Animated.View
        style={[
          fill,
          {
            opacity: drift.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.46] }),
            transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) }],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 300 400">
          {Array.from({ length: 16 }, (_, i) => (
            <Path
              key={i}
              transform={
                'translate(' +
                (i % 2 ? 176 - (i % 3) * 24 : 15 + (i % 4) * 12) +
                ' ' +
                (32 + i * 22) +
                ')'
              }
              d="M0 8Q30 -11 60 -6T108 -10Q83 4 56 -1T0 8"
              fill="#17a99f"
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
});

function Flight({
  shot,
  flip,
  width,
  reduced,
  onHit,
  delay,
}: {
  shot: Shot;
  flip: boolean;
  width: number;
  reduced: boolean;
  onHit: () => void;
  delay: number;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  const scale = width / 300;
  const path = shot.path.filter((p, i, all) => !i || p[2] > all[i - 1][2]);
  const inputRange = path.map((p) => p[2]);
  const last = path[path.length - 1];
  const distance = last[2];
  const coord = (axis: number, v: number) => scale * (flip ? (axis === 0 ? 300 : 400) - v : v);
  const axis = (i: number) =>
    progress.interpolate({ inputRange, outputRange: path.map((p) => coord(i, p[i])) });
  const hit = useRef(onHit);
  useEffect(() => {
    hit.current = onHit;
  }, [onHit]);
  useEffect(() => {
    const motion = Animated.sequence([
      Animated.delay(reduced ? 0 : delay),
      Animated.timing(progress, {
        toValue: distance,
        duration: reduced ? 0 : shot.travel,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]);
    const pop = Animated.timing(burst, {
      toValue: 1,
      duration: reduced ? 1 : 440,
      useNativeDriver: true,
    });
    motion.start(({ finished }) => {
      if (finished) {
        hit.current();
        pop.start();
      }
    });
    return () => {
      motion.stop();
      pop.stop();
    };
  }, [burst, progress, distance, delay, reduced, shot.travel]);
  return (
    <View pointerEvents="none" style={fill}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 17,
          height: 17,
          top: -8.5,
          left: -8.5,
          borderRadius: 10,
          backgroundColor: flip ? '#ff976b' : '#fff9d9',
          opacity: burst.interpolate({
            inputRange: [0, 0.15],
            outputRange: [1, 0],
            extrapolate: 'clamp',
          }),
          transform: [{ translateX: axis(0) }, { translateY: axis(1) }],
        }}
      />
      {shot.hit !== null &&
        Array.from({ length: 10 }, (_, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: coord(0, last[0]),
              top: coord(1, last[1]),
              width: 6,
              height: 10,
              backgroundColor: i % 2 ? '#fffabc' : flip ? '#67ffdf' : '#ffc32c',
              opacity: burst.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }),
              transform: [
                { rotate: i * 36 + 'deg' },
                { translateY: Animated.multiply(burst, 32 + (i % 3) * 8) },
                { scale: Animated.subtract(1, burst) },
              ],
            }}
          />
        ))}
    </View>
  );
}
function Guard({ id, flip }: { id: number; flip: boolean }) {
  if (!id) return null;
  return (
    <G transform={flip ? 'rotate(180 150 200)' : undefined}>
      {id === 3 ? (
        <Path d="M105 155H195" stroke="#ff9b68" strokeWidth="8" strokeLinecap="round" />
      ) : (
        <Path
          transform={id === 2 ? 'translate(300 0) scale(-1 1)' : undefined}
          d="M6 65L60 65V6H19L6 19Z"
          fill="#b4ffe1"
          fillOpacity=".26"
          stroke="#b4ffe1"
          strokeWidth="2"
        />
      )}
    </G>
  );
}
function Clock({ end, phase }: { end: Props['end']; phase: string }) {
  const [ms, set] = useState(0);
  useEffect(() => {
    let id = 0;
    function tick() {
      set(Math.max(0, end.current - Date.now()));
      id = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(id);
  }, [end]);
  return (
    <Text
      testID="ricochet-clock"
      style={{
        fontFamily: fonts.semibold,
        fontSize: 18,
        fontVariant: ['tabular-nums'],
        backgroundColor: phase === 'aim' && ms < 5000 ? (ms < 2000 ? '#ff846f' : '#ffcb63') : '#cbf64a',
        color: '#123511',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 22,
      }}
    >
      {(Math.ceil(ms / 10) / 100).toFixed(2)}
    </Text>
  );
}
export default function Arena({ g, width, end, send, busy, reduced }: Props) {
  const { tr } = useFrenziesCopy();
  const me = g.side - 1,
    opp = 1 - me;
  const [layout, setLayout] = useState(g.mine);
  const [picked, pick] = useState(0);
  const [cursor, point] = useState<number[] | null>(null);
  const [gone, remove] = useState<number[]>([]);
  const setup = g.phase === 'setup',
    editing = setup && !g.ready[me],
    aiming = g.phase === 'aim' && !g.locked;
  const [direction, aimAt] = useState<ReturnType<typeof aim> | null>(null);
  const scale = 300 / width;
  const index = useRef(-1);
  const commit = React.useCallback(
    ({ x, y }: { x: number; y: number }, success: boolean) => {
      const remaining = end.current - Date.now();
      if (!success || remaining <= 0) return;
      if (editing) {
        const dest = nearest(x * scale, y * scale);
        const from = index.current < 0 ? picked : index.current;
        if (y * scale > 250 && !layout.includes(dest))
          setLayout(layout.map((v, i) => (i === from ? dest : v)));
      } else if (aiming && y * scale < 374) {
        void send('shoot', {
          ...aim(x * scale, y * scale),
          elapsed: Math.round((g.gold ? 45000 : 10000) - remaining),
        });
      }
    },
    [aiming, editing, end, g.gold, layout, picked, scale, send],
  );
  const pan = useMemo(() => {
    return Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(0)
      .enabled(!busy && (editing || aiming))
      .onStart(({ x, y }) => {
        if (editing) {
          index.current = layout.indexOf(nearest(x * scale, y * scale));
          if (index.current >= 0) pick(index.current);
        }
      })
      .onUpdate(({ x, y }) => {
        if (aiming) aimAt(aim(x * scale, y * scale));
        else point([Math.min(275, Math.max(25, x * scale)), Math.min(358, Math.max(274, y * scale))]);
      })
      .onEnd(commit)
      .onFinalize(() => {
        point(null);
        aimAt(null);
      });
  }, [aiming, busy, editing, layout, scale, commit]);
  const pill = (label: string, onPress: () => void, id: string) => (
    <Pressable
      testID={id}
      disabled={busy}
      onPress={onPress}
      style={{ paddingVertical: 9, paddingHorizontal: 13, borderRadius: 18, backgroundColor: '#cdf64c' }}
    >
      <Text style={{ fontFamily: fonts.medium, color: '#103b20', fontSize: 13 }}>{tr(label)}</Text>
    </Pressable>
  );
  const label = setup
    ? editing
      ? 'Drag crystals · Tap Ready'
      : 'Waiting for opponent'
    : g.phase === 'memory'
      ? 'Memorize the crystals'
      : g.phase === 'reveal'
        ? 'Shot replay'
        : g.locked
          ? 'Shot locked'
          : g.gold
            ? 'Bounce before hitting'
            : 'Drag to aim · Release to shoot';
  const player = (self: boolean) => (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 9, height: 48, paddingHorizontal: 6 }}
    >
      <View
        style={{
          backgroundColor: self ? '#a0f3d3' : '#ff966e',
          width: 31,
          height: 31,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 18,
        }}
      >
        <Svg width={20} height={20} viewBox="0 0 24 24">
          {!self && g.bot ? (
            <Path
              stroke="#562c28"
              strokeWidth={1.6}
              fill="none"
              d="M4 7H20V20H4ZM12 7V3M8 12V15M16 12V15M1 11V16M23 11V16"
            />
          ) : (
            <Path d="M12 12a5 5 0 1 0 0-10a5 5 0 1 0 0 10M3 22a9 8 0 0 1 18 0" fill="#185449" />
          )}
        </Svg>
      </View>
      <Text style={{ flex: 1, color: 'white', fontFamily: fonts.medium, fontSize: 15 }}>
        {tr(self ? 'You' : g.bot ? 'Computer' : 'Opponent')}
      </Text>
      <Text style={{ color: '#fff', fontFamily: fonts.medium, fontSize: 14 }}>
        {g.score[self ? me : opp] -
          (g.phase === 'reveal' &&
          g.shots?.[self ? me : opp]?.hit != null &&
          !gone.includes(self ? opp : me)
            ? 1
            : 0)}{' '}
        / 3
      </Text>
      {self && <Clock end={end} phase={g.phase} />}
    </View>
  );
  return (
    <View style={{ width }}>
      {player(false)}
      <GestureDetector gesture={pan} touchAction="none">
        <View collapsable={false} testID="ricochet-court" style={{ width, height: (width * 4) / 3 }}>
          <Water reduced={reduced} />
          <View pointerEvents="none" style={fill}>
            <Svg width="100%" height="100%" viewBox="0 0 300 400">
              <Path d={pool} fill="none" stroke="#ffbf33" strokeWidth={6} />
              <Path
                d="M50 180L90 220M210 220L250 180"
                stroke="#ffbf33"
                strokeLinecap="round"
                strokeWidth={9}
              />
              <Path d="M133 5H167L159 24H141Z" fill="#f58359" />
              <Path d="M133 395H167L159 376H141Z" fill="#15ae90" />
              <Guard id={g.defense[me]} flip />
              <Guard id={g.defense[opp]} flip={false} />
              {editing &&
                Array.from({ length: 15 }, (_, i) => {
                  const [x, y] = spot(i);
                  return <Circle key={i} cx={x} cy={y} r={4} fill="#acfff0" opacity=".6" />;
                })}
              {g.enemy.map((i) => {
                const [x, y] = opposite(i);
                return gone.includes(opp) && g.shots?.[me]?.hit === i ? null : (
                  <Crystal key={'e' + i} x={x} y={y} amber />
                );
              })}
              {(editing ? layout : g.mine).map((v, i) => {
                const [x, y] = editing && picked === i && cursor ? cursor : spot(v);
                return gone.includes(me) && g.shots?.[opp]?.hit === v ? null : (
                  <G key={'m' + i}>
                    {editing && picked === i && (
                      <Circle cx={x} cy={y} r={19} stroke="#dbff89" fill="none" />
                    )}
                    <Crystal x={x} y={y} amber={g.gold} />
                  </G>
                );
              })}
              {direction && (
                <Path
                  d={guide(direction.angle, direction.power, g.defense[opp])}
                  stroke="white"
                  strokeWidth={3}
                  strokeDasharray="1 7"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
              {!g.locked && <Circle cx={150} cy={390} r={8} fill="#fffce2" />}
            </Svg>
            {g.shots?.map(
              (shot, i) =>
                shot && (
                  <Flight
                    key={i + '-' + shot.time}
                    shot={shot}
                    flip={i !== me}
                    reduced={reduced}
                    width={width}
                    delay={
                      g.gold
                        ? 0
                        : Math.min(
                            350,
                            Math.max(
                              0,
                              shot.time -
                                shot.travel -
                                Math.min(
                                  ...(g.shots ?? []).map((z) => (z ? z.time - z.travel : Infinity)),
                                ),
                            ),
                          )
                    }
                    onHit={() => {
                      if (shot.hit !== null) remove((old) => [...old, 1 - i]);
                    }}
                  />
                ),
            )}
          </View>
        </View>
      </GestureDetector>
      {player(true)}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 38,
          gap: 10,
        }}
      >
        <Text
          style={{
            color: '#e1f8ee',
            fontSize: 13,
            fontFamily: fonts.medium,
            textAlign: 'center',
            flexShrink: 1,
          }}
        >
          {g.gold ? '◆ ' + tr('Golden Crystal') + ' · ' : g.round_no + '/7  ·  '}
          {tr(label)}
        </Text>
        {editing && pill('Ready', () => void send('place', layout), 'ready')}
      </View>
      {g.gold &&
        g.charges[me] &&
        g.phase === 'aim' &&
        Date.parse(g.deadline) - Date.parse(g.server) > 15000 && (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
            {['Right shield', 'Left shield', 'Barrier'].map((v, i) =>
              (i === 0 && g.mine[0] === 14) || (i === 1 && g.mine[0] === 10) ? null : (
                <React.Fragment key={v}>
                  {pill(v, () => void send('guard', i + 1), 'guard-' + i)}
                </React.Fragment>
              ),
            )}
          </View>
        )}
    </View>
  );
}
