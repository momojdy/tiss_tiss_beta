import { useFrenziesTheme } from '../../flow/useTheme';
import React, { useState, useEffect } from 'react';
import { View, Image, Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Rect, Ellipse } from 'react-native-svg';
import { useReducedMotion } from '../../korido/Rivaj';
import type { Crossing } from '../../../../services/arenaPractice';

export const mirror = (id: number, seat: number) => (seat === 0 ? id : 35 - id);
const clamp = (t: number) => Math.max(0, Math.min(1, t));
type Point = [number, number];
function xy(i: number, local = true): Point {
  if (i < 0) return local ? [195, 365] : [195, 12];
  const row = Math.floor(i / 6);
  return [195 + ((i % 6) - 2.5) * (53 + row * 1.55), [52, 102, 154, 216, 272, 330][row]];
}
export function Pawn({ rival = false, size = 38 }: { rival?: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image
        source={require('./pawns.png')}
        resizeMode="stretch"
        style={{ position: 'absolute', width: size * 2, height: size, left: rival ? -size : 0 }}
      />
    </View>
  );
}
function Bomb({ color }: { color: string }) {
  return (
    <Svg width="69%" height="69%" viewBox="0 0 40 40">
      <Ellipse cx="19" cy="35" rx="14" ry="4" fill="#45241955" />
      <Path d="M21 13Q23 2 33 6" fill="none" stroke="#764023" strokeWidth="3" />
      <Circle cx="33" cy="6" r="4" fill="#ff790a" />
      <Circle cx="33" cy="6" r="2" fill="#fff6a1" />
      <Rect x="16" y="7" width="10" height="7" rx="2" fill="#57412d" />
      <Circle cx="18" cy="23" r="14" fill={color} />
      <Circle cx="16" cy="20" r="11" fill="#ffffff20" />
      <Ellipse cx="13" cy="16" rx="4" ry="2.5" fill="#fff7cf" />
    </Svg>
  );
}
function burst(radius: number) {
  return (
    Array.from({ length: 28 }, (_, i) => {
      const a = (i * Math.PI) / 14,
        r = radius * (i % 2 ? 1 - (i % 5) * 0.065 : 0.4);
      return (i ? 'L' : 'M') + (100 + Math.cos(a) * r) + ' ' + (100 + Math.sin(a) * r);
    }).join('') + 'Z'
  );
}
const rays = [90, 64, 38].map(burst);
function Explosion({ t, scale, x, y }: { t: number; scale: number; x: number; y: number }) {
  if (t < 0 || t >= 1) return null;
  const width = 200 * scale;
  return (
    <View
      style={{
        position: 'absolute',
        left: x * scale - width / 2,
        top: y * scale - width / 2,
        width,
        height: width,
        opacity: 1 - t * t,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        <Circle
          cx="100"
          cy="100"
          r={91 * Math.sqrt(t)}
          stroke="#ffec96"
          strokeWidth={4 * (1 - t)}
          fill="none"
        />
        {Array.from({ length: 18 }, (_, i) => {
          const a = i * 2.4,
            r = (54 + (i % 6) * 8) * Math.sqrt(t);
          return (
            <Circle
              key={i}
              cx={100 + r * Math.cos(a)}
              cy={100 + r * Math.sin(a) + 20 * t * t}
              r={2 + (i % 3)}
              fill={['#ff9437', '#ffd348', '#884828'][i % 3]}
            />
          );
        })}
        {rays.map((d, i) => (
          <Path
            key={i}
            d={d}
            transform={`translate(100 100) scale(${Math.min(1, t * 6) * (1 - t * 0.72)}) translate(-100 -100)`}
            fill={['#ec5015', '#ffbf1e', '#fff8c9'][i]}
          />
        ))}
      </Svg>
    </View>
  );
}
function Actors({
  frame,
  event,
  paths,
  seat,
  scale,
}: {
  frame: string;
  event?: Crossing | null;
  paths: number[][];
  seat: number;
  scale: number;
}) {
  const animating = !!event;
  const reduced = useReducedMotion();
  const [tick, set] = useState({ frame, elapsed: 0 });
  // Reset the clock on a new move or replay step. Polls keep the same frame.
  const time = tick.frame === frame ? tick.elapsed : 0;
  useEffect(() => {
    if (!animating || reduced) return;
    const start = Date.now(),
      timer = setInterval(() => {
        const elapsed = (Date.now() - start) / 1000;
        set({ frame, elapsed });
        if (elapsed >= 1.55) clearInterval(timer);
      }, 32);
    return () => clearInterval(timer);
  }, [animating, reduced, frame]);
  const t = reduced ? 2 : time;
  const points = [seat, 1 - seat].map((i) => {
    const local = i === seat;
    const at = (id: number) => xy(id === -1 ? id : mirror(id, seat), local);
    const route = event?.from[i] ?? paths[i],
      last = route[route.length - 1];
    const target = event ? at(event.moves[i]) : at(last);
    let a = at(last),
      b = target,
      u = event ? clamp(t / 0.45) : 0,
      lift = 18;
    if (event?.hit[i] && t >= 0.45) {
      const back = event.sd ? [-1] : route.slice(-3).reverse();
      const stops = [target, ...back.map(at)],
        v = clamp((t - 0.52) / 0.97) * back.length,
        j = Math.min(back.length - 1, Math.floor(v));
      a = stops[j];
      b = stops[j + 1];
      u = v - j;
      lift = event.sd ? 65 : 20;
    }
    return {
      x: a[0] + (b[0] - a[0]) * u,
      y: a[1] + (b[1] - a[1]) * u,
      lift: event && event.moves[i] === last ? 0 : lift * Math.sin(Math.PI * u),
      target,
      hit: event?.hit[i],
    };
  });
  const shared = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) < 30;
  const size = (shared ? 36 : 56) * scale;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {points.map(({ x, y, lift }, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: (x + (shared ? (i ? 11 : -11) : 0)) * scale - size / 2,
            top: (y - lift) * scale - size * 0.62,
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: size * 0.18,
              top: size * 0.86 + lift * scale,
              width: size * 0.64,
              height: size * 0.17,
              borderRadius: 20,
              backgroundColor: '#39190e50',
            }}
          />
          <Pawn rival={!!i} size={size} />
        </View>
      ))}
      {points.map(
        (p, i) =>
          p.hit && <Explosion key={i} x={p.target[0]} y={p.target[1]} scale={scale} t={(t - 0.45) / 0.7} />,
      )}
    </View>
  );
}

