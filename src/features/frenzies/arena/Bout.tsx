import React, { useEffect, useState, useRef } from 'react';
import { View, Text, Pressable, useWindowDimensions, GestureResponderEvent } from 'react-native';
import Svg, { Rect, Circle, G, Path, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '../korido/Rivaj';
import OpeningDraw from '../korido/OpeningDraw';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { Puck, paint } from './Poster';
import type { Match } from './useArena';

type Aim = { slot: number; dx: number; dy: number };
export default function Bout({
  g,
  send,
  busy,
  playing,
  finish,
}: {
  g: Match;
  send: (cmd: 'pick' | 'shoot' | 'order', val: number | number[]) => void;
  busy: boolean;
  playing: number;
  finish: () => void;
}) {
  const { tr } = useFrenziesCopy();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const [frame, seek] = useState(0),
    [size, measure] = useState({ w: 300, h: 400 });
  const [aim, set] = useState<Aim>();
  const start = useRef<{ x: number; y: number; slot: number } | null>(null);
  const replay = g.replay,
    frames = replay?.frames.length ?? 0;
  const onEnd = useRef(finish);
  useEffect(() => {
    onEnd.current = finish;
  }, [finish]);
  useEffect(() => {
    if (!frames) return;
    const began = Date.now();
    const timer = setInterval(() => {
      const i = reduced ? frames + 18 : Math.floor(((Date.now() - began) * (playing ? 18 : 30)) / 1000);
      seek(i);
      if (i >= frames + 18) {
        clearInterval(timer);
        onEnd.current();
      }
    }, 32);
    return () => clearInterval(timer);
  }, [frames, playing, reduced]);
  const style = { fontFamily: fonts.medium, fontSize: 14, color: '#fff8ea', textAlign: 'center' } as const;
  if (g.draw && g.phase !== 'finished' && g.phase !== 'cancelled')
    return (
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: '#38163f', paddingVertical: 8 }}>
        <OpeningDraw
          draw={g.draw}
          width={Math.min(width - 8, 420)}
          bot={g.bot}
          dark
          reduced={reduced}
          disabled={busy || g.phase !== 'draw' || g.draw.mine !== null}
          choose={(i) => send('pick', i + 1)}
          chooseOrder
        />
        {g.phase === 'order' && g.turn === g.side && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[1, 2].map((i) => (
              <Pressable
                accessibilityRole="button"
                key={i}
                disabled={busy}
                onPress={() => send('order', i)}
                style={{ backgroundColor: i === 1 ? '#c9f24b' : '#fff5de', padding: 15, borderRadius: 20 }}
              >
                <Text style={[style, { color: '#311337' }]}>
                  {tr(i === 1 ? 'Shoot first' : 'Shoot second')}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  const shrink = replay ? Math.min(1, Math.max(0, (frame - frames) / 15)) : 0;
  const scale = replay
    ? replay.scale + (replay.after - replay.scale) * shrink
    : ([1, 0.85, 0.68, 0.5][Math.floor((g.round - 1) / 3)] ?? 1);
  const pieces =
    replay && shrink < 1
      ? frame === 0
        ? replay.start
        : replay.frames[Math.min(frame, frames) - 1]
      : g.board;
  const factor = Math.min(size.w / 350, size.h / 450);
  const flip = g.side === 2 ? -1 : 1;
  const can = g.phase === 'shoot' && g.side === g.turn && !busy && g.seconds > 0;
  const gesture = (e: GestureResponderEvent) => {
    const a = start.current;
    if (!a) return;
    const x = (a.x - e.nativeEvent.pageX) / factor,
      y = (a.y - e.nativeEvent.pageY) / factor;
    const k = (flip * 100) / Math.max(88, Math.hypot(x, y));
    const dx = Math.round(x * k),
      dy = Math.round(y * k);
    return { slot: a.slot, dx, dy };
  };
  const pos = aim && pieces[aim.slot];
  const power = aim ? Math.min(100, Math.floor(Math.hypot(aim.dx, aim.dy))) : 0;
  const hint =
    g.phase === 'cancelled'
      ? 'Stakes returned'
      : can
        ? aim
          ? power >= 10
            ? 'Release to shoot'
            : 'Pull back to aim'
          : g.round === 12
            ? 'Last Stand · Hold the center'
            : 'Drag a puck to shoot'
        : g.phase === 'finished' && !g.replay
          ? g.reason === 'leave'
            ? 'Resignation'
            : 'Time expired'
          : g.phase === 'shoot'
            ? 'Waiting for opponent'
            : g.round === 12
              ? 'Last Stand'
              : 'Shot replay';
  return (
    <View style={{ flex: 1, backgroundColor: '#38163f' }}>
      <View
        testID="bout-court"
        style={{ flex: 1 }}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          measure({ w, h });
        }}
        onStartShouldSetResponder={() => can}
        onResponderGrant={(e) => {
          const { locationX, locationY, pageX, pageY } = e.nativeEvent;
          const x = 150 + (flip * (locationX - size.w / 2)) / factor,
            y = 200 + (flip * (locationY - size.h / 2)) / factor;
          let slot = -1,
            best = 34;
          pieces.forEach((p, i) => {
            if (p && Math.floor(i / 3) === g.side - 1) {
              const d = Math.hypot(x - p[0], y - p[1]);
              if (d < best) {
                slot = i;
                best = d;
              }
            }
          });
          if (slot >= 0) {
            start.current = { x: pageX, y: pageY, slot };
            set({ slot, dx: 0, dy: 0 });
          }
        }}
        onResponderMove={(e) => set(gesture(e))}
        onResponderTerminate={() => {
          start.current = null;
          set(undefined);
        }}
        onResponderRelease={(e) => {
          const a = gesture(e);
          start.current = null;
          set(undefined);
          if (a && can && Math.hypot(a.dx, a.dy) >= 10) send('shoot', [a.slot + 1, a.dx, a.dy]);
        }}
      >
        <View pointerEvents="none" style={{ flex: 1 }}>
          <Svg width="100%" height="100%" viewBox="-25 -25 350 450">
            <Defs>
              <LinearGradient id="court" x1="0" y1="0" x2="1" y2="1">
                <Stop stopColor="#e8bcfa" />
                <Stop offset="1" stopColor="#ad65c7" />
              </LinearGradient>
            </Defs>
            <Path d="M-120 0L44 -54 -23 46 7 23 -80 137ZM440 310L300 454 329 370 295 394Z" fill="#ff7b33" />
            <Path
              d="M-100 420L24 321 -37 410 12 390 -74 473ZM430 0L280 -48 355 40 310 20Z"
              fill="#7c3f89"
            />
            <G transform={flip < 0 ? 'rotate(180 150 200)' : undefined}>
              {scale > 0 && (
                <G transform={`translate(150 200) scale(${scale}) translate(-150 -200)`}>
                  <Rect y={6} width={300} height={400} rx={9} fill="#d68967" />
                  <Rect
                    width={300}
                    height={400}
                    rx={9}
                    fill="url(#court)"
                    stroke="#ffe2bc"
                    strokeWidth={2}
                  />
                  <Path d="M0 75Q150 200 300 75V325Q150 200 0 325Z" fill="#b77bd2" opacity=".45" />
                  <Path
                    d="M60 0Q150 126 240 0M60 400Q150 274 240 400"
                    fill="none"
                    stroke="#fff5db"
                    strokeWidth={2}
                  />
                </G>
              )}
              <Circle
                cx={150}
                cy={200}
                r={16}
                fill={scale === 0 ? '#ffbe85' : '#ffffff19'}
                stroke="#fff3de"
                strokeWidth={1.5}
              />
              {shrink > 0 &&
                shrink < 1 &&
                replay?.after !== replay?.scale &&
                Array.from({ length: 12 }, (_, i) => (
                  <Path
                    key={i}
                    d="M-20 0L25 8 0 39Z"
                    fill={i % 3 ? '#d399ea' : '#ff823a'}
                    opacity={1 - shrink}
                    transform={`translate(150 200) rotate(${30 * i}) translate(0 ${scale * 160 + shrink * 80}) rotate(${shrink * 140})`}
                  />
                ))}
              {aim && pos && (
                <G>
                  <Line
                    x1={pos[0]}
                    y1={pos[1]}
                    x2={pos[0] + aim.dx * 2}
                    y2={pos[1] + aim.dy * 2}
                    stroke="#fff"
                    strokeWidth={4}
                    strokeDasharray="4 7"
                    strokeLinecap="round"
                  />
                  <Circle cx={pos[0] - aim.dx * 0.88} cy={pos[1] - aim.dy * 0.88} r={8} fill="#fff6de" />
                </G>
              )}
              {pieces.map(
                (p, i) =>
                  p && <Puck key={i} x={p[0]} y={p[1]} side={Math.floor(i / 3) === g.side - 1 ? 0 : 1} />,
              )}
            </G>
          </Svg>
        </View>
      </View>
      <View style={{ paddingHorizontal: 18, paddingVertical: 8, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Text style={style}>{tr('Power')}</Text>
          <View style={{ flex: 1, height: 8, borderRadius: 8, backgroundColor: '#704476' }}>
            <View style={{ height: 8, width: `${power}%`, borderRadius: 8, backgroundColor: paint[0] }} />
          </View>
          <Text style={style}>{power}%</Text>
        </View>
        <Text style={style}>{tr(hint)}</Text>
      </View>
    </View>
  );
}
