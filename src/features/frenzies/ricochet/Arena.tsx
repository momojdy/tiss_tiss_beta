import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Svg, { G, Circle, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../useFrenziesCopy';
import type { Game, Shot, Payload, Command } from '../../../services/ricochetPractice';
import { Crystal } from './Lagoon';
import { aim, guide, preview, hitPoint, closest, placement, opposite, spot } from './physics';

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
          <LinearGradient id="lagoon" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor="#08203d" />
            <Stop offset=".5" stopColor="#086879" />
            <Stop offset="1" stopColor="#06364c" />
          </LinearGradient>
        </Defs>
        <Path d={pool} fill="url(#lagoon)" />
      </Svg>
      <Animated.View
        style={[
          fill,
          {
            opacity: drift.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.22] }),
            transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) }],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 300 400">
          {Array.from({ length: 9 }, (_, i) => (
            <Path
              key={i}
              transform={
                'translate(' +
                (i % 2 ? 176 - (i % 3) * 24 : 15 + (i % 4) * 12) +
                ' ' +
                (32 + i * 40) +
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
    function tick() {
      set(Math.max(0, end.current - Date.now()));
    }
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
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
      {Math.ceil(ms / 1000) + 's'}
    </Text>
  );
}
export default function Arena({ g, width, end, send, busy, reduced }: Props) {
  const { tr } = useFrenziesCopy();
  const me = g.side - 1,
    opp = 1 - me;
  const [layout, setLayout] = useState(g.mine);
  const [picked, pick] = useState(-1);
  const [cursor, point] = useState<number[] | null>(null);
  const [gone, remove] = useState<number[]>([]);
  const setup = g.phase === 'setup',
    editing = setup && !g.ready[me],
    aiming = g.phase === 'aim' && !g.locked;
  const [direction, aimAt] = useState<ReturnType<typeof aim> | null>(null);
  const scale = 300 / width;
  const index = useRef(-1);
  const finger = useRef<number[] | null>(null);
  const track = React.useCallback(
    (x: number, y: number) => {
      const next = preview(x * scale, y * scale, finger.current);
      if (next === finger.current) return;
      finger.current = next;
      aimAt(next ? aim(next[0], next[1]) : null);
    },
    [scale],
  );
  const trajectory = direction && guide(direction.angle, direction.power, g.defense[opp]);
  const commit = React.useCallback(
    ({ x, y }: { x: number; y: number }, success: boolean) => {
      const remaining = end.current - Date.now();
      if (!success || remaining <= 0) return;
      if (editing) {
        const dest = placement(x * scale, y * scale, layout, index.current);
        const from = index.current;
        if (from >= 0 && y * scale >= 250 && dest !== null)
          setLayout(layout.map((v, i) => (i === from ? dest : v)));
      } else if (aiming && finger.current && y * scale < 374) {
        void send('shoot', {
          ...aim(finger.current[0], finger.current[1]),
          elapsed: Math.round((g.gold ? 45000 : 20000) - remaining),
        });
      }
    },
    [aiming, editing, end, g.gold, layout, scale, send],
  );
  const pan = useMemo(() => {
    return Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(0)
      .enabled(!busy && (editing || aiming))
      .onStart(({ x, y }) => {
        if (aiming) track(x, y);
        if (editing) {
          index.current = closest(x * scale, y * scale, layout);
          if (index.current >= 0) pick(index.current);
        }
      })
      .onUpdate(({ x, y }) => {
        if (aiming) track(x, y);
        else if (index.current >= 0) {
          const dest = placement(x * scale, y * scale, layout, index.current);
          point(dest === null || y * scale < 250 ? null : spot(dest));
        }
      })
      .onEnd(commit)
      .onFinalize(() => {
        finger.current = null;
        pick(-1);
        point(null);
        aimAt(null);
      });
  }, [aiming, busy, editing, layout, scale, commit, track]);
  const pill = (label: string, onPress: () => void, id: string) => (
    <Pressable
      testID={id}
      disabled={busy}
      onPress={onPress}
      style={{
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 14,
        backgroundColor: '#cdf64c',
      }}
    >
      <Text style={{ fontFamily: fonts.medium, color: '#103b20', fontSize: 13 }}>{tr(label)}</Text>
    </Pressable>
  );
  const replay = g.phase === 'reveal';
  const incoming = replay && !!g.shots?.[opp];
  const [second, switchShot] = useState(false);
  const outgoing = g.shots?.[me]?.travel;
  useEffect(() => {
    if (!incoming || !outgoing) return;
    const t = setTimeout(() => switchShot(true), reduced ? 1200 : outgoing + 850);
    return () => clearTimeout(t);
  }, [incoming, outgoing, reduced]);
  const theirTurn = incoming && (!outgoing || second);
  const shot = g.shots?.[me];
  const target = replay && !theirTurn && shot ? hitPoint(shot.hit, shot.path) : null;
  const label = setup
    ? editing
      ? 'Drag diamonds to position'
      : 'Waiting for opponent'
    : g.phase === 'memory'
      ? 'Memorize the crystals'
      : g.phase === 'reveal'
        ? theirTurn
          ? 'Opponent replay'
          : outgoing
            ? 'Your shot'
            : 'Time expired'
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
              <Path d={pool} fill="none" stroke="#59cfc8" strokeWidth={3} />
              <Path
                d="M50 180L90 220M210 220L250 180"
                stroke="#ffbf63"
                strokeLinecap="round"
                strokeWidth={6}
              />
              <Path d="M133 5H167L159 24H141Z" fill="#f58359" />
              <Path d="M133 395H167L159 376H141Z" fill="#15ae90" />
              <Guard id={g.defense[me]} flip />
              <Guard id={g.defense[opp]} flip={false} />
              {editing && (
                <G>
                  <Path d="M7 250H293V378L278 393H22L7 378Z" fill="#50ffda" opacity=".12" />
                  <Path d="M8 250H292" stroke="#8bffe4" strokeDasharray="5 5" opacity=".7" />
                </G>
              )}
              {g.phase === 'memory' &&
                g.enemy.map((i) => {
                  const [x, y] = opposite(i);
                  return gone.includes(opp) && g.shots?.[me]?.hit === i ? null : (
                    <Crystal key={'e' + i} x={x} y={y} r={9} amber />
                  );
                })}
              {(editing ? layout : g.mine).map((v, i) => {
                const [x, y] = editing && picked === i && cursor ? cursor : spot(v);
                return gone.includes(me) && g.shots?.[opp]?.hit === v ? null : (
                  <G key={'m' + i}>
                    {editing && picked === i && (
                      <Circle cx={x} cy={y} r={14} stroke="#dbff89" fill="none" />
                    )}
                    <Crystal x={x} y={y} r={9} amber={g.gold} />
                  </G>
                );
              })}
              {target && (
                <G>
                  <Circle
                    cx={target[0]}
                    cy={target[1]}
                    r={gone.includes(opp) ? 17 : 13}
                    fill="#ffcb402b"
                    stroke="#fff4aa"
                    strokeWidth={1.5}
                  />
                  <Crystal x={target[0]} y={target[1]} amber r={gone.includes(opp) ? 12 : 9} />
                </G>
              )}
              {trajectory && (
                <Circle
                  cx={trajectory.x}
                  cy={trajectory.y}
                  r={5}
                  stroke="white"
                  strokeWidth={1.5}
                  fill="none"
                />
              )}
              {trajectory && (
                <Path
                  d={trajectory.line}
                  stroke="white"
                  strokeWidth={3}
                  strokeDasharray="1 5"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
              {aiming && <Circle cx={150} cy={390} r={8} fill="#fffce2" />}
            </Svg>
            {g.shots?.map(
              (shot, i) =>
                shot &&
                (!replay || (theirTurn ? i === opp : i === me)) && (
                  <Flight
                    key={i + '-' + shot.time}
                    shot={shot}
                    flip={i !== me}
                    reduced={reduced}
                    width={width}
                    delay={0}
                    onHit={() => {
                      remove((old) => (old.includes(1 - i) ? old : [...old, 1 - i]));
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
          minHeight: 58,
          padding: 8,
          borderRadius: 18,
          backgroundColor: '#052631',
          gap: 10,
        }}
      >
        <Text style={{ color: '#8debdc', fontFamily: fonts.semibold, paddingHorizontal: 5 }}>
          {g.gold ? '◆' : g.round_no + ' / 7'}
        </Text>
        <View style={{ flex: 1, gap: 5 }}>
          <Text
            style={{
              color: '#e1f8ee',
              fontSize: 13,
              fontFamily: fonts.medium,
              textAlign: 'left',
            }}
          >
            {aiming && direction ? tr('Power') + '  ' + direction.power + '%' : tr(label)}
          </Text>
          {aiming && (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={tr('Power')}
              accessibilityValue={{ min: 0, max: 100, now: direction?.power ?? 0 }}
              style={{ height: 8, backgroundColor: '#36545d', borderRadius: 5 }}
            >
              <View
                style={{
                  height: 8,
                  borderRadius: 5,
                  width: `${direction?.power ?? 0}%`,
                  backgroundColor: (direction?.power ?? 0) > 85 ? '#ffbe68' : '#66f2ce',
                }}
              />
            </View>
          )}
        </View>
        {editing && pill('Ready', () => void send('place', layout), 'ready')}
      </View>
      {g.gold &&
        g.charges[me] &&
        g.phase === 'aim' &&
        Date.parse(g.deadline) - Date.parse(g.server) > 15000 && (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
            {['Right shield', 'Left shield', 'Barrier'].map((v, i) =>
              (i === 0 && spot(g.mine[0])[0] > 230 && spot(g.mine[0])[1] > 325) ||
              (i === 1 && spot(g.mine[0])[0] < 70 && spot(g.mine[0])[1] > 325) ? null : (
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