type Props = {
  seat: number;
  paths: number[][];
  frame: string;
  event?: Crossing | null;
  own: number[];
  other?: number[];
  targets: number[];
  choice: number;
  tap?: (id: number) => void;
  placing: boolean;
  label: string;
};
export default function Field({
  frame,
  seat,
  paths,
  event,
  own,
  other,
  targets,
  choice,
  tap,
  placing,
  label,
}: Props) {
  const { dark } = useFrenziesTheme();
  const [scale, measure] = useState(0);
  return (
    <View
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        measure(Math.min(width / 390, height / 386));
      }}
    >
      {scale > 0 && (
        <View style={{ width: 390 * scale, height: 386 * scale }}>
          {Array.from({ length: 36 }, (_, i) => {
            const id = mirror(i, seat),
              [x, y] = xy(i),
              row = Math.floor(i / 6),
              w = 53 + row * 1.55,
              h = 48 + row * 1.7;
            const legal = targets.includes(id),
              selected = choice === id,
              ours = own.includes(id),
              theirs = other?.includes(id);
            return (
              <Pressable
                testID={'kw-tile-' + i}
                accessibilityLabel={label + ' ' + (row + 1) + ', ' + ((i % 6) + 1)}
                accessibilityRole="button"
                accessibilityState={{ selected: placing ? ours : selected, disabled: !tap || !legal }}
                key={id}
                disabled={!tap || !legal}
                onPress={() => tap?.(id)}
                style={{
                  position: 'absolute',
                  left: (x - w / 2) * scale,
                  top: (y - h / 2) * scale,
                  width: w * scale,
                  height: h * scale,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    position: 'absolute',
                    width: '96%',
                    height: '98%',
                    top: '10%',
                    borderRadius: 7 * scale,
                    backgroundColor: row < 3 ? '#a15c29' : '#496249',
                  }}
                />
                <Image
                  source={require('./stone.png')}
                  style={{ position: 'absolute', width: '100%', height: '100%' }}
                  resizeMode="stretch"
                />
                <View
                  style={{
                    position: 'absolute',
                    top: '2%',
                    width: '96%',
                    height: '94%',
                    borderRadius: 6 * scale,
                    backgroundColor: selected
                      ? '#c4ef42e8'
                      : legal && !placing
                        ? '#bfed638a'
                        : row < 3
                          ? dark ? '#892e457a' : '#ff925c50'
                          : dark ? '#064c727a' : '#20ba9980',
                  }}
                />
                {(row === 0 || row === 5) && (
                  <View
                    style={{
                      position: 'absolute',
                      top: row === 0 ? '10%' : '72%',
                      transform: [{ rotate: row === 0 ? '0deg' : '180deg' }],
                    }}
                  >
                    <Svg width={15 * scale} height={6 * scale} viewBox="0 0 16 6">
                      <Path d="M0 6L8 0L16 6L8 4Z" fill={row === 0 ? '#b5683c' : '#267263'} />
                    </Svg>
                  </View>
                )}
                {ours || theirs ? (
                  <View
                    style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Bomb color={theirs ? '#ad351d' : '#241d23'} />
                  </View>
                ) : legal && !placing && !selected ? (
                  <View
                    style={{
                      width: 8 * scale,
                      height: 8 * scale,
                      borderRadius: 6,
                      backgroundColor: '#527232',
                    }}
                  />
                ) : null}
                {other && ours && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 3,
                      right: 4,
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                      backgroundColor: '#00aea0',
                    }}
                  />
                )}
                {selected && (
                  <View
                    style={{ position: 'absolute', right: ours ? 2 : undefined, top: ours ? 2 : undefined }}
                  >
                    <Svg width={20 * scale} height={20 * scale} viewBox="0 0 20 20">
                      <Circle cx={10} cy={10} r={10} fill="#215b31" />
                      <Path d="M5 10L9 14 15 6" fill="none" stroke="white" strokeWidth={2} />
                    </Svg>
                  </View>
                )}
              </Pressable>
            );
          })}
          {!placing && <Actors frame={frame} event={event} paths={paths} seat={seat} scale={scale} />}
        </View>
      )}
    </View>
  );
}
