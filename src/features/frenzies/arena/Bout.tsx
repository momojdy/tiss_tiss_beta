import { useMatchPlayers } from '../MatchUI';
import { Player } from './Player';
import { useFrenziesTheme } from '../flow/useTheme';
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Circle, G, Path, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '../korido/Rivaj';
import OpeningDraw from '../korido/OpeningDraw';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { Puck, PuckDefs } from './Poster';
import type { Match } from './useArena';

const fullPull = 132;
const guideLength = 90;

type Aim = { slot: number; dx: number; dy: number };
export default function Bout({
  g,
  send,
  busy,
  playing,
  watching,
  finish,
}: {
  g: Match;
  send: (cmd: 'pick' | 'shoot' | 'order', val: number | number[]) => void;
  busy: boolean;
  playing: number;
  watching: boolean;
  finish: () => void;
}) {
  const players = useMatchPlayers();
  const { tr } = useFrenziesCopy();
  const reduced = useReducedMotion();
  const { dark } = useFrenziesTheme();
  const { width, height } = useWindowDimensions();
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
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: dark ? '#38163f' : '#fffaf4', paddingVertical: 8 }}>
        <OpeningDraw names={players ? [players.self.name, players.other.name] : undefined}
          draw={g.draw}
          width={Math.min(width - 8, 420)}
          bot={g.bot}
          dark={dark}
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
  const factor = Math.min(size.w / 370, size.h / 470);
  const flip = g.side === 2 ? -1 : 1;
  const small = height < 740;
  const done = g.phase === 'finished' || g.phase === 'cancelled';
  const ink = dark ? '#fff8ef' : '#301938',
    paper = dark ? '#261930' : '#fffaf4';
  const last = replay?.after === 0 && shrink > 0;
  const zoom = last ? 1 + shrink * 0.42 : 1;
  // Project the server coordinates and use the same projection for hit testing.
  const project = ([x, y]: number[]) => {
    const depth = 1 + flip * (y - 200) * 0.00045;
    return { x: 150 + flip * (x - 150) * depth, y: 200 + flip * (y - 200), zoom: 1.28 * depth };
  };
  const remaining = (side: number) => pieces.slice((side - 1) * 3, side * 3).filter(Boolean).length;
  const can = g.phase === 'shoot' && g.side === g.turn && !busy && g.seconds > 0;
  const gesture = (e: GestureResponderEvent) => {
    const a = start.current;
    if (!a) return;
    const x = (a.x - e.nativeEvent.pageX) / factor,
      y = (a.y - e.nativeEvent.pageY) / factor;
    const k = (flip * 100) / Math.max(fullPull, Math.hypot(x, y));
    const dx = Math.round(x * k),
      dy = Math.round(y * k);
    return { slot: a.slot, dx, dy };
  };
  const pos = aim && pieces[aim.slot];
  const target = pos && project(pos);
  const power = aim ? Math.min(100, Math.round(Math.hypot(aim.dx, aim.dy))) : 0;
  const hint =
    g.phase === 'cancelled'
      ? 'Stakes returned'
      : can
        ? aim
          ? Math.hypot(aim.dx, aim.dy) >= 10
            ? 'Release to shoot'
            : 'Pull back to aim'
          : g.round === 12
            ? 'Last Stand · Hold the center'
            : g.round === 1 ? 'Opening shot · Half range' : 'Drag a puck to shoot'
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
    <View style={{ flex: 1, backgroundColor: dark ? '#26122e' : '#441947' }}>
      <View style={{ backgroundColor: paper }}>
        <Player
          small={small}
          dark={dark}
          name={tr(g.bot ? 'Computer' : 'Opponent')}
          count={remaining(3 - g.side)}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit style={[style, { color: ink, fontSize: 16 }]}>
            {tr('Shot {n}/12', { n: g.round })}
          </Text>
        </Player>
      </View>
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
          const x = 150 + (locationX - size.w / 2) / factor,
            y = 210 + (locationY - size.h / 2) / factor;
          let slot = -1,
            best = 34;
          pieces.forEach((p, i) => {
            if (p && Math.floor(i / 3) === g.side - 1) {
              const d = Math.hypot(x - project(p).x, y - project(p).y);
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
          {last && (
            <Image
              source={require('./collapse.jpg')}
              style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: shrink }]}
              resizeMode="cover"
            />
          )}
          <View style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="-35 -25 370 470">
              <PuckDefs />
              <Defs>
                <LinearGradient id="court" x1="0%" y1="0%" x2="85%" y2="100%">
                  <Stop stopColor={dark ? '#9b74bc' : '#ebbff3'} />
                  <Stop offset=".52" stopColor={dark ? '#805ca6' : '#d69ee6'} />
                  <Stop offset="1" stopColor={dark ? '#a079c3' : '#e6b4ed'} />
                </LinearGradient>
              </Defs>
              {!last && (
                <Path
                  d="M-100 -60L-8 -50 9 4 -45 -19 -2 24 -85 54ZM380 -52L298 20 319 -40ZM392 -8L307 60 382 35Z"
                  fill="#ff792b"
                />
              )}
              {scale > 0 && (
                <G transform={`translate(150 200) scale(${scale}) translate(-150 -200)`}>
                  {['#230a2c', '#a25945', '#ecb990', '#c78168', '#ffdbb5', '#d79a7f', 'url(#court)'].map(
                    (fill, i) => (
                      <Path
                        key={fill}
                        transform={`translate(0 ${[28, 13, 11, 9, 7, 5, 0][i]})`}
                        d="M34 0H266Q285 0 287 21L313 374Q315 400 289 400H11Q-15 400 -13 374L13 21Q15 0 34 0Z"
                        fill={fill}
                        opacity={i === 0 ? 0.65 : 1}
                        stroke={i === 6 ? '#ffeedb' : 'none'}
                        strokeWidth="3"
                      />
                    ),
                  )}
                  <Path d="M6 120L150 200 -4 258ZM294 120L150 200 304 258Z" fill="#863ea3" opacity=".18" />
                  <Path
                    d="M55 0C88 79 212 79 245 0M36 400C84 302 216 302 264 400"
                    fill="none"
                    stroke="#fff2dc"
                    strokeWidth="2.5"
                  />
                </G>
              )}
              <G transform={`translate(150 200) scale(${zoom}) translate(-150 -200)`}>
                {last && (
                  <G>
                    <Path d="M110 200h80v11a40 30 0 1 1 -80 0Z" fill="#99517f" />
                    <Path
                      d="M110 200a40 30 0 1 1 80 0a40 30 0 1 1 -80 0Z"
                      stroke="#ffecd9"
                      strokeWidth="3"
                      fill="#da9ae5"
                    />
                  </G>
                )}
                <Circle
                  cx={150}
                  cy={200}
                  r={16}
                  fill={last ? '#e3afe9' : '#ffffff13'}
                  stroke="#fff3de"
                  strokeWidth={2}
                />
                <Circle cx={150} cy={200} r={4} fill="#fff6eb" />
                {aim && pos && target && (
                  <G>
                    <Line
                      x1={target.x}
                      y1={target.y}
                      x2={target.x + aim.dx * flip * (guideLength / 100)}
                      y2={target.y + aim.dy * flip * (guideLength / 100)}
                      stroke="#fff9f2"
                      strokeWidth={3}
                      strokeDasharray="2 8"
                      strokeLinecap="round"
                    />
                    <Path
                      d="M0 0L-13 -6 -10 0 -13 6Z"
                      fill="#fff9f2"
                      transform={`translate(${target.x + aim.dx * flip * (guideLength / 100)} ${target.y + aim.dy * flip * (guideLength / 100)}) rotate(${(Math.atan2(aim.dy * flip, aim.dx * flip) * 180) / Math.PI})`}
                    />
                    <Line
                      x1={target.x}
                      y1={target.y}
                      x2={target.x - aim.dx * flip * (fullPull / 100)}
                      y2={target.y - aim.dy * flip * (fullPull / 100)}
                      stroke="#fff6de"
                      strokeWidth="3"
                      opacity=".75"
                    />
                    <Circle
                      cx={target.x - aim.dx * flip * (fullPull / 100)}
                      cy={target.y - aim.dy * flip * (fullPull / 100) + 4}
                      r={10}
                      fill="#40194488"
                    />
                    <Circle
                      cx={target.x - aim.dx * flip * (fullPull / 100)}
                      cy={target.y - aim.dy * flip * (fullPull / 100)}
                      r={10}
                      fill="#fff6de"
                    />
                  </G>
                )}
                {pieces.map(
                  (p, i) =>
                    p && <Puck key={i} {...project(p)} side={Math.floor(i / 3) === g.side - 1 ? 0 : 1} />,
                )}
              </G>
              {last &&
                replay &&
                replay.frames[frames - 1]?.map(
                  (p, i) =>
                    p &&
                    !g.board[i] && (
                      <G
                        key={i}
                        opacity={1 - shrink * 0.25}
                        transform={`translate(${project(p).x + (project(p).x - 150) * shrink} ${project(p).y + shrink * 110}) rotate(${shrink * 91}) scale(1.34 .82)`}
                      >
                        <Puck x={0} y={0} side={Math.floor(i / 3) === g.side - 1 ? 0 : 1} />
                      </G>
                    ),
                )}
            </Svg>
          </View>
          {!last && (
            <Image
              source={require('./grain.jpg')}
              style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: 0.09 }]}
              resizeMode="stretch"
            />
          )}
          {last && (
            <Text
              style={[
                style,
                { position: 'absolute', top: '4%', width: '100%', fontSize: 21, fontFamily: fonts.semibold },
              ]}
            >
              {tr('Last Stand')}
            </Text>
          )}
        </View>
      </View>
      {(!done || watching) && (
        <View
          style={{
            backgroundColor: paper,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingBottom: small ? 6 : 14,
          }}
        >
          <Player small={small} name={tr('You')} count={remaining(g.side)} local dark={dark}>
            {watching || g.phase === 'flight' ? (
              <Text numberOfLines={1} adjustsFontSizeToFit style={[style, { color: ink }]}>{tr('Shot replay')}</Text>
            ) : (
              <Text numberOfLines={1} adjustsFontSizeToFit style={[style, { color: ink, fontSize: 13 }]}>{tr(g.turn === g.side ? 'Your turn' : 'Opponent’s turn')}</Text>
            )}
          </Player>
          <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center', paddingHorizontal: 16 }}>
            <Text style={[style, { color: ink, fontSize: 13 }]}>{tr('Power')}</Text>
            <View
              style={{ flex: 1, height: 11, borderRadius: 8, backgroundColor: dark ? '#715279' : '#f4e5d9' }}
            >
              <View style={{ height: 11, width: `${power}%`, borderRadius: 8, backgroundColor: power < 45 ? '#5aa337' : power < 80 ? '#efa421' : '#ff6517' }} />
            </View>
            <Text style={[style, { color: ink, fontSize: 13 }]}>{power}%</Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={2}
              style={[style, { color: ink, fontSize: 12, maxWidth: '40%' }]}
            >
              {tr(hint)}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
